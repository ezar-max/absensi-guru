@echo off
title Absensi Guru - Development Runner
color 0A
echo ================================================================
echo          MEMULAI APLIKASI ABSENSI GURU (SEKOLAH)
echo ================================================================
echo.

:: 1. Jalankan Backend Server Laravel di jendela baru
echo [1/3] Menyalakan Backend Server Laravel (Port 8000)...
start "Backend Laravel (Absensi Guru)" cmd /k "cd /d c:\laragon\www\absensi-guru\backend && php artisan serve --host=0.0.0.0 --port=8000"

:: 2. Buka Website Admin di Browser
echo [2/3] Membuka Web Admin di Browser (http://localhost:8000/admin)...
timeout /t 2 /nobreak >nul
start http://localhost:8000/admin

:: 3. Jalankan Metro Bundler untuk HP di jendela utama
echo [3/3] Menyalakan Metro Bundler untuk HP...
echo.
echo ================================================================
echo  PETUNJUK:
echo  1. Buka aplikasi di HP (layar "Absensi Guru Development Build")
echo  2. Ketuk "Scan QR Code" di HP lalu scan QR Code di bawah ini!
echo ================================================================
echo.
cd /d c:\laragon\www\absensi-guru\mobile
npx expo start
