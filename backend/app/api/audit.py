from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database.session import get_db
from app.database.models import AuditLog, User, UserRole
from app.schemas.audit import AuditLogOut
from app.api.deps import get_current_user

router = APIRouter(prefix="/audit", tags=["سجلات التدقيق والأنشطة"])

@router.get("/logs", response_model=List[AuditLogOut])
def get_audit_logs(
    action: Optional[str] = None,
    username: Optional[str] = None,
    target_type: Optional[str] = None,
    days: int = Query(30, ge=1, le=365),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(AuditLog)
    
    # RBAC: Non-admin users only see their own actions
    if current_user.role != UserRole.ADMIN.value:
        query = query.filter(AuditLog.username == current_user.username)
    elif username:
        query = query.filter(AuditLog.username.ilike(f"%{username}%"))

    if action:
        query = query.filter(AuditLog.action == action)
    if target_type:
        query = query.filter(AuditLog.target_type == target_type)

    since = datetime.now(timezone.utc) - timedelta(days=days)
    query = query.filter(AuditLog.timestamp >= since)
    
    logs = query.order_by(AuditLog.timestamp.desc()).offset(skip).limit(limit).all()
    return logs

@router.get("/stats")
def get_audit_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(AuditLog)
    if current_user.role != UserRole.ADMIN.value:
        query = query.filter(AuditLog.username == current_user.username)
    
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    
    total_logs = query.count()
    today_logs = query.filter(AuditLog.timestamp >= today_start).count()
    
    # Action counts
    actions_breakdown = (
        db.query(AuditLog.action, func.count(AuditLog.id))
        .filter(AuditLog.username == current_user.username if current_user.role != UserRole.ADMIN.value else True)
        .group_by(AuditLog.action)
        .all()
    )

    return {
        "total_events": total_logs,
        "today_events": today_logs,
        "actions": {act: count for act, count in actions_breakdown}
    }

@router.get("/dashboard-summary")
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from app.database.models import ArchivedFile, BackupJob, Folder
    from app.services.gdrive_service import GDriveService
    from app.services.firebase_service import FirebaseService

    total_files = db.query(ArchivedFile).filter(ArchivedFile.is_deleted == False).count()
    total_size = db.query(func.sum(ArchivedFile.file_size)).filter(ArchivedFile.is_deleted == False).scalar() or 0
    total_backups = db.query(BackupJob).count()
    total_users = db.query(User).filter(User.is_active == True).count()
    total_folders = db.query(Folder).filter(Folder.is_deleted == False).count()

    # Category breakdown
    cat_counts = (
        db.query(ArchivedFile.file_category, func.count(ArchivedFile.id), func.sum(ArchivedFile.file_size))
        .filter(ArchivedFile.is_deleted == False)
        .group_by(ArchivedFile.file_category)
        .all()
    )
    categories = [
        {"category": cat or "other", "count": count, "size": size or 0}
        for cat, count, size in cat_counts
    ]

    # Google Drive synced count
    gdrive_synced_count = db.query(ArchivedFile).filter(
        ArchivedFile.is_deleted == False,
        ArchivedFile.is_synced_gdrive == True
    ).count()

    # Recent 10 audit logs
    recent_logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .limit(10)
        .all()
    )

    gdrive_status = GDriveService.get_status()

    return {
        "metrics": {
            "total_files": total_files,
            "total_size_bytes": total_size,
            "total_size_formatted": f"{total_size / (1024*1024):.2f} MB" if total_size < 1024*1024*1024 else f"{total_size / (1024*1024*1024):.2f} GB",
            "total_backups": total_backups,
            "total_users": total_users,
            "total_folders": total_folders,
            "gdrive_synced_count": gdrive_synced_count,
            "gdrive_sync_percent": round((gdrive_synced_count / total_files * 100), 1) if total_files > 0 else 100
        },
        "categories": categories,
        "gdrive_status": gdrive_status,
        "firebase_connected": FirebaseService.is_connected(),
        "recent_activity": [
            {
                "id": log.id,
                "action": log.action,
                "username": log.username,
                "target_name": log.target_name,
                "target_type": log.target_type,
                "timestamp": log.timestamp.isoformat() if log.timestamp else None
            }
            for log in recent_logs
        ]
    }
