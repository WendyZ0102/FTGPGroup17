#!/usr/bin/env bash
set -e

# Load the shared demo environment if it exists.
# This lets the frontend pick up contract addresses without requiring a manual copy step.

load_demo_env_v4() {
  local root_dir="$1"
  local demo_example="$root_dir/demo.env.example"
  local demo_local="$root_dir/demo.env.local"
  local demo_default="$root_dir/demo.env"

  if [ -f "$demo_example" ]; then
    # shellcheck disable=SC1090
    source "$demo_example"
  fi

  if [ -f "$demo_default" ]; then
    # shellcheck disable=SC1090
    source "$demo_default"
  fi

  if [ -f "$demo_local" ]; then
    # shellcheck disable=SC1090
    source "$demo_local"
  fi

  export NEXT_PUBLIC_OFFCHAIN_BASE_URL="${NEXT_PUBLIC_OFFCHAIN_BASE_URL:-${PUBLIC_BASE_URL:-http://localhost:8788}}"
  export NEXT_PUBLIC_OFFCHAIN_ENABLED="${NEXT_PUBLIC_OFFCHAIN_ENABLED:-true}"

  export NEXT_PUBLIC_CORE_CONTRACT_ADDRESS="${NEXT_PUBLIC_CORE_CONTRACT_ADDRESS:-${CORE_CONTRACT_ADDRESS:-${INDEXER_CORE_CONTRACT_ADDRESS:-}}}"
  export NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS="${NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS:-${ESCROW_CONTRACT_ADDRESS:-${INDEXER_ESCROW_CONTRACT_ADDRESS:-}}}"
  export NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS="${NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS:-${INVESTMENT_CONTRACT_ADDRESS:-${INDEXER_INVESTMENT_CONTRACT_ADDRESS:-}}}"

  if [ -z "${INDEXER_ENABLED:-}" ] && [ -n "${NEXT_PUBLIC_CORE_CONTRACT_ADDRESS:-}" ] && [ -n "${SEPOLIA_RPC_URL:-}" ]; then
    export INDEXER_ENABLED=true
  fi

  export INDEXER_RPC_URL="${INDEXER_RPC_URL:-${SEPOLIA_RPC_URL:-}}"
  export INDEXER_CORE_CONTRACT_ADDRESS="${INDEXER_CORE_CONTRACT_ADDRESS:-${CORE_CONTRACT_ADDRESS:-${NEXT_PUBLIC_CORE_CONTRACT_ADDRESS:-}}}"
  export INDEXER_ESCROW_CONTRACT_ADDRESS="${INDEXER_ESCROW_CONTRACT_ADDRESS:-${ESCROW_CONTRACT_ADDRESS:-${NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS:-}}}"
  export INDEXER_INVESTMENT_CONTRACT_ADDRESS="${INDEXER_INVESTMENT_CONTRACT_ADDRESS:-${INVESTMENT_CONTRACT_ADDRESS:-${NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS:-}}}"
  export INDEXER_START_BLOCK="${INDEXER_START_BLOCK:-${SEPOLIA_START_BLOCK:-}}"
  export PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-http://localhost:8788}"
}
