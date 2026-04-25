// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./core/ProductPassportErrors.sol";
import "./core/ProductPassportTypes.sol";
import "./finance/ProductPassportFinanceErrors.sol";
import "./finance/ProductPassportFinanceEvents.sol";
import "./interfaces/IProductPassportCoreRegistry.sol";

/*
 * Product-level customer-payment escrow module.
 * Notes:
 * - This module keeps customer funding, supplier allocation, and custodian release logic separate from the core DPP registry.
 * - It reads product ownership, lifecycle status, and role permissions from the core registry rather than inheriting it.
 */
contract ProductPassportEscrowModule is
    ReentrancyGuard,
    ProductPassportErrors,
    ProductPassportFinanceErrors,
    ProductPassportFinanceEvents
{
    error CoreRegistryPaused();

    IProductPassportCoreRegistry public immutable coreRegistry;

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

    constructor(address coreRegistryAddress) {
        if (coreRegistryAddress == address(0)) revert InvalidAddress();
        coreRegistry = IProductPassportCoreRegistry(coreRegistryAddress);
    }

    modifier whenCoreNotPaused() {
        if (coreRegistry.paused()) revert CoreRegistryPaused();
        _;
    }

    function assignProductCustomerV5(
        bytes32 productId,
        address customer
    ) external whenCoreNotPaused {
        if (customer == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
        if (!_isAdmin(msg.sender) && !_isOwnerManufacturer(p, msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        _bindProductCustomerV5(productId, customer, msg.sender);
    }

    function setPaymentCustodianV5(
        bytes32 productId,
        address custodian
    ) external whenCoreNotPaused {
        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);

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

    function approveSupplyChainParticipantV5(
        bytes32 productId,
        address participant
    ) external whenCoreNotPaused {
        if (participant == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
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

    function revokeSupplyChainParticipantV5(
        bytes32 productId,
        address participant
    ) external whenCoreNotPaused {
        if (participant == address(0)) revert InvalidAddress();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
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

    function fundProductPaymentV5(
        bytes32 productId,
        address preferredCustodian
    ) external payable whenCoreNotPaused {
        if (msg.value == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);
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

    function allocatePaymentUnitsV5(
        bytes32 productId,
        address participant,
        uint256 units,
        bool custodial
    ) external whenCoreNotPaused {
        if (participant == address(0)) revert InvalidAddress();
        if (units == 0) revert InvalidAmount();

        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);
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

    function releaseCustodiedPaymentV5(
        bytes32 productId,
        address participant,
        uint256 units
    ) external whenCoreNotPaused {
        if (participant == address(0)) revert InvalidAddress();
        if (units == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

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

    function redeemPaymentUnitsV5(
        bytes32 productId,
        uint256 units
    ) external whenCoreNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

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

    function refundUnallocatedCustomerPaymentV5(
        bytes32 productId,
        uint256 units
    ) external whenCoreNotPaused nonReentrant {
        if (units == 0) revert InvalidAmount();

        coreRegistry.getProduct(productId);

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
        coreRegistry.getProduct(productId);

        customer = _productCustomersV5[productId];
        custodian = _paymentCustodiansV5[productId];
        paymentReserveWei = _paymentReserveWeiV5[productId];
        customerUnallocatedUnits = _customerUnallocatedPaymentUnitsV5[productId];
    }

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
        ProductPassportTypes.Product memory p = coreRegistry.getProduct(productId);

        approved = _isApprovedSupplyChainParticipantV5(p, productId, participant);
        releasedUnits = _releasedPaymentUnitsV5[productId][participant];
        custodiedUnits = _custodiedPaymentUnitsV5[productId][participant];
    }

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

    function _requireProductCustomerV5(bytes32 productId, address caller) internal view {
        address currentCustomer = _productCustomersV5[productId];
        if (currentCustomer == address(0)) revert ProductCustomerNotSet(productId);
        if (currentCustomer != caller) revert NotProductCustomer(productId, caller);
    }

    function _validateCustodianV5(address custodian) internal view {
        (, , bool isAuditor, , ) = coreRegistry.getRoleProfile(custodian);
        if (custodian == address(0) || (!isAuditor && !_isAdmin(custodian))) {
            revert InvalidCustodian(custodian);
        }
    }

    function _canConfigurePaymentCustodianV5(
        ProductPassportTypes.Product memory p,
        bytes32 productId,
        address caller
    ) internal view returns (bool) {
        return
            _isAdmin(caller) ||
            _isOwnerManufacturer(p, caller) ||
            caller == _productCustomersV5[productId];
    }

    function _isApprovedSupplyChainParticipantV5(
        ProductPassportTypes.Product memory p,
        bytes32 productId,
        address participant
    ) internal view returns (bool) {
        if (participant == address(0)) return false;

        (
            bool isAdminRole,
            bool isManufacturerRole,
            bool isAuditorRole,
            bool isLogisticsRole,
            bool isRetailerRole
        ) = coreRegistry.getRoleProfile(participant);

        return
            participant == p.manufacturer ||
            _approvedSupplyChainParticipantsV5[productId][participant] ||
            isAdminRole ||
            isManufacturerRole ||
            isAuditorRole ||
            isLogisticsRole ||
            isRetailerRole;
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
