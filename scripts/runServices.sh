#!/usr/bin/env bash
set -e

# Start the off-chain service development server.
SERVICE_DIR="$(cd "$(dirname "$0")/../services" && pwd)"

if [ ! -d "$SERVICE_DIR/node_modules" ]; then
  printf '[runServices] installing dependencies in %s\n' "$SERVICE_DIR"
  (cd "$SERVICE_DIR" && npm ci)
fi

cd "$SERVICE_DIR"
npm run dev
