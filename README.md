# DPP Group 17

## 1. Project Overview

This repository contains a Digital Product Passport (DPP) system split into three layers:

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
│  ├─ scripts/
│  │  └─ dev.sh
│  ├─ data/
│  │  ├─ keys/
│  │  │  └─ README.md
│  │  ├─ storage/
│  │  │  ├─ evidence/
│  │  │  └─ metadata/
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
│  │     └─ localObjectStorage.mjs
│  ├─ tests/
│  │  ├─ evidenceSigner.test.mjs
│  │  ├─ appHelpers.test.mjs
│  │  └─ hashCore.test.mjs
│  ├─ .env.example
│  └─ package.json
├─ scripts/
│  ├─ bootstrap-demo.sh
│  ├─ runAll.sh
│  ├─ runChecks.sh
│  ├─ runFrontend.sh
│  └─ runServices.sh
├─ docs/
│  ├─ project-structure.md
│  └─ development-guide.md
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
- `data/`: signing keys and storage artifacts
- `scripts/dev.sh`: backend development startup script


### 3.4 `scripts/` - Project-level helpers

- `runServices.sh`: start the off-chain services
- `runFrontend.sh`: start the frontend and configure the default off-chain endpoint
- `runChecks.sh`: run backend tests and frontend TypeScript type checking
- `runAll.sh`: start the off-chain services and frontend together
- `bootstrap-demo.sh`: generate `.env` files for a deployed Neon + R2 demo stack, then optionally start the app


### 3.5 `docs/` - Project documentation

- `project-structure.md`: detailed explanation of the directory layout and module responsibilities
- `development-guide.md`: local development, startup, and integration guide

## 4. Quick Start

### 4.1 Local development (recommended first)

```bash
cd /.../DPP_Group17
./scripts/runAll.sh
```

### 4.2 Run checks

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```
