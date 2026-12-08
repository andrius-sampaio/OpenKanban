#!/usr/bin/env bash
# OpenKanban — launcher de um clique (Linux/macOS)
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js não encontrado. Instale o Node 20+ e tente novamente."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Instalando dependências do front..."
  npm install
fi

if [ ! -d server/node_modules ]; then
  echo "Instalando dependências do servidor..."
  npm --prefix server install
fi

PORT="${PORT:-3111}"
if command -v curl >/dev/null 2>&1 && curl -s -o /dev/null --max-time 1 "http://localhost:$PORT/api/boards"; then
  echo "OpenKanban já está rodando em http://localhost:$PORT — abrindo o navegador."
  if command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:$PORT"; else open "http://localhost:$PORT"; fi
  exit 0
fi

NEEDS_BUILD=0
if [ ! -f dist/index.html ]; then
  NEEDS_BUILD=1
elif find src shared index.html package.json vite.config.ts tailwind.config.js .env.local -newer dist/index.html 2>/dev/null | grep -q .; then
  NEEDS_BUILD=1
fi

if [ "$NEEDS_BUILD" = "1" ]; then
  echo "Compilando o app..."
  npm run build
fi

echo "Abrindo OpenKanban em http://localhost:3111 ..."
OPEN_BROWSER=1 PORT="${PORT:-3111}" npm --prefix server start
