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
DATABASE_DRIVER="sqlite"
DATABASE_FILE_PATH="./data/dpp.sqlite"
DATABASE_URL=""
DIRECT_URL=""
STORAGE_DRIVER="local"
STORAGE_ROOT_DIR="./data/storage"
STORAGE_ENDPOINT=""
STORAGE_REGION="auto"
STORAGE_BUCKET=""
STORAGE_ACCESS_KEY_ID=""
STORAGE_SECRET_ACCESS_KEY=""
STORAGE_PUBLIC_BASE_URL=""
STORAGE_PREFIX="development/v4"
STORAGE_FORCE_PATH_STYLE="true"
INDEXER_ENABLED="true"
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
  --database-file Optional sqlite database path relative to services/ (default: ./data/dpp.sqlite)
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
  DATABASE_DRIVER="${DATABASE_DRIVER:-sqlite}"
  DATABASE_FILE_PATH="${DATABASE_FILE_PATH:-./data/dpp.sqlite}"
  DATABASE_URL="${DATABASE_URL:-${POSTGRES_CONNECTION_STRING:-}}"
  DIRECT_URL="${DIRECT_URL:-$DATABASE_URL}"
  STORAGE_DRIVER="${STORAGE_DRIVER:-local}"
  STORAGE_ROOT_DIR="${STORAGE_ROOT_DIR:-./data/storage}"
  STORAGE_REGION="${STORAGE_REGION:-auto}"
  STORAGE_FORCE_PATH_STYLE="${STORAGE_FORCE_PATH_STYLE:-true}"
  STORAGE_PREFIX="${STORAGE_PREFIX:-development/v4}"
  INDEXER_ENABLED="${INDEXER_ENABLED:-true}"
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
    --database-file)
      DATABASE_FILE_PATH="${2:-}"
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

if [ "$DATABASE_DRIVER" = "postgres" ] && [ -z "$DATABASE_URL" ]; then
  printf '[bootstrap-demo] DATABASE_URL is required when DATABASE_DRIVER=postgres.\n' >&2
  exit 1
fi

if [ "$STORAGE_DRIVER" = "s3" ]; then
  missing_storage_vars=()
  [ -z "$STORAGE_ENDPOINT" ] && missing_storage_vars+=("STORAGE_ENDPOINT")
  [ -z "$STORAGE_BUCKET" ] && missing_storage_vars+=("STORAGE_BUCKET")
  [ -z "$STORAGE_ACCESS_KEY_ID" ] && missing_storage_vars+=("STORAGE_ACCESS_KEY_ID")
  [ -z "$STORAGE_SECRET_ACCESS_KEY" ] && missing_storage_vars+=("STORAGE_SECRET_ACCESS_KEY")
  [ -z "$STORAGE_PUBLIC_BASE_URL" ] && missing_storage_vars+=("STORAGE_PUBLIC_BASE_URL")
  if [ "${#missing_storage_vars[@]}" -gt 0 ]; then
    printf '[bootstrap-demo] missing storage config for STORAGE_DRIVER=s3: %s\n' "${missing_storage_vars[*]}" >&2
    exit 1
  fi
fi

cat > "$FRONTEND_ENV_PATH" <<EOF
NEXT_PUBLIC_OFFCHAIN_BASE_URL=$PUBLIC_BASE_URL
NEXT_PUBLIC_CORE_CONTRACT_ADDRESS=$CORE_ADDRESS
NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS=$ESCROW_ADDRESS
NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS=$INVESTMENT_ADDRESS
EOF

{
  printf 'PORT=8788\n'
  printf 'PUBLIC_BASE_URL=%s\n' "$PUBLIC_BASE_URL"
  printf 'ALLOWED_ORIGIN=%s\n' "$ALLOWED_ORIGIN"
  printf 'DATABASE_DRIVER=%s\n' "$DATABASE_DRIVER"
  if [ "$DATABASE_DRIVER" = "postgres" ]; then
    printf 'DATABASE_URL=%s\n' "$DATABASE_URL"
    printf 'DIRECT_URL=%s\n' "$DIRECT_URL"
  else
    printf 'DATABASE_FILE_PATH=%s\n' "$DATABASE_FILE_PATH"
  fi
  printf 'STORAGE_DRIVER=%s\n' "$STORAGE_DRIVER"
  if [ "$STORAGE_DRIVER" = "s3" ]; then
    printf 'STORAGE_ENDPOINT=%s\n' "$STORAGE_ENDPOINT"
    printf 'STORAGE_REGION=%s\n' "$STORAGE_REGION"
    printf 'STORAGE_BUCKET=%s\n' "$STORAGE_BUCKET"
    printf 'STORAGE_ACCESS_KEY_ID=%s\n' "$STORAGE_ACCESS_KEY_ID"
    printf 'STORAGE_SECRET_ACCESS_KEY=%s\n' "$STORAGE_SECRET_ACCESS_KEY"
    printf 'STORAGE_PUBLIC_BASE_URL=%s\n' "$STORAGE_PUBLIC_BASE_URL"
    printf 'STORAGE_PREFIX=%s\n' "$STORAGE_PREFIX"
    printf 'STORAGE_FORCE_PATH_STYLE=%s\n' "$STORAGE_FORCE_PATH_STYLE"
  else
    printf 'STORAGE_ROOT_DIR=%s\n' "$STORAGE_ROOT_DIR"
  fi
  printf 'INDEXER_ENABLED=%s\n' "$INDEXER_ENABLED"
  printf 'INDEXER_RPC_URL=%s\n' "$RPC_URL"
  printf 'INDEXER_CONTRACT_ADDRESS=\n'
  printf 'INDEXER_CORE_CONTRACT_ADDRESS=%s\n' "$CORE_ADDRESS"
  printf 'INDEXER_ESCROW_CONTRACT_ADDRESS=%s\n' "$ESCROW_ADDRESS"
  printf 'INDEXER_INVESTMENT_CONTRACT_ADDRESS=%s\n' "$INVESTMENT_ADDRESS"
  printf 'INDEXER_START_BLOCK=%s\n' "$START_BLOCK"
  printf 'INDEXER_POLL_INTERVAL_MS=15000\n'
  printf 'INDEXER_BLOCK_BATCH_SIZE=%s\n' "$INDEXER_BLOCK_BATCH_SIZE"
  printf 'INDEXER_MAX_BATCHES_PER_RUN=%s\n' "$INDEXER_MAX_BATCHES_PER_RUN"
} > "$SERVICES_ENV_PATH"

printf '[bootstrap-demo] wrote %s\n' "$FRONTEND_ENV_PATH"
printf '[bootstrap-demo] wrote %s\n' "$SERVICES_ENV_PATH"

if [ "$WRITE_ONLY" = "true" ]; then
  printf '[bootstrap-demo] write-only mode; not starting services.\n'
  exit 0
fi

exec "$ROOT_DIR/scripts/runAll.sh"
