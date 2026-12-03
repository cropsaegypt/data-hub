import sys
from pathlib import Path

# Ensure backend root is on Python path for Vercel Serverless
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.main import app, init_db  # noqa: E402, F401

# Ensure SQLite /tmp/documind.db is initialized even if ASGI lifespan is bypassed
init_db()
