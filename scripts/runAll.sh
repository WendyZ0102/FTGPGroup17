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

cleanup() {
  if [ -n "$SERVICE_PID" ] && kill -0 "$SERVICE_PID" 2>/dev/null; then
    kill "$SERVICE_PID" 2>/dev/null || true
  fi
  if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

printf '\n[runAll] starting off-chain services\n'
(
  cd "$ROOT_DIR/services"
  npm run dev
) &
SERVICE_PID=$!

printf '\n[runAll] starting frontend\n'
(
  cd "$ROOT_DIR/frontend"
  export NEXT_PUBLIC_OFFCHAIN_BASE_URL="${NEXT_PUBLIC_OFFCHAIN_BASE_URL:-http://localhost:8788}"
  npm run dev
) &
FRONTEND_PID=$!

printf '\n[runAll] services pid: %s\n' "$SERVICE_PID"
printf '[runAll] frontend pid: %s\n' "$FRONTEND_PID"
printf '[runAll] backend: http://localhost:8788\n'
printf '[runAll] frontend: http://localhost:3000\n'
printf '[runAll] press Ctrl+C to stop both processes\n\n'

wait "$SERVICE_PID" "$FRONTEND_PID"
