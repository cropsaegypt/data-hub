import os
import shutil
import hashlib
import mimetypes
from pathlib import Path
from typing import Tuple
from fastapi import UploadFile
from app.core.config import settings
from app.database.models import FileCategory

class StorageService:
    @staticmethod
    def detect_category(filename: str, mime_type: str = "") -> str:
        name_lower = filename.lower()
        ext = Path(filename).suffix.lower()

        # Database dumps
        if ext in [".sql", ".dump", ".db", ".sqlite", ".sqlite3"] or "database" in name_lower or "db_dump" in name_lower:
            return FileCategory.DATABASE_DUMP.value
        
        # Antigravity Projects
        if "antigravity" in name_lower or "agy" in name_lower:
            return FileCategory.ANTIGRAVITY_PROJECT.value

        # Website backups
        if any(w in name_lower for w in ["wp-", "wordpress", "website", "site_", "frontend", "public_html", "www"]):
            return FileCategory.WEBSITE_BACKUP.value

        # System backups
        if any(w in name_lower for w in ["system", "server", "vm_", "backup_os", "etc_backup", "sys_config"]):
            return FileCategory.SYSTEM_BACKUP.value

        # Documents
        if ext in [".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".csv", ".txt", ".md", ".json", ".xml"]:
            return FileCategory.DOCUMENT.value

        # Media
        if ext in [".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif", ".mp4", ".mov", ".mp3", ".wav"]:
            return FileCategory.MEDIA.value

        # General archive files
        if ext in [".zip", ".tar", ".gz", ".tgz", ".rar", ".7z"]:
            return FileCategory.SYSTEM_BACKUP.value

        return FileCategory.OTHER.value

    @staticmethod
    def calculate_sha256(file_path: Path) -> str:
        sha256 = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(8192 * 16):
                sha256.update(chunk)
        return sha256.hexdigest()

    @staticmethod
    async def save_upload(upload_file: UploadFile) -> Tuple[Path, str, int, str]:
        """
        Saves uploaded file to storage directory.
        Returns: (file_path, sha256_hash, file_size, mime_type)
        """
        original_name = upload_file.filename or "unknown_file"
        guessed_mime, _ = mimetypes.guess_type(original_name)
        mime = upload_file.content_type or guessed_mime or "application/octet-stream"

        # Temporary destination to calculate hash
        temp_dest = settings.STORAGE_DIR / f"temp_{os.urandom(8).hex()}"
        
        sha256 = hashlib.sha256()
        size = 0

        with open(temp_dest, "wb") as buffer:
            while content := await upload_file.read(1024 * 64):
                buffer.write(content)
                sha256.update(content)
                size += len(content)

        file_hash = sha256.hexdigest()
        
        # Safe final destination based on hash and ext
        ext = Path(original_name).suffix
        final_filename = f"{file_hash[:16]}_{Path(original_name).stem[:30]}{ext}"
        final_path = settings.STORAGE_DIR / final_filename

        if final_path.exists():
            # Already exists on disk
            temp_dest.unlink(missing_ok=True)
        else:
            temp_dest.rename(final_path)

        return final_path, file_hash, size, mime
