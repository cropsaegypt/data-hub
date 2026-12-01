import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")
IS_VERCEL = bool(os.getenv("VERCEL"))

class Settings:
    PROJECT_NAME: str = "Cropsa Data Center"
    PROJECT_VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Secret Key for JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "cropsa-datacenter-super-secure-key-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:////tmp/documind.db" if IS_VERCEL else f"sqlite:///{BASE_DIR}/documind.db"
    )
    
    # Storage
    STORAGE_DIR: Path = Path(os.getenv(
        "STORAGE_DIR",
        "/tmp/storage/uploads" if IS_VERCEL else str(BASE_DIR / "storage" / "uploads")
    ))
    BACKUP_DIR: Path = Path(os.getenv(
        "BACKUP_DIR",
        "/tmp/storage/backups" if IS_VERCEL else str(BASE_DIR / "storage" / "backups")
    ))
    
    # Antigravity Workspace Backup source directory
    ANTIGRAVITY_PROJECTS_DIR: Path = Path(os.getenv("ANTIGRAVITY_PROJECTS_DIR", "D:\\antigravity"))
    
    # AI - Gemini API
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    EMBEDDING_MODEL: str = os.getenv("EMBEDDING_MODEL", "text-embedding-004")
    
    # Google Drive Integration
    GDRIVE_CREDENTIALS_FILE: str = os.getenv("GDRIVE_CREDENTIALS_FILE", str(BASE_DIR / "gdrive_credentials.json"))
    GDRIVE_CREDENTIALS_JSON: str = os.getenv("GDRIVE_CREDENTIALS_JSON", "")
    GDRIVE_BACKUP_FOLDER_NAME: str = os.getenv("GDRIVE_BACKUP_FOLDER_NAME", "Cropsa_Data_Center_Vault")

    # Firebase Firestore Integration
    FIREBASE_CREDENTIALS_FILE: str = os.getenv("FIREBASE_CREDENTIALS_FILE", str(BASE_DIR / "firebase_credentials.json"))
    FIREBASE_CREDENTIALS_JSON: str = os.getenv("FIREBASE_CREDENTIALS_JSON", "")

settings = Settings()
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.BACKUP_DIR.mkdir(parents=True, exist_ok=True)
