from pydantic import BaseModel
from typing import Optional, List, Dict, Any

class ChatMessage(BaseModel):
    role: str # user or model
    content: str

class ChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []
    include_audit_logs: bool = True
    target_category: Optional[str] = None # filter to specific category if requested

class SourceReference(BaseModel):
    type: str # file or audit_log
    title: str
    snippet: str
    metadata: Optional[Dict[str, Any]] = None

class ChatResponse(BaseModel):
    reply: str
    sources: List[SourceReference] = []
