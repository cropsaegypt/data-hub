from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class FolderBase(BaseModel):
    name: str
    department: Optional[str] = None
    color: str = "blue"
    parent_id: Optional[int] = None

class FolderCreate(FolderBase):
    pass

class FolderUpdate(BaseModel):
    name: Optional[str] = None
    department: Optional[str] = None
    color: Optional[str] = None
    parent_id: Optional[int] = None

class FolderOut(FolderBase):
    id: int
    creator_id: int
    created_at: datetime
    files_count: Optional[int] = 0
    subfolders_count: Optional[int] = 0

    class Config:
        from_attributes = True
