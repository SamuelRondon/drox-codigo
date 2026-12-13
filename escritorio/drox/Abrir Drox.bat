@echo off
rem Abre Drox (compilacion local). Datos en %APPDATA%\Drox, separados de Thorium.
cd /d "%~dp0app"
if not exist "dist\main.js" (
  echo Falta compilar Drox. Ver app\PROGRESS.md, seccion "Comandos reales".
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" .
