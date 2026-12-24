@echo off
chcp 65001 >nul
title AI Live Studio (Chay thu tren may)
cd /d "%~dp0"
set TEMP=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch
set TMP=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch
set npm_config_cache=E:\TONG HOP AI\CSDL TDP Quảng Giao\scratch\npmcache

echo Dang mo AI Live Studio tai http://localhost:5180 ...
start http://localhost:5180
call npm run dev
pause
