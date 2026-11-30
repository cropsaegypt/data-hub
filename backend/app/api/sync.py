import os
import io
import zipfile
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File, Form, Query, Request
from fastapi.responses import FileResponse, PlainTextResponse
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.database.models import ArchivedFile, FileCategory, Folder, User, UserRole
from app.core.config import settings
from app.services.audit_service import AuditService
from app.services.gdrive_service import GDriveService
from app.core.security import decode_access_token

router = APIRouter(prefix="/sync", tags=["المزامنة السحابية والمشاريع الخارجية"])

def authenticate_sync_request(
    authorization: Optional[str] = Header(None),
    x_api_key: Optional[str] = Header(None),
    db: Session = Depends(get_db)
) -> User:
    # 1. Check API Key header
    token = None
    if x_api_key:
        token = x_api_key
    elif authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]

    if not token:
        # Fallback: check master secret key as API key
        raise HTTPException(status_code=401, detail="مطلوب رمز المصادقة (Bearer Token أو X-API-Key)")

    if token == settings.SECRET_KEY:
        # Master system API key grants admin access
        admin_user = db.query(User).filter(User.role == UserRole.ADMIN.value).first()
        if admin_user:
            return admin_user

    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="رمز المصادقة غير صالح أو منتهي الصلاحية")

    username = payload.get("sub")
    user = db.query(User).filter(User.username == username).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="المستخدم غير نشط أو غير موجود")

    return user

@router.post("/agent-backup")
async def receive_remote_backup(
    request: Request,
    file: UploadFile = File(...),
    project_name: str = Form(...),
    department: Optional[str] = Form("Antigravity AI Workspaces"),
    backup_type: Optional[str] = Form("full_project"), # full_project or database_only
    sync_to_gdrive: bool = Form(True),
    current_user: User = Depends(authenticate_sync_request),
    db: Session = Depends(get_db)
):
    """
    نقطة النهاية العالمية لاستقبال النسخ الاحتياطية المضغوطة من أي مشروع خارجي
    (Universal Remote Ingestion Webhook)
    """
    timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
    clean_proj = "".join(c for c in project_name if c.isalnum() or c in ('-', '_')).strip() or "remote_project"
    
    cat = FileCategory.DATABASE_DUMP.value if backup_type == "database_only" else FileCategory.ANTIGRAVITY_PROJECT.value
    stored_filename = f"remote_{clean_proj}_{backup_type}_{timestamp_str}.zip"
    dest_path = settings.BACKUP_DIR / stored_filename

    # Save uploaded file and compute hash
    sha256 = hashlib.sha256()
    file_size = 0
    with open(dest_path, "wb") as f_out:
        while chunk := await file.read(64 * 1024):
            f_out.write(chunk)
            sha256.update(chunk)
            file_size += len(chunk)

    file_hash = sha256.hexdigest()

    # Find or associate folder
    folder = db.query(Folder).filter(
        Folder.name.ilike(f"%{department}%"),
        Folder.is_deleted == False
    ).first()
    folder_id = folder.id if folder else None

    # Text metadata
    extracted_text = (
        f"مزامنة سحابية عن بُعد لمشروع: {project_name}\n"
        f"النوع: {backup_type}\n"
        f"القسم: {department}\n"
        f"الحجم: {file_size / (1024*1024):.2f} MB\n"
        f"التاريخ: {timestamp_str}\n"
        f"المُرسل: {current_user.username}\n"
    )

    archived = ArchivedFile(
        filename=stored_filename,
        original_name=file.filename or stored_filename,
        file_path=str(dest_path),
        file_size=file_size,
        mime_type="application/zip",
        file_category=cat,
        folder_id=folder_id,
        hash_sha256=file_hash,
        extracted_text=extracted_text,
        summary=f"نسخة احتياطية تلقائية واردة من عميل المزامنة لمشروع {project_name}",
        tags=f"remote_sync, {project_name}, {backup_type}, automated",
        uploader_id=current_user.id,
        is_synced_gdrive=False
    )
    db.add(archived)
    db.commit()
    db.refresh(archived)

    # Optional Google Drive sync
    gdrive_link = None
    if sync_to_gdrive and GDriveService.is_configured():
        folder_target = f"{settings.GDRIVE_BACKUP_FOLDER_NAME}/Remote_Agents/{clean_proj}"
        res = GDriveService.upload_file(
            local_path=dest_path,
            original_filename=stored_filename,
            folder_name=folder_target
        )
        if res.get("success"):
            archived.is_synced_gdrive = True
            archived.gdrive_file_id = res.get("file_id")
            archived.gdrive_link = res.get("web_view_link")
            gdrive_link = archived.gdrive_link
            db.commit()

    # Log audit event
    AuditService.log(
        db=db,
        action="remote_sync_received",
        user=current_user,
        target_type="sync_backup",
        target_id=str(archived.id),
        target_name=project_name,
        details={
            "backup_type": backup_type,
            "project_name": project_name,
            "file_size": file_size,
            "gdrive_synced": archived.is_synced_gdrive
        },
        request=request
    )

    return {
        "success": True,
        "message": f"تم استلام وأرشفة بيانات المشروع '{project_name}' بنجاح",
        "archive_id": archived.id,
        "filename": stored_filename,
        "size_bytes": file_size,
        "gdrive_synced": archived.is_synced_gdrive,
        "gdrive_link": gdrive_link
    }

@router.get("/client-script")
def download_client_script():
    """تحميل سكريبت المزامنة المستقل cropsa_backup_client.py لربطه بأي مشروع آخر"""
    script_path = Path("d:/antigravity/Documation/cropsa_backup_client.py")
    if not script_path.exists():
        # Fallback to local
        script_path = Path("cropsa_backup_client.py")
    if not script_path.exists():
        raise HTTPException(status_code=404, detail="ملف سكريبت العميل غير متوفر")
    
    return FileResponse(
        path=str(script_path),
        filename="cropsa_backup_client.py",
        media_type="text/x-python"
    )

@router.get("/quick-setup")
def get_quick_setup_snippet(request: Request):
    base_url = str(request.base_url).rstrip("/")
    return {
        "base_url": base_url,
        "endpoints": {
            "remote_sync": f"{base_url}/api/v1/sync/agent-backup",
            "download_script": f"{base_url}/api/v1/sync/client-script"
        },
        "python_usage": f"python cropsa_backup_client.py --server {base_url} --token <YOUR_TOKEN> --project my_project --db-only",
        "curl_usage": f"curl -X POST {base_url}/api/v1/sync/agent-backup -H 'Authorization: Bearer <TOKEN>' -F 'project_name=MyProject' -F 'file=@backup.zip'"
    }
