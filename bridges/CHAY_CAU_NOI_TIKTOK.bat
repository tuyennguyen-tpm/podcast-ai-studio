@echo off
title Cau noi TikTok Live (Chay nen 1 lan) - AI Live Studio
cd /d "%~dp0"
echo =========================================================
echo   CAU NOI TIKTOK LIVE (CHAY NEN 1 LAN) - AI LIVE STUDIO
echo   Khong can nhap ten o day! Doi kenh ngay tren trang web.
echo =========================================================
echo.
if not exist "node_modules" (
  echo [1/1] Dang cai goi lan dau...
  call npm install
  if errorlevel 1 (
    echo [LOI] Cai goi that bai!
    pause
    exit /b 1
  )
)
node tiktok-bridge.mjs
pause
