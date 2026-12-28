@echo off
rem Starts Smart Campus on this computer: database, backend and frontend. Double-click to run.
rem It is safe to run again: parts that are already running are reused, and data is never wiped.
setlocal DisableDelayedExpansion
title Smart Campus - Start
set "ROOT=%~dp0"

rem ---- Local settings. They win over backend\.env and frontend\.env, so Atlas is never used here. ----
rem Ports 5000 and 5173 are left free for other projects.
set "NODE_ENV=development"
set "PORT=5050"
set "MONGODB_URI=mongodb://127.0.0.1:27018/smart_campus?replicaSet=rs0"
set "CLIENT_URL=http://localhost:5180"
set "VITE_API_URL=http://localhost:5050/api/v1"
set "COOKIE_SAMESITE=lax"
rem Public, local-only demo passwords (see README). The seed refuses them for any online database.
set "SEED_DEMO_PASSWORD=Password@123"
set "SEED_ADMIN_PASSWORD=Admin@Local123"
set "SEED_PASSWORD="
set "CHECK=%ROOT%scripts\local-check.mjs"

echo.
echo  SMART CAMPUS - local start
echo.
where node >nul 2>nul || (echo   ERROR: Node.js is not installed. Get it from https://nodejs.org & goto :failed)
if not exist "%ROOT%backend\node_modules\" (echo   ERROR: run "npm install" in the backend folder first. & goto :failed)
if not exist "%ROOT%frontend\node_modules\" (echo   ERROR: run "npm install" in the frontend folder first. & goto :failed)

echo [1/4] Database
node "%CHECK%" port db
if errorlevel 2 goto :failed
if errorlevel 1 start "Smart Campus - Database" /D "%ROOT%backend" cmd /k node scripts\local-db.js
node "%CHECK%" wait db || goto :failed

echo [2/4] Demo data
node "%CHECK%" data
if errorlevel 2 goto :failed
if errorlevel 1 (
  echo   The local database is empty. Loading the demo data...
  pushd "%ROOT%backend"
  node src\seeds\seed.js || (popd & goto :failed)
  popd
)

echo [3/4] Backend
node "%CHECK%" port api
if errorlevel 2 goto :failed
if errorlevel 1 start "Smart Campus - Backend" /D "%ROOT%backend" cmd /k node --watch src\server.js
node "%CHECK%" wait api || goto :failed

echo [4/4] Frontend
node "%CHECK%" port web
if errorlevel 2 goto :failed
if errorlevel 1 start "Smart Campus - Frontend" /D "%ROOT%frontend" cmd /k node node_modules\vite\bin\vite.js --port 5180 --strictPort --clearScreen false
node "%CHECK%" wait web || goto :failed

echo.
echo  SMART CAMPUS IS RUNNING:  %CLIENT_URL%
echo.
echo  Local logins:
node "%CHECK%" logins
echo.
echo  To stop: press Ctrl+C in the Frontend, Backend and Database windows, in that order.
start "" "%CLIENT_URL%"
echo.
pause
exit /b 0

:failed
echo.
echo  Smart Campus did not start. Read the message above.
echo.
pause
exit /b 1
