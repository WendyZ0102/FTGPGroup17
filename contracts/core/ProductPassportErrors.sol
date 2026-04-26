// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V3 error definitions.
 * Notes:
 * - Custom errors are cheaper than `revert("...")` and are better suited for frontend-side failure classification.
 * - Extracting them into a separate file lets the Registry, Storage, and future extension modules reuse the same definitions.
 * - It also makes it easier for off-chain services to map on-chain errors into user-friendly messages.
 */
abstract contract ProductPassportErrors {
    // Insufficient permission: the caller does not have the role required for the current action.
    error Unauthorized(address caller);

    // Product key conflict: the same `productId` cannot be registered twice.
    error ProductAlreadyExists(bytes32 productId);

    // Product not found: the corresponding record does not exist during query or update.
    error ProductNotFound(bytes32 productId);

    // Status code out of range: the input `uint8` is outside the `ProductStatus` enum range.
    error InvalidStatus(uint8 status);

    // Invalid state transition: for example, moving from `Retired` back to `InMarket`.
    error InvalidStatusTransition(uint8 fromStatus, uint8 toStatus);

    // `productId` cannot be `0x0` to avoid meaningless primary keys.
    error InvalidProductId();

    // URI cannot be empty; when the chain only stores a location reference, there still needs to be a non-empty address.
    error EmptyURI();

    // Hash cannot be empty to preserve the on-chain integrity commitment for off-chain content.
    error EmptyHash();

    // Address cannot be zero when a role assignment or similar admin action requires a real account.
    error InvalidAddress();
}
