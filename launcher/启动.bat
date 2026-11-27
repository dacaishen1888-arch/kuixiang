@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 揆象排盘
echo 正在用 Windows 自带的 PowerShell 在本机启动，无需安装 Node。
echo 关闭本窗口即停止服务。
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
echo.
echo 若启动失败，请改双击 揆象.exe
pause
