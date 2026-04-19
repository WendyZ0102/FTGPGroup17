// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V5 finance type definitions.
 * Notes:
 * - This version combines the product passport with product-level fund flows.
 * - The type file contains only structure definitions, not business logic, so the frontend, indexer, and tests can share the same field semantics.
 * - Both payment units and investment units are implemented as on-chain accounting units, avoiding the need to deploy a separate token contract for every product at this stage.
 */
library ProductPassportFinanceTypes {
    // Product-level investment terms.
    // Notes:
    // - `basePriceWei` and `slopeWei` together define the linear bonding curve.
    // - `totalUnitsMinted` tracks the cumulative minted amount.
    // - `totalUnitsOutstanding` tracks the investment units that have not yet been redeemed.
    // - `returnPoolWei` is the ETH pool reserved for investor redemptions after delivery.
    struct InvestmentTerms {
        bool configured;
        bool redemptionOpen;
        address capitalReceiver;
        uint256 basePriceWei;
        uint256 slopeWei;
        uint256 capitalRaisedWei;
        uint256 capitalWithdrawnWei;
        uint256 returnPoolWei;
        uint256 totalUnitsMinted;
        uint256 totalUnitsOutstanding;
    }

    // A single investor's position profile.
    // Notes:
    // - `unitsOutstanding` means the investment units still held and not yet burned for redemption.
    // - `totalInvestedWei` and `totalRedeemedWei` are used for off-chain reporting and frontend return tracking.
    struct InvestorPosition {
        uint256 unitsOutstanding;
        uint256 totalInvestedWei;
        uint256 totalRedeemedWei;
    }
}
