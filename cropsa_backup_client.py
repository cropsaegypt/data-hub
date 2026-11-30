#!/usr/bin/env python3
"""
Cropsa Data Center - Universal Remote Backup Client
===================================================
A standalone, zero-dependency client script to periodically snapshot, compress,
and upload project files or databases to Cropsa Data Center vault.

Usage Examples:
  # One-time database backup:
  python cropsa_backup_client.py --server http://localhost:8000 --token YOUR_TOKEN --project my-app --db-only

  # Full project backup:
  python cropsa_backup_client.py --server http://localhost:8000 --token YOUR_TOKEN --project my-app

  # Periodic background daemon (syncs every 2 hours):
  python cropsa_backup_client.py --server http://localhost:8000 --token YOUR_TOKEN --project my-app --interval 7200
"""

import os
import sys
import time
import zipfile
import tempfile
import argparse
import mimetypes
from pathlib import Path
from datetime import datetime
import urllib.request
import urllib.parse
import json

EXCLUDE_DIRS = {
    'node_modules', '.next', 'venv', '.venv', '__pycache__', '.git',
    '.pytest_cache', 'build', 'dist', '.turbo', '.vscode', '.idea', 'coverage'
}

DATABASE_EXTS = {'.db', '.sqlite', '.sqlite3', '.sql', '.dump', '.sqlite-wal'}

def create_archive(source_dir: Path, db_only: bool = False) -> tuple[str, int, int]:
    """Compress directory or databases into a temporary zip archive."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    mode_tag = "db" if db_only else "full"
    fd, temp_zip_path = tempfile.mkstemp(prefix=f"cropsa_{mode_tag}_", suffix=f"_{timestamp}.zip")
    os.close(fd)

    file_count = 0
    with zipfile.ZipFile(temp_zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root_dir, dirs, files in os.walk(str(source_dir)):
            # Skip heavy excluded directories
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]

            for file in files:
                ext = Path(file).suffix.lower()
                if db_only and ext not in DATABASE_EXTS:
                    continue

                full_path = Path(root_dir) / file
                try:
                    rel_path = full_path.relative_to(source_dir)
                    zipf.write(str(full_path), str(rel_path))
                    file_count += 1
                except Exception as e:
                    print(f"  [!] Skipped {file}: {e}")

    file_size = os.path.getsize(temp_zip_path)
    return temp_zip_path, file_count, file_size

def post_multipart(url: str, fields: dict, files: dict, headers: dict) -> dict:
    """Send multipart/form-data request using only standard urllib."""
    boundary = f"----WebKitFormBoundary{hex(int(time.time() * 1000))[2:]}"
    body = bytearray()

    # Add regular fields
    for key, val in fields.items():
        body.extend(f"--{boundary}\r\n".encode('utf-8'))
        body.extend(f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode('utf-8'))
        body.extend(f"{val}\r\n".encode('utf-8'))

    # Add file field
    for field_name, (filename, file_path) in files.items():
        mime = mimetypes.guess_type(filename)[0] or "application/zip"
        body.extend(f"--{boundary}\r\n".encode('utf-8'))
        body.extend(f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'.encode('utf-8'))
        body.extend(f"Content-Type: {mime}\r\n\r\n".encode('utf-8'))
        with open(file_path, "rb") as f:
            body.extend(f.read())
        body.extend(b"\r\n")

    body.extend(f"--{boundary}--\r\n".encode('utf-8'))

    req_headers = {
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "Content-Length": str(len(body)),
        **headers
    }

    req = urllib.request.Request(url, data=bytes(body), headers=req_headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            resp_body = resp.read().decode('utf-8')
            return json.loads(resp_body)
    except urllib.error.HTTPError as e:
        error_msg = e.read().decode('utf-8', errors='ignore')
        return {"success": False, "error": f"HTTP {e.code}: {error_msg}"}
    except Exception as e:
        return {"success": False, "error": str(e)}

def run_backup(server_url: str, token: str, project_name: str, source_dir: Path, db_only: bool, department: str):
    print(f"\n[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] Starting Cropsa Data Center Backup...")
    print(f"-> Target Project: {project_name}")
    print(f"-> Source Path:    {source_dir.resolve()}")
    print(f"-> Backup Scope:   {'Databases Only (.db, .sqlite, .sql)' if db_only else 'Full Project'}")

    zip_path, file_count, file_size = create_archive(source_dir, db_only=db_only)
    mb_size = file_size / (1024 * 1024)

    if file_count == 0:
        print("  [!] No matching files found to archive.")
        try:
            os.remove(zip_path)
        except OSError:
            pass
        return

    print(f"-> Archive Created: {file_count} files ({mb_size:.2f} MB)")
    print(f"-> Uploading to {server_url}/api/v1/sync/agent-backup ...")

    endpoint = f"{server_url.rstrip('/')}/api/v1/sync/agent-backup"
    fields = {
        "project_name": project_name,
        "department": department,
        "backup_type": "database_only" if db_only else "full_project",
        "sync_to_gdrive": "true"
    }
    files = {
        "file": (os.path.basename(zip_path), zip_path)
    }
    headers = {
        "Authorization": f"Bearer {token}",
        "X-API-Key": token
    }

    start_time = time.time()
    res = post_multipart(endpoint, fields, files, headers)
    duration = time.time() - start_time

    # Cleanup temp zip
    try:
        os.remove(zip_path)
    except OSError:
        pass

    if res.get("success"):
        print(f"[✓] SUCCESS! Backup saved in Cropsa Vault in {duration:.1f}s.")
        print(f"    Vault Archive ID: {res.get('archive_id')}")
        if res.get('gdrive_synced'):
            print(f"    Google Drive Sync: Active (Link: {res.get('gdrive_link')})")
    else:
        print(f"[✗] FAILED: {res.get('error', 'Unknown error')}")

def main():
    parser = argparse.ArgumentParser(description="Cropsa Data Center Universal Backup Agent")
    parser.add_argument("--server", default="http://localhost:8000", help="Cropsa Data Center backend URL")
    parser.add_argument("--token", required=True, help="Access Token or API Secret Key")
    parser.add_argument("--project", default="", help="Project name (defaults to current folder name)")
    parser.add_argument("--dir", default=".", help="Source directory to back up (default: current directory)")
    parser.add_argument("--db-only", action="store_true", help="Only backup database files (.sqlite, .db, .sql)")
    parser.add_argument("--department", default="Antigravity AI Workspaces", help="Target department in Cropsa Vault")
    parser.add_argument("--interval", type=int, default=0, help="Periodic interval in seconds (0 = run once)")

    args = parser.parse_args()

    source_path = Path(args.dir).resolve()
    if not source_path.exists():
        print(f"Error: Directory {source_path} does not exist.")
        sys.exit(1)

    proj_name = args.project.strip() or source_path.name

    if args.interval <= 0:
        run_backup(args.server, args.token, proj_name, source_path, args.db_only, args.department)
    else:
        print(f"[*] Starting Cropsa Backup Daemon for '{proj_name}' every {args.interval} seconds. Press Ctrl+C to stop.")
        while True:
            try:
                run_backup(args.server, args.token, proj_name, source_path, args.db_only, args.department)
                print(f"[*] Sleeping for {args.interval}s until next sync...")
                time.sleep(args.interval)
            except KeyboardInterrupt:
                print("\n[!] Daemon stopped by user.")
                break
            except Exception as e:
                print(f"[!] Error in loop: {e}")
                time.sleep(10)

if __name__ == "__main__":
    main()
