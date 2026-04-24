// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../core/ProductPassportTypes.sol";

/*
 * Shared read-only interface for external product modules.
 * Notes:
 * - Escrow and investment modules depend on core product existence, roles, and lifecycle status.
 * - Keeping this interface minimal reduces coupling and makes later upgrades easier.
 */
interface IProductPassportCoreRegistry {
    function exists(bytes32 productId) external view returns (bool);

    function getProduct(
        bytes32 productId
    ) external view returns (ProductPassportTypes.Product memory);

    function getRoleProfile(
        address account
    )
        external
        view
        returns (
            bool isAdmin,
            bool isManufacturer,
            bool isAuditor,
            bool isLogistics,
            bool isRetailer
        );

    function paused() external view returns (bool);
}
