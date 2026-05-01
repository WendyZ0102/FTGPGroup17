# Development and Integration Guide

## 1. Prerequisites

- Node.js 22+
- npm
- Browser wallet (MetaMask)
- Contract addresses (core/escrow/investment)
- Neon Postgres project (recommended)
- Cloudflare R2 bucket and S3 API keys (recommended)

## 2. Local Development

### 2.1 Start backend

```bash
cd /.../DPP_Group17
./scripts/runServices.sh
```

Default: `http://localhost:8788`

### 2.2 Start frontend

```bash
cd /.../DPP_Group17
./scripts/runFrontend.sh
```

Default: `http://localhost:3000`

## 3. Backend Environment Variables

Base file: `services/.env.example`

Production-like default is now:

```bash
DATABASE_DRIVER=postgres
STORAGE_DRIVER=s3
```

Required for Neon + R2:

```bash
DATABASE_URL=postgresql://<pooled-neon-url>
DIRECT_URL=postgresql://<direct-neon-url>

STORAGE_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
STORAGE_REGION=auto
STORAGE_BUCKET=<bucket>
STORAGE_ACCESS_KEY_ID=<key>
STORAGE_SECRET_ACCESS_KEY=<secret>
STORAGE_PUBLIC_BASE_URL=<public-domain>
STORAGE_PREFIX=<environment>/v4
```

Local fallback mode (development only):

```bash
DATABASE_DRIVER=sqlite
DATABASE_FILE_PATH=./data/dpp.sqlite
STORAGE_DRIVER=local
STORAGE_ROOT_DIR=./data/storage
```

Optional admin protection:

```bash
ADMIN_API_KEY=replace-with-a-strong-secret
```

If configured, `/v4/admin/*`, `/v4/metadata/prepare`, `/v4/trace/prepare`, and `/v4/evidence/upload`
require `Authorization: Bearer <ADMIN_API_KEY>` or `x-admin-key: <ADMIN_API_KEY>`.

## 4. Multi-Environment Templates

Use:

- `services/.env.development.example`
- `services/.env.staging.example`
- `services/.env.production.example`

Each environment should use isolated Neon DB and R2 bucket.

## 5. Cloud Deployment

Use this guide:

- [docs/deployment-vercel-neon-r2.md](/Users/yulinqiao/Desktop/FTGPFinal/DPP_Group17/docs/deployment-vercel-neon-r2.md)

## 6. SQLite to Postgres Migration

When you already have local sqlite data:

```bash
cd services
npm run migrate:sqlite-to-postgres -- ./data/dpp.sqlite
```

Migration reads sqlite and upserts into Postgres.

## 7. Validation Command

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```

This runs backend tests and frontend TypeScript checks.
