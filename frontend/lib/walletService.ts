import { BrowserProvider } from "ethers";

/*
 * V4 wallet service layer.
 * Notes:
 * - Compared with V3, this layer adds EIP-6963 multi-wallet discovery support.
 * - The frontend no longer assumes there is only one wallet in the browser; instead, the user can explicitly choose a wallet source.
 */

export interface Eip1193ProviderV4 {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, listener: (...args: any[]) => void): void;
  removeListener?(event: string, listener: (...args: any[]) => void): void;
}

export interface WalletProviderOptionV4 {
  id: string;
  name: string;
  icon?: string;
  rdns?: string;
  provider: Eip1193ProviderV4;
  source: "eip6963" | "legacy-injected";
}

export interface WalletListenersV4 {
  onAccountsChanged: (accounts: string[]) => void;
  onChainChanged: (chainIdHex: string) => void;
  onConnect?: () => void;
  onDisconnect?: (error?: unknown) => void;
}

export const SEPOLIA_CHAIN_ID_HEX_V4 = "0xaa36a7";

export class WalletNotFoundErrorV4 extends Error {
  constructor() {
    super("No available wallet provider was detected.");
  }
}

function getLegacyInjectedProviderV4(): WalletProviderOptionV4 | null {
  const ethereum = globalThis.window?.ethereum as Eip1193ProviderV4 | undefined;
  if (!ethereum) return null;
  return {
    id: "legacy-injected-provider-v4",
    name: "Injected Wallet",
    provider: ethereum,
    source: "legacy-injected"
  };
}

export async function discoverWalletProvidersV4(timeoutMs = 350): Promise<WalletProviderOptionV4[]> {
  if (typeof window === "undefined") return [];

  const walletMap = new Map<string, WalletProviderOptionV4>();
  const announceHandler = (event: Event) => {
    const detail = (event as CustomEvent<EIP6963ProviderDetail>).detail;
    if (!detail?.provider || !detail?.info) return;

    walletMap.set(detail.info.uuid, {
      id: detail.info.uuid,
      name: detail.info.name,
      icon: detail.info.icon,
      rdns: detail.info.rdns,
      provider: detail.provider as Eip1193ProviderV4,
      source: "eip6963"
    });
  };

  window.addEventListener("eip6963:announceProvider", announceHandler as EventListener);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((resolve) => window.setTimeout(resolve, timeoutMs));
  window.removeEventListener("eip6963:announceProvider", announceHandler as EventListener);

  const legacyProvider = getLegacyInjectedProviderV4();
  if (legacyProvider) {
    const exists = [...walletMap.values()].some((item) => item.provider === legacyProvider.provider);
    if (!exists) {
      walletMap.set(legacyProvider.id, legacyProvider);
    }
  }

  return [...walletMap.values()];
}

export function createBrowserProviderV4(provider: Eip1193ProviderV4): BrowserProvider {
  return new BrowserProvider(provider as any);
}

export async function requestAccountsV4(provider: Eip1193ProviderV4): Promise<string[]> {
  const result = await provider.request({ method: "eth_requestAccounts", params: [] });
  return (result as string[]) || [];
}

export async function getChainIdHexV4(provider: Eip1193ProviderV4): Promise<string> {
  const result = await provider.request({ method: "eth_chainId", params: [] });
  return String(result);
}

async function trySwitchSepoliaV4(provider: Eip1193ProviderV4): Promise<void> {
  await provider.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: SEPOLIA_CHAIN_ID_HEX_V4 }]
  });
}

async function addSepoliaChainV4(provider: Eip1193ProviderV4): Promise<void> {
  await provider.request({
    method: "wallet_addEthereumChain",
    params: [
      {
        chainId: SEPOLIA_CHAIN_ID_HEX_V4,
        chainName: "Sepolia",
        nativeCurrency: {
          name: "Sepolia Ether",
          symbol: "SEP",
          decimals: 18
        },
        // Keep multiple public RPC endpoints so wallet network setup is resilient
        // when one upstream endpoint is temporarily unavailable.
        rpcUrls: [
          "https://ethereum-sepolia-rpc.publicnode.com",
          "https://sepolia.gateway.tenderly.co",
          "https://1rpc.io/sepolia",
          "https://rpc.sepolia.org"
        ],
        blockExplorerUrls: ["https://sepolia.etherscan.io"]
      }
    ]
  });
}

export async function switchToSepoliaV4(provider: Eip1193ProviderV4): Promise<void> {
  try {
    await trySwitchSepoliaV4(provider);
  } catch (error: any) {
    if (Number(error?.code) === 4902) {
      await addSepoliaChainV4(provider);
      await trySwitchSepoliaV4(provider);
      return;
    }
    throw error;
  }
}

export function attachWalletListenersV4(
  provider: Eip1193ProviderV4,
  listeners: WalletListenersV4
): () => void {
  if (!provider.on || !provider.removeListener) {
    return () => undefined;
  }

  provider.on("accountsChanged", listeners.onAccountsChanged);
  provider.on("chainChanged", listeners.onChainChanged);
  // Wire both `connect` and `disconnect` so the wallet session event handling is complete.
  if (listeners.onConnect) {
    provider.on("connect", listeners.onConnect);
  }
  if (listeners.onDisconnect) {
    provider.on("disconnect", listeners.onDisconnect);
  }

  return () => {
    provider.removeListener?.("accountsChanged", listeners.onAccountsChanged);
    provider.removeListener?.("chainChanged", listeners.onChainChanged);
    if (listeners.onConnect) {
      provider.removeListener?.("connect", listeners.onConnect);
    }
    if (listeners.onDisconnect) {
      provider.removeListener?.("disconnect", listeners.onDisconnect);
    }
  };
}

export function shortAddressV4(address: string | null | undefined): string {
  if (!address) return "";
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
