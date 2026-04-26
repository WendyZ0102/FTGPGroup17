#!/usr/bin/env bash
set -e

# Start the frontend development server.
# By default, this points the off-chain service URL to local port 8788.
FRONTEND_DIR="$(cd "$(dirname "$0")/../frontend" && pwd)"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# shellcheck disable=SC1090
source "$ROOT_DIR/scripts/load-demo-env.sh"
load_demo_env_v4 "$ROOT_DIR"

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  printf '[runFrontend] installing dependencies in %s\n' "$FRONTEND_DIR"
  (cd "$FRONTEND_DIR" && npm ci)
fi

cd "$FRONTEND_DIR"
npm run dev
