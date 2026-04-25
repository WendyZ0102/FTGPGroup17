# Development and Integration Guide

## 1. Prerequisites

- Node.js 20+ (22 recommended)
- npm
- A browser wallet such as MetaMask
- A deployed product passport contract address

## 2. Startup Order

### 2.1 Start the off-chain services

```bash
cd /.../DPP_Group17
./scripts/runServices.sh
```

Default address: `http://localhost:8788`

### 2.2 Start the frontend

```bash
cd /.../DPP_Group17
./scripts/runFrontend.sh
```

Default address: `http://localhost:3000`

## 3. Environment Variables

Backend default configuration reference:

- File: `services/.env.example`
- Database: PostgreSQL by default for the team demo, with SQLite still available for local fallback
- Storage directory: `./data/storage`
- Key directory: `./data/keys`

You can copy `.env.example` to `.env` and then override the values for your local environment.
The backend loads `services/.env` automatically on startup, so after the file is configured you can use the normal `npm run dev` command.

PostgreSQL mode:

```bash
DATABASE_DRIVER=postgres
POSTGRES_CONNECTION_STRING=postgres://postgres:postgres@localhost:5432/dpp_group17
```

SQLite fallback mode:

```bash
DATABASE_DRIVER=sqlite
DATABASE_FILE_PATH=./data/offchain.sqlite
```

## 4. Validation Command

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```

This command runs:

1. Backend tests: `services/tests/*.test.mjs`
2. Frontend type checking: `tsc --noEmit` in `frontend`

When `INDEXER_ENABLED=true`, the off-chain service indexes both core DPP events and V5 finance events. Core events populate the product timeline, while finance events also populate PostgreSQL ledger tables such as investment mints, capital withdrawals, return-pool deposits, investment redemptions, payment allocations, and payment redemptions.

## 5. Common Issues

### 5.1 The frontend cannot reach the off-chain service

Check:

- Whether the backend is running on port `8788`
- Whether `NEXT_PUBLIC_OFFCHAIN_BASE_URL` is set correctly
- Whether the browser is blocking cross-origin requests

### 5.2 The wallet connects successfully but the transaction fails

Check:

- Whether you have switched to the target chain, defaulting to Sepolia
- Whether the contract address is correct
- Whether the current wallet has the required role permissions

### 5.3 Evidence upload cannot be verified

Check:

- Whether the key files exist under `services/data/keys`
- Whether the returned `recordId` is valid
- Whether the verification request uses the same record
