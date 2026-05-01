# End-to-End Demo Script

## 1. Demo Goal

This script demonstrates the full system as a Digital Product Passport and product-backed financing platform for a high-value recyclable battery product.

The presentation narrative is:

```text
We register a battery product passport, attach verifiable off-chain evidence, track lifecycle state changes, and then use the verified product lifecycle as the basis for product-backed financing.
```

## 2. Required Local Services

Run the full stack with the configured Neon + R2 environment:

```bash
./scripts/runAll.sh
```

Expected local URLs:

```text
Backend:  http://localhost:8788
Frontend: http://localhost:3000
```

The backend should use Postgres and R2:

```text
database driver: postgres
object storage driver: s3
```

## 3. Demo Wallet Roles

Use at least two wallets if possible:

| Wallet | Role | Purpose |
|---|---|---|
| Admin wallet | `DEFAULT_ADMIN_ROLE` | Grants roles and manages platform-level actions |
| Manufacturer wallet | `MANUFACTURER_ROLE` | Registers the product and configures financing |
| Auditor wallet | `AUDITOR_ROLE` | Uploads evidence and verifies the product |
| Investor wallet | No special role required | Invests and redeems investment units |

If there are not enough wallets, one wallet can play multiple roles for the demo, but explain the intended separation.

## 4. Demo Product

Use this product ID:

```text
EV-BATTERY-PACK-001
```

Suggested metadata JSON:

```json
{
  "schemaVersion": "battery-dpp-v1",
  "product": {
    "sku": "EV-BATTERY-PACK-001",
    "serialNumber": "BAT-2026-0001",
    "batchNumber": "BATCH-2026-Q2",
    "category": "ev_battery_pack",
    "manufacturer": "DPP Demo Manufacturing Ltd",
    "manufacturingDate": "2026-04-23",
    "countryOfOrigin": "GB"
  },
  "battery": {
    "chemistry": "NMC",
    "capacityKWh": 82,
    "nominalVoltage": 400,
    "weightKg": 480,
    "expectedCycleLife": 1500,
    "stateOfHealthPercent": 100
  },
  "sustainability": {
    "carbonFootprintKgCO2e": 4200,
    "recycledContentPercent": 18,
    "recyclableMaterialPercent": 72,
    "criticalMaterials": ["lithium", "nickel", "cobalt", "graphite"]
  },
  "compliance": {
    "ceMarked": true,
    "rohsCompliant": true,
    "batteryPassportReady": true
  },
  "finance": {
    "estimatedSalePriceEth": "0.10",
    "targetRaiseEth": "0.05",
    "expectedReturnPoolEth": "0.06"
  }
}
```

## 5. Demo Flow

### Step 1: Connect Wallet and Set Contract Address

Open the frontend and connect the admin or manufacturer wallet.

Open `System Settings` and set the deployed `Core Registry`, `Escrow Module`, and `Investment Module` contract addresses.

### Step 2: Grant Roles

Open the `Admin` tab.

Grant:

- `MANUFACTURER_ROLE` to the manufacturer wallet;
- `AUDITOR_ROLE` to the auditor wallet;
- optional logistics or retailer roles if the lifecycle demo needs them.

Presentation wording:

```text
The contract enforces role-based permissions. Manufacturers register products, auditors verify evidence, and admins manage role assignment.
```

### Step 3: Register the Battery Product

Open the `Register` tab.

Use:

```text
Product ID: EV-BATTERY-PACK-001
```

Paste the metadata JSON into `Metadata JSON (V4 Prepare)`.

Submit registration.

Presentation wording:

```text
The full metadata is stored off-chain, while the blockchain stores only the URI and hash commitment. This keeps the contract efficient while preserving integrity verification.
```

### Step 4: Verify Product Evidence

Open the `Manage` tab.

Use the same product ID:

```text
EV-BATTERY-PACK-001
```

Upload an evidence file, for example:

- inspection report PDF;
- image of quality check;
- recycling certificate mock file.

Then verify the product with evidence URI and hash.

Presentation wording:

```text
The backend signs an evidence manifest. The smart contract stores the evidence URI and hash so that users can verify off-chain documents against on-chain commitments.
```

### Step 5: Configure Investment Terms

Open the `Finance` tab.

Use:

| Field | Value |
|---|---|
| Product ID | `EV-BATTERY-PACK-001` |
| Base price | `0.001` |
| Slope | `0.000001` |
| Capital receiver | leave empty to use manufacturer |

Click `Configure Terms`.

Presentation wording:

```text
The manufacturer configures a bonding curve for product-backed financing. Early investors receive more investment units because they take earlier production risk.
```

### Step 6: Investor Funds Production

Switch to the investor wallet if available.

Use:

```text
Investment amount: 0.05 ETH
```

Click `Invest In Product`.

Presentation wording:

```text
The investor funds product production and receives investment units. These units are not a guaranteed-profit token. They represent a claim on the future return pool.
```

### Step 7: Manufacturer Withdraws Capital

Switch back to the manufacturer wallet.

Use:

```text
Withdraw amount: 0.02 ETH
```

Click `Withdraw`.

Presentation wording:

```text
The manufacturer can withdraw operating capital to support production or settlement. This separates production financing from investor redemption.
```

### Step 8: Move Product to Sold

Open the `Manage` tab.

Update product status to:

```text
3: Sold
```

Presentation wording:

```text
The product lifecycle state now shows that the product has reached a settlement-ready stage.
```

### Step 9: Deposit Return Pool and Open Redemption

Open the `Finance` tab.

Use:

```text
Return pool amount: 0.06 ETH
```

Click:

1. `Deposit Return`
2. `Open Redemption`

Presentation wording:

```text
The return pool represents post-sale, reuse, or recycling proceeds. Investors can only redeem after the product reaches a valid lifecycle stage and the manufacturer opens redemption.
```

### Step 10: Investor Redeems Units

Switch to the investor wallet.

Click `Load Finance State`.

Click `Use All My Units For Redemption`.

Click `Redeem Investment`.

Presentation wording:

```text
The investor burns investment units and receives a proportional share of the return pool. The final payout depends on the verified return pool, not a guaranteed fixed yield.
```

## 6. Final Lookup

Open the `Lookup` tab and search:

```text
EV-BATTERY-PACK-001
```

Show:

- product status;
- metadata integrity check;
- audit evidence;
- on-chain event history;
- off-chain indexed timeline if the indexer is enabled.

## 7. Key Closing Statement

Use this summary:

```text
This prototype shows how a Digital Product Passport can support product-backed financing. The DPP reduces information asymmetry by proving product identity, evidence, and lifecycle state, while the finance module enables investors to fund production and redeem from a verified return pool.
```

## 8. Risk and Compliance Statement

Use this statement if asked about real-world deployment:

```text
This is a testnet academic prototype. A real public investment product would require legal, regulatory, custody, disclosure, and investor-protection review before deployment.
```
