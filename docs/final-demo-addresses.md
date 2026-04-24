# Final Demo Addresses And Role Mapping

This file records the final Sepolia deployment addresses and the intended wallet-role mapping for the product-backed DPP demo.

## Product

- Product ID: `EV-BATTERY-PACK-001`
- Network: `Sepolia`
- Off-chain backend: `http://localhost:8788`

## Contracts

- Core registry: `0x66224a550E2d1f04e396273d8e5D19dceB769c78`
- Escrow module: `0xcEeF4719ce9CA8117247727Eb34B95aB5c19d07b`
- Investment module: `0x3cbd7e933712D08a9a5672338156c55b0CA8DF19`

## Wallet Roles

- Admin: `0x5f2a728ab52963cb69E036681CD4660cFbF98454`
- Manufacturer: `0x994f58922Eb30F30fB38DDB5BC44A77a94b68fe3`
- Auditor / Custodian: `0xdb2E3932eC87Be627532391946aD2Fc3Eed5B7D0`
- Customer: `0xdae714405420C48B959F16f7950963d529fad10D`
- Investor: `0x6E38...a8C6` (copy the full address from MetaMask before final submission)

## Operational Mapping

- Core admin actions: `Admin`
- Product registration and status progression: `Manufacturer`
- Verification: `Auditor`
- Escrow customer funding and refund: `Customer`
- Escrow participant redemption: `Manufacturer`
- Investment funding and redemption: `Investor`

## Demo Sequence

1. Admin grants manufacturer and auditor roles.
2. Manufacturer registers `EV-BATTERY-PACK-001`.
3. Auditor verifies the product.
4. Admin binds customer and custodian in escrow.
5. Customer funds escrow and allocates units to manufacturer.
6. Auditor releases custodial units.
7. Manufacturer redeems escrow payment units.
8. Customer refunds any remaining unallocated units.
9. Manufacturer configures investment terms.
10. Investor invests in the product.
11. Manufacturer withdraws operating capital.
12. Manufacturer updates status from `Registered` to `InMarket`, then to `Sold`.
13. Manufacturer deposits the return pool and opens redemption.
14. Investor redeems investment units.
