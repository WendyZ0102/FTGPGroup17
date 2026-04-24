# Product-Backed Finance Demo Guide

## 1. Project Positioning

This project demonstrates a Digital Product Passport (DPP) and product-backed financing workflow for high-value recyclable products, especially battery and electronics products.

The core idea is:

```text
The DPP verifies the physical product lifecycle.
The finance module converts verified lifecycle milestones into product-backed cash-flow events.
```

The system is a testnet prototype for academic demonstration. It is not a real investment product and must not be presented as guaranteed profit or public investment advice.

## 2. Why Batteries and Electronics

High-value recyclable products are a suitable scenario because they combine:

- physical asset backing;
- traceable manufacturing, logistics, sale, repair, and recycling events;
- possible residual value after use;
- strong regulatory momentum around product transparency and battery passports;
- real supply-chain financing needs before sale revenue is received.

This makes batteries and electronics more appropriate than generic e-commerce products for a DPP and blockchain finance demonstration.

## 3. Finance Model

The V5 finance module has two capital-flow concepts.

### 3.1 Product Investment

Investors can fund a product before sale or delivery. In return, they receive product-level investment units.

The number of units is calculated by a bonding curve:

```text
early investors pay a lower effective unit price;
later investors pay a higher effective unit price;
the return pool is later distributed by outstanding unit share.
```

This rewards early investors because they accept earlier-stage production risk.

### 3.2 Return Pool

Investor redemption is not guaranteed by the bonding curve itself. Redemption depends on the return pool.

The return pool may represent:

- post-sale revenue;
- platform settlement funds;
- recycling or residual-value proceeds;
- manufacturer repayment.

The simplified redemption logic is:

```text
redeemable amount = burned units / total outstanding units * current return pool
```

## 4. Finance Permissions

| Action | Contract function | Allowed actor | Reason |
|---|---|---|---|
| Configure bonding curve | `configureInvestmentTermsV5` | Product manufacturer or admin | Sets financing rules and affects all investors |
| Invest in product | `investInProductV5` | Any wallet | Public investment entry point for the testnet demo |
| Withdraw capital | `withdrawInvestmentCapitalV5` | Product manufacturer, admin, or capital receiver | Releases operating capital for production or settlement |
| Deposit return pool | `depositInvestmentReturnV5` | Any wallet | Adding funds cannot harm investors; in the demo this is normally the manufacturer |
| Open redemption | `openInvestmentRedemptionV5` | Product manufacturer or admin | Confirms the product has reached a settlement-ready lifecycle state |
| Redeem units | `redeemInvestmentUnitsV5` | Investor holding units | Burns the investor's own units and withdraws their share |

## 5. Recommended Demo Scenario

Use this product ID:

```text
EV-BATTERY-PACK-001
```

Recommended flow:

1. Admin grants the manufacturer role to the manufacturer wallet.
2. Manufacturer registers the battery product.
3. Manufacturer uploads or prepares metadata.
4. Auditor uploads evidence and verifies the product.
5. Manufacturer configures investment terms.
6. Investor funds the product and receives investment units.
7. Manufacturer withdraws operating capital.
8. Product status is updated to `Sold`.
9. Manufacturer deposits the return pool.
10. Manufacturer opens redemption.
11. Investor redeems investment units.

## 6. Suggested Demo Values

| Field | Suggested value |
|---|---|
| Product ID | `EV-BATTERY-PACK-001` |
| Base price | `0.001` ETH |
| Slope | `0.000001` ETH |
| Investor deposit | `0.05` ETH |
| Capital withdrawal | `0.02` ETH |
| Return pool deposit | `0.06` ETH |

These values are intentionally small because the demo is designed for testnet use.

## 7. Important Explanation for Presentation

Use this wording:

```text
Investors receive product investment units. Their redemption depends on the verified return pool generated after sale, reuse, or recycling.
```

Avoid this wording:

```text
Investors are guaranteed to earn profit.
```

The system demonstrates product-backed financing mechanics, not guaranteed returns.

## 8. Database and Indexing

The PostgreSQL service stores:

- object and evidence records;
- product timeline events;
- on-chain events;
- investment terms;
- investment mints;
- capital withdrawals;
- return-pool deposits;
- investment redemptions;
- payment escrow events.

All indexed on-chain finance data is isolated by:

```text
chain_id + contract_address
```

This prevents events from different deployments or networks being mixed in the same ledger view.
