@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

set "DOSSIER=SAUVEGARDES"
set "MAX=10"

if not exist "%DOSSIER%" mkdir "%DOSSIER%"

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "HORODATAGE=%%i"
set "CIBLE=%DOSSIER%\sauvegarde_%HORODATAGE%"

echo.
echo Sauvegarde en cours vers %CIBLE% ...
robocopy "." "%CIBLE%" /E /XD "%DOSSIER%" ".git" "node_modules" /NFL /NDL /NJH /NJS /NP >nul

echo Sauvegarde terminee.

set "NB=0"
for /f "delims=" %%d in ('dir /b /ad /o-n "%DOSSIER%\sauvegarde_*" 2^>nul') do (
  set /a NB+=1
  if !NB! gtr %MAX% (
    rmdir /s /q "%DOSSIER%\%%d"
    echo Ancienne copie supprimee : %%d
  )
)

echo.
echo %MAX% copies maximum conservees dans %DOSSIER%.
echo.
pause