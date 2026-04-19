import { RoleProfileV4 } from "./contractService";

/*
 * V4 permission matrix.
 * Notes:
 * - Centralize page-level permission checks in one place so the components do not end up with scattered `if` conditions.
 * - This is the frontend side of the "more complete permission matrix control" mentioned in the READMEV3 section 7 notes.
 */

export const EMPTY_ROLE_PROFILE_V4: RoleProfileV4 = {
  isAdmin: false,
  isManufacturer: false,
  isAuditor: false,
  isLogistics: false,
  isRetailer: false
};

export function buildPermissionMatrixV4(profile: RoleProfileV4 | null | undefined) {
  const roleProfile = profile || EMPTY_ROLE_PROFILE_V4;
  return {
    canManageRoles: roleProfile.isAdmin,
    canPauseContract: roleProfile.isAdmin,
    canRegister: roleProfile.isManufacturer,
    // Only admins or manufacturers may update metadata; product ownership is still verified by the contract.
    canUpdateMetadata: roleProfile.isAdmin || roleProfile.isManufacturer,
    canVerify: roleProfile.isAuditor,
    canAddTrace:
      roleProfile.isAdmin ||
      roleProfile.isManufacturer ||
      roleProfile.isAuditor ||
      roleProfile.isLogistics ||
      roleProfile.isRetailer,
    canUpdateStatus:
      roleProfile.isAdmin ||
      roleProfile.isManufacturer ||
      roleProfile.isLogistics ||
      roleProfile.isRetailer
  };
}
