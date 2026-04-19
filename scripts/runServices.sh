#!/usr/bin/env bash
set -e

# Start the off-chain service development server.
cd "$(dirname "$0")/../services"
npm run dev
