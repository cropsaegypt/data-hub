from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class FileBase(BaseModel):
    original_name: str
    file_category: str
    tags: Optional[str] = None

class FileOut(BaseModel):
    id: int
    filename: str
    original_name: str
    file_size: int
    mime_type: Optional[str] = None
    file_category: str
    folder_id: Optional[int] = None
    hash_sha256: str
    summary: Optional[str] = None
    tags: Optional[str] = None
    uploader_id: int
    uploader_name: Optional[str] = None
    allowed_user_ids: Optional[str] = "*"
    is_synced_gdrive: bool
    gdrive_link: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class FileUploadResponse(BaseModel):
    message: str
    file: FileOut
    is_duplicate: bool = False
