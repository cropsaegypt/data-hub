from typing import Optional
from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import User, UserRole
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.ai_service import AIService
from app.services.audit_service import AuditService
from app.api.deps import get_current_user, require_admin
from app.core.config import settings

router = APIRouter(prefix="/chat", tags=["المساعد الذكي Gemini"])

@router.post("", response_model=ChatResponse)
@router.post("/query", response_model=ChatResponse)
def chat_with_archive(
    chat_req: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = AIService.ask_ai(
        db=db,
        question=chat_req.message,
        current_user=current_user,
        chat_history=[{"role": m.role, "content": m.content} for m in (chat_req.history or [])],
        include_audit_logs=chat_req.include_audit_logs,
        target_category=chat_req.target_category
    )

    # Log AI query
    AuditService.log(
        db=db,
        action="ai_query",
        user=current_user,
        target_type="ai",
        target_name="Gemini Chat",
        details={"question": chat_req.message[:150], "sources_count": len(result.get("sources", []))},
        request=request
    )

    return result

@router.get("/status")
def get_ai_status(current_user: User = Depends(get_current_user)):
    return {
        "is_configured": AIService.is_configured(),
        "model": settings.GEMINI_MODEL,
        "embedding_model": settings.EMBEDDING_MODEL
    }

@router.post("/config")
def update_gemini_config(
    payload: dict,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    key = payload.get("api_key")
    if not key or len(key.strip()) < 10:
        raise HTTPException(status_code=400, detail="مفتاح API غير صالح")
    
    AIService.set_api_key(key)
    return {"message": "تم تحديث مفتاح Gemini API بنجاح وحفظه في النظام"}
