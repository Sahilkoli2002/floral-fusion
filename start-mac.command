#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Node.js is not installed yet."
  echo "Please install it from https://nodejs.org (click the LTS button), then double-click this file again."
  echo ""
  read -p "Press Enter to close..."
  exit 1
fi
[ -d node_modules ] || { echo "Setting things up for the first time - this takes a minute..."; npm install; }
[ -f .env ] || cp env.example .env
(sleep 3; open http://localhost:3000) &
node server.js
