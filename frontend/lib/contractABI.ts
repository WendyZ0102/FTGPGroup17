/*
 * V4 ABI definitions.
 * Notes:
 * - Even if the on-chain contract is still `ProductPassportRegistryV3`, the frontend keeps its own V4 ABI constants.
 * - This allows the frontend and backend system versions to evolve without changing the contract version number.
 */
export const PRODUCT_PASSPORT_ABI_V4 = [
  "function registerProduct(bytes32 productId, string metadataURI, bytes32 metadataHash) external",
  "function updateProductMetadata(bytes32 productId, string metadataURI, bytes32 metadataHash) external",
  "function addTraceRecord(bytes32 productId, string recordURI, bytes32 recordHash) external",
  "function updateProductStatus(bytes32 productId, uint8 newStatus) external",
  "function verifyProduct(bytes32 productId, bool passed, string note, bytes32 evidenceHash) external",
  "function verifyProductWithEvidenceURI(bytes32 productId, bool passed, string note, string evidenceURI, bytes32 evidenceHash) external",
  "function getProduct(bytes32 productId) external view returns (tuple(bool exists, address manufacturer, string metadataURI, bytes32 metadataHash, uint8 status, uint64 createdAt, uint64 updatedAt, uint64 traceCount, bytes32 lastTraceHash, bool verified, address auditor, uint64 verifiedAt, string verificationNote, string verificationURI, bytes32 verificationHash))",
  "function exists(bytes32 productId) external view returns (bool)",
  "function getRoleProfile(address account) external view returns (bool isAdmin, bool isManufacturer, bool isAuditor, bool isLogistics, bool isRetailer)",
  "function grantManufacturer(address account) external",
  "function revokeManufacturer(address account) external",
  "function grantAuditor(address account) external",
  "function revokeAuditor(address account) external",
  "function grantLogistics(address account) external",
  "function revokeLogistics(address account) external",
  "function grantRetailer(address account) external",
  "function revokeRetailer(address account) external",
  "function pause() external",
  "function unpause() external",
  "function paused() external view returns (bool)",
  "event ProductRegistered(bytes32 indexed productId, address indexed manufacturer, string metadataURI, bytes32 metadataHash, uint64 timestamp)",
  "event ProductMetadataUpdated(bytes32 indexed productId, address indexed operator, string metadataURI, bytes32 metadataHash, uint64 timestamp)",
  "event ProductMetadataUpdatedV3(bytes32 indexed productId, address indexed operator, string oldMetadataURI, string newMetadataURI, bytes32 oldMetadataHash, bytes32 newMetadataHash, uint64 timestamp)",
  "event TraceRecordAdded(bytes32 indexed productId, uint64 indexed index, address indexed operator, string recordURI, bytes32 recordHash, bytes32 prevTraceHash, bytes32 newTraceHash, uint64 timestamp)",
  "event ProductStatusUpdated(bytes32 indexed productId, address indexed operator, uint8 prevStatus, uint8 newStatus, uint64 timestamp)",
  "event ProductVerified(bytes32 indexed productId, address indexed auditor, bool passed, string note, bytes32 evidenceHash, uint64 timestamp)",
  "event ProductVerifiedWithURI(bytes32 indexed productId, address indexed auditor, bool passed, string note, string evidenceURI, bytes32 evidenceHash, uint64 timestamp)"
] as const;
