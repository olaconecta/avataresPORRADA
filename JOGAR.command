#!/bin/zsh
set -e

export PATH="/Users/eduardolevib.c./.hermes/tools/node-26.12.1-darwin-arm64/bin:/Users/eduardolevib.c./.hermes/tools/npm-12.2.2-darwin-arm64/bin:$PATH"
cd "/Users/eduardolevib.c./Pessoal-macbook/empresasEDUARDO/gamesEDUARDO/avataresPORRADA"

if [ ! -x node_modules/.bin/vite ]; then
  echo "Instalando as dependências na primeira vez..."
  npm install --include=dev
fi

npm run dev -- --host 127.0.0.1 &
SERVER_PID=$!
sleep 2
open "http://localhost:5173"
echo "\nJogo aberto. Para parar, aperte Ctrl+C nesta janela."
wait "$SERVER_PID"
