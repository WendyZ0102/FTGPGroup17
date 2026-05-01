# Development and Integration Guide

## 1. Prerequisites

- Node.js 22+ (recommended)
- npm
- A browser wallet such as MetaMask
- A deployed product passport contract address

## 2. Local Development

This section is for local-only startup. It stays unchanged for phase-1 cloud deployment work.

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
- Database: SQLite-only (single local file) for portable local startup
- Storage directory: `./data/storage`
- Key directory: `./data/keys`

You can copy `.env.example` to `.env` and then override the values for your local environment.
The backend loads `services/.env` automatically on startup, so after the file is configured you can use the normal `npm run dev` command.

SQLite mode:

```bash
DATABASE_DRIVER=sqlite
DATABASE_FILE_PATH=./data/dpp.sqlite
```

Legacy configs:

- If an older local `.env.local` still sets `DATABASE_DRIVER=postgres`, the service now normalizes it to sqlite at startup.
- You can still update the file to `DATABASE_DRIVER=sqlite` manually, but it is no longer required for local development.

Legacy file name migration:

- If an older local file `services/data/offchain.sqlite` exists, startup will automatically rename it to `services/data/dpp.sqlite` (including `-shm` / `-wal` sidecar files when present).
- This migration only runs when the default SQLite path is used.

Optional admin protection for backend write/admin routes:

```bash
ADMIN_API_KEY=replace-with-a-strong-secret
```

When configured, requests to `/v4/admin/*`, `/v4/metadata/prepare`, `/v4/trace/prepare`, and `/v4/evidence/upload`
must include one of:
- `Authorization: Bearer <ADMIN_API_KEY>`
- `x-admin-key: <ADMIN_API_KEY>`

The evidence verification endpoint and the read-only storage/timeline endpoints remain public.

Frontend local env reference:

- File: `frontend/.env.example`
- Fallback behavior: if `NEXT_PUBLIC_OFFCHAIN_BASE_URL` is empty, frontend runtime uses `http://localhost:8788`

Cloud demo related frontend vars:

- `NEXT_PUBLIC_OFFCHAIN_BASE_URL`
- `NEXT_PUBLIC_OFFCHAIN_ENABLED`
- `NEXT_PUBLIC_CORE_CONTRACT_ADDRESS`
- `NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS`
- `NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS`

## 4. Cloud Deployment (Vercel + Render)

For the "Vercel + Render only" deployment path, follow:

- [docs/deployment-vercel-render.md](/Users/yulinqiao/Desktop/FTGPFinal/DPP_Group17/docs/deployment-vercel-render.md)

Phase-1 cloud rules:

- Keep `DATABASE_DRIVER=sqlite`
- Keep `INDEXER_ENABLED=false`
- Do not require RPC API keys
- Use backend health check: `/v4/health`
- Configure `ALLOWED_ORIGIN` to include Vercel domain and localhost domains

## 5. Validation Command

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```

This command runs:

1. Backend tests: `services/tests/*.test.mjs`
2. Frontend type checking: `tsc --noEmit` in `frontend`

When `INDEXER_ENABLED=true`, the off-chain service indexes both core DPP events and V5 finance events. Core events populate the product timeline, while finance events also populate SQLite ledger tables for investment mints, investment redemptions, and payment allocations.

## 6. Common Issues

### 6.1 The frontend cannot reach the off-chain service

Check:

- Whether the backend is running on port `8788`
- Whether `NEXT_PUBLIC_OFFCHAIN_BASE_URL` is set correctly
- Whether the browser is blocking cross-origin requests

### 6.2 The wallet connects successfully but the transaction fails

Check:

- Whether you have switched to the target chain, defaulting to Sepolia
- Whether the contract address is correct
- Whether the current wallet has the required role permissions

### 6.3 Evidence upload cannot be verified

Check:

- Whether the key files exist under `services/data/keys`
- Whether the returned `recordId` is valid
- Whether the verification request uses the same record

### 6.4 Render free tier restarted and demo data disappeared

Check:

- Whether backend SQLite and storage files were reset on restart/redeploy
- Recreate demo data if needed (expected behavior for this phase-1 setup)
