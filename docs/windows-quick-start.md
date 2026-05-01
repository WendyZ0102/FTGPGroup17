# Windows Quick Start

This is the shortest path for a Windows teammate to run the demo locally.

## 1. Install The Required Software

- Node.js
- npm
- Git
- Git Bash
- MetaMask

## 2. Clone The Repository

Open **Git Bash** and run:

```bash
git clone <your-repo-url>
cd DPP_Group17
```

Do not use plain `cmd.exe` for the shell commands in this guide.

## 3. Install Project Dependencies

In **Git Bash**:

```bash
cd frontend && npm install
cd ../services && npm install
cd ..
```

## 4. Deploy The Contracts In Remix

Use **Sepolia** and deploy in this order:

1. `ProductPassportCoreRegistry`
2. `ProductPassportEscrowModule`
   - constructor argument = Core address
3. `ProductPassportInvestmentModule`
   - constructor argument = Core address

Save these values:

- `CORE_CONTRACT_ADDRESS`
- `ESCROW_CONTRACT_ADDRESS`
- `INVESTMENT_CONTRACT_ADDRESS`
- `SEPOLIA_START_BLOCK`

Also keep the reusable team RPC URL.

## 6. Create Local Config

In File Explorer:

1. open the repository root
2. copy `demo.env.example`
3. rename the copy to `demo.env.local`

Open `demo.env.local` in VS Code, Cursor, or Notepad++ and fill:

```env
CORE_CONTRACT_ADDRESS=0x...
ESCROW_CONTRACT_ADDRESS=0x...
INVESTMENT_CONTRACT_ADDRESS=0x...
SEPOLIA_RPC_URL=https://...
SEPOLIA_START_BLOCK=...
PUBLIC_BASE_URL=http://localhost:8788
DATABASE_DRIVER=postgres
DATABASE_URL=postgresql://<pooled-neon-url>
DIRECT_URL=postgresql://<direct-neon-url>
STORAGE_DRIVER=s3
STORAGE_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
STORAGE_REGION=auto
STORAGE_BUCKET=<bucket>
STORAGE_ACCESS_KEY_ID=<key>
STORAGE_SECRET_ACCESS_KEY=<secret>
STORAGE_PUBLIC_BASE_URL=https://pub-<bucket>.<accountid>.r2.dev
STORAGE_PREFIX=production/v4
STORAGE_FORCE_PATH_STYLE=true
ALLOWED_ORIGIN=http://localhost:3000,http://localhost:3001
INDEXER_BLOCK_BATCH_SIZE=10
INDEXER_MAX_BATCHES_PER_RUN=1
```

## 5. Start The Full System

From the repository root, in **Git Bash**, run:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local"
```

This will:

1. create/update `frontend/.env.local`
2. create/update `services/.env.local`
3. start backend and frontend together

## 6. Verify It Works

Open:

- `http://localhost:3000`

Then check:

1. the three contract address fields are populated
2. the wallet connects to `Sepolia`
3. the `Admin` tab shows the expected admin wallet
4. the `Indexer Status` is enabled

## 7. When New Contracts Are Deployed

Do not edit frontend and backend env files separately.

Only update:

- `demo.env.local`

Replace:

```env
CORE_CONTRACT_ADDRESS=0x...
ESCROW_CONTRACT_ADDRESS=0x...
INVESTMENT_CONTRACT_ADDRESS=0x...
SEPOLIA_START_BLOCK=...
```

Usually keep the same:

```env
SEPOLIA_RPC_URL=https://...
```

Then rerun:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local"
```

## 8. If Something Fails

### Script does not run

Run it in **Git Bash** or **WSL**, not in plain `cmd.exe`.

### Frontend shows old contract addresses

Refresh the page and clear local browser storage for `localhost:3000`.

### Indexer does not catch up

Check:

- `SEPOLIA_RPC_URL`
- `SEPOLIA_START_BLOCK`
- that the backend is connected to the correct three Sepolia contract addresses
