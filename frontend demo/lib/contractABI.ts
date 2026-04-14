export const PRODUCT_PASSPORT_ABI = [
  "function registerProduct(bytes32 productId, string calldata metadataURI, bytes32 metadataHash) external",
  "function updateProductMetadata(bytes32 productId, string calldata metadataURI, bytes32 metadataHash) external",
  "function addTraceRecord(bytes32 productId, string calldata recordURI, bytes32 recordHash) external",
  "function updateProductStatus(bytes32 productId, uint8 newStatus) external",
  "function verifyProduct(bytes32 productId, bool passed, string calldata note, bytes32 evidenceHash) external",
  "function getProduct(bytes32 productId) external view returns (tuple(bool exists, address manufacturer, string metadataURI, bytes32 metadataHash, uint8 status, uint64 createdAt, uint64 updatedAt, uint64 traceCount, bytes32 lastTraceHash, bool verified, address auditor, uint64 verifiedAt, string verificationNote, bytes32 verificationHash))",
  "function exists(bytes32 productId) external view returns (bool)",
  "function grantManufacturer(address account) external",
  "function grantAuditor(address account) external",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
  "function MANUFACTURER_ROLE() external view returns (bytes32)",
  "function AUDITOR_ROLE() external view returns (bytes32)"
];
