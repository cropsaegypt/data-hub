from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class BackupJobOut(BaseModel):
    id: int
    project_name: str
    source_path: str
    archive_file_id: Optional[int] = None
    status: str
    total_files: int
    compressed_size: int
    error_message: Optional[str] = None
    is_synced_gdrive: bool
    created_at: datetime
    finished_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class BackupTriggerRequest(BaseModel):
    project_name: Optional[str] = None # None means all discovered Antigravity projects
    sync_to_gdrive: bool = True
