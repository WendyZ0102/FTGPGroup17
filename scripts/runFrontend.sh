#!/usr/bin/env bash
set -e

# Start the frontend development server.
# By default, this points the off-chain service URL to local port 8788.
FRONTEND_DIR="$(cd "$(dirname "$0")/../frontend" && pwd)"

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  printf '[runFrontend] installing dependencies in %s\n' "$FRONTEND_DIR"
  (cd "$FRONTEND_DIR" && npm ci)
fi

cd "$FRONTEND_DIR"
export NEXT_PUBLIC_OFFCHAIN_BASE_URL="${NEXT_PUBLIC_OFFCHAIN_BASE_URL:-http://localhost:8788}"
npm run dev
