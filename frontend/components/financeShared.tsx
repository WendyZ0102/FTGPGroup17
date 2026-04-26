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
  return BigInt(trimmedValue);
}

export function PermissionHintV5({ label, description }: { label: string; description: string }) {
  return (
    <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
      <span className="font-semibold text-cyan-200">Allowed: {label}</span>
      <span className="block mt-1 text-cyan-100/80">{description}</span>
    </div>
  );
}
