# Project Structure

## 1. Layering Principles

This repository is split into four responsibility layers:

1. `contracts`: trusted on-chain business logic
2. `services`: off-chain storage, indexing, signing, and aggregation APIs
3. `frontend`: user interaction and visualization
4. `scripts`: one-click startup and validation helpers

The purpose of this split is to let each layer evolve independently without mixing UI, backend, and contract changes into the same place.

## 2. Contract Layer

- `ProductPassportCoreRegistry.sol`:
  focuses on the core product passport workflow, including registration, status changes, verification, and permission checks
- `ProductPassportRegistry.sol`:
  legacy monolithic registry kept for reference; current deployments use `ProductPassportCoreRegistry.sol`, `ProductPassportEscrowModule.sol`, and `ProductPassportInvestmentModule.sol`
- `core/`:
  stores stable types, errors, events, the state machine, and permission logic
- `finance/`:
  stores the types, errors, and events for the finance extension module

## 3. Off-chain Service Layer

- `src/server.mjs`:
  service startup and shutdown lifecycle
- `src/app.mjs`:
  route mounting and middleware assembly
- `src/routes/`:
  metadata, trace, evidence, admin, and timeline APIs
- `src/indexer/contractIndexer.mjs`:
  synchronizes on-chain events into the local database
- `src/database/database.mjs`:
  SQLite access wrapper
- `src/storage/localObjectStorage.mjs`:
  local object storage, which can later be replaced by an S3/IPFS adapter
- `src/signing/evidenceSigner.mjs`:
  evidence signing and verification

## 4. Frontend Layer

- `app/`:
  page shell and global styling
- `components/`:
  scenario-oriented UI components
- `lib/`:
  wallet, contract, off-chain API, permission, and hashing helpers
- `types/`:
  browser wallet type declarations

## 5. Recommendations

- When adding new features, prefer extracting service logic in `lib/`, `src/`, or `core/` first, then wiring the UI on top.
- If you want to fully remove `V4`/`V5` suffixes from function names in the future, do it in one coordinated pass:
  1. Rename the frontend service-layer functions
  2. Update all component call sites
  3. Rename the backend functions
  4. Sync the tests and scripts
