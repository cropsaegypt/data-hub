# Cropsa Data Center (مركز بيانات كروبسا السحابي)

![Version](https://img.shields.io/badge/version-2.0.0-emerald)
![Framework](https://img.shields.io/badge/Next.js-15-black)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-teal)
![Gemini](https://img.shields.io/badge/Gemini_AI-3.5_Flash-blue)
![Storage](https://img.shields.io/badge/Google_Drive-API_v3-green)

Enterprise cloud archiving, smart file management, and automated database backup platform tailored for **Cropsa** projects and operations.

---

## 🌟 Key Features

1. **Folder & Subcategory Hierarchy:**
   - Visual folder navigation at the top of the workspace.
   - Organized departments: Operations, Marketing, ERP System, and Agricultural Catalog.

2. **Automated Google Drive Sync:**
   - Seamless background synchronization with Google Drive API (v3) using Google Cloud Service Accounts.
   - Local vault fallback ensuring zero data loss.

3. **Gemini AI Deep Search & Q&A:**
   - Powered by `gemini-3.5-flash-lite`.
   - Ultra-minimalist interface inspired by modern conversational AI systems ("Where should we begin?").
   - Semantic retrieval over indexed files, project databases, and audit events.

4. **Dedicated Antigravity Database Backups:**
   - Automated scan and extraction of SQLite and SQL dumps across all Antigravity workspaces.
   - One-click full snapshot and scheduled daemon synchronization.

5. **Granular RBAC (Role-Based Access Control):**
   - Per-user folder access boundaries.
   - Fine-grained permission toggles: Upload, Rename, Delete, Download, and AI Search.
   - Protected admin-only tools (Databases, Sync API, Dashboard, and User management).

6. **Executive Dashboard & Real-time Audit Trail:**
   - Real-time KPIs: Total Files, Storage Size, Database Backups, and Google Drive Sync percentage.
   - Visual storage distribution across departments.
   - Comprehensive audit logging for all operations.

---

## 🏗️ Architecture

```
├── frontend/               # Next.js 15 App Router + TailwindCSS (RTL Arabic UI)
│   ├── app/                # Main application page, layouts, and styles
│   ├── components/         # Cropsa official SVG branding and UI elements
│   └── lib/api.ts          # API client wrapper
├── backend/                # FastAPI Python REST API
│   ├── app/
│   │   ├── api/            # Endpoints: auth, files, folders, backup, audit, chat
│   │   ├── database/       # SQLAlchemy models and SQLite/PostgreSQL connectors
│   │   ├── services/       # GDriveService, ParserService, BackupService, AuditService
│   │   └── core/           # Configuration and security
│   └── cropsa_backup_client.py # Lightweight one-click CLI agent for external projects
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Python 3.10+
- Node.js 18+

### 2. Backend Setup
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate      # Windows
pip install -r requirements.txt
cp .env.example .env         # Fill in GEMINI_API_KEY
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run build
npm run start -p 3000
```

---

## 🔐 Credentials & Security

Never commit private credentials to public repositories:
- `gdrive_credentials.json`
- `.env` files
- Local database files (`*.db`)

---

© 2026 Cropsa. All rights reserved.
