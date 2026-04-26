// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./core/ProductPassportStorage.sol";
import "./core/ProductPassportTypes.sol";

/*
 * Core product passport contract (public interface layer).
 * Notes:
 * - This file keeps only the business interfaces that external users, the frontend, and scripts call directly.
 * - All low-level storage, permission helpers, state machine logic, and shared verification logic live in `ProductPassportStorage`.
 * - This split makes future evolution easier to reason about:
 *   1) Data model changes are mainly handled in `Types` and `Storage`.
 *   2) Public interface changes are mainly handled in `Registry`.
 *   3) The frontend and off-chain services can more easily track ABI changes.
 */
contract ProductPassportCoreRegistry is ProductPassportStorage {
    /*//////////////////////////////////////////////////////////////
                            Role management
    //////////////////////////////////////////////////////////////*/

    // Grant the manufacturer role so admins can authorize wallets that may register products.
    function grantManufacturer(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        grantRole(MANUFACTURER_ROLE, account);
    }

    // Revoke the manufacturer role, for permission cleanup or account deactivation.
    function revokeManufacturer(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        revokeRole(MANUFACTURER_ROLE, account);
    }

    // Grant the auditor role so the account can perform product verification actions.
    function grantAuditor(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        grantRole(AUDITOR_ROLE, account);
    }

    // Revoke the auditor role.
    function revokeAuditor(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        revokeRole(AUDITOR_ROLE, account);
    }

    // Grant the logistics role so the account can append logistics traces and advance certain states.
    function grantLogistics(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        grantRole(LOGISTICS_ROLE, account);
    }

    // Revoke the logistics role.
    function revokeLogistics(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        revokeRole(LOGISTICS_ROLE, account);
    }

    // Grant the retailer role so the account can participate in sales-related state progression.
    function grantRetailer(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        grantRole(RETAILER_ROLE, account);
    }

    // Revoke the retailer role.
    function revokeRetailer(address account) external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        if (account == address(0)) revert InvalidAddress();
        revokeRole(RETAILER_ROLE, account);
    }

    /*//////////////////////////////////////////////////////////////
                        Product registration and updates
    //////////////////////////////////////////////////////////////*/

    // Register a new product:
    // - Only manufacturers may register products.
    // - Newly created products start in the `Registered` state.
    // - Metadata stores only the URI and hash on-chain, while the full content is kept off-chain.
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

        _products[productId] = ProductPassportTypes.Product({
            exists: true,
            manufacturer: msg.sender,
            metadataURI: metadataURI,
            metadataHash: metadataHash,
            status: uint8(ProductPassportTypes.ProductStatus.Registered),
            createdAt: ts,
            updatedAt: ts,
            traceCount: 0,
            lastTraceHash: bytes32(0),
            verified: false,
            auditor: address(0),
            verifiedAt: 0,
            verificationNote: "",
            verificationURI: "",
            verificationHash: bytes32(0)
        });

        emit ProductRegistered(productId, msg.sender, metadataURI, metadataHash, ts);
    }

    // Update metadata:
    // - The manufacturer or an admin may correct metadata.
    // - Any metadata change automatically invalidates the previous verification result to avoid version mismatches.
    function updateProductMetadata(
        bytes32 productId,
        string calldata metadataURI,
        bytes32 metadataHash
    ) external whenNotPaused {
        _validateURI(metadataURI);
        _validateHash(metadataHash);

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        if (!_isOwnerManufacturer(p, msg.sender) && !_isAdmin(msg.sender)) {
            revert Unauthorized(msg.sender);
        }

        // Capture the old values so the event layer, off-chain indexer, and audit reports can track the diff.
        string memory oldURI = p.metadataURI;
        bytes32 oldHash = p.metadataHash;

        p.metadataURI = metadataURI;
        p.metadataHash = metadataHash;
        _invalidateVerification(p);
        p.updatedAt = uint64(block.timestamp);

        // Keep the compatibility event so older frontends and indexers can continue to consume it during migration.
        emit ProductMetadataUpdated(productId, msg.sender, metadataURI, metadataHash, p.updatedAt);

        // The V3 diff event is specifically for the new frontend and off-chain timeline use.
        emit ProductMetadataUpdatedV3(
            productId,
            msg.sender,
            oldURI,
            metadataURI,
            oldHash,
            metadataHash,
            p.updatedAt
        );
    }

    // Append a trace record (hash chain):
    // - It can be written by the manufacturer, auditor, logistics actor, retailer, or admin.
    // - The `prevHash -> nextHash` chain structure strengthens non-repudiation.
    function addTraceRecord(
        bytes32 productId,
        string calldata recordURI,
        bytes32 recordHash
    ) external whenNotPaused {
        _validateURI(recordURI);
        _validateHash(recordHash);

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        if (!_canWriteTrace(p, msg.sender)) revert Unauthorized(msg.sender);

        uint64 ts = uint64(block.timestamp);
        uint64 index = p.traceCount;
        bytes32 prev = p.lastTraceHash;

        // The hash chain includes the index, previous hash, operator, content hash, and timestamp.
        // If a single record is tampered with off-chain, the entire trace chain validation will fail.
        bytes32 next = keccak256(
            abi.encode(productId, index, prev, msg.sender, recordURI, recordHash, ts)
        );

        p.lastTraceHash = next;
        p.traceCount = index + 1;
        _invalidateVerification(p);
        p.updatedAt = ts;

        emit TraceRecordAdded(productId, index, msg.sender, recordURI, recordHash, prev, next, ts);
    }

    // Update the product status:
    // - First check whether the input status value is valid.
    // - Then check whether the caller is allowed to move to the target status.
    // - Finally check whether the state transition itself is valid.
    function updateProductStatus(bytes32 productId, uint8 newStatus) external whenNotPaused {
        _validateStatus(newStatus);

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        if (!_canUpdateStatus(p, msg.sender, newStatus)) {
            revert Unauthorized(msg.sender);
        }

        uint8 prev = p.status;

        _validateStatusTransition(prev, newStatus);

        p.status = newStatus;
        _invalidateVerification(p);
        p.updatedAt = uint64(block.timestamp);

        emit ProductStatusUpdated(productId, msg.sender, prev, newStatus, p.updatedAt);
    }

    /*//////////////////////////////////////////////////////////////
                                Verification APIs
    //////////////////////////////////////////////////////////////*/

    // Verification (V1/V2 compatible: hash only).
    // This is suitable for legacy off-chain flows that only generate a hash and do not store a separate evidence URI.
    function verifyProduct(
        bytes32 productId,
        bool passed,
        string calldata note,
        bytes32 evidenceHash
    ) external whenNotPaused {
        if (!hasRole(AUDITOR_ROLE, msg.sender)) revert Unauthorized(msg.sender);
        _validateHash(evidenceHash);

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        _applyVerification(p, productId, passed, note, "", evidenceHash);
    }

    // Verification (V3: URI + hash).
    // The frontend and off-chain services should prefer this endpoint so they can later display the full evidence payload.
    function verifyProductWithEvidenceURI(
        bytes32 productId,
        bool passed,
        string calldata note,
        string calldata evidenceURI,
        bytes32 evidenceHash
    ) external whenNotPaused {
        if (!hasRole(AUDITOR_ROLE, msg.sender)) revert Unauthorized(msg.sender);
        _validateURI(evidenceURI);
        _validateHash(evidenceHash);

        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);

        _applyVerification(p, productId, passed, note, evidenceURI, evidenceHash);
    }

    /*//////////////////////////////////////////////////////////////
                                Read APIs
    //////////////////////////////////////////////////////////////*/

    // Get product details.
    function getProduct(bytes32 productId)
        external
        view
        returns (ProductPassportTypes.Product memory)
    {
        ProductPassportTypes.Product storage p = _getProductOrRevert(productId);
        return p;
    }

    // Check whether a product exists.
    function exists(bytes32 productId) external view returns (bool) {
        return _products[productId].exists;
    }

    // Read a complete role profile for an address in one call so the frontend can use it for permission control.
    function getRoleProfile(address account)
        external
        view
        returns (
            bool isAdmin,
            bool isManufacturer,
            bool isAuditor,
            bool isLogistics,
            bool isRetailer
        )
    {
        isAdmin = hasRole(DEFAULT_ADMIN_ROLE, account);
        isManufacturer = hasRole(MANUFACTURER_ROLE, account);
        isAuditor = hasRole(AUDITOR_ROLE, account);
        isLogistics = hasRole(LOGISTICS_ROLE, account);
        isRetailer = hasRole(RETAILER_ROLE, account);
    }

    /*//////////////////////////////////////////////////////////////
                                Admin APIs
    //////////////////////////////////////////////////////////////*/

    // Pause write operations.
    function pause() external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        _pause();
    }

    // Resume write operations.
    function unpause() external {
        if (!_isAdmin(msg.sender)) revert Unauthorized(msg.sender);
        _unpause();
    }
}
