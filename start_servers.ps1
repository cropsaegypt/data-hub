[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "    🚀 تشغيل نظام DocuMind الذكي للأرشفة والنسخ الاحتياطي" -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "[1/2] تشغيل خادم FastAPI الخلفي على المنفذ 8000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootDir\backend'; .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 2

Write-Host "[2/2] تشغيل واجهة Next.js (Drive Light UI) على المنفذ 3000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootDir\frontend'; npm run start"

Start-Sleep -Seconds 3

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Green
Write-Host " ✅ تم إطلاق النظام بنجاح!" -ForegroundColor Green
Write-Host " 🌐 الرابط: http://localhost:3000" -ForegroundColor White
Write-Host " 🔑 الحساب الافتراضي: admin / admin123" -ForegroundColor White
Write-Host "===================================================================" -ForegroundColor Green

Start-Process "http://localhost:3000"
