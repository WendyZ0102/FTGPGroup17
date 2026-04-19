#!/usr/bin/env bash
set -e

# Local development shortcut:
# Run `npm run dev` directly inside the `services` directory.
cd "$(dirname "$0")/.."
npm run dev
