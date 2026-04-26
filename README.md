# DPP Group 17

## 1. Project Overview

This repository contains a Digital Product Passport (DPP) system split into three layers:

- `contracts/` for on-chain business logic
- `services/` for off-chain storage, indexing, signing, and aggregation APIs
- `frontend/` for user interaction and visual workflows

The current deployable stack uses core registry contracts plus separate escrow and investment modules, a SQLite-backed off-chain service, and a route-based Next.js frontend. The backend now normalizes legacy `DATABASE_DRIVER=postgres` values to sqlite so older local `.env.local` files keep working without code changes. The goal of this structure is to keep contract logic, backend logic, and UI logic separated so each layer can evolve independently.

Operational notes:

- The frontend keeps the admin API key only in browser memory for the current session.
- The off-chain storage endpoint returns evidence and metadata as forced downloads to avoid same-origin active-content execution.
- The admin console includes a recent system-event feed for role and pause activity indexed from the core contract.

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
│  │  └─ dpp.sqlite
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
- `src/database/`: SQLite persistence layer
- `src/indexer/`: on-chain event indexer; on a fresh database it backfills from block `0` unless `INDEXER_START_BLOCK` is set, and it can track either a single legacy registry address or the separate core / escrow / investment module addresses
- `src/storage/`: local object storage
- `src/signing/`: evidence signing and verification
- `tests/`: backend unit tests
- `data/`: local database, sample objects, and signing keys
- `scripts/dev.sh`: backend development startup script

When `ADMIN_API_KEY` is configured, the backend protects `/v4/admin/*`, `/v4/metadata/prepare`, `/v4/trace/prepare`, and `/v4/evidence/upload`.
The frontend keeps that key in memory on `/admin/system` and sends it automatically via `Authorization: Bearer <ADMIN_API_KEY>` or `x-admin-key: <ADMIN_API_KEY>` for those protected off-chain requests during the current browser session.
The evidence verification and read-only endpoints remain public so the frontend can still inspect stored records.
The off-chain service stores runtime-generated Ed25519 key material under `services/data/keys/` and local JSON/binary objects under `services/data/storage/`. The tracked files in those folders are only placeholders or documentation, and the PEM/object payloads are created at runtime.
The product timeline endpoint uses the backend's configured contract addresses by default; the frontend does not need to pass the addresses manually unless you want to override the filter.
If you still have an older local config with `DATABASE_DRIVER=postgres`, startup now treats it as sqlite automatically.

### 3.4 `scripts/` - Project-level helpers

- `runServices.sh`: start the off-chain services
- `runFrontend.sh`: start the frontend and configure the default off-chain endpoint
- `runChecks.sh`: run backend tests and frontend TypeScript type checking
- `runAll.sh`: start the off-chain services and frontend together
- `bootstrap-demo.sh`: generate local `.env` files for a deployed demo stack, then optionally start the app

The admin console also surfaces recent system events such as `RoleGranted`, `RoleRevoked`, `Paused`, and `Unpaused` when the core contract indexer is enabled.

### 3.5 `docs/` - Project documentation

- `project-structure.md`: detailed explanation of the directory layout and module responsibilities
- `development-guide.md`: local development, startup, and integration guide

## 4. Quick Start

### 4.1 Start the full local stack

```bash
cd /.../DPP_Group17
./scripts/runAll.sh
```

This starts the off-chain services and the frontend together.

### 4.2 Run checks

```bash
cd /.../DPP_Group17
./scripts/runChecks.sh
```

This runs `services` unit tests and `frontend` type checking.
