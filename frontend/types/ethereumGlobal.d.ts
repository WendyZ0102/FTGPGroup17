/*
 * V4 global type additions.
 * Notes:
 * - This declares both the traditional `window.ethereum` and the EIP-6963 multi-wallet discovery events.
 * - That lets the wallet layer support both single-wallet and multi-wallet discovery modes.
 */

declare global {
  interface Window {
    ethereum?: {
      on?: (event: string, listener: (...args: any[]) => void) => void;
      removeListener?: (event: string, listener: (...args: any[]) => void) => void;
      request?: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
    };
  }

  interface EIP6963ProviderInfo {
    uuid: string;
    name: string;
    icon: string;
    rdns: string;
  }

  interface EIP6963ProviderDetail {
    info: EIP6963ProviderInfo;
    provider: {
      on?: (event: string, listener: (...args: any[]) => void) => void;
      removeListener?: (event: string, listener: (...args: any[]) => void) => void;
      request?: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
    };
  }

  interface WindowEventMap {
    "eip6963:announceProvider": CustomEvent<EIP6963ProviderDetail>;
  }
}

export {};
