import os
import zipfile
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.models import BackupJob, ArchivedFile, FileCategory, User
from app.services.gdrive_service import GDriveService
from app.services.audit_service import AuditService

EXCLUDE_DIRS = {
    'node_modules', '.next', 'venv', '.venv', '__pycache__', '.git',
    '.pytest_cache', 'build', 'dist', '.turbo', '.vscode', '.idea'
}

class BackupService:
    @staticmethod
    def list_antigravity_projects() -> List[Dict[str, Any]]:
        root = Path(settings.ANTIGRAVITY_PROJECTS_DIR)
        if not root.exists():
            return []

        projects = []
        for item in root.iterdir():
            if item.is_dir():
                # Get modified time
                mtime = datetime.fromtimestamp(item.stat().st_mtime, tz=timezone.utc)
                # Count files roughly (shallow/fast)
                try:
                    file_count = sum(1 for p in item.rglob('*') if p.is_file() and not any(part in EXCLUDE_DIRS for part in p.parts))
                except Exception:
                    file_count = 0
                
                projects.append({
                    "name": item.name,
                    "path": str(item),
                    "file_count": file_count,
                    "last_modified": mtime.strftime("%Y-%m-%d %H:%M:%S UTC")
                })

        return sorted(projects, key=lambda x: x["name"].lower())

    @staticmethod
    def create_project_backup(
        db: Session,
        project_name: str,
        user: User,
        sync_to_gdrive: bool = True
    ) -> Dict[str, Any]:
        root = Path(settings.ANTIGRAVITY_PROJECTS_DIR)
        target_dir = root / project_name

        if not target_dir.exists() or not target_dir.is_dir():
            return {"success": False, "error": f"المشروع '{project_name}' غير موجود في {root}"}

        # Create BackupJob entry
        job = BackupJob(
            project_name=project_name,
            source_path=str(target_dir),
            status="in_progress",
            created_at=datetime.now(timezone.utc)
        )
        db.add(job)
        db.commit()
        db.refresh(job)

        timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
        zip_filename = f"antigravity_{project_name}_{timestamp_str}.zip"
        zip_path = settings.BACKUP_DIR / zip_filename

        try:
            total_files = 0
            sha256 = hashlib.sha256()

            with zipfile.ZipFile(str(zip_path), 'w', zipfile.ZIP_DEFLATED) as zipf:
                for root_dir, dirs, files in os.walk(str(target_dir)):
                    # Modify dirs in-place to skip excluded directories
                    dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]

                    for file in files:
                        full_path = Path(root_dir) / file
                        rel_path = full_path.relative_to(target_dir)
                        zipf.write(str(full_path), str(rel_path))
                        total_files += 1

            # Calculate SHA256 of created zip
            with open(zip_path, "rb") as f:
                while chunk := f.read(8192 * 16):
                    sha256.update(chunk)
            file_hash = sha256.hexdigest()
            file_size = zip_path.stat().st_size

            # Archive metadata text
            extracted_text = f"نسخة احتياطية كاملة لمشروع Antigravity: {project_name}\n"
            extracted_text += f"تاريخ النسخ: {timestamp_str}\nإجمالي الملفات المضمنة: {total_files}\n"
            extracted_text += f"المسار الأصلي: {target_dir}\n"

            # Create ArchivedFile record
            archived = ArchivedFile(
                filename=zip_filename,
                original_name=zip_filename,
                file_path=str(zip_path),
                file_size=file_size,
                mime_type="application/zip",
                file_category=FileCategory.ANTIGRAVITY_PROJECT.value,
                hash_sha256=file_hash,
                extracted_text=extracted_text,
                tags=f"antigravity, backup, {project_name}",
                uploader_id=user.id,
                is_synced_gdrive=False
            )
            db.add(archived)
            db.commit()
            db.refresh(archived)

            # Sync to Google Drive if requested
            gdrive_link = None
            if sync_to_gdrive and GDriveService.is_configured():
                gdrive_res = GDriveService.upload_file(
                    local_path=zip_path,
                    original_filename=zip_filename,
                    folder_name=f"{settings.GDRIVE_BACKUP_FOLDER_NAME}/Antigravity_Backups"
                )
                if gdrive_res.get("success"):
                    archived.is_synced_gdrive = True
                    archived.gdrive_file_id = gdrive_res.get("file_id")
                    archived.gdrive_link = gdrive_res.get("web_view_link")
                    job.is_synced_gdrive = True
                    gdrive_link = archived.gdrive_link
                    db.commit()

            # Update job status
            job.status = "completed"
            job.total_files = total_files
            job.compressed_size = file_size
            job.archive_file_id = archived.id
            job.finished_at = datetime.now(timezone.utc)
            db.commit()

            # Log audit trail
            AuditService.log(
                db=db,
                action="backup_create",
                user=user,
                target_type="backup",
                target_id=str(job.id),
                target_name=project_name,
                details={
                    "total_files": total_files,
                    "compressed_size": file_size,
                    "zip_file": zip_filename,
                    "gdrive_synced": job.is_synced_gdrive
                }
            )

            return {
                "success": True,
                "job_id": job.id,
                "project_name": project_name,
                "archive_id": archived.id,
                "filename": zip_filename,
                "total_files": total_files,
                "compressed_size": file_size,
                "gdrive_synced": job.is_synced_gdrive,
                "gdrive_link": gdrive_link
            }

        except Exception as e:
            job.status = "failed"
            job.error_message = str(e)
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
            return {"success": False, "error": str(e)}

    @staticmethod
    def backup_project_databases(
        db: Session,
        project_name: str,
        user: User,
        sync_to_gdrive: bool = True
    ) -> Dict[str, Any]:
        """
        استخراج ونسخ قواعد البيانات فقط (.db, .sqlite, .sqlite3, .sql)
        لأي مشروع في مجلد مشاريع Antigravity وضغطها في أرشيف مخصص لقواعد البيانات
        """
        root = Path(settings.ANTIGRAVITY_PROJECTS_DIR)
        target_dir = root / project_name

        if not target_dir.exists() or not target_dir.is_dir():
            return {"success": False, "error": f"المشروع '{project_name}' غير موجود في {root}"}

        db_exts = {'.db', '.sqlite', '.sqlite3', '.sql', '.dump', '.sqlite-wal'}

        # Find matching database files
        found_db_files = []
        for root_dir, dirs, files in os.walk(str(target_dir)):
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
            for file in files:
                ext = Path(file).suffix.lower()
                if ext in db_exts:
                    full_p = Path(root_dir) / file
                    found_db_files.append((full_p, full_p.relative_to(target_dir), full_p.stat().st_size))

        if not found_db_files:
            return {"success": False, "error": f"لم يتم العثور على أي ملفات قواعد بيانات (.db, .sqlite, .sql) في مشروع {project_name}"}

        # Create BackupJob entry
        job = BackupJob(
            project_name=f"{project_name} [قواعد بيانات]",
            source_path=str(target_dir),
            status="in_progress",
            created_at=datetime.now(timezone.utc)
        )
        db.add(job)
        db.commit()
        db.refresh(job)

        timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
        zip_filename = f"cropsa_db_{project_name}_{timestamp_str}.zip"
        zip_path = settings.BACKUP_DIR / zip_filename

        try:
            sha256 = hashlib.sha256()
            with zipfile.ZipFile(str(zip_path), 'w', zipfile.ZIP_DEFLATED) as zipf:
                for full_p, rel_p, _ in found_db_files:
                    zipf.write(str(full_p), str(rel_p))

            with open(zip_path, "rb") as f:
                while chunk := f.read(8192 * 16):
                    sha256.update(chunk)
            file_hash = sha256.hexdigest()
            file_size = zip_path.stat().st_size

            # Find matching folder for databases (e.g. ERP or Antigravity)
            from app.database.models import Folder
            db_folder = db.query(Folder).filter(
                (Folder.name.ilike("%قواعد البيانات%") | Folder.name.ilike("%ERP%")),
                Folder.is_deleted == False
            ).first()
            folder_id = db_folder.id if db_folder else None

            db_list_text = "\n".join([f"- {str(rel_p)} ({sz / 1024:.1f} KB)" for _, rel_p, sz in found_db_files])
            extracted_text = (
                f"نسخة احتياطية لقواعد بيانات مشروع Antigravity: {project_name}\n"
                f"تاريخ النسخ: {timestamp_str}\n"
                f"عدد ملفات قواعد البيانات المشمولة: {len(found_db_files)}\n"
                f"الملفات:\n{db_list_text}\n"
            )

            archived = ArchivedFile(
                filename=zip_filename,
                original_name=zip_filename,
                file_path=str(zip_path),
                file_size=file_size,
                mime_type="application/zip",
                file_category=FileCategory.DATABASE_DUMP.value,
                folder_id=folder_id,
                hash_sha256=file_hash,
                extracted_text=extracted_text,
                summary=f"نسخة احتياطية مخصصة لقواعد بيانات مشروع {project_name} تشمل {len(found_db_files)} ملفات قواعد بيانات SQL و SQLite",
                tags=f"database_backup, {project_name}, sqlite, sql, antigravity",
                uploader_id=user.id,
                is_synced_gdrive=False
            )
            db.add(archived)
            db.commit()
            db.refresh(archived)

            # Sync to Google Drive
            gdrive_link = None
            if sync_to_gdrive and GDriveService.is_configured():
                gdrive_res = GDriveService.upload_file(
                    local_path=zip_path,
                    original_filename=zip_filename,
                    folder_name=f"{settings.GDRIVE_BACKUP_FOLDER_NAME}/Databases_Vault/{project_name}"
                )
                if gdrive_res.get("success"):
                    archived.is_synced_gdrive = True
                    archived.gdrive_file_id = gdrive_res.get("file_id")
                    archived.gdrive_link = gdrive_res.get("web_view_link")
                    job.is_synced_gdrive = True
                    gdrive_link = archived.gdrive_link
                    db.commit()

            job.status = "completed"
            job.total_files = len(found_db_files)
            job.compressed_size = file_size
            job.archive_file_id = archived.id
            job.finished_at = datetime.now(timezone.utc)
            db.commit()

            AuditService.log(
                db=db,
                action="database_backup_create",
                user=user,
                target_type="database_backup",
                target_id=str(job.id),
                target_name=project_name,
                details={
                    "total_databases": len(found_db_files),
                    "files": [str(rel_p) for _, rel_p, _ in found_db_files],
                    "compressed_size": file_size,
                    "gdrive_synced": job.is_synced_gdrive
                }
            )

            return {
                "success": True,
                "job_id": job.id,
                "project_name": project_name,
                "archive_id": archived.id,
                "filename": zip_filename,
                "total_databases": len(found_db_files),
                "databases_included": [str(rel_p) for _, rel_p, _ in found_db_files],
                "compressed_size": file_size,
                "gdrive_synced": job.is_synced_gdrive,
                "gdrive_link": gdrive_link
            }
        except Exception as e:
            job.status = "failed"
            job.error_message = str(e)
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
            return {"success": False, "error": str(e)}
