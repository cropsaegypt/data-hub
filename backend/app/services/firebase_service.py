import json
from pathlib import Path
from typing import Any, Dict, Optional
from app.core.config import settings


class FirebaseService:
    _app = None
    _db = None
    _init_attempted = False

    @classmethod
    def get_db(cls):
        if cls._db is not None:
            return cls._db
        if cls._init_attempted:
            return None

        cls._init_attempted = True
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            if not firebase_admin._apps:
                cred = None
                if settings.FIREBASE_CREDENTIALS_JSON:
                    cred_dict = json.loads(settings.FIREBASE_CREDENTIALS_JSON)
                    cred = credentials.Certificate(cred_dict)
                else:
                    cred_path = Path(settings.FIREBASE_CREDENTIALS_FILE)
                    if cred_path.exists():
                        cred = credentials.Certificate(str(cred_path))

                if cred is None:
                    return None

                cls._app = firebase_admin.initialize_app(cred)
            else:
                cls._app = firebase_admin.get_app()

            cls._db = firestore.client()
            return cls._db
        except Exception as e:
            print(f"[FirebaseService] Init warning: {e}")
            return None

    @classmethod
    def is_connected(cls) -> bool:
        return cls.get_db() is not None

    @classmethod
    def sync_doc(cls, collection: str, doc_id: str | int, data: Dict[str, Any]) -> bool:
        db = cls.get_db()
        if db is None:
            return False
        try:
            db.collection(collection).document(str(doc_id)).set(data, merge=True)
            return True
        except Exception as e:
            print(f"[FirebaseService] Sync error ({collection}/{doc_id}): {e}")
            return False

    @classmethod
    def delete_doc(cls, collection: str, doc_id: str | int) -> bool:
        db = cls.get_db()
        if db is None:
            return False
        try:
            db.collection(collection).document(str(doc_id)).delete()
            return True
        except Exception as e:
            print(f"[FirebaseService] Delete error ({collection}/{doc_id}): {e}")
            return False
