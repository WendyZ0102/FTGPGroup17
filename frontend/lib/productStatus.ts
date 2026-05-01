export const PRODUCT_STATUS_LABELS_V4 = [
  "Unknown",
  "Registered",
  "InMarket",
  "Sold",
  "Repaired",
  "Recalled",
  "Recycled",
  "Retired"
] as const;

const POST_DELIVERY_STATUS_CODES_V5 = new Set([3, 4, 5, 6, 7]);

function normalizeStatusCodeV4(status: bigint | number | null | undefined): number | null {
  if (typeof status === "bigint") {
    return Number(status);
  }

  if (typeof status === "number" && Number.isFinite(status)) {
    return status;
  }

  return null;
}

export function getProductStatusLabelV4(status: bigint | number | null | undefined): string {
  const normalizedStatus = normalizeStatusCodeV4(status);
  if (normalizedStatus == null) {
    return "Unknown";
  }

  return PRODUCT_STATUS_LABELS_V4[normalizedStatus] || `Unknown (${normalizedStatus})`;
}

export function isPostDeliveryStatusV5(status: bigint | number | null | undefined): boolean {
  const normalizedStatus = normalizeStatusCodeV4(status);
  return normalizedStatus != null && POST_DELIVERY_STATUS_CODES_V5.has(normalizedStatus);
}
