#!/usr/bin/env bash
set -e

# Start the full local application stack:
# 1) off-chain services
# 2) frontend
#
# Both processes are stopped when this script exits.

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SERVICE_PID=""
FRONTEND_PID=""

# shellcheck disable=SC1090
source "$ROOT_DIR/scripts/load-demo-env.sh"
load_demo_env_v4 "$ROOT_DIR"

ensure_dependencies() {
  local app_dir="$1"
  if [ ! -d "$app_dir/node_modules" ]; then
    printf '[runAll] installing dependencies in %s\n' "$app_dir"
    (cd "$app_dir" && npm ci)
  fi
}

cleanup() {
  if [ -n "$SERVICE_PID" ] && kill -0 "$SERVICE_PID" 2>/dev/null; then
    kill "$SERVICE_PID" 2>/dev/null || true
  fi
  if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

ensure_dependencies "$ROOT_DIR/services"
ensure_dependencies "$ROOT_DIR/frontend"

printf '\n[runAll] starting off-chain services\n'
(
  cd "$ROOT_DIR/services"
  npm run dev
) &
SERVICE_PID=$!

printf '\n[runAll] starting frontend\n'
(
  cd "$ROOT_DIR/frontend"
  npm run dev
) &
FRONTEND_PID=$!

printf '\n[runAll] services pid: %s\n' "$SERVICE_PID"
printf '[runAll] frontend pid: %s\n' "$FRONTEND_PID"
printf '[runAll] backend: http://localhost:8788\n'
printf '[runAll] frontend: http://localhost:3000\n'
printf '[runAll] press Ctrl+C to stop both processes\n\n'

wait "$SERVICE_PID" "$FRONTEND_PID"
