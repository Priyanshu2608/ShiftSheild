@echo off
cd /d "C:\workhub\guidewire\phase1\backend"
echo Installing dependencies...
npm install
echo.
echo Starting server...
npm run start
