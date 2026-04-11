# Digital Product Passport (DPP) - V1

This V1 milestone delivers a minimum viable on-chain Product Passport Registry that works with Remix, Sepolia, MetaMask, and ethers.js.

> The contract stores only compact registry metadata (indexes, pointers, hashes, status).
> Large files should stay off-chain (IPFS or object storage).
> Product timelines are primarily built from events by indexers and backend services.

---

## Contract Overview: `ProductPassportRegistry` / `ProductPassportRegistryV1`

### Core Responsibilities

1. **Who can register**
- Only addresses granted `MANUFACTURER_ROLE` by admin can register products.

2. **Who can update**
- `updateProductMetadata` and `updateProductStatus` allow only the product's original manufacturer path or admin.
- Manufacturer-path writes require the caller to still hold `MANUFACTURER_ROLE` (revocation takes effect immediately).
- `addTraceRecord` allows product manufacturer path, auditor, or admin.
- `verifyProduct` is restricted to `AUDITOR_ROLE`.

3. **How status is constrained**
- Product status is represented by `uint8` with enum-bound validation in-contract.

4. **Which commitments are tamper-evident**
- `metadataHash`: main passport document hash.
- `recordHash`: per trace record content hash.
- `verificationHash`: verification evidence hash.
- `lastTraceHash`: head commitment of the trace hash chain.

5. **Verification consistency**
- Any mutation of product business data (`metadata/status/trace`) invalidates previous verification fields automatically, forcing re-verification.

6. **Basic input hygiene**
- Write APIs reject empty/zero-critical inputs (e.g. zero `productId` on register, empty URI, zero hash).

---

## Roles and Permissions

- **`DEFAULT_ADMIN_ROLE` (Admin)**
- `grantManufacturer` / `revokeManufacturer`
- `grantAuditor` / `revokeAuditor`
- `pause` / `unpause`

- **`MANUFACTURER_ROLE` (Manufacturer/Registrar)**
- `registerProduct`
- `updateProductMetadata` (own registered products)
- `updateProductStatus` (own registered products)
- `addTraceRecord` (own registered products)

- **`AUDITOR_ROLE` (Auditor)**
- `verifyProduct`
- `addTraceRecord` (audit/compliance trail entries)

Notes:
- `AccessControl` emits `RoleGranted` / `RoleRevoked`.
- `Pausable` emits `Paused` / `Unpaused`.

---

## Product Data Model (Minimal On-Chain Metadata)

`Product` includes:
- `exists`, `manufacturer`
- `metadataURI`, `metadataHash`
- `status`, `createdAt`, `updatedAt`
- `traceCount`, `lastTraceHash` (minimal trace-chain commitment)
- `verified`, `auditor`, `verifiedAt`, `verificationNote`, `verificationHash`

---

## Public Functions (V1)

### Role Management

- `grantManufacturer(address account)`
- `revokeManufacturer(address account)`
- `grantAuditor(address account)`
- `revokeAuditor(address account)`

### Product Writes

- `registerProduct(bytes32 productId, string metadataURI, bytes32 metadataHash)`
- `updateProductMetadata(bytes32 productId, string metadataURI, bytes32 metadataHash)`
- `addTraceRecord(bytes32 productId, string recordURI, bytes32 recordHash)`
- `updateProductStatus(bytes32 productId, uint8 newStatus)`
- `verifyProduct(bytes32 productId, bool passed, string note, bytes32 evidenceHash)`

### Reads

- `getProduct(bytes32 productId) returns (Product)`
- `exists(bytes32 productId) returns (bool)`

### Pause Control

- `pause()`
- `unpause()`

---

## Events (Indexer / Frontend / Audit)

- `ProductRegistered`
- `ProductMetadataUpdated`
- `TraceRecordAdded`
- `ProductStatusUpdated`
- `ProductVerified`

Recommended approach:
- Build timeline views from events in an off-chain indexer.
- Keep contract state compact with `traceCount` + `lastTraceHash` as the integrity checkpoint.

---

## Remix + Sepolia Quick Deployment

1. Open Remix and create `contracts/ProductPassportRegistry.sol` (or `ProductPassportRegistryV1.sol`) with contract code.
2. Solidity compiler:
- Version `0.8.24` (or compatible `0.8.x`).
3. Deploy & Run:
- Environment: **Injected Provider / Browser Extension** (MetaMask).
- Switch MetaMask network to Sepolia.
4. Deploy and confirm transaction.

### Suggested Post-Deployment Checks

1. Admin account:
- `grantManufacturer(<address>)`
- `grantAuditor(<address>)`

2. Manufacturer account:
- `registerProduct(productId, metadataURI, metadataHash)`
- `addTraceRecord(productId, recordURI, recordHash)`
- `updateProductStatus(productId, status)`

3. Auditor account:
- `verifyProduct(productId, true/false, note, evidenceHash)`

---

## Integration Notes (Frontend / Wallet / Backend)

### Wallet Layer (MetaMask)

- Connect wallet accounts.
- Handle `accountsChanged` / `chainChanged`.
- Sign transactions for write methods.

### Frontend Layer (ethers.js)

- Use `Provider` for reads.
- Use `Signer` for writes.
- Instantiate `Contract` with ABI + address.
- Subscribe to events (e.g. `ProductRegistered`, `TraceRecordAdded`) to render timeline views.

### Off-Chain Service Layer (Recommended Early)

- Store large documents (JSON/PDF/images) and generate URI/CID.
- Compute and return `bytes32` hashes (`metadataHash`, `recordHash`, `evidenceHash`).
- Listen to contract events and build product-centric indexes.
- Support search by SKU, batch number, serial number, brand, etc.

---

## Future Extensions (V2+ with Interface Compatibility in Mind)

- Additional roles: logistics, repair, recycling, regulator, etc.
- Public/restricted data layering with encryption + access control.
- Account abstraction / meta-transactions via relayers.
- Upgradeable architecture (UUPS / Transparent proxy) when governance and ops are ready.
