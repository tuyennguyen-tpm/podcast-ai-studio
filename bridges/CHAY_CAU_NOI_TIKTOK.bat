@echo off
chcp 65001 >nul
title Cau noi binh luan TikTok Live -> AI Live Studio
cd /d "%~dp0"

set TEMP=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch
set TMP=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch
set npm_config_cache=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch\npmcache

if not exist node_modules (
  echo [1/2] Dang cai goi lan dau (chi 1 lan duy nhat)...
  call npm install
)

set /p TTUSER=Nhap ten kenh TikTok dang Live (khong can dau @): 
if "%TTUSER%"=="" (
  echo Ban chua nhap ten kenh TikTok!
  pause
  exit /b
)

echo [2/2] Dang khoi dong cau noi TikTok Live cho @%TTUSER%...
node tiktok-bridge.mjs %TTUSER%
pause
