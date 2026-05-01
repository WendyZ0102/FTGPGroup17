# Deployment Guide: Vercel + Neon + Cloudflare R2

This guide is for low-cost production-like deployment with durable persistence.

## 1. Architecture

- Frontend: Vercel (Next.js)
- Backend service: Any Node.js host (Render/Fly/Railway/etc.)
- Database: Neon Postgres
- Object storage: Cloudflare R2 (S3-compatible)

## 2. Create managed resources

1. Neon
- Create `dpp-group17-dev`, `dpp-group17-staging`, `dpp-group17-prod` projects (or at least dev/prod).
- Copy two connection strings per environment:
  - pooled (runtime): `DATABASE_URL`
  - direct (migration/admin): `DIRECT_URL`

2. Cloudflare R2
- Create one bucket per environment:
  - `dpp-group17-dev`
  - `dpp-group17-staging`
  - `dpp-group17-prod`
- Create S3 API access key with least privilege for those buckets.
- Configure public access path (custom domain or `r2.dev`) and CORS.

## 3. Backend environment variables

Use `services/.env.example` as base.

Required core settings:

```bash
APP_ENV=production
PORT=8788
PUBLIC_BASE_URL=https://<your-backend-domain>
ALLOWED_ORIGIN=https://<your-vercel-domain>

DATABASE_DRIVER=postgres
DATABASE_URL=postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<db>?sslmode=require
DIRECT_URL=postgresql://<user>:<password>@<endpoint>.<region>.aws.neon.tech/<db>?sslmode=require

STORAGE_DRIVER=s3
STORAGE_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
STORAGE_REGION=auto
STORAGE_BUCKET=dpp-group17-prod
STORAGE_ACCESS_KEY_ID=<key-id>
STORAGE_SECRET_ACCESS_KEY=<secret>
STORAGE_PUBLIC_BASE_URL=https://pub-<bucket>.<accountid>.r2.dev
STORAGE_PREFIX=production/v4
STORAGE_FORCE_PATH_STYLE=true
```

## 4. Frontend environment variables (Vercel)

```bash
NEXT_PUBLIC_OFFCHAIN_BASE_URL=https://<your-backend-domain>
NEXT_PUBLIC_OFFCHAIN_ENABLED=true
NEXT_PUBLIC_CORE_CONTRACT_ADDRESS=0x810A229aAA578484be7601f0231CBE674ba8F953
NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS=0x461a8871cf4cda422496763CC11b9A0A8a24d7f8
NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS=0xd3C154BB072299d38bB43b893bf8749EabbBDF26
```

## 5. Multi-environment setup

Use templates:

- `services/.env.development.example`
- `services/.env.staging.example`
- `services/.env.production.example`

Recommended mapping:

- Vercel `Development` -> backend `APP_ENV=development`
- Vercel `Preview` -> backend `APP_ENV=staging`
- Vercel `Production` -> backend `APP_ENV=production`

Each environment should use isolated Neon DB + R2 bucket.
