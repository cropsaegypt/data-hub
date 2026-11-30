import os
import json
import numpy as np
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.core.config import settings
from app.database.models import ArchivedFile, FileChunk, AuditLog, User, UserRole

class AIService:
    _client = None

    @classmethod
    def get_client(cls):
        api_key = settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY")
        if not api_key:
            return None
        
        if cls._client is None:
            try:
                from google import genai
                cls._client = genai.Client(api_key=api_key)
            except Exception as e:
                print(f"[AIService] Failed to initialize Gemini Client: {e}")
                return None
        return cls._client

    @classmethod
    def is_configured(cls) -> bool:
        api_key = settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY")
        return bool(api_key and len(api_key.strip()) > 5)

    @classmethod
    def set_api_key(cls, api_key: str):
        settings.GEMINI_API_KEY = api_key.strip()
        os.environ["GEMINI_API_KEY"] = api_key.strip()
        cls._client = None # Force re-init

    @classmethod
    def get_embedding(cls, text: str) -> Optional[List[float]]:
        client = cls.get_client()
        if not client or not text:
            return None
        try:
            # Using modern google-genai SDK
            response = client.models.embed_content(
                model=settings.EMBEDDING_MODEL,
                contents=text[:2000] # truncate safely
            )
            if hasattr(response, 'embedding') and hasattr(response.embedding, 'values'):
                return response.embedding.values
            elif hasattr(response, 'embeddings') and len(response.embeddings) > 0:
                return response.embeddings[0].values
            return None
        except Exception as e:
            print(f"[AIService] Error generating embedding: {e}")
            return None

    @classmethod
    def compute_similarity(cls, vec1: List[float], vec2: List[float]) -> float:
        v1 = np.array(vec1, dtype=np.float32)
        v2 = np.array(vec2, dtype=np.float32)
        norm1 = np.linalg.norm(v1)
        norm2 = np.linalg.norm(v2)
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return float(np.dot(v1, v2) / (norm1 * norm2))

    @classmethod
    def summarize_text(cls, text: str, filename: str) -> Dict[str, Any]:
        client = cls.get_client()
        if not client or not text or len(text.strip()) < 50:
            return {"summary": "", "tags": []}

        prompt = f"""أنت مساعد ذكي للأرشفة وإدارة المعرفة.
قم بتلخيص المحتوى التالي للملف '{filename}' في فقرة واحدة مركزة باللغة العربية (أقصى 3 جمل)، واستخرج 3 إلى 5 وسوم (tags) دقيقة.

المحتوى:
{text[:4000]}

أجب بصيغة JSON فقط:
{{
  "summary": "ملخص الملف هنا...",
  "tags": ["وسم1", "وسم2", "وسم3"]
}}
"""
        try:
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt
            )
            content = response.text.strip()
            # Clean possible markdown json wrapper
            if content.startswith("```json"):
                content = content[7:]
            if content.startswith("```"):
                content = content[3:]
            if content.endswith("```"):
                content = content[:-3]
            data = json.loads(content.strip())
            return {
                "summary": data.get("summary", ""),
                "tags": data.get("tags", [])
            }
        except Exception as e:
            print(f"[AIService] Summarize error: {e}")
            return {"summary": "", "tags": []}

    @classmethod
    def search_similar_chunks(
        cls,
        db: Session,
        query: str,
        current_user: User,
        top_k: int = 5,
        target_category: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        # First retrieve candidates from database
        query_filter = db.query(ArchivedFile).filter(ArchivedFile.is_deleted == False)
        
        # RBAC Check
        if current_user.role == UserRole.UPLOADER.value:
            query_filter = query_filter.filter(ArchivedFile.uploader_id == current_user.id)

        if target_category and target_category != "all":
            query_filter = query_filter.filter(ArchivedFile.file_category == target_category)

        allowed_files = query_filter.all()
        allowed_file_ids = [f.id for f in allowed_files]

        if not allowed_file_ids:
            return []

        # 1. Try vector semantic search if Gemini is configured
        query_vec = cls.get_embedding(query)
        scored_chunks = []

        if query_vec:
            chunks = db.query(FileChunk).filter(FileChunk.file_id.in_(allowed_file_ids)).all()
            for chunk in chunks:
                if chunk.embedding_json:
                    try:
                        emb = json.loads(chunk.embedding_json)
                        score = cls.compute_similarity(query_vec, emb)
                        scored_chunks.append((score, chunk))
                    except Exception:
                        continue
            
            scored_chunks.sort(key=lambda x: x[0], reverse=True)
            top_matches = scored_chunks[:top_k]

            results = []
            file_map = {f.id: f for f in allowed_files}
            for score, chunk in top_matches:
                f = file_map.get(chunk.file_id)
                if f:
                    results.append({
                        "file_id": f.id,
                        "file_name": f.original_name,
                        "category": f.file_category,
                        "chunk_index": chunk.chunk_index,
                        "score": round(score, 4),
                        "snippet": chunk.chunk_text,
                        "gdrive_link": f.gdrive_link
                    })
            if results:
                return results

        # 2. Fallback / Complementary keyword search in text chunks & files
        keyword_results = []
        words = [w.strip() for w in query.split() if len(w.strip()) > 2]
        
        # Search chunks
        chunk_query = db.query(FileChunk).filter(FileChunk.file_id.in_(allowed_file_ids))
        for word in words[:3]:
            chunk_query = chunk_query.filter(FileChunk.chunk_text.ilike(f"%{word}%"))
        
        matched_chunks = chunk_query.limit(top_k).all()
        file_map = {f.id: f for f in allowed_files}
        
        for c in matched_chunks:
            f = file_map.get(c.file_id)
            if f:
                keyword_results.append({
                    "file_id": f.id,
                    "file_name": f.original_name,
                    "category": f.file_category,
                    "chunk_index": c.chunk_index,
                    "score": 0.85,
                    "snippet": c.chunk_text[:500],
                    "gdrive_link": f.gdrive_link
                })

        return keyword_results

    @classmethod
    def query_audit_logs(cls, db: Session, query: str, limit: int = 40) -> List[Dict[str, Any]]:
        """
        Gathers recent audit logs to feed into Gemini context for answering questions
        like: 'مين دخل؟', 'مين رفع ملف كذا؟', 'ما هي العمليات التي تمت اليوم؟'
        """
        logs = db.query(AuditLog).order_by(desc(AuditLog.timestamp)).limit(limit).all()
        serialized = []
        for l in logs:
            serialized.append({
                "time": l.timestamp.strftime("%Y-%m-%d %H:%M:%S UTC"),
                "username": l.username,
                "action": l.action,
                "target_type": l.target_type,
                "target_name": l.target_name,
                "details": l.details_json,
                "ip": l.ip_address
            })
        return serialized

    @classmethod
    def ask_ai(
        cls,
        db: Session,
        question: str,
        current_user: User,
        chat_history: Optional[List[Dict[str, str]]] = None,
        include_audit_logs: bool = True,
        target_category: Optional[str] = None
    ) -> Dict[str, Any]:
        client = cls.get_client()

        # Step A: Check if Gemini API is available
        if not client:
            return {
                "reply": "⚠️ محرك الذكاء الاصطناعي (Gemini) غير متصل حالياً. يرجى إدخال مفتاح Gemini API Key في إعدادات النظام لتفعيل البحث الذكي والإجابة على الأسئلة.",
                "sources": []
            }

        # Step B: Gather Document chunks (RAG)
        doc_matches = cls.search_similar_chunks(
            db=db,
            query=question,
            current_user=current_user,
            top_k=4,
            target_category=target_category
        )

        # Step C: Gather Audit logs if relevant or requested
        audit_context = ""
        is_asking_about_activity = any(kw in question.lower() for kw in [
            "مين", "من دخل", "دخول", "سجل", "نشاط", "عملية", "حذف", "رفع", "تحميل",
            "audit", "log", "who", "activity", "login", "today", "النهاردة", "امبارح"
        ])
        
        if include_audit_logs and (is_asking_about_activity or current_user.role == UserRole.ADMIN.value):
            logs = cls.query_audit_logs(db, question, limit=35)
            audit_context = "=== سجل أنشطة النظام (Audit Logs) ===\n" + json.dumps(logs, ensure_ascii=False, indent=2)

        # Step D: Construct prompt
        doc_context = ""
        sources = []
        if doc_matches:
            doc_context = "=== مستندات وملفات الأرشيف ذات الصلة ===\n"
            for m in doc_matches:
                doc_context += f"• ملف: {m['file_name']} (تصنيف: {m['category']})\nمقتطف: {m['snippet']}\n---\n"
                sources.append({
                    "type": "file",
                    "title": m["file_name"],
                    "snippet": m["snippet"][:200] + "...",
                    "metadata": {"file_id": m["file_id"], "gdrive_link": m.get("gdrive_link")}
                })

        system_instruction = """أنت 'DocuMind AI' - المساعد الذكي لنظام الأرشفة والنسخ الاحتياطي وإدارة المعرفة.
مهمتك:
1. الإجابة بدقة واحترافية وبطريقة منظمة باللغة العربية.
2. إذا سألك المستخدم عن محتوى الملفات والأنظمة، استند إلى المستندات المرفقة في السياق واذكر اسم الملف ومصدر المعلومة.
3. إذا سألك المستخدم عن أنشطة النظام (مين دخل، مين رفع، مين حذف، العمليات)، استند إلى سجل الأنشطة (Audit Logs) المرفق واذكر اسم المستخدم، التاريخ، والعملية بدقة.
4. إذا لم تجد المعلومة في السياق المرفق، وضح ذلك بأمانة دون اختلاق تفاصيل."""

        full_prompt = f"""{system_instruction}

{doc_context}

{audit_context}

السؤال الحالي للمستخدم ({current_user.username}):
{question}
"""
        try:
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=full_prompt
            )
            return {
                "reply": response.text.strip(),
                "sources": sources
            }
        except Exception as e:
            return {
                "reply": f"عذراً، حدث خطأ أثناء معالجة السؤال بواسطة Gemini: {str(e)}",
                "sources": sources
            }
