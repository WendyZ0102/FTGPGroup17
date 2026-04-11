// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * ProductPassportRegistry V1
 *
 * Design goals:
 * - Enforce role-based writes (manufacturer, auditor, admin).
 * - Keep on-chain state minimal (indexes, URIs, hashes, status).
 * - Keep timeline history event-driven for indexers and audit trails.
 */

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract ProductPassportRegistryV1 is AccessControl, Pausable {
    /*//////////////////////////////////////////////////////////////
                                Role Constants
    //////////////////////////////////////////////////////////////*/

    // Manufacturer can register products and operate on products they own.
    bytes32 public constant MANUFACTURER_ROLE = keccak256("MANUFACTURER_ROLE");

    // Auditor can verify products and append compliance/audit trace records.
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    /*//////////////////////////////////////////////////////////////
                                Custom Errors
    //////////////////////////////////////////////////////////////*/

    error Unauthorized(address caller);
    error ProductAlreadyExists(bytes32 productId);
    error ProductNotFound(bytes32 productId);
    error InvalidStatus(uint8 status);
    error InvalidProductId();
    error EmptyURI();
    error EmptyHash();

    /*//////////////////////////////////////////////////////////////
                                Events
    //////////////////////////////////////////////////////////////*/

    event ProductRegistered(
        bytes32 indexed productId,
        address indexed manufacturer,
        string metadataURI,
        bytes32 metadataHash,
        uint64 timestamp
    );

    event ProductMetadataUpdated(
        bytes32 indexed productId,
        address indexed operator,
        string metadataURI,
        bytes32 metadataHash,
        uint64 timestamp
    );

    event TraceRecordAdded(
        bytes32 indexed productId,
        uint64 indexed index,
        address indexed operator,
        string recordURI,
        bytes32 recordHash,
        bytes32 prevTraceHash,
        bytes32 newTraceHash,
        uint64 timestamp
    );

    event ProductStatusUpdated(
        bytes32 indexed productId,
        address indexed operator,
        uint8 prevStatus,
        uint8 newStatus,
        uint64 timestamp
    );

    event ProductVerified(
        bytes32 indexed productId,
        address indexed auditor,
        bool passed,
        string note,
        bytes32 evidenceHash,
        uint64 timestamp
    );

    /*//////////////////////////////////////////////////////////////
                                Status Enum
    //////////////////////////////////////////////////////////////*/

    // Exposed APIs use uint8 for ABI simplicity; enum gives bounded semantics.
    enum ProductStatus {
        Unknown,
        Registered,
        InMarket,
        Sold,
        Repaired,
        Recalled,
        Recycled,
        Retired
    }

    /*//////////////////////////////////////////////////////////////
                                Data Model
    //////////////////////////////////////////////////////////////*/

    struct Product {
        bool exists;
        address manufacturer;

        string metadataURI;
        bytes32 metadataHash;

        uint8 status;
        uint64 createdAt;
        uint64 updatedAt;

        uint64 traceCount;
        bytes32 lastTraceHash;

        bool verified;
        address auditor;
        uint64 verifiedAt;
        string verificationNote;
        bytes32 verificationHash;
    }

    mapping(bytes32 => Product) private _products;

    /*//////////////////////////////////////////////////////////////
                                Constructor
    //////////////////////////////////////////////////////////////*/

    constructor() {
        // Deployer becomes default admin.
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);

        // Declared explicitly for readability (same as AccessControl defaults).
        _setRoleAdmin(MANUFACTURER_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(AUDITOR_ROLE, DEFAULT_ADMIN_ROLE);
    }

    /*//////////////////////////////////////////////////////////////
                                Internal Helpers
    //////////////////////////////////////////////////////////////*/

    function _isAdmin(address account) internal view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }

    function _getProductOrRevert(bytes32 productId) internal view returns (Product storage p) {
        p = _products[productId];
        if (!p.exists) revert ProductNotFound(productId);
    }

    function _validateStatus(uint8 status) internal pure {
        if (status > uint8(type(ProductStatus).max)) revert InvalidStatus(status);
    }

    function _validateProductId(bytes32 productId) internal pure {
        if (productId == bytes32(0)) revert InvalidProductId();
    }

    function _validateURI(string calldata uri) internal pure {
        if (bytes(uri).length == 0) revert EmptyURI();
    }

    function _validateHash(bytes32 hashValue) internal pure {
        if (hashValue == bytes32(0)) revert EmptyHash();
    }

    // Any business-data mutation invalidates prior verification output.
    function _invalidateVerification(Product storage p) internal {
        p.verified = false;
        p.auditor = address(0);
        p.verifiedAt = 0;
        p.verificationNote = "";
        p.verificationHash = bytes32(0);
    }

    /*//////////////////////////////////////////////////////////////
                                Role Management
    //////////////////////////////////////////////////////////////*/

    function grantManufacturer(address account) external {
        // Kept callable while paused so emergency role actions remain possible.
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        grantRole(MANUFACTURER_ROLE, account);
    }

    function revokeManufacturer(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        revokeRole(MANUFACTURER_ROLE, account);
    }

    function grantAuditor(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        grantRole(AUDITOR_ROLE, account);
    }

    function revokeAuditor(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        revokeRole(AUDITOR_ROLE, account);
    }

    /*//////////////////////////////////////////////////////////////
                                Product Write APIs
    //////////////////////////////////////////////////////////////*/

    function registerProduct(
        bytes32 productId,
        string calldata metadataURI,
        bytes32 metadataHash
    ) external whenNotPaused {
        if (!hasRole(MANUFACTURER_ROLE, msg.sender)) revert Unauthorized(msg.sender);
        _validateProductId(productId);
        _validateURI(metadataURI);
        _validateHash(metadataHash);

        if (_products[productId].exists) revert ProductAlreadyExists(productId);

        uint64 ts = uint64(block.timestamp);

        _products[productId] = Product({
            exists: true,
            manufacturer: msg.sender,
            metadataURI: metadataURI,
            metadataHash: metadataHash,
            status: uint8(ProductStatus.Registered),
            createdAt: ts,
            updatedAt: ts,
            traceCount: 0,
            lastTraceHash: bytes32(0),
            verified: false,
            auditor: address(0),
            verifiedAt: 0,
            verificationNote: "",
            verificationHash: bytes32(0)
        });

        emit ProductRegistered(productId, msg.sender, metadataURI, metadataHash, ts);
    }

    function updateProductMetadata(
        bytes32 productId,
        string calldata metadataURI,
        bytes32 metadataHash
    ) external whenNotPaused {
        _validateURI(metadataURI);
        _validateHash(metadataHash);
        Product storage p = _getProductOrRevert(productId);

        bool allowedManufacturer =
            (msg.sender == p.manufacturer) && hasRole(MANUFACTURER_ROLE, msg.sender);
        if (!allowedManufacturer && !_isAdmin(msg.sender)) revert Unauthorized(msg.sender);

        p.metadataURI = metadataURI;
        p.metadataHash = metadataHash;
        _invalidateVerification(p);
        p.updatedAt = uint64(block.timestamp);

        emit ProductMetadataUpdated(productId, msg.sender, metadataURI, metadataHash, p.updatedAt);
    }

    function addTraceRecord(
        bytes32 productId,
        string calldata recordURI,
        bytes32 recordHash
    ) external whenNotPaused {
        _validateURI(recordURI);
        _validateHash(recordHash);
        Product storage p = _getProductOrRevert(productId);

        bool allowedManufacturer =
            (msg.sender == p.manufacturer) && hasRole(MANUFACTURER_ROLE, msg.sender);
        bool allowed =
            allowedManufacturer ||
            hasRole(AUDITOR_ROLE, msg.sender) ||
            _isAdmin(msg.sender);

        if (!allowed) revert Unauthorized(msg.sender);

        uint64 ts = uint64(block.timestamp);
        uint64 index = p.traceCount;
        bytes32 prev = p.lastTraceHash;

        // Use abi.encode to avoid packed-encoding ambiguity.
        bytes32 next = keccak256(
            abi.encode(
                productId,
                index,
                prev,
                msg.sender,
                recordURI,
                recordHash,
                ts
            )
        );

        p.lastTraceHash = next;
        p.traceCount = index + 1;
        _invalidateVerification(p);
        p.updatedAt = ts;

        emit TraceRecordAdded(
            productId,
            index,
            msg.sender,
            recordURI,
            recordHash,
            prev,
            next,
            ts
        );
    }

    function updateProductStatus(bytes32 productId, uint8 newStatus) external whenNotPaused {
        _validateStatus(newStatus);

        Product storage p = _getProductOrRevert(productId);

        bool allowedManufacturer =
            (msg.sender == p.manufacturer) && hasRole(MANUFACTURER_ROLE, msg.sender);
        if (!allowedManufacturer && !_isAdmin(msg.sender)) revert Unauthorized(msg.sender);

        uint8 prev = p.status;
        p.status = newStatus;
        _invalidateVerification(p);
        p.updatedAt = uint64(block.timestamp);

        emit ProductStatusUpdated(productId, msg.sender, prev, newStatus, p.updatedAt);
    }

    function verifyProduct(
        bytes32 productId,
        bool passed,
        string calldata note,
        bytes32 evidenceHash
    ) external whenNotPaused {
        if (!hasRole(AUDITOR_ROLE, msg.sender)) revert Unauthorized(msg.sender);
        _validateHash(evidenceHash);

        Product storage p = _getProductOrRevert(productId);

        uint64 ts = uint64(block.timestamp);

        p.verified = passed;
        p.auditor = msg.sender;
        p.verifiedAt = ts;
        p.verificationNote = note;
        p.verificationHash = evidenceHash;
        p.updatedAt = ts;

        emit ProductVerified(productId, msg.sender, passed, note, evidenceHash, ts);
    }

    /*//////////////////////////////////////////////////////////////
                                Read APIs
    //////////////////////////////////////////////////////////////*/

    function getProduct(bytes32 productId) external view returns (Product memory) {
        Product storage p = _getProductOrRevert(productId);
        return p;
    }

    function exists(bytes32 productId) external view returns (bool) {
        return _products[productId].exists;
    }

    /*//////////////////////////////////////////////////////////////
                                Pause Control
    //////////////////////////////////////////////////////////////*/

    function pause() external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        _pause();
    }

    function unpause() external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        _unpause();
    }
}
