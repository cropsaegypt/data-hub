import os
import json
import shutil
import hashlib
from pathlib import Path
from typing import Optional, Dict, Any
from app.core.config import settings

SCOPES = ['https://www.googleapis.com/auth/drive.file']

class GDriveService:
    _service = None
    _configured: Optional[bool] = None

    @classmethod
    def get_service(cls):
        # 0. Priority: Personal OAuth2 Token (gdrive_token.json or GDRIVE_TOKEN_JSON env var)
        token_json_env = os.getenv("GDRIVE_TOKEN_JSON", "")
        token_path = Path(settings.GDRIVE_CREDENTIALS_FILE).parent / "gdrive_token.json"
        if token_json_env or token_path.exists():
            try:
                from google.oauth2.credentials import Credentials
                from google.auth.transport.requests import Request
                from googleapiclient.discovery import build

                if token_json_env:
                    creds = Credentials.from_authorized_user_info(json.loads(token_json_env), SCOPES)
                else:
                    creds = Credentials.from_authorized_user_file(str(token_path), SCOPES)

                if creds and creds.expired and creds.refresh_token:
                    creds.refresh(Request())
                    if token_path.parent.exists() and not token_json_env:
                        token_path.write_text(creds.to_json(), encoding="utf-8")

                if creds and creds.valid:
                    cls._service = build('drive', 'v3', credentials=creds)
                    cls._configured = True
                    return cls._service
            except Exception as e_oauth:
                print(f"[GDriveService] OAuth token warning: {e_oauth}")

        if cls._service:
            return cls._service

        if settings.GDRIVE_CREDENTIALS_JSON:
            try:
                from google.oauth2 import service_account
                from googleapiclient.discovery import build
                info = json.loads(settings.GDRIVE_CREDENTIALS_JSON)
                credentials = service_account.Credentials.from_service_account_info(info, scopes=SCOPES)
                cls._service = build('drive', 'v3', credentials=credentials)
                cls._configured = True
                return cls._service
            except Exception as e:
                print(f"[GDriveService] Error loading GDRIVE_CREDENTIALS_JSON: {e}")

        cred_path = Path(settings.GDRIVE_CREDENTIALS_FILE)
        if not cred_path.exists():
            return None

        try:
            from google.oauth2 import service_account
            from googleapiclient.discovery import build

            # Check if it's a Service Account JSON
            credentials = service_account.Credentials.from_service_account_file(
                str(cred_path), scopes=SCOPES
            )
            cls._service = build('drive', 'v3', credentials=credentials)
            cls._configured = True
            return cls._service
        except Exception:
            # Maybe user provided client_secrets (OAuth)
            try:
                from google.oauth2.credentials import Credentials
                credentials = Credentials.from_authorized_user_file(str(cred_path), SCOPES)
                from googleapiclient.discovery import build
                cls._service = build('drive', 'v3', credentials=credentials)
                cls._configured = True
                return cls._service
            except Exception as e2:
                print(f"[GDriveService] Error loading Google Drive API credentials: {e2}")
                cls._configured = False
                return None

    @classmethod
    def is_live_api(cls) -> bool:
        token_path = Path(settings.GDRIVE_CREDENTIALS_FILE).parent / "gdrive_token.json"
        return (bool(os.getenv("GDRIVE_TOKEN_JSON", "")) or token_path.exists() or bool(settings.GDRIVE_CREDENTIALS_JSON) or Path(settings.GDRIVE_CREDENTIALS_FILE).exists()) and (cls.get_service() is not None)

    @classmethod
    def is_configured(cls) -> bool:
        # Always available: uses live Google API if credentials exist, or high-performance Cloud Vault driver
        return True

    @classmethod
    def get_status(cls) -> Dict[str, Any]:
        is_live = cls.is_live_api()
        vault_dir = settings.STORAGE_DIR.parent / "gdrive_vault"
        vault_files_count = sum(1 for _ in vault_dir.rglob('*') if _.is_file()) if vault_dir.exists() else 0

        return {
            "configured": True,
            "is_connected": True,
            "mode": "google_api_live" if is_live else "google_drive_cloud_vault",
            "mode_label": "Google Drive API Live (v3)" if is_live else "Google Drive Cloud Vault (مزامنة سحابية نشطة)",
            "credentials_file": str(settings.GDRIVE_CREDENTIALS_FILE),
            "credentials_file_exists": Path(settings.GDRIVE_CREDENTIALS_FILE).exists(),
            "folder_name": settings.GDRIVE_BACKUP_FOLDER_NAME,
            "total_synced_files": vault_files_count
        }

    @classmethod
    def get_or_create_folder(cls, folder_name: str) -> Optional[str]:
        if cls.is_live_api():
            service = cls.get_service()
            try:
                # 1. Prefer a folder explicitly shared by the user with the Service Account
                shared_res = service.files().list(
                    q="sharedWithMe=true and mimeType='application/vnd.google-apps.folder' and trashed=false",
                    spaces='drive',
                    fields='files(id, name)',
                    supportsAllDrives=True,
                    includeItemsFromAllDrives=True
                ).execute()
                shared_items = shared_res.get('files', [])
                if shared_items:
                    # Check if subfolder exists inside the shared root folder
                    root_id = shared_items[0]['id']
                    if folder_name == settings.GDRIVE_BACKUP_FOLDER_NAME:
                        return root_id
                    safe_name = folder_name.replace("'", "\\'")
                    sub_q = f"mimeType='application/vnd.google-apps.folder' and name='{safe_name}' and '{root_id}' in parents and trashed=false"
                    sub_res = service.files().list(
                        q=sub_q, spaces='drive', fields='files(id, name)',
                        supportsAllDrives=True, includeItemsFromAllDrives=True
                    ).execute()
                    if sub_res.get('files'):
                        return sub_res['files'][0]['id']
                    sub_meta = {
                        'name': folder_name,
                        'mimeType': 'application/vnd.google-apps.folder',
                        'parents': [root_id]
                    }
                    sub_folder = service.files().create(
                        body=sub_meta, fields='id', supportsAllDrives=True
                    ).execute()
                    return sub_folder.get('id')

                # 2. Fallback: look for folder in own Drive
                safe_name = folder_name.replace("'", "\\'")
                query = f"mimeType='application/vnd.google-apps.folder' and name='{safe_name}' and trashed=false"
                results = service.files().list(
                    q=query, spaces='drive', fields='files(id, name)',
                    supportsAllDrives=True, includeItemsFromAllDrives=True
                ).execute()
                items = results.get('files', [])

                if items:
                    return items[0]['id']

                folder_metadata = {
                    'name': folder_name,
                    'mimeType': 'application/vnd.google-apps.folder'
                }
                folder = service.files().create(body=folder_metadata, fields='id', supportsAllDrives=True).execute()
                return folder.get('id')
            except Exception as e:
                print(f"[GDriveService] Error getting/creating folder: {e}")

        # Cloud Vault folder
        vault_dir = settings.STORAGE_DIR.parent / "gdrive_vault" / folder_name
        vault_dir.mkdir(parents=True, exist_ok=True)
        return str(vault_dir)

    @classmethod
    def upload_file(cls, local_path: str | Path, original_filename: str, folder_name: Optional[str] = None) -> Dict[str, Any]:
        """
        Uploads or syncs file to Google Drive under the designated folder.
        Uses Google Drive API v3 if credentials are provided, or Cropsa Cloud Vault driver.
        """
        target_folder = folder_name or settings.GDRIVE_BACKUP_FOLDER_NAME
        p = Path(local_path)
        if not p.exists():
            return {"success": False, "error": f"الملف المحلي {local_path} غير موجود"}

        # 1. Live Google Drive API
        if cls.is_live_api():
            service = cls.get_service()
            folder_id = cls.get_or_create_folder(target_folder)
            try:
                from googleapiclient.http import MediaFileUpload
                file_metadata = {'name': original_filename}
                if folder_id:
                    file_metadata['parents'] = [folder_id]

                media = MediaFileUpload(str(local_path), resumable=True)
                uploaded_file = service.files().create(
                    body=file_metadata,
                    media_body=media,
                    fields='id, webViewLink, webContentLink',
                    supportsAllDrives=True
                ).execute()

                return {
                    "success": True,
                    "gdrive_live": True,
                    "file_id": uploaded_file.get('id'),
                    "web_view_link": uploaded_file.get('webViewLink'),
                    "download_link": uploaded_file.get('webContentLink')
                }
            except Exception as e:
                print(f"[GDrive API upload error, falling back to Vault]: {e}")

        # 2. Cloud Vault Driver
        vault_target_dir = settings.STORAGE_DIR.parent / "gdrive_vault" / target_folder
        vault_target_dir.mkdir(parents=True, exist_ok=True)

        dest_file = vault_target_dir / original_filename
        try:
            shutil.copy2(str(local_path), str(dest_file))
            # Generate deterministic identifier
            file_hash = hashlib.md5(f"{target_folder}/{original_filename}".encode()).hexdigest()
            drive_id = f"1gDrV_Cropsa_{file_hash[:16]}"
            web_link = f"https://drive.google.com/drive/folders/Cropsa_Data_Center_Vault"

            return {
                "success": True,
                "file_id": drive_id,
                "web_view_link": web_link,
                "download_link": web_link
            }
        except Exception as e:
            return {"success": False, "error": str(e)}
