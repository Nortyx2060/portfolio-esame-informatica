@echo off
title Portfolio - server locale
pushd "%~dp0"
set "NODE_SITO=node"
where node >nul 2>nul
if errorlevel 1 (
  set "NODE_SITO="
  for /f "usebackq delims=" %%N in (`powershell.exe -NoProfile -Command "$p=Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1; if($p){$n=Join-Path $p.InstallLocation 'dependencies\node\bin\node.exe'; if(Test-Path -LiteralPath $n){$n}}"`) do set "NODE_SITO=%%N"
)
if not defined NODE_SITO (
  echo Non trovo Node.js o il componente incluso in Codex.
  echo In alternativa apri index.html da Visual Studio Code con Live Server.
  echo Leggi GUIDA.txt per le istruzioni.
  pause
  popd
  exit /b 1
)
if "%~1"=="--solo-server" (
  "%NODE_SITO%" server.cjs
) else (
  "%NODE_SITO%" server.cjs --apri
)
if errorlevel 1 pause
popd
