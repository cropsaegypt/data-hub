import os
from typing import List, Optional
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import ArchivedFile, FileChunk, User, UserRole, FileCategory
from app.schemas.file import FileOut, FileUploadResponse
from app.services.storage_service import StorageService
from app.services.parser_service import ParserService
from app.services.gdrive_service import GDriveService
from app.services.firebase_service import FirebaseService
from app.services.audit_service import AuditService
from app.api.deps import get_current_user, require_uploader_or_admin, get_user_allowed_folder_ids

router = APIRouter(prefix="/files", tags=["إدارة الملفات والأرشفة"])

@router.post("/upload", response_model=FileUploadResponse)
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    category: Optional[str] = Form(None),
    folder_id: Optional[int] = Form(None),
    sync_to_gdrive: bool = Form(False),
    tags: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    original_name = file.filename or "uploaded_file"

    # Enforce RBAC folder restriction for uploaders
    if folder_id is not None:
        allowed = get_user_allowed_folder_ids(current_user, db)
        if allowed is not None and folder_id not in allowed:
            raise HTTPException(status_code=403, detail="ليس لديك صلاحية الرفع في هذا المجلد")
    
    # 1. Save file to storage & calculate hash
    saved_path, file_hash, file_size, mime = await StorageService.save_upload(file)

    # 2. Check for deduplication
    existing_file = db.query(ArchivedFile).filter(
        ArchivedFile.hash_sha256 == file_hash,
        ArchivedFile.is_deleted == False
    ).first()

    if existing_file:
        # Audit log duplicate attempt
        AuditService.log(
            db=db,
            action="upload_duplicate",
            user=current_user,
            target_type="file",
            target_id=str(existing_file.id),
            target_name=original_name,
            details={"original_id": existing_file.id, "hash": file_hash},
            request=request
        )
        file_out = FileOut.model_validate(existing_file)
        file_out.uploader_name = existing_file.uploader.full_name or existing_file.uploader.username
        return {
            "message": "الملف موجود بالفعل ومؤرشف مسبقاً (تم تجنب التكرار)",
            "file": file_out,
            "is_duplicate": True
        }

    # 3. Detect category if not provided
    detected_cat = category if (category and category in [c.value for c in FileCategory]) else StorageService.detect_category(original_name, mime)

    # 4. Extract text content
    extracted_text = ParserService.extract_text(saved_path, mime)

    # 5. Create database record
    db_file = ArchivedFile(
        filename=saved_path.name,
        original_name=original_name,
        file_path=str(saved_path),
        file_size=file_size,
        mime_type=mime,
        file_category=detected_cat,
        folder_id=folder_id,
        hash_sha256=file_hash,
        extracted_text=extracted_text,
        tags=tags,
        uploader_id=current_user.id,
        is_synced_gdrive=False
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)

    # 6. Generate chunks for vector / AI search
    if extracted_text and len(extracted_text.strip()) > 0:
        chunks = ParserService.chunk_text(extracted_text)
        for idx, chunk_text in enumerate(chunks[:50]): # save up to 50 chunks
            chunk = FileChunk(
                file_id=db_file.id,
                chunk_index=idx,
                chunk_text=chunk_text
            )
            db.add(chunk)
        db.commit()

    # 7. Automatic Google Drive sync (always syncs to Cloud Vault and Live Google Drive)
    gdrive_status = None
    try:
        if GDriveService.is_configured():
            upload_res = GDriveService.upload_file(saved_path, original_name)
            if upload_res.get("success"):
                db_file.is_synced_gdrive = True
                db_file.gdrive_file_id = upload_res.get("file_id")
                db_file.gdrive_link = upload_res.get("web_view_link")
                db.commit()
                db.refresh(db_file)
                gdrive_status = "synced"
            else:
                gdrive_status = f"failed: {upload_res.get('error')}"
        else:
            gdrive_status = "gdrive_not_configured"
    except Exception as ge:
        gdrive_status = f"error: {str(ge)}"

    # 8. Log audit trail
    AuditService.log(
        db=db,
        action="upload",
        user=current_user,
        target_type="file",
        target_id=str(db_file.id),
        target_name=db_file.original_name,
        details={
            "file_size": file_size,
            "category": detected_cat,
            "hash": file_hash,
            "gdrive_status": gdrive_status
        },
        request=request
    )

    file_out = FileOut.model_validate(db_file)
    file_out.uploader_name = current_user.full_name or current_user.username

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

    return {
        "message": "تم رفع وأرشفة الملف بنجاح",
        "file": file_out,
        "is_duplicate": False
    }

@router.get("", response_model=List[FileOut])
def list_files(
    category: Optional[str] = None,
    folder_id: Optional[int] = None,
    all_files: bool = Query(False, description="جلب كافة الملفات بغض النظر عن المجلد"),
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ArchivedFile).filter(ArchivedFile.is_deleted == False)

    # RBAC: Folder-based access control
    allowed_folders = get_user_allowed_folder_ids(current_user, db)
    if allowed_folders is not None:
        if not allowed_folders:
            return []
        if folder_id is not None:
            if folder_id not in allowed_folders:
                raise HTTPException(status_code=403, detail="ليس لديك صلاحية الوصول لهذا المجلد")
            query = query.filter(ArchivedFile.folder_id == folder_id)
        else:
            query = query.filter(ArchivedFile.folder_id.in_(allowed_folders))
    else:
        if not all_files and not search:
            if folder_id is not None:
                query = query.filter(ArchivedFile.folder_id == folder_id)
            else:
                query = query.filter(ArchivedFile.folder_id == None)
        elif folder_id is not None:
            query = query.filter(ArchivedFile.folder_id == folder_id)

    if category and category != "all":
        query = query.filter(ArchivedFile.file_category == category)

    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (ArchivedFile.original_name.ilike(search_pattern)) |
            (ArchivedFile.tags.ilike(search_pattern)) |
            (ArchivedFile.summary.ilike(search_pattern))
        )

    files = query.order_by(ArchivedFile.created_at.desc()).offset(skip).limit(limit).all()

    result = []
    for f in files:
        # Per-file visibility RBAC
        if current_user.role != UserRole.ADMIN.value and f.uploader_id != current_user.id:
            allowed_u = (f.allowed_user_ids or "*").strip()
            if allowed_u != "*":
                allowed_list = [x.strip() for x in allowed_u.split(",") if x.strip()]
                if str(current_user.id) not in allowed_list:
                    continue
        f_out = FileOut.model_validate(f)
        f_out.uploader_name = f.uploader.full_name or f.uploader.username if f.uploader else "غير معروف"
        result.append(f_out)
    return result

@router.put("/{file_id}/permissions")
def update_file_permissions(
    file_id: int,
    allowed_user_ids: str = Query("*", description="* للجميع أو أرقام المستخدمين مفصولة بفاصلة مثل 2,3"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")
    if current_user.role != UserRole.ADMIN.value and f.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="ليس لديك صلاحية تعديل صلاحيات هذا الملف")

    f.allowed_user_ids = allowed_user_ids.strip() or "*"
    db.commit()
    FirebaseService.sync_doc("files", f.id, {"allowed_user_ids": f.allowed_user_ids})
    return {"message": "تم تحديث صلاحيات مشاهدة الملف بنجاح", "allowed_user_ids": f.allowed_user_ids}

@router.post("/import-url", response_model=FileUploadResponse)
def import_file_from_url(
    request: Request,
    url: str = Form(...),
    folder_id: Optional[int] = Form(None),
    tags: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    import requests as req_lib
    import hashlib
    import mimetypes
    import uuid
    from urllib.parse import urlparse, unquote
    from app.core.config import settings

    if folder_id is not None:
        allowed = get_user_allowed_folder_ids(current_user, db)
        if allowed is not None and folder_id not in allowed:
            raise HTTPException(status_code=403, detail="ليس لديك صلاحية الرفع في هذا المجلد")

    try:
        resp = req_lib.get(url.strip(), timeout=30, stream=True, allow_redirects=True)
        resp.raise_for_status()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"تعذر تحميل الملف من الرابط: {str(e)}")

    content_type = (resp.headers.get("content-type") or "").split(";")[0].strip()
    cd = resp.headers.get("content-disposition", "")
    filename = None
    if "filename=" in cd:
        filename = cd.split("filename=")[-1].strip().strip('"').strip("'")
    if not filename:
        parsed_path = unquote(urlparse(resp.url).path)
        filename = Path(parsed_path).name or f"imported_{uuid.uuid4().hex[:8]}"

    if "." not in filename and content_type:
        ext = mimetypes.guess_extension(content_type)
        if ext:
            filename = f"{filename}{ext}"

    content_bytes = resp.content
    file_size = len(content_bytes)
    file_hash = hashlib.sha256(content_bytes).hexdigest()

    existing_file = db.query(ArchivedFile).filter(
        ArchivedFile.hash_sha256 == file_hash,
        ArchivedFile.is_deleted == False
    ).first()
    if existing_file:
        f_out = FileOut.model_validate(existing_file)
        f_out.uploader_name = existing_file.uploader.full_name or existing_file.uploader.username
        return {"message": "الملف موجود بالفعل ومؤرشف مسبقاً", "file": f_out, "is_duplicate": True}

    safe_stored_name = f"{uuid.uuid4().hex[:12]}_{filename}"
    saved_path = settings.STORAGE_DIR / safe_stored_name
    with open(saved_path, "wb") as out_f:
        out_f.write(content_bytes)

    mime = content_type or mimetypes.guess_type(filename)[0] or "application/octet-stream"
    detected_cat = StorageService.detect_category(filename, mime)
    extracted_text = ParserService.extract_text(saved_path, mime)

    db_file = ArchivedFile(
        filename=saved_path.name,
        original_name=filename,
        file_path=str(saved_path),
        file_size=file_size,
        mime_type=mime,
        file_category=detected_cat,
        hash_sha256=file_hash,
        folder_id=folder_id,
        extracted_text=extracted_text,
        tags=tags or "imported-url",
        uploader_id=current_user.id
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)

    try:
        if GDriveService.is_configured():
            upload_res = GDriveService.upload_file(saved_path, filename)
            if upload_res.get("success"):
                db_file.is_synced_gdrive = True
                db_file.gdrive_file_id = upload_res.get("file_id")
                db_file.gdrive_link = upload_res.get("web_view_link")
                db.commit()
                db.refresh(db_file)
    except Exception:
        pass

    AuditService.log(
        db=db,
        action="import_url",
        user=current_user,
        target_type="file",
        target_id=str(db_file.id),
        target_name=db_file.original_name,
        details={"source_url": url, "category": detected_cat, "file_size": file_size},
        request=request
    )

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

    f_out = FileOut.model_validate(db_file)
    f_out.uploader_name = current_user.full_name or current_user.username
    return {"message": "تم استيراد الملف وتصنيفه بنجاح", "file": f_out, "is_duplicate": False}

@router.put("/{file_id}/move")
def move_file(
    file_id: int,
    folder_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    f.folder_id = folder_id
    db.commit()
    return {"message": "تم نقل الملف بنجاح", "folder_id": folder_id}

@router.get("/{file_id}", response_model=FileOut)
def get_file_details(
    file_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    # RBAC Check
    if current_user.role == UserRole.UPLOADER.value and f.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="غير مصرح لك باستعراض هذا الملف")

    AuditService.log(
        db=db,
        action="view",
        user=current_user,
        target_type="file",
        target_id=str(f.id),
        target_name=f.original_name,
        request=request
    )

    f_out = FileOut.model_validate(f)
    f_out.uploader_name = f.uploader.full_name or f.uploader.username if f.uploader else "غير معروف"
    return f_out

@router.get("/{file_id}/download")
def download_file(
    file_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    if current_user.role == UserRole.UPLOADER.value and f.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="غير مصرح لك بتحميل هذا الملف")

    file_path = Path(f.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="الملف الفعلي غير متوفر على القرص")

    AuditService.log(
        db=db,
        action="download",
        user=current_user,
        target_type="file",
        target_id=str(f.id),
        target_name=f.original_name,
        request=request
    )

    return FileResponse(
        path=str(file_path),
        filename=f.original_name,
        media_type=f.mime_type or "application/octet-stream"
    )

@router.get("/{file_id}/view")
def view_file_inline(
    file_id: int,
    token: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """عرض الملف مباشرة داخل المتصفح (صور، PDF، فيديو، نصوص)"""
    from app.core.security import decode_access_token
    if not token:
        raise HTTPException(status_code=401, detail="مطلوب توكن المصادقة")
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise HTTPException(status_code=401, detail="جلسة غير صالحة")

    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    file_path = Path(f.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="الملف الفعلي غير متوفر")

    return FileResponse(
        path=str(file_path),
        media_type=f.mime_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{f.original_name}"'}
    )

@router.put("/{file_id}/rename")
def rename_file(
    file_id: int,
    new_name: str = Query(..., min_length=1, description="الاسم الجديد للملف"),
    request: Request = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    if current_user.role != UserRole.ADMIN.value and f.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="ليس لديك صلاحية إعادة تسمية هذا الملف")

    old_name = f.original_name
    f.original_name = new_name.strip()
    db.commit()
    db.refresh(f)
    FirebaseService.sync_doc("files", f.id, {"original_name": f.original_name})

    AuditService.log(
        db=db,
        action="rename",
        user=current_user,
        target_type="file",
        target_id=str(f.id),
        target_name=new_name,
        details={"old_name": old_name, "new_name": new_name},
        request=request
    )

    return {"message": "تمت إعادة تسمية الملف بنجاح", "file_id": f.id, "original_name": f.original_name}

@router.delete("/{file_id}")
def delete_file(
    file_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    if current_user.role != UserRole.ADMIN.value and f.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="ليس لديك صلاحية حذف هذا الملف")

    f.is_deleted = True
    db.commit()
    FirebaseService.delete_doc("files", f.id)

    AuditService.log(
        db=db,
        action="delete",
        user=current_user,
        target_type="file",
        target_id=str(f.id),
        target_name=f.original_name,
        request=request
    )

    return {"message": "تم حذف الملف من الأرشيف بنجاح"}

@router.post("/{file_id}/sync-gdrive")
def sync_file_to_gdrive(
    file_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(ArchivedFile).filter(ArchivedFile.id == file_id, ArchivedFile.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    if not GDriveService.is_configured():
        raise HTTPException(
            status_code=400,
            detail="جوجل درايف غير مربوط حالياً. يرجى تزويد ملف gdrive_credentials.json"
        )

    file_path = Path(f.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="الملف الفعلي غير متوفر على القرص")

    result = GDriveService.upload_file(file_path, f.original_name)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=f"فشل الرفع إلى جوجل درايف: {result.get('error')}")

    f.is_synced_gdrive = True
    f.gdrive_file_id = result.get("file_id")
    f.gdrive_link = result.get("web_view_link")
    db.commit()

    AuditService.log(
        db=db,
        action="gdrive_sync",
        user=current_user,
        target_type="file",
        target_id=str(f.id),
        target_name=f.original_name,
        details={"gdrive_file_id": f.gdrive_file_id, "link": f.gdrive_link},
        request=request
    )

    return {
        "message": "تمت المزامنة مع جوجل درايف بنجاح",
        "gdrive_link": f.gdrive_link
    }
