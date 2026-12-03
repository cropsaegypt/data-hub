from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import User, BackupJob
from app.schemas.backup import BackupJobOut, BackupTriggerRequest
from app.services.backup_service import BackupService
from app.services.gdrive_service import GDriveService
from app.api.deps import get_current_user, require_admin
from app.core.config import settings
from pathlib import Path

router = APIRouter(prefix="/backup", tags=["النسخ الاحتياطي ومشاريع Antigravity"])

@router.get("/antigravity-folders")
def list_antigravity_classified_folders(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """جلب مجلدات وملفات Antigravity المصنفة لصفحة قواعد البيانات والنسخ فقط"""
    from app.database.models import Folder, ArchivedFile
    from sqlalchemy import func

    folders = db.query(Folder).filter(
        Folder.is_deleted == False,
        Folder.department == "Antigravity"
    ).order_by(Folder.id.asc()).all()

    result = []
    for f in folders:
        files = db.query(ArchivedFile).filter(
            ArchivedFile.folder_id == f.id,
            ArchivedFile.is_deleted == False
        ).order_by(ArchivedFile.created_at.desc()).all()
        if f.parent_id is None and len(files) == 0:
            continue
        result.append({
            "id": f.id,
            "name": f.name,
            "files_count": len(files),
            "files": [
                {
                    "id": x.id,
                    "original_name": x.original_name,
                    "file_size": x.file_size,
                    "file_category": x.file_category,
                    "mime_type": x.mime_type,
                    "is_synced_gdrive": x.is_synced_gdrive,
                    "gdrive_link": x.gdrive_link,
                    "created_at": x.created_at.isoformat() if x.created_at else None
                }
                for x in files
            ]
        })
    return {"folders": result}

@router.get("/projects")
def list_projects(current_user: User = Depends(get_current_user)):
    projects = BackupService.list_antigravity_projects()
    return {
        "source_dir": str(settings.ANTIGRAVITY_PROJECTS_DIR),
        "total_projects": len(projects),
        "projects": projects
    }

@router.post("/run")
def trigger_backup(
    trigger_req: BackupTriggerRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    if trigger_req.project_name:
        result = BackupService.create_project_backup(
            db=db,
            project_name=trigger_req.project_name,
            user=admin,
            sync_to_gdrive=trigger_req.sync_to_gdrive
        )
        if not result.get("success"):
            raise HTTPException(status_code=400, detail=result.get("error"))
        return result
    else:
        # Backup all discovered projects
        projects = BackupService.list_antigravity_projects()
        results = []
        for p in projects:
            res = BackupService.create_project_backup(
                db=db,
                project_name=p["name"],
                user=admin,
                sync_to_gdrive=trigger_req.sync_to_gdrive
            )
            results.append(res)
        return {
            "message": f"تم تشغيل النسخ الاحتياطي لـ {len(results)} مشاريع",
            "results": results
        }

@router.post("/databases")
def trigger_database_backup(
    trigger_req: BackupTriggerRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    """
    النسخ الاحتياطي لقواعد البيانات فقط (.db, .sqlite, .sql)
    لمشروع محدد أو لجميع مشاريع Antigravity
    """
    if trigger_req.project_name:
        result = BackupService.backup_project_databases(
            db=db,
            project_name=trigger_req.project_name,
            user=admin,
            sync_to_gdrive=trigger_req.sync_to_gdrive
        )
        if not result.get("success"):
            raise HTTPException(status_code=400, detail=result.get("error"))
        return result
    else:
        projects = BackupService.list_antigravity_projects()
        results = []
        for p in projects:
            res = BackupService.backup_project_databases(
                db=db,
                project_name=p["name"],
                user=admin,
                sync_to_gdrive=trigger_req.sync_to_gdrive
            )
            if res.get("success"):
                results.append(res)
        return {
            "message": f"تم النسخ الاحتياطي لقواعد البيانات في {len(results)} مشاريع بنجاح",
            "results": results
        }

@router.get("/jobs", response_model=List[BackupJobOut])
def list_backup_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    jobs = db.query(BackupJob).order_by(BackupJob.created_at.desc()).offset(skip).limit(limit).all()
    return jobs

@router.get("/gdrive-status")
def get_gdrive_status(current_user: User = Depends(get_current_user)):
    return GDriveService.get_status()

@router.post("/gdrive-credentials")
async def upload_gdrive_credentials(
    file: UploadFile = File(...),
    admin: User = Depends(require_admin)
):
    dest = Path(settings.GDRIVE_CREDENTIALS_FILE)
    content = await file.read()
    with open(dest, "wb") as f:
        f.write(content)
    
    # Re-check service
    GDriveService._service = None
    configured = GDriveService.is_configured()
    return {
        "message": "تم حفظ ملف بيانات اعتماد Google Drive بنجاح",
        "is_connected": configured
    }

@router.post("/gdrive-sync-all")
def sync_all_to_gdrive(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    from app.database.models import ArchivedFile
    files = db.query(ArchivedFile).filter(ArchivedFile.is_deleted == False, ArchivedFile.is_synced_gdrive == False).all()
    synced_count = 0
    for f in files:
        if Path(f.file_path).exists():
            folder_name = f"{settings.GDRIVE_BACKUP_FOLDER_NAME}/{f.folder.name if f.folder else 'General'}"
            res = GDriveService.upload_file(f.file_path, f.original_name, folder_name)
            if res.get("success"):
                f.is_synced_gdrive = True
                f.gdrive_file_id = res.get("file_id")
                f.gdrive_link = res.get("web_view_link")
                synced_count += 1
    db.commit()
    return {
        "message": f"تمت مزامنة {synced_count} ملفات بنجاح إلى قبو Google Drive",
        "synced_count": synced_count
    }
