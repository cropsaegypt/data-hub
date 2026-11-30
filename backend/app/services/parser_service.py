import os
import zipfile
import json
from pathlib import Path
from typing import Optional

class ParserService:
    @staticmethod
    def extract_text(file_path: str | Path, mime_type: Optional[str] = None) -> str:
        path = Path(file_path)
        if not path.exists():
            return ""

        ext = path.suffix.lower()

        try:
            # 1. PDF
            if ext == ".pdf":
                from pypdf import PdfReader
                reader = PdfReader(str(path))
                text_parts = []
                for idx, page in enumerate(reader.pages):
                    page_text = page.extract_text()
                    if page_text:
                        text_parts.append(f"--- صفحة {idx+1} ---\n" + page_text)
                    if len(text_parts) >= 100: # limit to first 100 pages to avoid memory spikes
                        break
                return "\n\n".join(text_parts)

            # 2. DOCX
            elif ext == ".docx":
                import docx
                doc = docx.Document(str(path))
                return "\n".join([p.text for p in doc.paragraphs if p.text.strip()])

            # 3. Plain text / Code / Data / SQL
            elif ext in [
                ".txt", ".md", ".json", ".csv", ".log", ".xml", ".yaml", ".yml",
                ".html", ".htm", ".sql", ".py", ".js", ".ts", ".tsx", ".jsx",
                ".java", ".c", ".cpp", ".cs", ".go", ".rs", ".php", ".sh", ".bat",
                ".ps1", ".env", ".ini", ".cfg", ".conf"
            ]:
                with open(path, "r", encoding="utf-8", errors="replace") as f:
                    return f.read(500000) # Read up to 500KB of text

            # 4. ZIP Archives (inspect file list)
            elif ext == ".zip":
                try:
                    with zipfile.ZipFile(str(path), 'r') as z:
                        namelist = z.namelist()
                        file_count = len(namelist)
                        preview = namelist[:100]
                        total_uncompressed = sum([info.file_size for info in z.infolist()])
                        text = f"ملف أرشيف مضغوط ZIP يحتوي على {file_count} ملفات/مجلدات.\n"
                        text += f"إجمالي الحجم غير المضغوط: {total_uncompressed / (1024*1024):.2f} ميجابايت.\n\n"
                        text += "قائمة بالملفات الرئيسية داخل الأرشيف:\n"
                        text += "\n".join(preview)
                        if file_count > 100:
                            text += f"\n... و {file_count - 100} ملفات أخرى."
                        return text
                except Exception as e:
                    return f"أرشيف ZIP (تعذر قراءة الفهرس: {str(e)})"

            # 5. Fallback for other files
            else:
                return f"ملف من نوع {ext or 'غير معروف'} بحجم {path.stat().st_size} بايت."

        except Exception as e:
            return f"خطأ أثناء استخراج النص: {str(e)}"

    @staticmethod
    def chunk_text(text: str, chunk_size: int = 1500, overlap: int = 200) -> list[str]:
        if not text:
            return []
        
        chunks = []
        start = 0
        text_len = len(text)
        
        while start < text_len:
            end = min(start + chunk_size, text_len)
            # Try to break on newline or space near end
            if end < text_len:
                last_newline = text.rfind("\n", start, end)
                if last_newline != -1 and last_newline > start + (chunk_size // 2):
                    end = last_newline
                else:
                    last_space = text.rfind(" ", start, end)
                    if last_space != -1 and last_space > start + (chunk_size // 2):
                        end = last_space
            
            chunk = text[start:end].strip()
            if chunk:
                chunks.append(chunk)
            
            start = end - overlap if end < text_len else text_len
            if start >= end:
                start = end
        
        return chunks
