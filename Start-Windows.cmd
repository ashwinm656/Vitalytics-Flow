@echo off
setlocal
cd /d "%~dp0"
title Vitalytics Flow
if not exist ".env" copy /Y ".env.example" ".env" >nul
if exist ".venv\Scripts\python.exe" goto install
echo Creating a private Python environment for Vitalytics Flow...
py -3.12 -m venv .venv 2>nul && goto install
py -3.13 -m venv .venv 2>nul && goto install
python -c "import sys; sys.exit(int(sys.version_info[:2] not in ((3,11),(3,12),(3,13))))" 2>nul && goto fallback
where uv >nul 2>nul
if not errorlevel 1 (
  uv venv --python 3.12 --seed .venv && goto install
)
echo Please install Python 3.12 for Windows, then run this file again.
goto failed
:fallback
python -m venv .venv || goto failed
:install
if not exist ".venv\installed.txt" goto deps
fc /b requirements.txt ".venv\installed.txt" >nul 2>nul
if not errorlevel 1 goto launch
:deps
echo Installing the required packages. The first run needs internet access.
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check --prefer-binary -r requirements.txt || goto failed
copy /Y requirements.txt ".venv\installed.txt" >nul
:launch
echo Keep this window open while using the app. Press Ctrl+C to stop.
".venv\Scripts\python.exe" run.py --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Setup could not finish. See README.md for manual commands and troubleshooting.
pause
exit /b 1
