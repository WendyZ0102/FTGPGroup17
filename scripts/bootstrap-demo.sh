#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
FRONTEND_ENV_PATH="$ROOT_DIR/frontend/.env.local"
SERVICES_ENV_PATH="$ROOT_DIR/services/.env.local"

CORE_ADDRESS=""
ESCROW_ADDRESS=""
INVESTMENT_ADDRESS=""
RPC_URL=""
START_BLOCK=""
PUBLIC_BASE_URL="http://localhost:8788"
POSTGRES_CONNECTION_STRING="postgres://localhost:5432/dpp_group17"
POSTGRES_SSL="false"
ALLOWED_ORIGIN="http://localhost:3000,http://localhost:3001"
INDEXER_BLOCK_BATCH_SIZE="10"
INDEXER_MAX_BATCHES_PER_RUN="1"
CONFIG_FILE=""
WRITE_ONLY="false"

usage() {
  cat <<'EOF'
Usage:
  ./scripts/bootstrap-demo.sh --core 0x... --escrow 0x... --investment 0x... --rpc https://...
  ./scripts/bootstrap-demo.sh --config /path/to/demo.env

Options:
  --core          Core contract address
  --escrow        Escrow contract address
  --investment    Investment contract address
  --rpc           Sepolia HTTPS RPC URL
  --start-block   Optional indexer start block
  --public-base   Optional backend public base URL (default: http://localhost:8788)
  --postgres      Optional postgres connection string (default: postgres://localhost:5432/dpp_group17)
  --postgres-ssl  Optional postgres SSL flag: true|false (default: false)
  --allowed-origin Optional comma-separated frontend origins (default: http://localhost:3000,http://localhost:3001)
  --block-batch-size Optional indexer eth_getLogs block batch size (default: 10)
  --max-batches-per-run Optional indexer batches processed per module per poll (default: 1)
  --config        Load values from a shell-style env file
  --write-only    Only write .env.local files, do not start services
  --help          Show this message
EOF
}

load_config_file() {
  local config_path="$1"
  if [ ! -f "$config_path" ]; then
    printf '[bootstrap-demo] config file not found: %s\n' "$config_path" >&2
    exit 1
  fi

  # shellcheck disable=SC1090
  source "$config_path"

  CORE_ADDRESS="${CORE_ADDRESS:-${NEXT_PUBLIC_CORE_CONTRACT_ADDRESS:-${INDEXER_CORE_CONTRACT_ADDRESS:-${CORE_CONTRACT_ADDRESS:-}}}}"
  ESCROW_ADDRESS="${ESCROW_ADDRESS:-${NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS:-${INDEXER_ESCROW_CONTRACT_ADDRESS:-${ESCROW_CONTRACT_ADDRESS:-}}}}"
  INVESTMENT_ADDRESS="${INVESTMENT_ADDRESS:-${NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS:-${INDEXER_INVESTMENT_CONTRACT_ADDRESS:-${INVESTMENT_CONTRACT_ADDRESS:-}}}}"
  RPC_URL="${RPC_URL:-${INDEXER_RPC_URL:-${SEPOLIA_RPC_URL:-}}}"
  START_BLOCK="${START_BLOCK:-${INDEXER_START_BLOCK:-${SEPOLIA_START_BLOCK:-}}}"
  PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-${NEXT_PUBLIC_OFFCHAIN_BASE_URL:-${PUBLIC_BASE_URL:-http://localhost:8788}}}"
  POSTGRES_CONNECTION_STRING="${POSTGRES_CONNECTION_STRING:-${DATABASE_URL:-postgres://localhost:5432/dpp_group17}}"
  POSTGRES_SSL="${POSTGRES_SSL:-false}"
  ALLOWED_ORIGIN="${ALLOWED_ORIGIN:-http://localhost:3000,http://localhost:3001}"
  INDEXER_BLOCK_BATCH_SIZE="${INDEXER_BLOCK_BATCH_SIZE:-10}"
  INDEXER_MAX_BATCHES_PER_RUN="${INDEXER_MAX_BATCHES_PER_RUN:-1}"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --core)
      CORE_ADDRESS="${2:-}"
      shift 2
      ;;
    --escrow)
      ESCROW_ADDRESS="${2:-}"
      shift 2
      ;;
    --investment)
      INVESTMENT_ADDRESS="${2:-}"
      shift 2
      ;;
    --rpc)
      RPC_URL="${2:-}"
      shift 2
      ;;
    --start-block)
      START_BLOCK="${2:-}"
      shift 2
      ;;
    --public-base)
      PUBLIC_BASE_URL="${2:-}"
      shift 2
      ;;
    --postgres)
      POSTGRES_CONNECTION_STRING="${2:-}"
      shift 2
      ;;
    --postgres-ssl)
      POSTGRES_SSL="${2:-}"
      shift 2
      ;;
    --allowed-origin)
      ALLOWED_ORIGIN="${2:-}"
      shift 2
      ;;
    --block-batch-size)
      INDEXER_BLOCK_BATCH_SIZE="${2:-}"
      shift 2
      ;;
    --max-batches-per-run)
      INDEXER_MAX_BATCHES_PER_RUN="${2:-}"
      shift 2
      ;;
    --config)
      CONFIG_FILE="${2:-}"
      shift 2
      ;;
    --write-only)
      WRITE_ONLY="true"
      shift
      ;;
    --help)
      usage
      exit 0
      ;;
    *)
      printf '[bootstrap-demo] unknown argument: %s\n' "$1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [ -n "$CONFIG_FILE" ]; then
  load_config_file "$CONFIG_FILE"
fi

if [ -z "$CORE_ADDRESS" ] || [ -z "$ESCROW_ADDRESS" ] || [ -z "$INVESTMENT_ADDRESS" ]; then
  printf '[bootstrap-demo] core / escrow / investment addresses are required.\n' >&2
  usage >&2
  exit 1
fi

if [ -z "$RPC_URL" ]; then
  printf '[bootstrap-demo] RPC URL is required.\n' >&2
  usage >&2
  exit 1
fi

cat > "$FRONTEND_ENV_PATH" <<EOF
NEXT_PUBLIC_OFFCHAIN_BASE_URL=$PUBLIC_BASE_URL
NEXT_PUBLIC_CORE_CONTRACT_ADDRESS=$CORE_ADDRESS
NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS=$ESCROW_ADDRESS
NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS=$INVESTMENT_ADDRESS
EOF

cat > "$SERVICES_ENV_PATH" <<EOF
PORT=8788
PUBLIC_BASE_URL=$PUBLIC_BASE_URL
ALLOWED_ORIGIN=$ALLOWED_ORIGIN
DATABASE_DRIVER=postgres
POSTGRES_CONNECTION_STRING=$POSTGRES_CONNECTION_STRING
POSTGRES_SSL=$POSTGRES_SSL
STORAGE_ROOT_DIR=./data/storage
DATABASE_FILE_PATH=./data/offchain.sqlite
INDEXER_ENABLED=true
INDEXER_RPC_URL=$RPC_URL
INDEXER_CONTRACT_ADDRESS=
INDEXER_CORE_CONTRACT_ADDRESS=$CORE_ADDRESS
INDEXER_ESCROW_CONTRACT_ADDRESS=$ESCROW_ADDRESS
INDEXER_INVESTMENT_CONTRACT_ADDRESS=$INVESTMENT_ADDRESS
INDEXER_START_BLOCK=$START_BLOCK
INDEXER_POLL_INTERVAL_MS=15000
INDEXER_BLOCK_BATCH_SIZE=$INDEXER_BLOCK_BATCH_SIZE
INDEXER_MAX_BATCHES_PER_RUN=$INDEXER_MAX_BATCHES_PER_RUN
EOF

printf '[bootstrap-demo] wrote %s\n' "$FRONTEND_ENV_PATH"
printf '[bootstrap-demo] wrote %s\n' "$SERVICES_ENV_PATH"

if [ "$WRITE_ONLY" = "true" ]; then
  printf '[bootstrap-demo] write-only mode; not starting services.\n'
  exit 0
fi

exec "$ROOT_DIR/scripts/runAll.sh"
