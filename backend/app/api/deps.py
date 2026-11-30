from datetime import datetime, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import User, UserRole
from app.core.security import decode_access_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="تعذر التحقق من صحة بيانات الدخول",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception
    username: str = payload.get("sub")
    if username is None:
        raise credentials_exception
    
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=400, detail="الحساب معطل حالياً")
    
    # Update last active timestamp
    try:
        user.last_active_at = datetime.now(timezone.utc)
        db.commit()
    except Exception:
        db.rollback()

    return user

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="غير مصرح لك بتنفيذ هذه العملية، هذه الصلاحية للمسؤولين فقط"
        )
    return current_user

def require_uploader_or_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in [UserRole.ADMIN.value, UserRole.UPLOADER.value]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ليس لديك صلاحية رفع أو تعديل الملفات"
        )
    return current_user

def get_user_allowed_folder_ids(user: User, db: Session):
    """
    Returns None if the user has unrestricted access (Admin or allowed_folder_ids == '*').
    Returns set of allowed folder IDs (including all child subfolders) if restricted.
    """
    if user.role == UserRole.ADMIN.value:
        return None
    raw = getattr(user, "allowed_folder_ids", "*")
    if not raw or raw.strip() == "*":
        return None
    try:
        explicit_ids = {int(x.strip()) for x in raw.split(",") if x.strip().isdigit()}
    except Exception:
        return None

    if not explicit_ids:
        return set()

    # Expand to all descendant subfolders
    from app.database.models import Folder
    all_folders = db.query(Folder.id, Folder.parent_id).filter(Folder.is_deleted == False).all()
    parent_map = {}
    for fid, pid in all_folders:
        parent_map.setdefault(pid, []).append(fid)

    expanded = set(explicit_ids)
    queue = list(explicit_ids)
    while queue:
        curr = queue.pop(0)
        children = parent_map.get(curr, [])
        for ch in children:
            if ch not in expanded:
                expanded.add(ch)
                queue.append(ch)
    return expanded
