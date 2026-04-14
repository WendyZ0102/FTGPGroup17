# Digital Product Passport - Frontend

A decentralized, premium web application that interacts with the `ProductPassportRegistry` smart contract. This interface allows manufacturers, auditors, and everyday consumers to register, manage, and verify the lifecycle of products stored immutably on the blockchain.

## Features

### 1. Product Lookup (Public)
Any user can query the blockchain to trace a product's lifecycle using its unique Product ID or hex hash.
- **Verification Status:** See if a product has been verified by an auditor.
- **Trace History:** View the number of supply-chain events or trace records appended to the product.
- **Lifecycle Status:** Check if the product is in-market, sold, recalled, recycling, etc.

### 2. Product Registration (Manufacturers)
Allows wallets with the `MANUFACTURER_ROLE` to initialize new products on the blockchain.
- Securely hash product identifiers directly within the browser before sending to the smart contract.
- Attach rich metadata via decentralized storage (e.g., IPFS URIs).

### 3. Product Management & Auditing
A dedicated action panel for authorized roles to manage the lifecycle of existing products.
- **Update Status:** Change the product's status (e.g., from *Registered* to *InMarket* or *Recalled*).
- **Add Trace Records:** Append delivery logs, transfer events, or shipping manifests. 
- **Verify (Auditors):** Wallets with the `AUDITOR_ROLE` can pass or fail product quality audits and attach on-chain evidence signatures.

---

## Tech Stack
- **Framework:** [Next.js 15](https://nextjs.org/) (App Router)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Web3 Integration:** [Ethers.js v6](https://docs.ethers.org/v6/)

---

## Local Development Setup

### 1. Prerequisites
- Node.js (v18+)
- Local blockchain network (e.g., Hardhat/Ganache) or Testnet access.
- MetaMask extension installed in your browser.

### 2. Installation
Clone the repository and install dependencies. Because we are using React 19 alongside some libraries that have broader peer dependency mappings, use `--legacy-peer-deps` to bypass strict conflict errors:
```bash
npm install --legacy-peer-deps
```

### 3. Running the Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Connecting
1. Deploy your `ProductPassportRegistry` smart contract to your blockchain network.
2. In the top navigation bar of the application, click **Connect Wallet** to connect MetaMask.
3. Paste your deployed **contract address** in the input field next to the wallet button to initialize the interactions.
