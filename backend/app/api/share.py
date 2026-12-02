import secrets
import string
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, UploadFile, File
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.database.models import ShareLink, Folder, ArchivedFile, User
from app.core.security import get_password_hash, verify_password, decode_access_token
from app.api.deps import get_current_user
from app.services.storage_service import StorageService
from app.services.parser_service import ParserService
from app.services.gdrive_service import GDriveService
from app.services.firebase_service import FirebaseService
from app.services.audit_service import AuditService

router = APIRouter(prefix="/share", tags=["مشاركة الملفات والمجلدات"])


class CreateShareRequest(BaseModel):
    target_type: str  # "folder" or "file"
    target_id: int
    share_mode: str = "public"  # "public", "auth", "password"
    custom_password: Optional[str] = None


@router.post("")
def create_share_link(
    req: CreateShareRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if req.target_type not in ("folder", "file"):
        raise HTTPException(status_code=400, detail="نوع المشاركة يجب أن يكون folder أو file")
    if req.share_mode not in ("public", "auth", "password", "upload_only"):
        raise HTTPException(status_code=400, detail="نوع الحماية غير صالح")
    if req.share_mode == "upload_only" and req.target_type != "folder":
        raise HTTPException(status_code=400, detail="رابط الرفع الخارجي متاح للمجلدات فقط")

    if req.target_type == "folder":
        target = db.query(Folder).filter(Folder.id == req.target_id, Folder.is_deleted == False).first()
    else:
        target = db.query(ArchivedFile).filter(ArchivedFile.id == req.target_id, ArchivedFile.is_deleted == False).first()

    if not target:
        raise HTTPException(status_code=404, detail="العنصر المطلوب غير موجود")

    token = secrets.token_urlsafe(12)
    generated_password = None
    password_hash = None

    if req.share_mode == "password":
        alphabet = string.ascii_letters + string.digits
        generated_password = (req.custom_password or "").strip() or "".join(secrets.choice(alphabet) for _ in range(8))
        password_hash = get_password_hash(generated_password)

    link = ShareLink(
        token=token,
        target_type=req.target_type,
        target_id=req.target_id,
        share_mode=req.share_mode,
        password_hash=password_hash,
        created_by=current_user.id,
        is_active=True
    )
    db.add(link)
    db.commit()
    db.refresh(link)

    return {
        "token": link.token,
        "share_mode": link.share_mode,
        "target_type": link.target_type,
        "target_id": link.target_id,
        "generated_password": generated_password,
        "share_path": f"/share/{link.token}"
    }


def _verify_share_access(link: ShareLink, request: Request, password: Optional[str]):
    if not link or not link.is_active:
        raise HTTPException(status_code=404, detail="رابط المشاركة غير موجود أو منتهي الصلاحية")

    if link.share_mode == "auth":
        auth_header = request.headers.get("Authorization", "")
        token = auth_header.replace("Bearer ", "").strip() if auth_header.startswith("Bearer ") else request.query_params.get("auth_token")
        if not token or not decode_access_token(token):
            raise HTTPException(status_code=401, detail="يتطلب هذا الرابط تسجيل الدخول أولاً")

    elif link.share_mode == "password":
        if not password or not link.password_hash or not verify_password(password, link.password_hash):
            raise HTTPException(status_code=403, detail="كلمة المرور مطلوبة أو غير صحيحة")


@router.get("/{token}")
def resolve_share_link(
    token: str,
    request: Request,
    password: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    link = db.query(ShareLink).filter(ShareLink.token == token, ShareLink.is_active == True).first()
    if not link:
        raise HTTPException(status_code=404, detail="رابط المشاركة غير صالح")

    # Return metadata challenge before unlocking if auth/password missing
    if link.share_mode == "auth":
        auth_header = request.headers.get("Authorization", "")
        jwt_tok = auth_header.replace("Bearer ", "").strip() if auth_header.startswith("Bearer ") else None
        if not jwt_tok or not decode_access_token(jwt_tok):
            return {"locked": True, "share_mode": "auth", "message": "يجب تسجيل الدخول لفتح هذا المحتوى"}

    if link.share_mode == "password":
        if not password:
            return {"locked": True, "share_mode": "password", "message": "هذا المحتوى محمي بكلمة مرور"}
        if not link.password_hash or not verify_password(password, link.password_hash):
            raise HTTPException(status_code=403, detail="كلمة المرور غير صحيحة")

    if link.target_type == "folder":
        folder = db.query(Folder).filter(Folder.id == link.target_id, Folder.is_deleted == False).first()
        if not folder:
            raise HTTPException(status_code=404, detail="المجلد غير موجود")
        if link.share_mode == "upload_only":
            return {
                "locked": False,
                "share_mode": "upload_only",
                "target_type": "folder",
                "folder": {
                    "name": folder.name
                }
            }
        files = db.query(ArchivedFile).filter(
            ArchivedFile.folder_id == folder.id,
            ArchivedFile.is_deleted == False
        ).order_by(ArchivedFile.created_at.desc()).all()
        return {
            "locked": False,
            "share_mode": link.share_mode,
            "target_type": "folder",
            "folder": {
                "id": folder.id,
                "name": folder.name,
                "department": folder.department
            },
            "files": [
                {
                    "id": f.id,
                    "original_name": f.original_name,
                    "file_size": f.file_size,
                    "mime_type": f.mime_type,
                    "file_category": f.file_category,
                    "created_at": f.created_at.isoformat() if f.created_at else None
                }
                for f in files
            ]
        }
    else:
        f = db.query(ArchivedFile).filter(ArchivedFile.id == link.target_id, ArchivedFile.is_deleted == False).first()
        if not f:
            raise HTTPException(status_code=404, detail="الملف غير موجود")
        return {
            "locked": False,
            "share_mode": link.share_mode,
            "target_type": "file",
            "file": {
                "id": f.id,
                "original_name": f.original_name,
                "file_size": f.file_size,
                "mime_type": f.mime_type,
                "file_category": f.file_category,
                "created_at": f.created_at.isoformat() if f.created_at else None
            }
        }


@router.get("/{token}/file/{file_id}")
def access_shared_file(
    token: str,
    file_id: int,
    request: Request,
    password: Optional[str] = Query(None),
    inline: bool = Query(True),
    db: Session = Depends(get_db)
):
    link = db.query(ShareLink).filter(ShareLink.token == token, ShareLink.is_active == True).first()
    if not link or link.share_mode == "upload_only":
        raise HTTPException(status_code=403, detail="غير مصرح بعرض الملفات عبر رابط الرفع الخارجي")
    _verify_share_access(link, request, password)

    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    if link.target_type == "file" and link.target_id != file_id:
        raise HTTPException(status_code=403, detail="الملف خارج نطاق المشاركة")
    if link.target_type == "folder" and f.folder_id != link.target_id:
        raise HTTPException(status_code=403, detail="الملف خارج نطاق المجلد المشارك")

    file_path = Path(f.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="الملف الفعلي غير متوفر")

    disp = "inline" if inline else "attachment"
    return FileResponse(
        path=str(file_path),
        media_type=f.mime_type or "application/octet-stream",
        headers={"Content-Disposition": f'{disp}; filename="{f.original_name}"'}
    )


@router.post("/{token}/upload")
async def upload_via_share_link(
    token: str,
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """رفع ملف مباشر عبر رابط رفع خارجي فقط (بدون عرض أي ملفات أو تفاصيل أخرى)"""
    link = db.query(ShareLink).filter(ShareLink.token == token, ShareLink.is_active == True).first()
    if not link or link.share_mode != "upload_only" or link.target_type != "folder":
        raise HTTPException(status_code=403, detail="هذا الرابط غير مخصص للرفع الخارجي")

    folder = db.query(Folder).filter(Folder.id == link.target_id, Folder.is_deleted == False).first()
    if not folder:
        raise HTTPException(status_code=404, detail="المجلد غير موجود")

    original_name = file.filename or "uploaded_file"
    saved_path, file_hash, file_size, mime = await StorageService.save_upload(file)
    detected_cat = StorageService.detect_category(original_name, mime)
    extracted_text = ParserService.extract_text(saved_path, mime)

    db_file = ArchivedFile(
        filename=saved_path.name,
        original_name=original_name,
        file_path=str(saved_path),
        file_size=file_size,
        mime_type=mime,
        file_category=detected_cat,
        hash_sha256=file_hash,
        folder_id=folder.id,
        extracted_text=extracted_text,
        tags="external-upload",
        uploader_id=link.created_by
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)

    try:
        if GDriveService.is_configured():
            upload_res = GDriveService.upload_file(saved_path, original_name)
            if upload_res.get("success"):
                db_file.is_synced_gdrive = True
                db_file.gdrive_file_id = upload_res.get("file_id")
                db_file.gdrive_link = upload_res.get("web_view_link")
                db.commit()
    except Exception:
        pass

    FirebaseService.sync_doc("files", db_file.id, {
        "id": db_file.id,
        "original_name": db_file.original_name,
        "file_category": db_file.file_category,
        "file_size": db_file.file_size,
        "folder_id": db_file.folder_id,
        "is_synced_gdrive": db_file.is_synced_gdrive,
        "gdrive_link": db_file.gdrive_link,
        "created_at": db_file.created_at.isoformat() if db_file.created_at else None
    })

    AuditService.log(
        db=db,
        action="external_share_upload",
        username="external_guest",
        target_type="file",
        target_id=str(db_file.id),
        target_name=original_name,
        details={"folder_id": folder.id, "folder_name": folder.name, "share_token": token},
        request=request
    )

    return {"message": "تم رفع الملف بنجاح", "filename": original_name}
