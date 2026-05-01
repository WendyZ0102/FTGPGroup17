# Deployment Guide (Vercel + Render Only)

> Legacy demo path using SQLite and local files.
> For production-grade persistence and multi-environment deployment, use [docs/deployment-vercel-neon-r2.md](/Users/yulinqiao/Desktop/FTGPFinal/DPP_Group17/docs/deployment-vercel-neon-r2.md).

## 1. Goal and Scope

This guide is the phase-1 "minimum effort cloud demo" path:

- Frontend on Vercel (Next.js)
- Backend on Render Web Service (Express + SQLite + local file storage)
- Wallet connection uses user MetaMask directly
- No extra third-party service account and no RPC API key required

This is a demo deployment target, not a production durability target.

## 2. Architecture

- Browser -> Vercel frontend (`https://<vercel-project>.vercel.app`)
- Frontend -> Render backend API (`https://<render-service>.onrender.com`)
- Backend data:
  - SQLite file: `./data/dpp.sqlite`
  - Object storage dir: `./data/storage`

Health endpoint:

- `GET /v4/health`

## 3. Deploy Order

1. Deploy backend to Render first
2. Configure frontend env values in Vercel with backend URL and contract addresses
3. Deploy frontend to Vercel
4. Verify cross-origin calls and wallet flow

## 4. Render Backend Deployment

## 4.1 Create service

1. Go to Render dashboard and create a new `Web Service`
2. Connect this repository
3. Service settings:
   - Runtime: `Node`
   - Build command: `npm install`
   - Start command: `npm run dev`
   - Root directory: `services`

## 4.2 Health check

- Health Check Path: `/v4/health`

Expected result:

- HTTP 200
- JSON contains `"ok": true`

## 4.3 Render environment variables

Set these in Render service environment:

| Name | Value |
|---|---|
| `PORT` | `8788` |
| `PUBLIC_BASE_URL` | `https://<render-service>.onrender.com` |
| `ALLOWED_ORIGIN` | `https://<vercel-project>.vercel.app,http://localhost:3000,http://localhost:3001` |
| `DATABASE_DRIVER` | `sqlite` |
| `DATABASE_FILE_PATH` | `./data/dpp.sqlite` |
| `STORAGE_ROOT_DIR` | `./data/storage` |
| `INDEXER_ENABLED` | `false` |
| `ADMIN_API_KEY` | optional |

Keep these empty in phase-1 demo:

- `INDEXER_RPC_URL`
- `INDEXER_CORE_CONTRACT_ADDRESS`
- `INDEXER_ESCROW_CONTRACT_ADDRESS`
- `INDEXER_INVESTMENT_CONTRACT_ADDRESS`

## 5. Vercel Frontend Deployment

## 5.1 Create project

1. Go to Vercel and import this repository
2. Set Root Directory to `frontend`
3. Framework Preset should be Next.js

## 5.2 Vercel environment variables

Set these in Vercel Production environment:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_OFFCHAIN_BASE_URL` | `https://<render-service>.onrender.com` |
| `NEXT_PUBLIC_OFFCHAIN_ENABLED` | `true` |
| `NEXT_PUBLIC_CORE_CONTRACT_ADDRESS` | `<your-core-contract-address>` |
| `NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS` | `<your-escrow-contract-address>` |
| `NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS` | `<your-investment-contract-address>` |

Then trigger a new deployment.

## 6. CORS Rules (Important)

Backend CORS allows:

- requests with no `Origin` header (Render health checks, server-to-server checks)
- browser requests from domains listed in `ALLOWED_ORIGIN`

For cloud demo, make sure `ALLOWED_ORIGIN` includes:

- `https://<vercel-project>.vercel.app`
- `http://localhost:3000`
- `http://localhost:3001`

## 7. Local Development Stays the Same

Current local defaults remain valid:

- Frontend fallback off-chain URL: `http://localhost:8788`
- Backend default port: `8788`
- SQLite local file and local object storage

You can still use:

- `./scripts/runServices.sh`
- `./scripts/runFrontend.sh`
- `./scripts/runAll.sh`

## 8. Verification Checklist

1. Open Vercel URL and confirm page loads
2. Open `https://<render-service>.onrender.com/v4/health` and confirm HTTP 200
3. From frontend, trigger an off-chain API action and confirm request succeeds
4. Connect MetaMask and verify wallet account is shown
5. Trigger Sepolia switch from UI and confirm wallet network changes

## 9. Troubleshooting

### 9.1 CORS error in browser

- Check `ALLOWED_ORIGIN` contains exact Vercel production domain
- Confirm no trailing slash in domain values

### 9.2 Frontend cannot reach backend

- Check `NEXT_PUBLIC_OFFCHAIN_BASE_URL` points to Render URL
- Redeploy Vercel after env var changes
- Check Render service is healthy on `/v4/health`

### 9.3 Wallet connected but contract calls fail

- Confirm three contract addresses are correct for Sepolia
- Confirm wallet is switched to Sepolia
- Confirm caller wallet has required role permissions

## 10. Free Tier Limits and Risks

Known Render free tier behavior:

- service may sleep and wake slowly
- local filesystem is not durable across some restarts/redeploys
- `./data/dpp.sqlite` and `./data/storage` may be reset

This is acceptable for phase-1 cloud demo, but not for production persistence.
