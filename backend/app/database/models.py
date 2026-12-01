from datetime import datetime, timezone
import enum
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text, Float, BigInteger, Enum
from sqlalchemy.orm import relationship
from app.database.session import Base

def utcnow():
    return datetime.now(timezone.utc)

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    UPLOADER = "uploader"
    VIEWER = "viewer"

class FileCategory(str, enum.Enum):
    SYSTEM_BACKUP = "system_backup"
    WEBSITE_BACKUP = "website_backup"
    ANTIGRAVITY_PROJECT = "antigravity_project"
    DATABASE_DUMP = "database_dump"
    DOCUMENT = "document"
    MEDIA = "media"
    OTHER = "other"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default=UserRole.UPLOADER.value, nullable=False)
    allowed_folder_ids = Column(String(500), default="*") # "*" for all, or comma-separated "1,2,5"
    permissions = Column(String(500), default="upload,download,rename") # e.g. upload,download,rename,delete,ai_search
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)
    last_login_at = Column(DateTime, nullable=True)
    last_active_at = Column(DateTime, default=utcnow)

    files = relationship("ArchivedFile", back_populates="uploader", cascade="all, delete-orphan")
    folders = relationship("Folder", back_populates="creator", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user")

class Folder(Base):
    __tablename__ = "folders"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=True)
    color = Column(String(30), default="blue") # blue, emerald, amber, purple, rose, indigo
    parent_id = Column(Integer, ForeignKey("folders.id", ondelete="CASCADE"), nullable=True)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_deleted = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    creator = relationship("User", back_populates="folders")
    parent = relationship("Folder", remote_side=[id], backref="subfolders")
    files = relationship("ArchivedFile", back_populates="folder")

class ArchivedFile(Base):
    __tablename__ = "archived_files"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False) # stored file name on disk
    original_name = Column(String(255), nullable=False) # real user-provided file name
    file_path = Column(String(500), nullable=False)
    file_size = Column(BigInteger, nullable=False) # size in bytes
    mime_type = Column(String(100), nullable=True)
    file_category = Column(String(50), default=FileCategory.OTHER.value, index=True)
    hash_sha256 = Column(String(64), index=True, nullable=False) # for deduplication
    
    # Folder relation
    folder_id = Column(Integer, ForeignKey("folders.id", ondelete="SET NULL"), nullable=True)
    folder = relationship("Folder", back_populates="files")
    
    # Text Extraction & AI metadata
    extracted_text = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    tags = Column(String(500), nullable=True) # comma separated or JSON
    
    # Ownership & RBAC
    uploader_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    allowed_user_ids = Column(String(500), default="*") # "*" for all, or comma-separated "2,5"
    uploader = relationship("User", back_populates="files")
    
    # Google Drive Sync
    is_synced_gdrive = Column(Boolean, default=False, index=True)
    gdrive_file_id = Column(String(100), nullable=True)
    gdrive_link = Column(String(500), nullable=True)
    
    # System metadata
    is_deleted = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow, index=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    chunks = relationship("FileChunk", back_populates="file", cascade="all, delete-orphan")

class FileChunk(Base):
    __tablename__ = "file_chunks"

    id = Column(Integer, primary_key=True, index=True)
    file_id = Column(Integer, ForeignKey("archived_files.id", ondelete="CASCADE"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    chunk_text = Column(Text, nullable=False)
    embedding_json = Column(Text, nullable=True) # JSON array of floats for Gemini Embedding

    file = relationship("ArchivedFile", back_populates="chunks")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    username = Column(String(50), nullable=False, index=True)
    action = Column(String(50), nullable=False, index=True) # login, logout, upload, download, delete, search, ai_query, gdrive_sync, backup
    target_type = Column(String(50), nullable=True) # file, user, backup, system
    target_id = Column(String(100), nullable=True)
    target_name = Column(String(255), nullable=True)
    details_json = Column(Text, nullable=True)
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(String(255), nullable=True)
    timestamp = Column(DateTime, default=utcnow, index=True)

    user = relationship("User", back_populates="audit_logs")

class BackupJob(Base):
    __tablename__ = "backup_jobs"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(100), nullable=False, index=True)
    source_path = Column(String(500), nullable=False)
    archive_file_id = Column(Integer, ForeignKey("archived_files.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(30), default="in_progress") # in_progress, completed, failed
    total_files = Column(Integer, default=0)
    compressed_size = Column(BigInteger, default=0)
    error_message = Column(Text, nullable=True)
    is_synced_gdrive = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow, index=True)

class ShareLink(Base):
    __tablename__ = "share_links"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(64), unique=True, index=True, nullable=False)
    target_type = Column(String(20), nullable=False) # "folder" or "file"
    target_id = Column(Integer, nullable=False)
    share_mode = Column(String(20), default="public", nullable=False) # "public", "auth", "password"
    password_hash = Column(String(255), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)
    finished_at = Column(DateTime, nullable=True)
