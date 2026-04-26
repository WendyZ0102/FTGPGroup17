#!/usr/bin/env bash
set -e

# Start the off-chain service development server.
SERVICE_DIR="$(cd "$(dirname "$0")/../services" && pwd)"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# shellcheck disable=SC1090
source "$ROOT_DIR/scripts/load-demo-env.sh"
load_demo_env_v4 "$ROOT_DIR"

if [ ! -d "$SERVICE_DIR/node_modules" ]; then
  printf '[runServices] installing dependencies in %s\n' "$SERVICE_DIR"
  (cd "$SERVICE_DIR" && npm ci)
fi

cd "$SERVICE_DIR"
npm run dev
