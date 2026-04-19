// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V5 finance event definitions.
 * Notes:
 * - These events are designed for payment visibility, escrow traceability, and investment return proof.
 * - If the frontend later adds a Finance Timeline or the backend adds a finance indexer, both can rely on these events directly.
 */
abstract contract ProductPassportFinanceEvents {
    // Explicitly bind an end customer to a product.
    event ProductCustomerAssignedV5(
        bytes32 indexed productId,
        address indexed customer,
        address indexed operator,
        uint64 timestamp
    );

    // Set or update the product custodian.
    event PaymentCustodianConfiguredV5(
        bytes32 indexed productId,
        address indexed custodian,
        address indexed operator,
        uint64 timestamp
    );

    // Approve a supply chain participant for a product.
    event SupplyChainParticipantApprovedV5(
        bytes32 indexed productId,
        address indexed participant,
        address indexed operator,
        uint64 timestamp
    );

    // Revoke a product-level approval for a supply chain participant.
    event SupplyChainParticipantRevokedV5(
        bytes32 indexed productId,
        address indexed participant,
        address indexed operator,
        uint64 timestamp
    );

    // The end customer deposits ETH into the product and mints the equivalent payment units.
    event CustomerPaymentFundedV5(
        bytes32 indexed productId,
        address indexed customer,
        uint256 depositedWei,
        uint256 mintedUnits,
        uint256 paymentReserveWei,
        uint64 timestamp
    );

    // The customer allocates payment units to a participant, either immediately redeemable or first routed into escrow.
    event PaymentUnitsAllocatedV5(
        bytes32 indexed productId,
        address indexed participant,
        address indexed operator,
        uint256 units,
        bool custodial,
        uint64 timestamp
    );

    // The custodian releases escrowed payment units to the participant.
    event CustodiedPaymentReleasedV5(
        bytes32 indexed productId,
        address indexed participant,
        address indexed custodian,
        uint256 units,
        uint64 timestamp
    );

    // The participant burns payment units and redeems ETH.
    event PaymentUnitsRedeemedV5(
        bytes32 indexed productId,
        address indexed participant,
        uint256 burnedUnits,
        uint256 redeemedWei,
        uint64 timestamp
    );

    // The customer burns unallocated payment units and receives ETH back.
    event CustomerPaymentRefundedV5(
        bytes32 indexed productId,
        address indexed customer,
        uint256 burnedUnits,
        uint256 refundedWei,
        uint64 timestamp
    );

    // Configure the investment curve terms for a product.
    event InvestmentTermsConfiguredV5(
        bytes32 indexed productId,
        address indexed capitalReceiver,
        address indexed operator,
        uint256 basePriceWei,
        uint256 slopeWei,
        uint64 timestamp
    );

    // An investor deposits ETH and mints investment units according to the bonding curve.
    event ProductInvestmentMintedV5(
        bytes32 indexed productId,
        address indexed investor,
        uint256 investedWei,
        uint256 mintedUnits,
        uint256 totalUnitsOutstanding,
        uint64 timestamp
    );

    // The manufacturer or designated receiver withdraws manufacturing capital.
    event InvestmentCapitalWithdrawnV5(
        bytes32 indexed productId,
        address indexed receiver,
        address indexed operator,
        uint256 amountWei,
        uint64 timestamp
    );

    // After product delivery, ETH is injected into the investment return pool.
    event InvestmentReturnDepositedV5(
        bytes32 indexed productId,
        address indexed payer,
        uint256 amountWei,
        uint256 returnPoolWei,
        uint64 timestamp
    );

    // Open the investor redemption window.
    event InvestmentRedemptionOpenedV5(
        bytes32 indexed productId,
        address indexed operator,
        uint64 timestamp
    );

    // The investor burns investment units and redeems ETH.
    event InvestmentUnitsRedeemedV5(
        bytes32 indexed productId,
        address indexed investor,
        uint256 burnedUnits,
        uint256 redeemedWei,
        uint64 timestamp
    );
}
