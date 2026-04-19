#!/usr/bin/env bash
set -e

# Start the frontend development server.
# By default, this points the off-chain service URL to local port 8788.
cd "$(dirname "$0")/../frontend"
export NEXT_PUBLIC_OFFCHAIN_BASE_URL="${NEXT_PUBLIC_OFFCHAIN_BASE_URL:-http://localhost:8788}"
npm run dev
