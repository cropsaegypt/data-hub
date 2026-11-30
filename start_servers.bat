@echo off
title DocuMind Launcher
chcp 65001 >nul
cls
echo ===================================================================
echo     🚀 تشغيل نظام DocuMind الذكي للأرشفة والنسخ الاحتياطي
echo ===================================================================
echo.

set "ROOT_DIR=%~dp0"
cd /d "%ROOT_DIR%"

echo [1/2] تشغيل خادم FastAPI الخلفي على المنفذ 8000...
start "DocuMind-Backend" cmd /k "cd /d "%ROOT_DIR%backend" && "%ROOT_DIR%backend\venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 2 /nobreak >nul

echo [2/2] تشغيل واجهة المستخدم Next.js (Drive Light UI) على المنفذ 3000...
start "DocuMind-Frontend" cmd /k "cd /d "%ROOT_DIR%frontend" && npm run start"

timeout /t 3 /nobreak >nul

echo.
echo ===================================================================
echo  ✅ تم إطلاق النظام بنجاح!
echo  🌐 رابط لوحة التحكم: http://localhost:3000
echo  🔑 بيانات الدخول:
echo     - مسؤول النظام: admin / admin123
echo     - مدخل بيانات: uploader / uploader123
echo ===================================================================
echo.
echo سيتم فتح المتصفح تلقائياً الآن...
start http://localhost:3000
pause
