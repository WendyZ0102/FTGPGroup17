# DPP Group 17

## 1. Project Overview

This repository contains a Digital Product Passport (DPP) system split into three layers:

- `contracts/` for on-chain business logic
- `services/` for off-chain storage, indexing, signing, and aggregation APIs
- `frontend/` for user interaction and visual workflows

The current deployable stack uses core registry contracts plus separate escrow and investment modules, a SQLite-backed off-chain service, and a route-based Next.js frontend. The goal of this structure is to keep contract logic, backend logic, and UI logic separated so each layer can evolve independently.

## 2. Repository Structure

```text
DPP_Group17/
├─ contracts/
│  ├─ ProductPassportCoreRegistry.sol
│  ├─ ProductPassportRegistry.sol   # legacy monolithic registry kept for reference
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
│  │  ├─ globals.css
│  │  ├─ layout.tsx
│  │  └─ page.tsx
│  ├─ components/
│  │  ├─ ActionPanel.tsx
│  │  ├─ AdminRoleManager.tsx
│  │  ├─ ContractSettingsPanel.tsx
│  │  ├─ Navbar.tsx
│  │  ├─ ProductLookup.tsx
│  │  └─ RegistrationForm.tsx
│  ├─ lib/
│  │  ├─ Web3Context.tsx
│  │  ├─ contractABI.ts
│  │  ├─ contractFinanceABI.ts
│  │  ├─ contractService.ts
│  │  ├─ financialContractService.ts
│  │  ├─ financeShared.tsx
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
│  │  ├─ keys/
│  │  │  ├─ evidencePrivateKeyV4.pem
│  │  │  └─ evidencePublicKeyV4.pem
│  │  ├─ storage/
│  │  │  ├─ evidence/
│  │  │  └─ metadata/
│  │  └─ dpp.sqlite
│  ├─ scripts/
│  │  └─ dev.sh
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
│  │  └─ hashCore.test.mjs
│  ├─ .env.example
│  └─ package.json
├─ scripts/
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
- `ProductPassportRegistry.sol`: legacy monolithic registry kept for reference; current deployments use `ProductPassportCoreRegistry.sol`, `ProductPassportEscrowModule.sol`, and `ProductPassportInvestmentModule.sol`
- `core/ProductPassportTypes.sol`: product status enums and product data structures
- `core/ProductPassportErrors.sol`: core business custom errors
- `core/ProductPassportEvents.sol`: core business events
- `core/ProductPassportStorage.sol`: permission rules, state machine, and shared internal logic
- `finance/ProductPassportFinanceTypes.sol`: investment term and investor position structures
- `finance/ProductPassportFinanceErrors.sol`: payment and investment module errors
- `finance/ProductPassportFinanceEvents.sol`: payment and investment module events

### 3.2 `frontend/` - UI and interaction layer

- `app/`: Next.js entry pages and global styles
- `components/`: feature-oriented UI components for lookup, registration, management, settings, and administration
- `lib/`: wallet integration, contract calls, off-chain API calls, role matrix, finance helpers, and hashing utilities
- `types/ethereumGlobal.d.ts`: browser wallet injection type definitions
- `package.json`: frontend dependencies and scripts

### 3.3 `services/` - Off-chain service layer

- `src/`: core backend code
- `src/routes/`: HTTP API routes
- `src/database/`: SQLite persistence layer
- `src/indexer/`: on-chain event indexer; on a fresh database it backfills from block `0` unless `INDEXER_START_BLOCK` is set
- `src/storage/`: local object storage
- `src/signing/`: evidence signing and verification
- `tests/`: backend unit tests
- `data/`: local database, sample objects, and signing keys
- `scripts/dev.sh`: backend development startup script

### 3.4 `scripts/` - Project-level helpers

- `runServices.sh`: start the off-chain services
- `runFrontend.sh`: start the frontend and configure the default off-chain endpoint
- `runChecks.sh`: run backend tests and frontend type checking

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

