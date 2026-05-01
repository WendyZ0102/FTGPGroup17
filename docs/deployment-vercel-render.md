# Deployment Guide (Vercel + Render + Neon/R2)

> Render-hosted backend for the Neon + R2 stack.
> This replaces the old SQLite/local-files demo path.

## 1. Goal and Scope

This setup runs:

- Frontend on Vercel (Next.js)
- Backend on Render Web Service (Express)
- Database on Neon Postgres
- Object storage on Cloudflare R2

This is the recommended cloud deployment path for the repo.

The repository now also includes:

- `render.yaml` for a Render Blueprint service definition
- `frontend/.env.production.example` for Vercel production values
- production-safe backend env loading that only accepts hosted environment sources

## 2. Architecture

- Browser -> Vercel frontend (`https://ftgp-2526-group17.vercel.app`)
- Frontend -> Render backend API (`https://ftgp2526-group17.onrender.com`)
- Backend data:
  - Neon Postgres
  - Cloudflare R2 object storage

Health endpoint:

- `GET /v4/health`

## 3. Deploy Order

1. Create Neon and Cloudflare R2 resources
2. Deploy backend to Render
3. Configure frontend env values in Vercel
4. Deploy frontend to Vercel
5. Verify cross-origin calls, uploads, and wallet flow

## 4. Render Backend Deployment

### 4.1 Create service

1. Go to Render dashboard and create a new `Web Service`
2. Connect this repository
3. Service settings:
   - Runtime: `Node`
   - Build command: `npm install`
   - Start command: `npm run start`
   - Root directory: `services`

Alternative:

- Create the service from the included `render.yaml` Blueprint and then fill the secret values in the Render dashboard.

### 4.2 Health check

- Health Check Path: `/v4/health`

Expected result:

- HTTP 200
- JSON contains `"ok": true`

### 4.3 Render environment variables

Set these in Render service environment:

| Name | Value |
|---|---|
| `APP_ENV` | `production` |
| `PORT` | `8788` |
| `PUBLIC_BASE_URL` | `https://ftgp2526-group17.onrender.com` |
| `ALLOWED_ORIGIN` | `https://ftgp-2526-group17.vercel.app` |
| `DATABASE_DRIVER` | `postgres` |
| `DATABASE_URL` | `postgresql://<neon-pooled-url>` |
| `DIRECT_URL` | `postgresql://<neon-direct-url>` |
| `STORAGE_DRIVER` | `s3` |
| `STORAGE_ENDPOINT` | `https://4fcdb762dbbffaafba01fb2ae282acdf.r2.cloudflarestorage.com` |
| `STORAGE_REGION` | `auto` |
| `STORAGE_BUCKET` | `dpp` |
| `STORAGE_ACCESS_KEY_ID` | `<r2-access-key-id>` |
| `STORAGE_SECRET_ACCESS_KEY` | `<r2-secret-access-key>` |
| `STORAGE_PUBLIC_BASE_URL` | `https://pub-59972b7ca44949c3a38d5d65914a1243.r2.dev` |
| `STORAGE_PREFIX` | `production/v4` |
| `STORAGE_FORCE_PATH_STYLE` | `true` |
| `INDEXER_ENABLED` | `true` or `false` |
| `ADMIN_API_KEY` | optional |

If `INDEXER_ENABLED=true`, also provide:

- `INDEXER_RPC_URL`
- `INDEXER_CORE_CONTRACT_ADDRESS`
- `INDEXER_ESCROW_CONTRACT_ADDRESS`
- `INDEXER_INVESTMENT_CONTRACT_ADDRESS`
- `INDEXER_START_BLOCK`

Current deployed public values:

- `INDEXER_CORE_CONTRACT_ADDRESS=0x810A229aAA578484be7601f0231CBE674ba8F953`
- `INDEXER_ESCROW_CONTRACT_ADDRESS=0x461a8871cf4cda422496763CC11b9A0A8a24d7f8`
- `INDEXER_INVESTMENT_CONTRACT_ADDRESS=0xd3C154BB072299d38bB43b893bf8749EabbBDF26`
- `INDEXER_START_BLOCK=10724648`

## 5. Vercel Frontend Deployment

### 5.1 Create project

1. Go to Vercel and import this repository
2. Set Root Directory to `frontend`
3. Framework Preset should be Next.js

### 5.2 Vercel environment variables

Set these in Vercel Production environment:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_OFFCHAIN_BASE_URL` | `https://ftgp2526-group17.onrender.com` |
| `NEXT_PUBLIC_OFFCHAIN_ENABLED` | `true` |
| `NEXT_PUBLIC_CORE_CONTRACT_ADDRESS` | `0x810A229aAA578484be7601f0231CBE674ba8F953` |
| `NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS` | `0x461a8871cf4cda422496763CC11b9A0A8a24d7f8` |
| `NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS` | `0xd3C154BB072299d38bB43b893bf8749EabbBDF26` |

Then trigger a new deployment.

You can use `frontend/.env.production.example` as the source template when copying these values into Vercel.

## 6. CORS Rules

Backend CORS allows:

- requests with no `Origin` header
- browser requests from domains listed in `ALLOWED_ORIGIN`

For cloud deployment, make sure `ALLOWED_ORIGIN` includes:

- `https://ftgp-2526-group17.vercel.app`

## 7. Verification Checklist

1. Open Vercel URL and confirm page loads
2. Open `https://ftgp2526-group17.onrender.com/v4/health` and confirm HTTP 200
3. From frontend, trigger an off-chain API action and confirm request succeeds
4. Upload or prepare evidence and confirm R2 objects appear in the bucket
5. Connect MetaMask and verify wallet account is shown

## 8. Troubleshooting

### 8.1 CORS error in browser

- Check `ALLOWED_ORIGIN` contains the exact Vercel production domain
- Confirm no trailing slash in domain values

### 8.2 Frontend cannot reach backend

- Check `NEXT_PUBLIC_OFFCHAIN_BASE_URL` points to `https://ftgp2526-group17.onrender.com`
- Redeploy Vercel after env var changes
- Check Render service is healthy on `/v4/health`

### 8.3 Backend fails on startup

- Confirm `DATABASE_URL` and `DIRECT_URL` are valid Neon strings
- Confirm `PUBLIC_BASE_URL` is exactly `https://ftgp2526-group17.onrender.com`
- Do not include a duplicated protocol such as `https://https://...`
- Confirm all required `STORAGE_*` values are set
- Confirm `STORAGE_PUBLIC_BASE_URL` is the public bucket URL, not the S3 API endpoint
