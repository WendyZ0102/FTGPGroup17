// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./ProductPassportTypes.sol";
import "./ProductPassportErrors.sol";
import "./ProductPassportEvents.sol";

/*
 * V3 storage and internal logic layer.
 * Notes:
 * - This file focuses on data storage, permission rules, the state machine, and verification helper functions.
 * - Public-facing business functions live in `ProductPassportCoreRegistry` so responsibilities stay clear.
 * - If the system grows further, for example with recycling incentives, carbon footprint data, or more roles, shared rules should continue to be centralized here.
 */
abstract contract ProductPassportStorage is
    AccessControl,
    Pausable,
    ProductPassportErrors,
    ProductPassportEvents
{
    // Manufacturer role: responsible for initial registration and maintaining basic metadata.
    bytes32 public constant MANUFACTURER_ROLE = keccak256("MANUFACTURER_ROLE");

    // Auditor role: responsible for compliance reviews, quality reviews, or third-party attestation.
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    // Logistics role: responsible for trace records and status progression across transport, storage, and handover steps.
    bytes32 public constant LOGISTICS_ROLE = keccak256("LOGISTICS_ROLE");

    // Retailer role: responsible for trace records and status progression in the sales stage.
    bytes32 public constant RETAILER_ROLE = keccak256("RETAILER_ROLE");

    // Main product storage: `productId => Product`.
    // Only the minimal trusted data is stored on-chain; detailed JSON and large files remain off-chain.
    mapping(bytes32 => ProductPassportTypes.Product) internal _products;

    constructor() {
        // The deployer receives the admin role by default, which makes initial account setup easier.
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);

        // Set a single admin role for each business role so the authorization path stays clear.
        _setRoleAdmin(MANUFACTURER_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(AUDITOR_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(LOGISTICS_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(RETAILER_ROLE, DEFAULT_ADMIN_ROLE);
    }

    // Check whether an account is an admin to avoid repeating `hasRole(DEFAULT_ADMIN_ROLE, ...)` in multiple functions.
    function _isAdmin(address account) internal view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }

    // Fetch a product by `productId` and revert if it does not exist.
    // This combines lookup and existence validation to reduce boilerplate in external functions.
    function _getProductOrRevert(bytes32 productId)
        internal
        view
        returns (ProductPassportTypes.Product storage p)
    {
        p = _products[productId];
        if (!p.exists) revert ProductNotFound(productId);
    }

    // Validate that `productId` is non-zero so the default value is never treated as a real key.
    function _validateProductId(bytes32 productId) internal pure {
        if (productId == bytes32(0)) revert InvalidProductId();
    }

    // Validate that the URI is non-empty and that the off-chain content has at least one addressable location.
    function _validateURI(string memory uri) internal pure {
        if (bytes(uri).length == 0) revert EmptyURI();
    }

    // Validate that the hash is non-zero so the chain always stores an integrity commitment.
    function _validateHash(bytes32 hashValue) internal pure {
        if (hashValue == bytes32(0)) revert EmptyHash();
    }

    // Validate that the status code falls within the enum range and reject dirty input from the frontend or scripts.
    function _validateStatus(uint8 status) internal pure {
        if (status > uint8(type(ProductPassportTypes.ProductStatus).max)) {
            revert InvalidStatus(status);
        }
    }

    // Determine whether the caller is the registered manufacturer for this product and still holds the manufacturer role.
    // Both address matching and current role ownership are required to avoid operations continuing after the role has been revoked.
    function _isOwnerManufacturer(
        ProductPassportTypes.Product storage p,
        address caller
    ) internal view returns (bool) {
        return caller == p.manufacturer && hasRole(MANUFACTURER_ROLE, caller);
    }

    // Determine whether the caller can write trace records.
    // Trace is intentionally multi-role so that it can reflect collaboration across a real supply chain.
    function _canWriteTrace(
        ProductPassportTypes.Product storage p,
        address caller
    ) internal view returns (bool) {
        return
            _isOwnerManufacturer(p, caller) ||
            hasRole(AUDITOR_ROLE, caller) ||
            hasRole(LOGISTICS_ROLE, caller) ||
            hasRole(RETAILER_ROLE, caller) ||
            _isAdmin(caller);
    }

    // Determine whether the caller can update the product status.
    // Notes:
    // - Admins and the product manufacturer can follow all valid state transitions.
    // - Logistics may only advance to `InMarket`, `Recalled`, or `Recycled`.
    // - Retailers may only advance to `Sold` or `Recalled`.
    // - The actual state machine validity is still enforced by `_validateStatusTransition`.
    function _canUpdateStatus(
        ProductPassportTypes.Product storage p,
        address caller,
        uint8 targetStatus
    ) internal view returns (bool) {
        if (_isAdmin(caller) || _isOwnerManufacturer(p, caller)) {
            return true;
        }

        ProductPassportTypes.ProductStatus target = ProductPassportTypes.ProductStatus(targetStatus);

        if (hasRole(LOGISTICS_ROLE, caller)) {
            return
                target == ProductPassportTypes.ProductStatus.InMarket ||
                target == ProductPassportTypes.ProductStatus.Recalled ||
                target == ProductPassportTypes.ProductStatus.Recycled;
        }

        if (hasRole(RETAILER_ROLE, caller)) {
            return
                target == ProductPassportTypes.ProductStatus.Sold ||
                target == ProductPassportTypes.ProductStatus.Recalled;
        }

        return false;
    }

    // State machine validity check: always throw a standard error so the frontend can identify the failure reason.
    function _validateStatusTransition(uint8 fromStatus, uint8 toStatus) internal pure {
        if (!_isValidTransition(fromStatus, toStatus)) {
            revert InvalidStatusTransition(fromStatus, toStatus);
        }
    }

    // V3 state machine rules.
    // An explicit whitelist is used instead of a simple order comparison so the business flow can be controlled more precisely later.
    function _isValidTransition(uint8 fromStatus, uint8 toStatus) internal pure returns (bool) {
        ProductPassportTypes.ProductStatus from = ProductPassportTypes.ProductStatus(fromStatus);
        ProductPassportTypes.ProductStatus to = ProductPassportTypes.ProductStatus(toStatus);

        // Disallow in-place updates to avoid event noise with no business meaning.
        if (from == to) return false;

        // Recalled is a high-priority fallback state and can be entered from active states.
        // This allows a product to move quickly into recall flow from multiple business stages when issues arise.
        if (to == ProductPassportTypes.ProductStatus.Recalled) {
            return
                from != ProductPassportTypes.ProductStatus.Unknown &&
                from != ProductPassportTypes.ProductStatus.Recycled &&
                from != ProductPassportTypes.ProductStatus.Retired;
        }

        // Main lifecycle transition rules.
        if (from == ProductPassportTypes.ProductStatus.Unknown) {
            return to == ProductPassportTypes.ProductStatus.Registered;
        }

        if (from == ProductPassportTypes.ProductStatus.Registered) {
            return
                to == ProductPassportTypes.ProductStatus.InMarket ||
                to == ProductPassportTypes.ProductStatus.Retired;
        }

        if (from == ProductPassportTypes.ProductStatus.InMarket) {
            return
                to == ProductPassportTypes.ProductStatus.Sold ||
                to == ProductPassportTypes.ProductStatus.Retired;
        }

        if (from == ProductPassportTypes.ProductStatus.Sold) {
            return
                to == ProductPassportTypes.ProductStatus.Repaired ||
                to == ProductPassportTypes.ProductStatus.Recycled ||
                to == ProductPassportTypes.ProductStatus.Retired;
        }

        if (from == ProductPassportTypes.ProductStatus.Repaired) {
            return
                to == ProductPassportTypes.ProductStatus.InMarket ||
                to == ProductPassportTypes.ProductStatus.Sold ||
                to == ProductPassportTypes.ProductStatus.Recycled ||
                to == ProductPassportTypes.ProductStatus.Retired;
        }

        if (from == ProductPassportTypes.ProductStatus.Recalled) {
            return
                to == ProductPassportTypes.ProductStatus.Repaired ||
                to == ProductPassportTypes.ProductStatus.Recycled ||
                to == ProductPassportTypes.ProductStatus.Retired;
        }

        if (from == ProductPassportTypes.ProductStatus.Recycled) {
            return to == ProductPassportTypes.ProductStatus.Retired;
        }

        // `Retired` is terminal; once the product reaches the end of its lifecycle, it cannot move forward any further.
        return false;
    }

    // Reset verification data after a business data update to avoid stale verification state.
    // For example, if metadata or trace changes, the previous verification result should ideally be confirmed again.
    function _invalidateVerification(ProductPassportTypes.Product storage p) internal {
        p.verified = false;
        p.auditor = address(0);
        p.verifiedAt = 0;
        p.verificationNote = "";
        p.verificationURI = "";
        p.verificationHash = bytes32(0);
    }

    // Unified verification write helper.
    // This allows both compatibility endpoints and the V3 enhanced endpoint to reuse the same storage and event logic.
    function _applyVerification(
        ProductPassportTypes.Product storage p,
        bytes32 productId,
        bool passed,
        string memory note,
        string memory evidenceURI,
        bytes32 evidenceHash
    ) internal {
        uint64 ts = uint64(block.timestamp);

        p.verified = passed;
        p.auditor = msg.sender;
        p.verifiedAt = ts;
        p.verificationNote = note;
        p.verificationURI = evidenceURI;
        p.verificationHash = evidenceHash;
        p.updatedAt = ts;

        // Keep the legacy event so older frontends and indexers do not break after the V3 upgrade.
        emit ProductVerified(productId, msg.sender, passed, note, evidenceHash, ts);

        // Emit the V3 event only when `evidenceURI` is non-empty so the new system can show the evidence link.
        if (bytes(evidenceURI).length > 0) {
            emit ProductVerifiedWithURI(
                productId,
                msg.sender,
                passed,
                note,
                evidenceURI,
                evidenceHash,
                ts
            );
        }
    }
}
