# Windows Quick Start

This is the shortest path for a Windows teammate to run the demo locally.

## 1. Install The Required Software

- Node.js
- npm
- Git
- Git Bash
- PostgreSQL 16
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

## 4. Create The PostgreSQL Database

First make sure PostgreSQL is running.

You can start it from:

- Windows `Services`
- or `pgAdmin`

### If PostgreSQL is already in PATH

Run:

```bash
createdb dpp_group17
psql -d dpp_group17 -c "select current_database();"
```

### If PostgreSQL is not in PATH

Run in **Git Bash**:

```bash
"/c/Program Files/PostgreSQL/16/bin/createdb.exe" dpp_group17
"/c/Program Files/PostgreSQL/16/bin/psql.exe" -d dpp_group17 -c "select current_database();"
```

Expected result:

```text
 current_database
------------------
 dpp_group17
```

## 5. Deploy The Contracts In Remix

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
POSTGRES_CONNECTION_STRING=postgres://localhost:5432/dpp_group17
POSTGRES_SSL=false
ALLOWED_ORIGIN=http://localhost:3000,http://localhost:3001
INDEXER_BLOCK_BATCH_SIZE=10
INDEXER_MAX_BATCHES_PER_RUN=1
```

## 7. Start The Full System

From the repository root, in **Git Bash**, run:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local"
```

This will:

1. create/update `frontend/.env.local`
2. create/update `services/.env.local`
3. start backend and frontend together

## 8. Verify It Works

Open:

- `http://localhost:3000`

Then check:

1. the three contract address fields are populated
2. the wallet connects to `Sepolia`
3. the `Admin` tab shows the expected admin wallet
4. the `Indexer Status` is enabled

## 9. When New Contracts Are Deployed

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

## 10. If Something Fails

### PostgreSQL not found

Use the full Windows path:

```bash
"/c/Program Files/PostgreSQL/16/bin/psql.exe"
```

### Script does not run

Run it in **Git Bash** or **WSL**, not in plain `cmd.exe`.

### Frontend shows old contract addresses

Refresh the page and clear local browser storage for `localhost:3000`.

### Indexer does not catch up

Check:

- `SEPOLIA_RPC_URL`
- `SEPOLIA_START_BLOCK`
- that the backend is connected to the correct three Sepolia contract addresses
