import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.session import engine, Base, SessionLocal
from app.database.models import User, UserRole, Folder
from app.core.security import get_password_hash
from app.api import auth, files, search, chat, audit, backup, folders, sync, share

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("DocuMind")

def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Check if admin user exists
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                email="admin@documind.local",
                full_name="مسؤول النظام",
                hashed_password=get_password_hash("admin123"),
                role=UserRole.ADMIN.value,
                is_active=True
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
            logger.info("Created default admin user: admin / admin123")

        # Check if demo uploader exists
        uploader = db.query(User).filter(User.username == "uploader").first()
        if not uploader:
            uploader_user = User(
                username="uploader",
                email="uploader@documind.local",
                full_name="مدخل بيانات / موظف الأرشيف",
                hashed_password=get_password_hash("uploader123"),
                role=UserRole.UPLOADER.value,
                is_active=True
            )
            db.add(uploader_user)
            logger.info("Created default demo uploader user: uploader / uploader123")

        # Seed default Cropsa Data Center department folders
        ops_folder = db.query(Folder).filter(Folder.name.ilike("%Cropsa Operations%")).first()
        if not ops_folder and admin:
            # 1. Operations
            f_ops = Folder(name="Cropsa Operations (العمليات واللوجستيات)", department="Operations", color="emerald", creator_id=admin.id)
            db.add(f_ops)
            db.commit()
            db.refresh(f_ops)
            db.add(Folder(name="تقارير التشغيل واللوجستيات", department="Operations", color="emerald", parent_id=f_ops.id, creator_id=admin.id))
            db.add(Folder(name="عقود الموردين والمزارعين", department="Operations", color="emerald", parent_id=f_ops.id, creator_id=admin.id))

            # 2. Marketing & Media
            f_mkt = Folder(name="Cropsa Marketing & Media (التسويق والوسائط)", department="Marketing", color="purple", creator_id=admin.id)
            db.add(f_mkt)
            db.commit()
            db.refresh(f_mkt)
            db.add(Folder(name="صور وتصاميم الحملات الإعلانية", department="Marketing", color="rose", parent_id=f_mkt.id, creator_id=admin.id))
            db.add(Folder(name="فيديوهات المنتجات والتغطيات", department="Marketing", color="purple", parent_id=f_mkt.id, creator_id=admin.id))

            # 3. Catalog
            f_cat = Folder(name="Cropsa Agricultural Catalog (كتالوج المحاصيل)", department="Catalog", color="amber", creator_id=admin.id)
            db.add(f_cat)
            db.commit()
            db.refresh(f_cat)
            db.add(Folder(name="مواصفات وتصنيفات المحاصيل", department="Catalog", color="amber", parent_id=f_cat.id, creator_id=admin.id))
            db.add(Folder(name="مطبوعات ووسائط الكتالوج", department="Catalog", color="amber", parent_id=f_cat.id, creator_id=admin.id))

            # 4. ERP System
            f_erp = Folder(name="Cropsa ERP System (إدارة الموارد)", department="ERP", color="indigo", creator_id=admin.id)
            db.add(f_erp)
            db.commit()
            db.refresh(f_erp)
            db.add(Folder(name="سجلات حركة المخازن والمالية", department="ERP", color="indigo", parent_id=f_erp.id, creator_id=admin.id))

            # 5. Reports & Growth
            f_rep = Folder(name="Cropsa Reports & Growth (التقارير والنمو)", department="Reporting", color="emerald", creator_id=admin.id)
            db.add(f_rep)
            db.commit()
            db.refresh(f_rep)
            db.add(Folder(name="مؤشرات النمو وخطط التوسع (Growth Plan)", department="Reporting", color="emerald", parent_id=f_rep.id, creator_id=admin.id))
            db.add(Folder(name="مستندات تقييم الأثر (WE4F)", department="Reporting", color="emerald", parent_id=f_rep.id, creator_id=admin.id))

            # 6. Antigravity Workspaces
            f_agy = Folder(name="Antigravity AI Workspaces (مشاريع التطوير)", department="Antigravity", color="blue", creator_id=admin.id)
            db.add(f_agy)
            db.commit()
            db.refresh(f_agy)
            db.add(Folder(name="لقطات النسخ الاحتياطي السحابي (Google Drive)", department="Antigravity", color="blue", parent_id=f_agy.id, creator_id=admin.id))

            db.commit()
            logger.info("Cropsa Data Center official department folders seeded successfully.")

        db.commit()

        # Hydrate extra folders/files from Firebase Firestore on Serverless cold start
        try:
            from app.services.firebase_service import FirebaseService
            from app.database.models import ArchivedFile
            fs_db = FirebaseService.get_db()
            if fs_db is not None:
                for doc in fs_db.collection("folders").stream():
                    d = doc.to_dict() or {}
                    fid = d.get("id")
                    if fid and not db.query(Folder).filter(Folder.id == fid).first() and not d.get("is_deleted"):
                        db.add(Folder(
                            id=fid,
                            name=d.get("name", "Folder"),
                            department=d.get("department"),
                            color=d.get("color", "emerald"),
                            parent_id=d.get("parent_id"),
                            creator_id=admin.id if admin else 1,
                            is_deleted=False,
                        ))
                db.commit()
                for doc in fs_db.collection("files").stream():
                    d = doc.to_dict() or {}
                    fid = d.get("id")
                    if fid and not db.query(ArchivedFile).filter(ArchivedFile.id == fid).first():
                        db.add(ArchivedFile(
                            id=fid,
                            filename=d.get("original_name", "file"),
                            original_name=d.get("original_name", "file"),
                            file_path=f"/tmp/storage/uploads/{d.get('original_name', 'file')}",
                            file_size=d.get("file_size", 0),
                            file_category=d.get("file_category", "other"),
                            hash_sha256=f"fs_{fid}",
                            folder_id=d.get("folder_id"),
                            uploader_id=admin.id if admin else 1,
                            is_synced_gdrive=bool(d.get("is_synced_gdrive")),
                            gdrive_file_id=d.get("gdrive_file_id"),
                            gdrive_link=d.get("gdrive_link"),
                        ))
                db.commit()
        except Exception as fe:
            logger.warning(f"Firestore hydration skipped: {fe}")
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Initializing DocuMind Archive System...")
    init_db()
    yield
    # Shutdown
    logger.info("DocuMind Archive System shutting down...")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="نظام ذكي وشامل لأرشفة الأنظمة والمواقع والملفات ومشاريع Antigravity مع Gemini RAG ومزامنة Google Drive",
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(files.router, prefix=settings.API_V1_STR)
app.include_router(search.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)
app.include_router(audit.router, prefix=settings.API_V1_STR)
app.include_router(backup.router, prefix=settings.API_V1_STR)
app.include_router(folders.router, prefix=settings.API_V1_STR)
app.include_router(sync.router, prefix=settings.API_V1_STR)
app.include_router(share.router, prefix=settings.API_V1_STR)

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "app": settings.PROJECT_NAME,
        "version": settings.PROJECT_VERSION
    }
