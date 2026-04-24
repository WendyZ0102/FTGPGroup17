// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./core/ProductPassportErrors.sol";
import "./core/ProductPassportTypes.sol";
import "./finance/ProductPassportFinanceErrors.sol";
import "./finance/ProductPassportFinanceEvents.sol";
import "./finance/ProductPassportFinanceTypes.sol";
import "./interfaces/IProductPassportCoreRegistry.sol";

/*
 * Product-level investment financing module.
 * Notes:
 * - This module handles bonding-curve funding, capital withdrawal, return-pool deposits, and investor redemption.
 * - Product status and role permissions are read from the core registry so deployment size stays smaller than the old monolithic registry.
 */
contract ProductPassportInvestmentModule is
    ReentrancyGuard,
    ProductPassportErrors,
    ProductPassportFinanceErrors,
    ProductPassportFinanceEvents
{
    error CoreRegistryPaused();

    uint256 public constant BONDING_CURVE_SCALE = 1e6;

    IProductPassportCoreRegistry public immutable coreRegistry;

    // Product -> investment terms and pool state.
    mapping(bytes32 => ProductPassportFinanceTypes.InvestmentTerms) internal _investmentTermsV5;

    // Product -> investor -> position profile.
    mapping(bytes32 => mapping(address => ProductPassportFinanceTypes.InvestorPosition))
        internal _investorPositionsV5;

    constructor(address coreRegistryAddress) {
        if (coreRegistryAddress == address(0)) revert InvalidAddress();
        coreRegistry = IProductPassportCoreRegistry(coreRegistryAddress);
    }

    modifier whenCoreNotPaused() {
        if (coreRegistry.paused()) revert CoreRegistryPaused();
        _;
    }

    function configureInvestmentTermsV5(
        bytes32 productId,
        uint256 basePriceWei,
        uint256 slopeWei,
        address capitalReceiver
    ) external whenCoreNotPaused {
        if (basePriceWei == 0 || slopeWei == 0) {
            revert InvalidBondingCurve(basePriceWei, slopeWei);
        }

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (terms.totalUnitsMinted > 0) revert InvestmentTermsLocked(productId);

        address resolvedReceiver = capitalReceiver == address(0) ? p.manufacturer : capitalReceiver;
        if (resolvedReceiver == address(0)) revert InvalidAddress();

        terms.configured = true;
        terms.capitalReceiver = resolvedReceiver;
        terms.basePriceWei = basePriceWei;
        terms.slopeWei = slopeWei;

        emit InvestmentTermsConfiguredV5(
            productId,
            resolvedReceiver,
            msg.sender,
            basePriceWei,
            slopeWei,
            uint64(block.timestamp)
        );
    }

    function investInProductV5(bytes32 productId) external payable whenCoreNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        if (!_isInvestmentWindowOpenForStatusV5(p.status) || terms.redemptionOpen) {
            revert InvestmentClosedForStatus(productId, p.status);
        }

        uint256 mintedUnits = _quoteInvestmentUnitsV5(terms, msg.value);
        if (mintedUnits == 0) revert InvestmentQuoteTooLow(productId, msg.value);

        ProductPassportFinanceTypes.InvestorPosition storage position = _investorPositionsV5[
            productId
        ][msg.sender];

        terms.capitalRaisedWei += msg.value;
        terms.totalUnitsMinted += mintedUnits;
        terms.totalUnitsOutstanding += mintedUnits;

        position.unitsOutstanding += mintedUnits;
        position.totalInvestedWei += msg.value;

        emit ProductInvestmentMintedV5(
            productId,
            msg.sender,
            msg.value,
            mintedUnits,
            terms.totalUnitsOutstanding,
            uint64(block.timestamp)
        );
    }

    function withdrawInvestmentCapitalV5(
        bytes32 productId,
        uint256 amountWei
    ) external whenCoreNotPaused nonReentrant {
        if (amountWei == 0) revert InvalidAmount();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        if (
            !_isAdmin(msg.sender) &&
            !_isOwnerManufacturer(p, msg.sender) &&
            msg.sender != terms.capitalReceiver
        ) {
            revert Unauthorized(msg.sender);
        }

        uint256 availableWei = terms.capitalRaisedWei - terms.capitalWithdrawnWei;
        if (availableWei < amountWei) {
            revert InsufficientWithdrawableCapital(productId, availableWei, amountWei);
        }

        terms.capitalWithdrawnWei += amountWei;
        _transferEthV5(terms.capitalReceiver, amountWei);

        emit InvestmentCapitalWithdrawnV5(
            productId,
            terms.capitalReceiver,
            msg.sender,
            amountWei,
            uint64(block.timestamp)
        );
    }

    function depositInvestmentReturnV5(
        bytes32 productId
    ) external payable whenCoreNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);
        if (terms.totalUnitsOutstanding == 0) revert NoOutstandingInvestmentUnits(productId);

        terms.returnPoolWei += msg.value;

        emit InvestmentReturnDepositedV5(
            productId,
            msg.sender,
            msg.value,
            terms.returnPoolWei,
            uint64(block.timestamp)
        );
    }

    function openInvestmentRedemptionV5(bytes32 productId) external whenCoreNotPaused {
        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);
        if (terms.redemptionOpen) revert InvestmentRedemptionAlreadyOpen(productId);

        if (!_isPostDeliveryStatusV5(p.status)) {
            revert ProductNotReadyForInvestmentRedemption(productId, p.status);
        }

        if (terms.totalUnitsOutstanding == 0) revert NoOutstandingInvestmentUnits(productId);
        if (terms.returnPoolWei == 0) revert InvestmentRedemptionClosed(productId);

        terms.redemptionOpen = true;

        emit InvestmentRedemptionOpenedV5(productId, msg.sender, uint64(block.timestamp));
    }

    function redeemInvestmentUnitsV5(
        bytes32 productId,
        uint256 units
    ) external whenCoreNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.redemptionOpen) revert InvestmentRedemptionClosed(productId);

        ProductPassportFinanceTypes.InvestorPosition storage position = _investorPositionsV5[
            productId
        ][msg.sender];

        if (position.unitsOutstanding < units) {
            revert InsufficientInvestmentUnits(
                productId,
                msg.sender,
                position.unitsOutstanding,
                units
            );
        }

        uint256 redeemedWei = (units * terms.returnPoolWei) / terms.totalUnitsOutstanding;

        position.unitsOutstanding -= units;
        position.totalRedeemedWei += redeemedWei;

        terms.totalUnitsOutstanding -= units;
        terms.returnPoolWei -= redeemedWei;

        if (terms.totalUnitsOutstanding == 0) {
            terms.redemptionOpen = false;
        }

        _transferEthV5(msg.sender, redeemedWei);

        emit InvestmentUnitsRedeemedV5(
            productId,
            msg.sender,
            units,
            redeemedWei,
            uint64(block.timestamp)
        );
    }

    function getInvestmentTermsV5(
        bytes32 productId
    )
        external
        view
        returns (
            bool configured,
            bool redemptionOpen,
            address capitalReceiver,
            uint256 basePriceWei,
            uint256 slopeWei,
            uint256 capitalRaisedWei,
            uint256 capitalWithdrawnWei,
            uint256 returnPoolWei,
            uint256 totalUnitsMinted,
            uint256 totalUnitsOutstanding
        )
    {
        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];

        configured = terms.configured;
        redemptionOpen = terms.redemptionOpen;
        capitalReceiver = terms.capitalReceiver;
        basePriceWei = terms.basePriceWei;
        slopeWei = terms.slopeWei;
        capitalRaisedWei = terms.capitalRaisedWei;
        capitalWithdrawnWei = terms.capitalWithdrawnWei;
        returnPoolWei = terms.returnPoolWei;
        totalUnitsMinted = terms.totalUnitsMinted;
        totalUnitsOutstanding = terms.totalUnitsOutstanding;
    }

    function getInvestorPositionV5(
        bytes32 productId,
        address investor
    )
        external
        view
        returns (
            uint256 unitsOutstanding,
            uint256 totalInvestedWei,
            uint256 totalRedeemedWei
        )
    {
        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestorPosition storage position = _investorPositionsV5[
            productId
        ][investor];

        unitsOutstanding = position.unitsOutstanding;
        totalInvestedWei = position.totalInvestedWei;
        totalRedeemedWei = position.totalRedeemedWei;
    }

    function quoteInvestmentUnitsV5(
        bytes32 productId,
        uint256 investmentWei
    ) external view returns (uint256 mintedUnits) {
        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        mintedUnits = _quoteInvestmentUnitsV5(terms, investmentWei);
    }

    function previewInvestmentRedemptionV5(
        bytes32 productId,
        uint256 units
    ) external view returns (uint256 redeemableWei) {
        if (units == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (terms.totalUnitsOutstanding == 0) revert NoOutstandingInvestmentUnits(productId);
        if (units > terms.totalUnitsOutstanding) {
            revert InsufficientInvestmentUnits(
                productId,
                address(0),
                terms.totalUnitsOutstanding,
                units
            );
        }

        redeemableWei = (units * terms.returnPoolWei) / terms.totalUnitsOutstanding;
    }

    function getAvailableInvestmentCapitalV5(
        bytes32 productId
    ) external view returns (uint256 availableWei) {
        coreRegistry.getProduct(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        availableWei = terms.capitalRaisedWei - terms.capitalWithdrawnWei;
    }

    function _isInvestmentWindowOpenForStatusV5(uint8 currentStatus) internal pure returns (bool) {
        ProductPassportTypes.ProductStatus status = ProductPassportTypes.ProductStatus(currentStatus);
        return
            status == ProductPassportTypes.ProductStatus.Registered ||
            status == ProductPassportTypes.ProductStatus.InMarket;
    }

    function _isPostDeliveryStatusV5(uint8 currentStatus) internal pure returns (bool) {
        ProductPassportTypes.ProductStatus status = ProductPassportTypes.ProductStatus(currentStatus);
        return
            status == ProductPassportTypes.ProductStatus.Sold ||
            status == ProductPassportTypes.ProductStatus.Repaired ||
            status == ProductPassportTypes.ProductStatus.Recalled ||
            status == ProductPassportTypes.ProductStatus.Recycled ||
            status == ProductPassportTypes.ProductStatus.Retired;
    }

    function _quoteInvestmentUnitsV5(
        ProductPassportFinanceTypes.InvestmentTerms storage terms,
        uint256 investmentWei
    ) internal view returns (uint256 mintedUnits) {
        if (investmentWei == 0) return 0;

        if (terms.slopeWei == 0) {
            return (investmentWei * BONDING_CURVE_SCALE) / terms.basePriceWei;
        }

        uint256 supply = terms.totalUnitsOutstanding;
        uint256 scale = BONDING_CURVE_SCALE;

        uint256 a = terms.slopeWei;
        uint256 b = (2 * terms.basePriceWei * scale) + (2 * terms.slopeWei * supply);
        uint256 c = 2 * investmentWei * scale * scale;

        uint256 discriminant = (b * b) + (4 * a * c);
        uint256 root = _sqrtV5(discriminant);

        if (root <= b) return 0;

        mintedUnits = (root - b) / (2 * a);
    }

    function _sqrtV5(uint256 value) internal pure returns (uint256 result) {
        if (value == 0) return 0;

        uint256 z = (value + 1) / 2;
        result = value;

        while (z < result) {
            result = z;
            z = (value / z + z) / 2;
        }
    }

    function _isAdmin(address account) internal view returns (bool isAdminRole) {
        (isAdminRole, , , , ) = coreRegistry.getRoleProfile(account);
    }

    function _isOwnerManufacturer(
        ProductPassportTypes.Product memory p,
        address caller
    ) internal view returns (bool) {
        (, bool isManufacturerRole, , , ) = coreRegistry.getRoleProfile(caller);
        return caller == p.manufacturer && isManufacturerRole;
    }

    function _transferEthV5(address recipient, uint256 amountWei) internal {
        (bool ok, ) = payable(recipient).call{value: amountWei}("");
        if (!ok) revert EthTransferFailed(recipient, amountWei);
    }
}
