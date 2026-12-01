import json
from typing import Optional, Any
from sqlalchemy.orm import Session
from fastapi import Request
from app.database.models import AuditLog, User
from app.services.firebase_service import FirebaseService

class AuditService:
    @staticmethod
    def log(
        db: Session,
        action: str,
        user: Optional[User] = None,
        username: Optional[str] = None,
        target_type: Optional[str] = None,
        target_id: Optional[str] = None,
        target_name: Optional[str] = None,
        details: Optional[dict | Any] = None,
        request: Optional[Request] = None
    ) -> AuditLog:
        user_id = user.id if user else None
        uname = user.username if user else (username or "system")
        
        ip_address = None
        user_agent = None
        if request:
            client = request.client
            ip_address = client.host if client else None
            user_agent = request.headers.get("user-agent")

        details_str = json.dumps(details, ensure_ascii=False) if details else None

        entry = AuditLog(
            user_id=user_id,
            username=uname,
            action=action,
            target_type=target_type,
            target_id=str(target_id) if target_id is not None else None,
            target_name=target_name,
            details_json=details_str,
            ip_address=ip_address,
            user_agent=user_agent
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        FirebaseService.sync_doc("audit_logs", entry.id, {
            "id": entry.id,
            "user_id": entry.user_id,
            "username": entry.username,
            "action": entry.action,
            "target_type": entry.target_type,
            "target_id": entry.target_id,
            "target_name": entry.target_name,
            "details_json": entry.details_json,
            "timestamp": entry.timestamp.isoformat() if entry.timestamp else None
        })
        return entry
