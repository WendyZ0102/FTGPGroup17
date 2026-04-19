#!/usr/bin/env bash
set -e

# Run the basic checks in one step:
# 1) backend unit tests
# 2) frontend TypeScript type checking
cd "$(dirname "$0")/.."

printf '\n[checks] services tests\n'
cd services
npm test

printf '\n[checks] frontend typecheck\n'
cd ../frontend
npx tsc --noEmit
