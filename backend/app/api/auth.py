from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import User, UserRole
from app.core.security import verify_password, get_password_hash, create_access_token
from app.schemas.user import UserCreate, UserOut, UserUpdate, LoginRequest, Token
from app.services.audit_service import AuditService
from app.api.deps import get_current_user, require_admin

router = APIRouter(prefix="/auth", tags=["المصادقة والمستخدمين"])

@router.post("/login", response_model=Token)
def login(login_data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == login_data.username).first()
    if not user or not verify_password(login_data.password, user.hashed_password):
        # Log failed login attempt
        AuditService.log(
            db=db,
            action="login_failed",
            username=login_data.username,
            target_type="user",
            target_name=login_data.username,
            details={"reason": "بيانات الدخول غير صحيحة"},
            request=request
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="اسم المستخدم أو كلمة المرور غير صحيحة",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="الحساب معطل حالياً")

    # Update last login
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    # Log successful login
    AuditService.log(
        db=db,
        action="login_success",
        user=user,
        target_type="user",
        target_id=str(user.id),
        target_name=user.username,
        details={"role": user.role},
        request=request
    )

    access_token = create_access_token(subject=user.username, role=user.role)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.get("/users", response_model=List[UserOut])
def list_users(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    users = db.query(User).offset(skip).limit(limit).all()
    return users

@router.post("/users", response_model=UserOut)
def create_user(
    user_in: UserCreate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    existing = db.query(User).filter(
        (User.username == user_in.username) | (User.email == user_in.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="اسم المستخدم أو البريد الإلكتروني مسجل مسبقاً")
    
    user = User(
        username=user_in.username,
        email=user_in.email,
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        role=user_in.role if user_in.role in [r.value for r in UserRole] else UserRole.UPLOADER.value,
        allowed_folder_ids=user_in.allowed_folder_ids if user_in.allowed_folder_ids is not None else "*",
        permissions=user_in.permissions if user_in.permissions is not None else "upload,download,rename",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    AuditService.log(
        db=db,
        action="user_created",
        user=admin,
        target_type="user",
        target_id=str(user.id),
        target_name=user.username,
        details={"created_role": user.role, "email": user.email, "allowed_folder_ids": user.allowed_folder_ids},
        request=request
    )

    return user

@router.put("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    if user_in.email:
        user.email = user_in.email
    if user_in.full_name is not None:
        user.full_name = user_in.full_name
    if user_in.role is not None and user_in.role in [r.value for r in UserRole]:
        user.role = user_in.role
    if user_in.allowed_folder_ids is not None:
        user.allowed_folder_ids = user_in.allowed_folder_ids
    if user_in.permissions is not None:
        user.permissions = user_in.permissions
    if user_in.is_active is not None:
        user.is_active = user_in.is_active
    if user_in.password:
        user.hashed_password = get_password_hash(user_in.password)

    db.commit()
    db.refresh(user)

    AuditService.log(
        db=db,
        action="user_updated",
        user=admin,
        target_type="user",
        target_id=str(user.id),
        target_name=user.username,
        details={"updated_fields": user_in.model_dump(exclude_unset=True, exclude={"password"})},
        request=request
    )

    return user

@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    if admin.id == user_id:
        raise HTTPException(status_code=400, detail="لا يمكنك حذف حسابك الشخصي الحالي")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    username = user.username
    db.delete(user)
    db.commit()

    AuditService.log(
        db=db,
        action="user_deleted",
        user=admin,
        target_type="user",
        target_id=str(user_id),
        target_name=username,
        details={"deleted_user": username},
        request=request
    )
    return {"message": f"تم حذف المستخدم {username} بنجاح"}
