// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ProductPassportCoreRegistry.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./finance/ProductPassportFinanceTypes.sol";
import "./finance/ProductPassportFinanceErrors.sol";
import "./finance/ProductPassportFinanceEvents.sol";

/*
 * Main product passport contract, including payment escrow and investment financing.
 * Notes:
 * - This contract extends the full core product passport capability and adds two capital flows:
 *   1) end customer -> supply chain participants for escrowed payment settlement;
 *   2) investors -> manufacturer financing -> post-delivery return pool for funding and redemption.
 * - To preserve auditability, this version does not deploy a separate ERC20 for each product.
 *   Instead, payment units and investment units are implemented as product-level on-chain accounting units:
 *   1) payment units map 1:1 to wei, which makes redemption straightforward;
 *   2) investment units are minted through a bonding curve and redeemed against the remaining return pool.
 */
contract ProductPassportRegistry is
    ProductPassportCoreRegistry,
    ReentrancyGuard,
    ProductPassportFinanceErrors,
    ProductPassportFinanceEvents
{
    // The linear bonding curve uses 1e6 as internal precision to balance accuracy and integer safety.
    uint256 public constant BONDING_CURVE_SCALE = 1e6;

    // Product -> end customer.
    mapping(bytes32 => address) internal _productCustomersV5;

    // Product -> third-party custodian (must be an auditor or an admin).
    mapping(bytes32 => address) internal _paymentCustodiansV5;

    // Product -> ETH reserve fully backed by payment units.
    mapping(bytes32 => uint256) internal _paymentReserveWeiV5;

    // Product -> payment units not yet allocated by the customer to participants.
    mapping(bytes32 => uint256) internal _customerUnallocatedPaymentUnitsV5;

    // Product -> participant -> payment units that can already be burned for redemption.
    mapping(bytes32 => mapping(address => uint256)) internal _releasedPaymentUnitsV5;

    // Product -> participant -> payment units still held in escrow and not yet released.
    mapping(bytes32 => mapping(address => uint256)) internal _custodiedPaymentUnitsV5;

    // Product -> address -> whether the address is an additionally approved supply chain participant.
    mapping(bytes32 => mapping(address => bool)) internal _approvedSupplyChainParticipantsV5;

    // Product -> investment terms and pool state.
    mapping(bytes32 => ProductPassportFinanceTypes.InvestmentTerms) internal _investmentTermsV5;

    // Product -> investor -> position profile.
    mapping(bytes32 => mapping(address => ProductPassportFinanceTypes.InvestorPosition))
        internal _investorPositionsV5;

    /*//////////////////////////////////////////////////////////////
                        Supply chain payment escrow APIs
    //////////////////////////////////////////////////////////////*/

    // Explicitly bind an end customer to the product.
    // Notes:
    // - If the product has not been bound yet, the manufacturer or an admin can bind it in advance.
    // - If no pre-binding happens, the customer is automatically bound on the first payment funding call.
    // - Once bound, the customer cannot be changed to another address, which avoids payment ownership disputes.
    function assignProductCustomerV5(bytes32 productId, address customer) external whenNotPaused {
        if (customer == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        _bindProductCustomerV5(productId, customer, msg.sender);
    }

    // Set the custodian for a product.
    // Notes:
    // - The custodian must have `AUDITOR_ROLE` or be an admin.
    // - The setting can be initiated by an admin, the product manufacturer, or the already bound customer.
    // - The custodian is responsible for releasing escrowed payment units to participants.
    function setPaymentCustodianV5(bytes32 productId, address custodian) external whenNotPaused {
        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        if (!_canConfigurePaymentCustodianV5(p, productId, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        _validateCustodianV5(custodian);
        _paymentCustodiansV5[productId] = custodian;

        emit PaymentCustodianConfiguredV5(
            productId,
            custodian,
            msg.sender,
            uint64(block.timestamp)
        );
    }

    // Add an extra supply chain participant to the product-level allowlist.
    // Notes:
    // - This fills the gap where the V3 role set may not cover every component supplier.
    // - Once approved, the customer can allocate payment units to this address.
    function approveSupplyChainParticipantV5(
        bytes32 productId,
        address participant
    ) external whenNotPaused {
        if (participant == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        _approvedSupplyChainParticipantsV5[productId][participant] = true;

        emit SupplyChainParticipantApprovedV5(
            productId,
            participant,
            msg.sender,
            uint64(block.timestamp)
        );
    }

    // Remove an extra supply chain participant from the product-level allowlist.
    function revokeSupplyChainParticipantV5(
        bytes32 productId,
        address participant
    ) external whenNotPaused {
        if (participant == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        _approvedSupplyChainParticipantsV5[productId][participant] = false;

        emit SupplyChainParticipantRevokedV5(
            productId,
            participant,
            msg.sender,
            uint64(block.timestamp)
        );
    }

    // The end customer funds the product payment pool and mints the equivalent payment units.
    // Notes:
    // - Payment units map 1:1 to wei.
    // - On the first funding call, if the product has not yet been bound to a customer, the caller is automatically bound as that customer.
    // - This supports the workflow where the customer pays up front and the supply chain is released later based on performance.
    function fundProductPaymentV5(
        bytes32 productId,
        address preferredCustodian
    ) external payable whenNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        _getProductOrRevert(productId);
        _bindProductCustomerIfNeededV5(productId, msg.sender);

        if (preferredCustodian != address(0)) {
            _validateCustodianV5(preferredCustodian);
            _paymentCustodiansV5[productId] = preferredCustodian;

            emit PaymentCustodianConfiguredV5(
                productId,
                preferredCustodian,
                msg.sender,
                uint64(block.timestamp)
            );
        }

        _paymentReserveWeiV5[productId] += msg.value;
        _customerUnallocatedPaymentUnitsV5[productId] += msg.value;

        emit CustomerPaymentFundedV5(
            productId,
            msg.sender,
            msg.value,
            msg.value,
            _paymentReserveWeiV5[productId],
            uint64(block.timestamp)
        );
    }

    // The end customer allocates payment units to a participant.
    // Notes:
    // - If `custodial = false`, the participant receives immediately redeemable units.
    // - If `custodial = true`, the units first go into escrow balance and can only be redeemed after custodian release.
    function allocatePaymentUnitsV5(
        bytes32 productId,
        address participant,
        uint256 units,
        bool custodial
    ) external whenNotPaused {
        if (participant == address(0)) revert InvalidAddress();
        if (units == 0) revert InvalidAmount();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
        _requireProductCustomerV5(productId, msg.sender);

        if (!_isApprovedSupplyChainParticipantV5(p, productId, participant)) {
            revert ParticipantNotApproved(productId, participant);
        }

        uint256 availableUnits = _customerUnallocatedPaymentUnitsV5[productId];
        if (availableUnits < units) {
            revert InsufficientPaymentUnits(productId, msg.sender, availableUnits, units);
        }

        _customerUnallocatedPaymentUnitsV5[productId] = availableUnits - units;

        if (custodial) {
            if (_paymentCustodiansV5[productId] == address(0)) {
                revert PaymentCustodianNotConfigured(productId);
            }
            _custodiedPaymentUnitsV5[productId][participant] += units;
        } else {
            _releasedPaymentUnitsV5[productId][participant] += units;
        }

        emit PaymentUnitsAllocatedV5(
            productId,
            participant,
            msg.sender,
            units,
            custodial,
            uint64(block.timestamp)
        );
    }

    // The custodian releases escrowed payment units.
    // Notes:
    // - Only the current product custodian or an admin can call this.
    // - After release, the units move into the participant's redeemable balance.
    function releaseCustodiedPaymentV5(
        bytes32 productId,
        address participant,
        uint256 units
    ) external whenNotPaused {
        if (participant == address(0)) revert InvalidAddress();
        if (units == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

        address custodian = _paymentCustodiansV5[productId];
        if (custodian == address(0)) revert PaymentCustodianNotConfigured(productId);

        if (!_isAdmin(msg.sender) && msg.sender != custodian) {
            revert Unauthorized(msg.sender);
        }

        uint256 availableUnits = _custodiedPaymentUnitsV5[productId][participant];
        if (availableUnits < units) {
            revert InsufficientCustodiedUnits(productId, participant, availableUnits, units);
        }

        _custodiedPaymentUnitsV5[productId][participant] = availableUnits - units;
        _releasedPaymentUnitsV5[productId][participant] += units;

        emit CustodiedPaymentReleasedV5(
            productId,
            participant,
            msg.sender,
            units,
            uint64(block.timestamp)
        );
    }

    // The supply chain participant burns payment units and redeems ETH.
    // Notes:
    // - This separates "receiving tokens as payment proof" from the final cash-out step.
    // - The event records `burnedUnits` and `redeemedWei`, which can serve as payment proof.
    function redeemPaymentUnitsV5(
        bytes32 productId,
        uint256 units
    ) external whenNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

        uint256 availableUnits = _releasedPaymentUnitsV5[productId][msg.sender];
        if (availableUnits < units) {
            revert InsufficientPaymentUnits(productId, msg.sender, availableUnits, units);
        }

        _releasedPaymentUnitsV5[productId][msg.sender] = availableUnits - units;
        _paymentReserveWeiV5[productId] -= units;

        _transferEthV5(msg.sender, units);

        emit PaymentUnitsRedeemedV5(
            productId,
            msg.sender,
            units,
            units,
            uint64(block.timestamp)
        );
    }

    // The end customer burns unallocated payment units and receives a refund.
    // Notes:
    // - Only the balance that the customer has not yet distributed can be reclaimed.
    // - Units already allocated to participants or placed into escrow are not affected.
    function refundUnallocatedCustomerPaymentV5(
        bytes32 productId,
        uint256 units
    ) external whenNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

        address customer = _productCustomersV5[productId];
        if (customer == address(0)) revert ProductCustomerNotSet(productId);

        if (!_isAdmin(msg.sender) && msg.sender != customer) {
            revert Unauthorized(msg.sender);
        }

        uint256 availableUnits = _customerUnallocatedPaymentUnitsV5[productId];
        if (availableUnits < units) {
            revert InsufficientPaymentUnits(productId, customer, availableUnits, units);
        }

        _customerUnallocatedPaymentUnitsV5[productId] = availableUnits - units;
        _paymentReserveWeiV5[productId] -= units;

        _transferEthV5(customer, units);

        emit CustomerPaymentRefundedV5(
            productId,
            customer,
            units,
            units,
            uint64(block.timestamp)
        );
    }

    /*//////////////////////////////////////////////////////////////
                            Product-level investment APIs
    //////////////////////////////////////////////////////////////*/

    // Configure the investment curve for a product.
    // Notes:
    // - Only an admin or the product manufacturer can configure it.
    // - Once investment units have already been minted, the curve is locked to protect early investors.
    // - `capitalReceiver` defaults to the product manufacturer, but it can also point to a project-specific receiving address.
    function configureInvestmentTermsV5(
        bytes32 productId,
        uint256 basePriceWei,
        uint256 slopeWei,
        address capitalReceiver
    ) external whenNotPaused {
        if (basePriceWei == 0 || slopeWei == 0) {
            revert InvalidBondingCurve(basePriceWei, slopeWei);
        }

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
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

    // Investors fund the product and receive investment units according to the bonding curve.
    // Notes:
    // - Earlier entrants buy at a lower curve price, so they receive more investment units.
    // - The later return pool is distributed by remaining unit share, so early investors naturally receive a larger portion.
    function investInProductV5(bytes32 productId) external payable whenNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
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

    // Withdraw investor capital to the manufacturer or the designated receiving address.
    // Notes:
    // - This is the key interface for obtaining operating capital during product manufacturing.
    // - Investor recovery later does not depend on this unwithdrawn capital; it is paid out from the post-delivery return pool.
    function withdrawInvestmentCapitalV5(
        bytes32 productId,
        uint256 amountWei
    ) external whenNotPaused nonReentrant {
        if (amountWei == 0) revert InvalidAmount();

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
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

    // Fund the investment return pool.
    // Notes:
    // - This ETH represents the principal-plus-profit pool reserved for investors from the product's post-delivery or post-sale proceeds.
    // - The payer is a business decision and may be the manufacturer, the platform, or the final settlement party.
    function depositInvestmentReturnV5(bytes32 productId) external payable whenNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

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

    // Open investment redemption.
    // Notes:
    // - This does not hard-code "must be Sold"; instead, it requires the product to no longer be in `Unknown`, `Registered`, or `InMarket`.
    // - This leaves room for more complex real-world flows such as "sold first, repaired later" or "recall then settle".
    //   The admin or manufacturer opens redemption once the product is confirmed to be in a settlement-ready stage.
    function openInvestmentRedemptionV5(bytes32 productId) external whenNotPaused {
        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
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

    // Investors burn investment units and redeem ETH from the return pool.
    // Notes:
    // - Redemption is calculated in real time as `current return pool / current outstanding units`.
    // - Because early investors enter the curve earlier and receive more units, they receive more ETH under the same pool.
    // - The last redeemer naturally takes the remaining balance, so no orphan dust is left behind.
    function redeemInvestmentUnitsV5(
        bytes32 productId,
        uint256 units
    ) external whenNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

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

    /*//////////////////////////////////////////////////////////////
                                Read APIs
    //////////////////////////////////////////////////////////////*/

    // Read the product-level payment escrow overview.
    function getPaymentEscrowStateV5(
        bytes32 productId
    )
        external
        view
        returns (
            address customer,
            address custodian,
            uint256 paymentReserveWei,
            uint256 customerUnallocatedUnits
        )
    {
        _getProductOrRevert(productId);

        customer = _productCustomersV5[productId];
        custodian = _paymentCustodiansV5[productId];
        paymentReserveWei = _paymentReserveWeiV5[productId];
        customerUnallocatedUnits = _customerUnallocatedPaymentUnitsV5[productId];
    }

    // Read the state of a specific address in the product payment pool.
    function getParticipantPaymentStateV5(
        bytes32 productId,
        address participant
    )
        external
        view
        returns (
            bool approved,
            uint256 releasedUnits,
            uint256 custodiedUnits
        )
    {
        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        approved = _isApprovedSupplyChainParticipantV5(p, productId, participant);
        releasedUnits = _releasedPaymentUnitsV5[productId][participant];
        custodiedUnits = _custodiedPaymentUnitsV5[productId][participant];
    }

    // Read the product-level investment terms.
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
        _getProductOrRevert(productId);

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

    // Read a single investor's position.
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
        _getProductOrRevert(productId);

        ProductPassportFinanceTypes.InvestorPosition storage position = _investorPositionsV5[
            productId
        ][investor];

        unitsOutstanding = position.unitsOutstanding;
        totalInvestedWei = position.totalInvestedWei;
        totalRedeemedWei = position.totalRedeemedWei;
    }

    // Preview how many investment units a given deposit can mint under the current curve.
    function quoteInvestmentUnitsV5(
        bytes32 productId,
        uint256 investmentWei
    ) external view returns (uint256 mintedUnits) {
        _getProductOrRevert(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        mintedUnits = _quoteInvestmentUnitsV5(terms, investmentWei);
    }

    // Preview how much ETH can be redeemed by burning a given number of investment units under the current pool.
    function previewInvestmentRedemptionV5(
        bytes32 productId,
        uint256 units
    ) external view returns (uint256 redeemableWei) {
        if (units == 0) revert InvalidAmount();

        _getProductOrRevert(productId);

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

    // Read the currently unwithdrawn investment operating capital.
    function getAvailableInvestmentCapitalV5(
        bytes32 productId
    ) external view returns (uint256 availableWei) {
        _getProductOrRevert(productId);

        ProductPassportFinanceTypes.InvestmentTerms storage terms = _investmentTermsV5[productId];
        if (!terms.configured) revert InvestmentTermsNotConfigured(productId);

        availableWei = terms.capitalRaisedWei - terms.capitalWithdrawnWei;
    }

    /*//////////////////////////////////////////////////////////////
                                Internal helpers
    //////////////////////////////////////////////////////////////*/

    // Bind the product customer.
    // Notes:
    // - If it is not bound yet, write it and emit the event.
    // - If it is already bound to the same address, treat the call as idempotent.
    // - If it is bound to another address, revert to avoid payment ownership disputes.
    function _bindProductCustomerV5(
        bytes32 productId,
        address customer,
        address operator
    ) internal {
        address currentCustomer = _productCustomersV5[productId];

        if (currentCustomer == address(0)) {
            _productCustomersV5[productId] = customer;
            emit ProductCustomerAssignedV5(
                productId,
                customer,
                operator,
                uint64(block.timestamp)
            );
            return;
        }

        if (currentCustomer != customer) {
            revert ProductCustomerConflict(productId, currentCustomer, customer);
        }
    }

    // Only auto-bind when unbound; otherwise the caller must already be the existing customer.
    function _bindProductCustomerIfNeededV5(bytes32 productId, address customer) internal {
        address currentCustomer = _productCustomersV5[productId];
        if (currentCustomer == address(0)) {
            _bindProductCustomerV5(productId, customer, customer);
            return;
        }

        if (currentCustomer != customer) {
            revert NotProductCustomer(productId, customer);
        }
    }

    // Verify that the caller is truly the customer for this product.
    function _requireProductCustomerV5(bytes32 productId, address caller) internal view {
        address currentCustomer = _productCustomersV5[productId];
        if (currentCustomer == address(0)) revert ProductCustomerNotSet(productId);
        if (currentCustomer != caller) revert NotProductCustomer(productId, caller);
    }

    // Verify that the custodian must be an auditor or an admin.
    function _validateCustodianV5(address custodian) internal view {
        if (
            custodian == address(0) ||
            (!hasRole(AUDITOR_ROLE, custodian) && !_isAdmin(custodian))
        ) {
            revert InvalidCustodian(custodian);
        }
    }

    // Determine whether a caller may configure the custodian.
    function _canConfigurePaymentCustodianV5(
        ProductPassportTypes.Product storage p,
        bytes32 productId,
        address caller
    ) internal view returns (bool) {
        return
            _isAdmin(caller) ||
            _isOwnerManufacturer(p, caller) ||
            caller == _productCustomersV5[productId];
    }

    // Determine whether an address is an approved supply chain participant for the product.
    // Notes:
    // - The current product manufacturer is always valid.
    // - Admins, auditors, logistics, retailers, and manufacturer-role addresses are also valid by default.
    // - Additional component suppliers can be added through the product-level allowlist.
    function _isApprovedSupplyChainParticipantV5(
        ProductPassportTypes.Product storage p,
        bytes32 productId,
        address participant
    ) internal view returns (bool) {
        if (participant == address(0)) return false;

        return
            participant == p.manufacturer ||
            _approvedSupplyChainParticipantsV5[productId][participant] ||
            _isAdmin(participant) ||
            hasRole(MANUFACTURER_ROLE, participant) ||
            hasRole(AUDITOR_ROLE, participant) ||
            hasRole(LOGISTICS_ROLE, participant) ||
            hasRole(RETAILER_ROLE, participant);
    }

    // Check whether the investment window is still open.
    // Notes:
    // - The investment phase is limited to `Registered` and `InMarket`.
    // - This matches pre-manufacturing and pre-sale financing better and avoids further dilution after the product has already been sold.
    function _isInvestmentWindowOpenForStatusV5(uint8 currentStatus) internal pure returns (bool) {
        ProductPassportTypes.ProductStatus status = ProductPassportTypes.ProductStatus(currentStatus);
        return
            status == ProductPassportTypes.ProductStatus.Registered ||
            status == ProductPassportTypes.ProductStatus.InMarket;
    }

    // Check whether the product has already reached the post-delivery stage where investment redemption can be opened.
    function _isPostDeliveryStatusV5(uint8 currentStatus) internal pure returns (bool) {
        ProductPassportTypes.ProductStatus status = ProductPassportTypes.ProductStatus(currentStatus);
        return
            status == ProductPassportTypes.ProductStatus.Sold ||
            status == ProductPassportTypes.ProductStatus.Repaired ||
            status == ProductPassportTypes.ProductStatus.Recalled ||
            status == ProductPassportTypes.ProductStatus.Recycled ||
            status == ProductPassportTypes.ProductStatus.Retired;
    }

    // Estimate how many investment units can be minted from a given ETH amount under the current linear bonding curve.
    // Formula notes:
    // - Price function: `price(s) = base + slope * s / SCALE`
    // - Here `s` and the returned `units` are internal precision units, where 1 token = 1e6 units.
    // - We use the inverse of the integrated quadratic equation instead of a simple spot-price division to avoid distortion on large deposits.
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

    // Babylonian sqrt
    // Notes:
    // - Inverting the bonding curve requires an integer square root.
    // - This is implemented in pure Solidity to avoid extra external dependencies.
    function _sqrtV5(uint256 value) internal pure returns (uint256 result) {
        if (value == 0) return 0;

        uint256 z = (value + 1) / 2;
        result = value;

        while (z < result) {
            result = z;
            z = (value / z + z) / 2;
        }
    }

    // Unified ETH transfer helper.
    function _transferEthV5(address recipient, uint256 amountWei) internal {
        (bool ok, ) = payable(recipient).call{value: amountWei}("");
        if (!ok) revert EthTransferFailed(recipient, amountWei);
    }
}
