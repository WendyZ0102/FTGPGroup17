# Final Demo Addresses And Role Mapping

This file records the final Sepolia deployment addresses and the intended wallet-role mapping for the product-backed DPP demo.

## Product

- Product ID: `EV-BATTERY-PACK-001`
- Network: `Sepolia`
- Off-chain backend for cloud deployment: `https://ftgp2526-group17.onrender.com`

## Contracts

- Core registry: `0x810A229aAA578484be7601f0231CBE674ba8F953`
- Escrow module: `0x461a8871cf4cda422496763CC11b9A0A8a24d7f8`
- Investment module: `0xd3C154BB072299d38bB43b893bf8749EabbBDF26`

## Wallet Roles

- Admin: `0x5f2a728ab52963cb69E036681CD4660cFbF98454`
- Manufacturer: `0x994f58922Eb30F30fB38DDB5BC44A77a94b68fe3`
- Auditor / Custodian: `0xdb2E3932eC87Be627532391946aD2Fc3Eed5B7D0`
- Customer: `0xdae714405420C48B959F16f7950963d529fad10D`
- Investor: `0x6E389132546962489B828194c821cd7D3681a8C6`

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
