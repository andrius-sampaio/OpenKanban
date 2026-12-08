@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando dependencias...
  call npm install || goto :error
)
if not exist server\node_modules (
  echo Instalando dependencias do servidor...
  call npm --prefix server install || goto :error
)
if not exist dist\index.html (
  echo Compilando o app...
  call npm run build || goto :error
)
set PORT=3111
curl -s -o nul --max-time 1 http://localhost:3111/api/boards
if %errorlevel%==0 (
  echo OpenKanban ja esta rodando. Abrindo o navegador...
  start "" http://localhost:3111
  goto :eof
)
set OPEN_BROWSER=1
echo Abrindo OpenKanban em http://localhost:3111 ...
call npm --prefix server start
goto :eof
:error
echo Falha ao iniciar o OpenKanban.
pause
