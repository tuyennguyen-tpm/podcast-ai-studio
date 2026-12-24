@echo off
chcp 65001 >nul
title Đưa AI Live Studio lên GitHub (Lần đầu)
cd /d "%~dp0"

echo ========================================================
echo   BUOC 1: Mo https://github.com/new
echo   - Repository name: go  podcast-ai-studio
echo   - Bam nut xanh  Create repository
echo   - Copy duong link https://github.com/.../podcast-ai-studio.git
echo ========================================================
echo.
set /p REPO_URL=Dan duong link GitHub vao day roi bam Enter: 

if "%REPO_URL%"=="" (
  echo Ban chua dan duong link GitHub!
  pause
  exit /b
)

if not exist .git (
  git init
  git branch -M main
)

git remote remove origin >nul 2>&1
git remote add origin "%REPO_URL%"
git add .
git commit -m "Initial AI Live Studio"
git push -u origin main

echo.
echo ========================================================
echo   XONG! Bay gio ban mo https://vercel.com/new
echo   -> Chon "podcast-ai-studio" -> Bam "Deploy" la len mang!
echo   (Tu lan sau chi can bam file push-podcast.bat)
echo ========================================================
pause
