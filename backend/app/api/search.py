from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import User, UserRole, ArchivedFile
from app.schemas.file import FileOut
from app.services.ai_service import AIService
from app.services.audit_service import AuditService
from app.api.deps import get_current_user

router = APIRouter(prefix="/search", tags=["محرك البحث الذكي"])

@router.get("/semantic")
def semantic_search(
    q: str = Query(..., min_length=2, description="عبارة أو فكرة البحث"),
    category: Optional[str] = None,
    limit: int = Query(10, ge=1, le=50),
    request: Request = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    results = AIService.search_similar_chunks(
        db=db,
        query=q,
        current_user=current_user,
        top_k=limit,
        target_category=category
    )

    # Log search in audit log
    AuditService.log(
        db=db,
        action="search_semantic",
        user=current_user,
        target_type="search",
        target_name=q,
        details={"results_count": len(results), "category": category},
        request=request
    )

    return {
        "query": q,
        "count": len(results),
        "results": results
    }

@router.get("/quick")
def quick_search(
    q: str = Query(..., min_length=1),
    category: Optional[str] = None,
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ArchivedFile).filter(ArchivedFile.is_deleted == False)

    if current_user.role == UserRole.UPLOADER.value:
        query = query.filter(ArchivedFile.uploader_id == current_user.id)

    if category and category != "all":
        query = query.filter(ArchivedFile.file_category == category)

    pattern = f"%{q}%"
    files = query.filter(
        (ArchivedFile.original_name.ilike(pattern)) |
        (ArchivedFile.extracted_text.ilike(pattern)) |
        (ArchivedFile.tags.ilike(pattern)) |
        (ArchivedFile.summary.ilike(pattern))
    ).order_by(ArchivedFile.created_at.desc()).limit(limit).all()

    result = []
    for f in files:
        f_out = FileOut.model_validate(f)
        f_out.uploader_name = f.uploader.full_name or f.uploader.username if f.uploader else "غير معروف"
        result.append(f_out)

    return {
        "query": q,
        "count": len(result),
        "files": result
    }
