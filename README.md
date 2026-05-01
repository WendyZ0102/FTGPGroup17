# DPP Group 17

## 1. Project Overview

This repository contains a Digital Product Passport (DPP) system split into four layers:

- `contracts/` for on-chain business logic
- `services/` for off-chain storage, indexing, signing, and aggregation APIs
- `frontend/` for user interaction and visual workflows


## 2. Repository Structure

```text
DPP_Group17/
├─ contracts/
│  ├─ ProductPassportCoreRegistry.sol
│  ├─ ProductPassportEscrowModule.sol
│  ├─ ProductPassportInvestmentModule.sol
│  ├─ interfaces/
│  │  └─ IProductPassportCoreRegistry.sol
│  ├─ core/
│  │  ├─ ProductPassportErrors.sol
│  │  ├─ ProductPassportEvents.sol
│  │  ├─ ProductPassportStorage.sol
│  │  └─ ProductPassportTypes.sol
│  └─ finance/
│     ├─ ProductPassportFinanceErrors.sol
│     ├─ ProductPassportFinanceEvents.sol
│     └─ ProductPassportFinanceTypes.sol
├─ frontend/
│  ├─ app/
│  │  ├─ admin/
│  │  │  ├─ roles/page.tsx
│  │  │  └─ system/page.tsx
│  │  ├─ finance/
│  │  │  ├─ escrow/page.tsx
│  │  │  └─ investment/page.tsx
│  │  ├─ operations/
│  │  │  ├─ metadata/page.tsx
│  │  │  ├─ status/page.tsx
│  │  │  ├─ trace/page.tsx
│  │  │  └─ verify/page.tsx
│  │  ├─ product/
│  │  │  ├─ lookup/page.tsx
│  │  │  └─ register/page.tsx
│  │  ├─ globals.css
│  │  ├─ layout.tsx
│  │  └─ page.tsx
│  ├─ components/
│  │  ├─ ActionPanel.tsx
│  │  ├─ AdminRoleManager.tsx
│  │  ├─ ContractSettingsPanel.tsx
│  │  ├─ EscrowPanel.tsx
│  │  ├─ FinancePanel.tsx
│  │  ├─ Navbar.tsx
│  │  ├─ ProductLookup.tsx
│  │  ├─ RegistrationForm.tsx
│  │  ├─ layout/
│  │  │  └─ AppShell.tsx
│  │  └─ navigation/
│  │     └─ PrimaryNav.tsx
│  ├─ lib/
│  │  ├─ Web3Context.tsx
│  │  ├─ contractABI.ts
│  │  ├─ contractFinanceABI.ts
│  │  ├─ contractService.ts
│  │  ├─ financialContractService.ts
│  │  ├─ hashCore.ts
│  │  ├─ offchainService.ts
│  │  ├─ roleMatrix.ts
│  │  ├─ runtimeConfig.ts
│  │  └─ walletService.ts
│  ├─ types/
│  │  └─ ethereumGlobal.d.ts
│  ├─ next.config.ts
│  ├─ package.json
│  ├─ postcss.config.mjs
│  └─ tsconfig.json
├─ services/
│  ├─ data/
│  │  └─ keys/
│  │     └─ README.md
│  ├─ src/
│  │  ├─ app.mjs
│  │  ├─ config.mjs
│  │  ├─ server.mjs
│  │  ├─ core/
│  │  │  └─ hashCore.mjs
│  │  ├─ database/
│  │  │  └─ database.mjs
│  │  ├─ indexer/
│  │  │  └─ contractIndexer.mjs
│  │  ├─ routes/
│  │  │  ├─ adminRoutes.mjs
│  │  │  ├─ evidenceRoutes.mjs
│  │  │  ├─ healthRoutes.mjs
│  │  │  ├─ prepareRoutes.mjs
│  │  │  └─ timelineRoutes.mjs
│  │  ├─ signing/
│  │  │  └─ evidenceSigner.mjs
│  │  └─ storage/
│  │     ├─ objectStorage.mjs
│  │     └─ s3ObjectStorage.mjs
│  ├─ tests/
│  │  ├─ evidenceSigner.test.mjs
│  │  ├─ appHelpers.test.mjs
│  │  └─ hashCore.test.mjs
│  ├─ .env.example
│  └─ package.json
├─ scripts/
│  └─ runChecks.sh
├─ render.yaml
├─ docs/
│  ├─ deployment-vercel-render.md
│  ├─ final-demo-addresses.md
│  └─ project-structure.md
├─ .github/workflows/ci.yml
├─ LICENSE
└─ remix.config.json
```

## 3. Folder Responsibilities

### 3.1 `contracts/` - On-chain layer

- `ProductPassportCoreRegistry.sol`: core product passport workflow, including registration, status management, verification, and permission checks
- `core/ProductPassportTypes.sol`: product status enums and product data structures
- `core/ProductPassportErrors.sol`: core business custom errors
- `core/ProductPassportEvents.sol`: core business events
- `core/ProductPassportStorage.sol`: permission rules, state machine, and shared internal logic
- `finance/ProductPassportFinanceTypes.sol`: investment term and investor position structures
- `finance/ProductPassportFinanceErrors.sol`: payment and investment module errors
- `finance/ProductPassportFinanceEvents.sol`: payment and investment module events

### 3.2 `frontend/` - UI and interaction layer

- `app/`: Next.js entry pages and global styles, including `/admin/system` for wallet and contract settings
- `components/`: feature-oriented UI components for lookup, registration, management, settings, finance, and administration
- `lib/`: wallet integration, contract calls, off-chain API calls, role matrix, finance helpers, hashing utilities, and in-memory admin-key helpers
- `types/ethereumGlobal.d.ts`: browser wallet injection type definitions
- `package.json`: frontend dependencies and scripts

### 3.3 `services/` - Off-chain service layer

- `src/`: core backend code
- `src/routes/`: HTTP API routes for health, prepare, evidence, timeline, and admin flows
- `src/database/`: Postgres (Neon) persistence layer
- `src/indexer/`: on-chain event indexer; on a fresh database it backfills from block `0` unless `INDEXER_START_BLOCK` is set, and it can track either a single legacy registry address or the separate core / escrow / investment module addresses
- `src/storage/`: object storage layer (Cloudflare R2 via S3 API)
- `src/signing/`: evidence signing and verification
- `tests/`: backend unit tests
- `data/`: signing keys used by the hosted backend


### 3.4 `scripts/` - Project-level helpers

- `runChecks.sh`: run backend tests and frontend TypeScript type checking
- `render.yaml`: Render Blueprint for the hosted backend service


### 3.5 `docs/` - Project documentation

- `project-structure.md`: detailed explanation of the directory layout and module responsibilities
- `deployment-vercel-render.md`: Vercel + Render + Neon + R2 deployment guide
- `final-demo-addresses.md`: Sepolia contract and role mapping used by the project

## 4. Quick Start

### 4.1 Run checks

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```

## 5. Recommended Cloud Deployment

The repository is now aligned to the following hosted architecture:

- Frontend: Vercel
- Backend API: Render Web Service
- Database: Neon Postgres
- Object storage: Cloudflare R2

Cloud deployment resources in the repo:

- `docs/deployment-vercel-render.md`
- `render.yaml`
- `frontend/.env.production.example`
- `services/.env.production.example`

Important deployment behavior:

- The repository no longer contains a built-in local-development config path; Render and Vercel environment variables are the source of truth.
- The backend supports wildcard CORS entries such as `https://<project>-*.vercel.app` for Vercel Preview deployments.
- Frontend runtime hints now surface whether the backend is configured, reducing deployment misconfiguration during testing.
