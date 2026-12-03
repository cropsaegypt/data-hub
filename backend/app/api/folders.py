from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database.session import get_db
from app.database.models import Folder, ArchivedFile, User, UserRole
from app.schemas.folder import FolderCreate, FolderOut, FolderUpdate
from app.services.audit_service import AuditService
from app.api.deps import get_current_user, require_uploader_or_admin, get_user_allowed_folder_ids

router = APIRouter(prefix="/folders", tags=["المجلدات والأقسام"])

@router.get("", response_model=List[FolderOut])
def list_folders(
    parent_id: Optional[int] = Query(None, description="رقم المجلد الأب (أو اتركه فارغاً للمجلدات الرئيسية)"),
    department: Optional[str] = None,
    all_flat: bool = Query(False, description="جلب كافة المجلدات كشجرة مسطحة للاختيار"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Folder).filter(Folder.is_deleted == False)

    # Keep normal folders strictly for user/business folders (Antigravity lives under Databases & Backups tab)
    if not department or "antigravity" not in department.lower():
        query = query.filter(~Folder.name.ilike('%Antigravity%'), (Folder.department == None) | (~Folder.department.ilike('%Antigravity%')))

    allowed_ids = get_user_allowed_folder_ids(current_user, db)
    if allowed_ids is not None:
        if not allowed_ids:
            return []
        query = query.filter(Folder.id.in_(allowed_ids))

    if not all_flat:
        if parent_id is not None:
            query = query.filter(Folder.parent_id == parent_id)
        else:
            if allowed_ids is None:
                query = query.filter(Folder.parent_id == None)
            else:
                # If restricted, show either folders without parent or whose parent is not accessible
                query = query.filter((Folder.parent_id == None) | (~Folder.parent_id.in_(allowed_ids)))

    if department:
        query = query.filter(Folder.department == department)

    folders = query.order_by(Folder.name.asc()).all()

    result = []
    for f in folders:
        files_cnt = db.query(func.count(ArchivedFile.id)).filter(
            ArchivedFile.folder_id == f.id,
            ArchivedFile.is_deleted == False
        ).scalar() or 0

        sub_cnt = db.query(func.count(Folder.id)).filter(
            Folder.parent_id == f.id,
            Folder.is_deleted == False
        ).scalar() or 0

        f_out = FolderOut.model_validate(f)
        f_out.files_count = files_cnt
        f_out.subfolders_count = sub_cnt
        result.append(f_out)

    return result

@router.post("", response_model=FolderOut)
def create_folder(
    folder_in: FolderCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    # Check parent if specified
    if folder_in.parent_id is not None:
        parent = db.query(Folder).filter(Folder.id == folder_in.parent_id, Folder.is_deleted == False).first()
        if not parent:
            raise HTTPException(status_code=404, detail="المجلد الأب غير موجود")

    new_folder = Folder(
        name=folder_in.name,
        department=folder_in.department,
        color=folder_in.color or "blue",
        parent_id=folder_in.parent_id,
        creator_id=current_user.id
    )
    db.add(new_folder)
    db.commit()
    db.refresh(new_folder)

    AuditService.log(
        db=db,
        action="folder_create",
        user=current_user,
        target_type="folder",
        target_id=str(new_folder.id),
        target_name=new_folder.name,
        details={"department": new_folder.department, "parent_id": new_folder.parent_id},
        request=request
    )

    f_out = FolderOut.model_validate(new_folder)
    f_out.files_count = 0
    f_out.subfolders_count = 0
    return f_out

@router.get("/{folder_id}/breadcrumbs")
def get_breadcrumbs(
    folder_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    crumbs = []
    curr_id = folder_id

    while curr_id is not None:
        f = db.query(Folder).filter(Folder.id == curr_id, Folder.is_deleted == False).first()
        if not f:
            break
        crumbs.append({"id": f.id, "name": f.name, "color": f.color})
        curr_id = f.parent_id

    crumbs.reverse()
    return crumbs

@router.delete("/{folder_id}")
def delete_folder(
    folder_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_uploader_or_admin)
):
    f = db.query(Folder).filter(Folder.id == folder_id, Folder.is_deleted == False).first()
    if not f:
        raise HTTPException(status_code=404, detail="المجلد غير موجود")

    f.is_deleted = True
    db.commit()

    AuditService.log(
        db=db,
        action="folder_delete",
        user=current_user,
        target_type="folder",
        target_id=str(f.id),
        target_name=f.name,
        request=request
    )

    return {"message": "تم حذف المجلد بنجاح"}
