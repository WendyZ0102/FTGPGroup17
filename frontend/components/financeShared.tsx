import { formatEther, parseEther } from "ethers";

export function formatEthV5(value: bigint): string {
  return `${formatEther(value)} ETH`;
}

export function parseEthInputV5(value: string, fieldName: string): bigint {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error(`${fieldName} is required.`);
  }
  return parseEther(trimmedValue);
}

export function parseUnitsInputV5(value: string, fieldName: string): bigint {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error(`${fieldName} is required.`);
  }
  if (!/^\d+$/.test(trimmedValue)) {
    throw new Error(`${fieldName} must be a whole-number unit count. Enter investment or payment units, not an ETH amount.`);
  }

  const parsedValue = BigInt(trimmedValue);
  if (parsedValue <= BigInt(0)) {
    throw new Error(`${fieldName} must be greater than 0.`);
  }

  return parsedValue;
}

export function PermissionHintV5({ label, description }: { label: string; description: string }) {
  return (
    <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
      <span className="font-semibold text-cyan-200">Allowed: {label}</span>
      <span className="block mt-1 text-cyan-100/80">{description}</span>
    </div>
  );
}
