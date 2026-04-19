// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V5 finance error definitions.
 * Notes:
 * - Payment escrow and investment financing both require precise failure reasons.
 * - Custom errors remain the preferred approach because they save gas and help the frontend distinguish failure cases.
 */
abstract contract ProductPassportFinanceErrors {
    // Generic invalid input: amount or unit count cannot be zero.
    error InvalidAmount();

    // Invalid address: zero address is not allowed.
    error InvalidAddress();

    // The product customer is already bound and the caller is trying to bind a different address.
    error ProductCustomerConflict(bytes32 productId, address currentCustomer, address requestedCustomer);

    // The product has not been bound to an end customer yet.
    error ProductCustomerNotSet(bytes32 productId);

    // The caller is not the currently bound customer for this product.
    error NotProductCustomer(bytes32 productId, address caller);

    // The custodian must be an admin or an auditor.
    error InvalidCustodian(address custodian);

    // A custodian has not been configured even though escrow release is required.
    error PaymentCustodianNotConfigured(bytes32 productId);

    // Insufficient payment unit balance.
    error InsufficientPaymentUnits(
        bytes32 productId,
        address account,
        uint256 availableUnits,
        uint256 requiredUnits
    );

    // Insufficient custodied payment units.
    error InsufficientCustodiedUnits(
        bytes32 productId,
        address participant,
        uint256 availableUnits,
        uint256 requiredUnits
    );

    // The target address is not an approved supply chain participant for this product.
    error ParticipantNotApproved(bytes32 productId, address participant);

    // Invalid bonding curve parameters.
    error InvalidBondingCurve(uint256 basePriceWei, uint256 slopeWei);

    // Investment terms have not been configured yet.
    error InvestmentTermsNotConfigured(bytes32 productId);

    // Investment terms are locked and the curve cannot be changed after investors have entered.
    error InvestmentTermsLocked(bytes32 productId);

    // The current product status does not allow further investment.
    error InvestmentClosedForStatus(bytes32 productId, uint8 currentStatus);

    // The investment amount is too small to mint any investment units under the current curve.
    error InvestmentQuoteTooLow(bytes32 productId, uint256 investedWei);

    // Insufficient withdrawable capital.
    error InsufficientWithdrawableCapital(
        bytes32 productId,
        uint256 availableWei,
        uint256 requestedWei
    );

    // Investment redemption has not been opened yet.
    error InvestmentRedemptionClosed(bytes32 productId);

    // The current product status is not ready for investment redemption.
    error ProductNotReadyForInvestmentRedemption(bytes32 productId, uint8 currentStatus);

    // Investment redemption is already open and should not be opened twice.
    error InvestmentRedemptionAlreadyOpen(bytes32 productId);

    // The product has no outstanding investment units left.
    error NoOutstandingInvestmentUnits(bytes32 productId);

    // Insufficient investment unit balance.
    error InsufficientInvestmentUnits(
        bytes32 productId,
        address investor,
        uint256 availableUnits,
        uint256 requiredUnits
    );

    // ETH transfer failed.
    error EthTransferFailed(address recipient, uint256 amountWei);
}
