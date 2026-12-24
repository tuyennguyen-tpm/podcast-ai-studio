@echo off
chcp 65001 >nul
title Day code AI Live Studio len GitHub -> Vercel
cd /d "%~dp0"

if not exist .git (
  echo Lan dau: hay tao 1 repo trong tren GitHub roi chay:
  echo   git init
  echo   git remote add origin https://github.com/TEN_CUA_BAN/podcast-ai-studio.git
  pause
  exit /b
)

git add .
git commit -m "Update AI Live Studio"
git push origin main
echo.
echo Da day len GitHub! Vercel se tu dong cap nhat trong ~1 phut.
pause
