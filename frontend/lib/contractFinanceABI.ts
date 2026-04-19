import { PRODUCT_PASSPORT_ABI_V4 } from "./contractABI";

/*
 * V5 ABI definitions.
 * Notes:
 * - The V5 contract fully inherits the existing V3/V4 product passport capabilities.
 * - This file adds the payment escrow and investment financing interfaces on top of the original ABI so the frontend and scripts can integrate directly.
 * - It is split into a separate file to avoid affecting the V4 pages that are still in use.
 */
export const PRODUCT_PASSPORT_ABI_V5 = [
  ...PRODUCT_PASSPORT_ABI_V4,
  "function assignProductCustomerV5(bytes32 productId, address customer) external",
  "function setPaymentCustodianV5(bytes32 productId, address custodian) external",
  "function approveSupplyChainParticipantV5(bytes32 productId, address participant) external",
  "function revokeSupplyChainParticipantV5(bytes32 productId, address participant) external",
  "function fundProductPaymentV5(bytes32 productId, address preferredCustodian) external payable",
  "function allocatePaymentUnitsV5(bytes32 productId, address participant, uint256 units, bool custodial) external",
  "function releaseCustodiedPaymentV5(bytes32 productId, address participant, uint256 units) external",
  "function redeemPaymentUnitsV5(bytes32 productId, uint256 units) external",
  "function refundUnallocatedCustomerPaymentV5(bytes32 productId, uint256 units) external",
  "function configureInvestmentTermsV5(bytes32 productId, uint256 basePriceWei, uint256 slopeWei, address capitalReceiver) external",
  "function investInProductV5(bytes32 productId) external payable",
  "function withdrawInvestmentCapitalV5(bytes32 productId, uint256 amountWei) external",
  "function depositInvestmentReturnV5(bytes32 productId) external payable",
  "function openInvestmentRedemptionV5(bytes32 productId) external",
  "function redeemInvestmentUnitsV5(bytes32 productId, uint256 units) external",
  "function getPaymentEscrowStateV5(bytes32 productId) external view returns (address customer, address custodian, uint256 paymentReserveWei, uint256 customerUnallocatedUnits)",
  "function getParticipantPaymentStateV5(bytes32 productId, address participant) external view returns (bool approved, uint256 releasedUnits, uint256 custodiedUnits)",
  "function getInvestmentTermsV5(bytes32 productId) external view returns (bool configured, bool redemptionOpen, address capitalReceiver, uint256 basePriceWei, uint256 slopeWei, uint256 capitalRaisedWei, uint256 capitalWithdrawnWei, uint256 returnPoolWei, uint256 totalUnitsMinted, uint256 totalUnitsOutstanding)",
  "function getInvestorPositionV5(bytes32 productId, address investor) external view returns (uint256 unitsOutstanding, uint256 totalInvestedWei, uint256 totalRedeemedWei)",
  "function quoteInvestmentUnitsV5(bytes32 productId, uint256 investmentWei) external view returns (uint256 mintedUnits)",
  "function previewInvestmentRedemptionV5(bytes32 productId, uint256 units) external view returns (uint256 redeemableWei)",
  "function getAvailableInvestmentCapitalV5(bytes32 productId) external view returns (uint256 availableWei)",
  "event ProductCustomerAssignedV5(bytes32 indexed productId, address indexed customer, address indexed operator, uint64 timestamp)",
  "event PaymentCustodianConfiguredV5(bytes32 indexed productId, address indexed custodian, address indexed operator, uint64 timestamp)",
  "event SupplyChainParticipantApprovedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint64 timestamp)",
  "event SupplyChainParticipantRevokedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint64 timestamp)",
  "event CustomerPaymentFundedV5(bytes32 indexed productId, address indexed customer, uint256 depositedWei, uint256 mintedUnits, uint256 paymentReserveWei, uint64 timestamp)",
  "event PaymentUnitsAllocatedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint256 units, bool custodial, uint64 timestamp)",
  "event CustodiedPaymentReleasedV5(bytes32 indexed productId, address indexed participant, address indexed custodian, uint256 units, uint64 timestamp)",
  "event PaymentUnitsRedeemedV5(bytes32 indexed productId, address indexed participant, uint256 burnedUnits, uint256 redeemedWei, uint64 timestamp)",
  "event CustomerPaymentRefundedV5(bytes32 indexed productId, address indexed customer, uint256 burnedUnits, uint256 refundedWei, uint64 timestamp)",
  "event InvestmentTermsConfiguredV5(bytes32 indexed productId, address indexed capitalReceiver, address indexed operator, uint256 basePriceWei, uint256 slopeWei, uint64 timestamp)",
  "event ProductInvestmentMintedV5(bytes32 indexed productId, address indexed investor, uint256 investedWei, uint256 mintedUnits, uint256 totalUnitsOutstanding, uint64 timestamp)",
  "event InvestmentCapitalWithdrawnV5(bytes32 indexed productId, address indexed receiver, address indexed operator, uint256 amountWei, uint64 timestamp)",
  "event InvestmentReturnDepositedV5(bytes32 indexed productId, address indexed payer, uint256 amountWei, uint256 returnPoolWei, uint64 timestamp)",
  "event InvestmentRedemptionOpenedV5(bytes32 indexed productId, address indexed operator, uint64 timestamp)",
  "event InvestmentUnitsRedeemedV5(bytes32 indexed productId, address indexed investor, uint256 burnedUnits, uint256 redeemedWei, uint64 timestamp)"
] as const;
