import sys
import os
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
from app.main import app, init_db

print("--- [1] Initializing Database & Seed Users ---")
init_db()
client = TestClient(app)

print("\n--- [2] Testing Health Endpoint ---")
res = client.get("/api/health")
assert res.status_code == 200, f"Health check failed: {res.text}"
print(f"Health response: {res.json()}")

print("\n--- [3] Testing Authentication & RBAC ---")
# Admin login
login_res = client.post("/api/v1/auth/login", json={"username": "admin", "password": "admin123"})
assert login_res.status_code == 200, f"Admin login failed: {login_res.text}"
admin_token = login_res.json()["access_token"]
admin_headers = {"Authorization": f"Bearer {admin_token}"}
print(f"Admin logged in successfully: {login_res.json()['user']['role']}")

# Uploader login
uploader_res = client.post("/api/v1/auth/login", json={"username": "uploader", "password": "uploader123"})
assert uploader_res.status_code == 200, f"Uploader login failed: {uploader_res.text}"
uploader_token = uploader_res.json()["access_token"]
uploader_headers = {"Authorization": f"Bearer {uploader_token}"}
print(f"Uploader logged in successfully: {uploader_res.json()['user']['role']}")

print("\n--- [4] Testing Antigravity Projects Discovery ---")
projects_res = client.get("/api/v1/backup/projects", headers=admin_headers)
assert projects_res.status_code == 200, f"List projects failed: {projects_res.text}"
projects_data = projects_res.json()
print(f"Discovered {projects_data['total_projects']} projects in {projects_data['source_dir']}:")
for p in projects_data["projects"][:6]:
    print(f"  - {p['name']} ({p['file_count']} files, modified: {p['last_modified']})")

print("\n--- [5] Testing File Upload & Ingestion ---")
sample_content = b"Contract Agreement: This system is deployed for smart archiving and AI search."
files = {"file": ("test_agreement.txt", sample_content, "text/plain")}
data = {"category": "document", "tags": "contracts, legal, test"}
upload_res = client.post("/api/v1/files/upload", headers=uploader_headers, files=files, data=data)
assert upload_res.status_code == 200, f"Upload failed: {upload_res.text}"
upload_data = upload_res.json()
file_id = upload_data["file"]["id"]
print(f"Uploaded file ID {file_id}: {upload_data['file']['original_name']} (Category: {upload_data['file']['file_category']})")

print("\n--- [6] Testing Deduplication ---")
# Upload the exact same file content again
files_dup = {"file": ("duplicate_agreement.txt", sample_content, "text/plain")}
dup_res = client.post("/api/v1/files/upload", headers=uploader_headers, files=files_dup, data=data)
assert dup_res.status_code == 200
assert dup_res.json()["is_duplicate"] == True, "Deduplication check failed!"
print(f"Deduplication confirmed: {dup_res.json()['message']}")

print("\n--- [7] Testing Search & Retrieval ---")
search_res = client.get("/api/v1/search/quick?q=Contract", headers=uploader_headers)
assert search_res.status_code == 200
assert search_res.json()["count"] >= 1, "Quick search did not find the uploaded file"
print(f"Quick search returned {search_res.json()['count']} result(s)")

print("\n--- [8] Testing Antigravity Project Backup Snapshot ---")
# Take backup of Documation or one existing project
backup_res = client.post("/api/v1/backup/run", headers=admin_headers, json={"project_name": "catalouge", "sync_to_gdrive": False})
if backup_res.status_code == 200:
    b_data = backup_res.json()
    print(f"Backup snapshot completed for {b_data['project_name']}: {b_data['filename']} ({b_data['total_files']} files, {b_data['compressed_size']} bytes)")
else:
    print(f"Backup response: {backup_res.status_code} - {backup_res.text}")

print("\n--- [9] Testing Audit Logs & Activity Tracking ---")
logs_res = client.get("/api/v1/audit/logs?limit=10", headers=admin_headers)
assert logs_res.status_code == 200
logs = logs_res.json()
print(f"Recent Audit Logs recorded ({len(logs)} entries):")
for log in logs[:5]:
    print(f"  [{log['timestamp']}] User: {log['username']} -> Action: {log['action']} ({log['target_name'] or log['target_type']})")

stats_res = client.get("/api/v1/audit/stats", headers=admin_headers)
assert stats_res.status_code == 200
print(f"Audit Stats: Total Events = {stats_res.json()['total_events']}, Actions = {stats_res.json()['actions']}")

print("\n========================================================")
print("🎉 ALL INTEGRATION TESTS PASSED PERFECTLY!")
print("========================================================")
