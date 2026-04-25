# Local Setup And Contract Refresh Guide

This guide covers the two operational cases the team will actually repeat:

1. setting up the demo on a new computer
2. updating the project after deploying a new set of Sepolia contracts

## 1. Files That Matter

### Template files committed to GitHub

- `demo.env.example`
- `frontend/.env.example`
- `services/.env.example`

These files only describe the required variables. They should not hold the team's real RPC URL.

### Local files kept out of Git

- `demo.env.local`
- `frontend/.env.local`
- `services/.env.local`

These hold the real contract addresses and the real Sepolia RPC URL for local use.

## 2. What You Need Before Starting

- Node.js and npm installed
- PostgreSQL installed and running
- MetaMask installed
- A Sepolia-funded admin wallet
- Three deployed Sepolia contracts:
  - `ProductPassportCoreRegistry`
  - `ProductPassportEscrowModule`
  - `ProductPassportInvestmentModule`
- One reusable Sepolia RPC URL

## 3. Create The PostgreSQL Database

If PostgreSQL is not running yet:

```bash
brew services start postgresql@16
```

Create the demo database:

```bash
/opt/homebrew/opt/postgresql@16/bin/createdb dpp_group17
```

Check that it exists:

```bash
/opt/homebrew/opt/postgresql@16/bin/psql -d dpp_group17 -c "select current_database();"
```

Expected output:

```text
 current_database
------------------
 dpp_group17
```

You do not need to create tables manually. The backend creates them from:

- `services/src/database/schema.sql`

on startup.

## 4. Deploy The Contracts In Remix

Deploy in this order:

1. `ProductPassportCoreRegistry`
2. `ProductPassportEscrowModule`
   - constructor argument: the deployed Core address
3. `ProductPassportInvestmentModule`
   - constructor argument: the deployed Core address

After deployment, save:

- `CORE_CONTRACT_ADDRESS`
- `ESCROW_CONTRACT_ADDRESS`
- `INVESTMENT_CONTRACT_ADDRESS`

Also note the earliest deployment block. The current demo uses:

```text
SEPOLIA_START_BLOCK=10724648
```

If you deploy a fresh set later, update this value to a block at or slightly before the new Core deployment block.

## 5. Get And Reuse The RPC URL

The backend indexer is a Node service. It does not use MetaMask directly, so it needs its own Sepolia RPC URL.

The team currently uses one reusable RPC URL in:

- `demo.env.local`

That value is copied into:

- `services/.env.local`

by the bootstrap script.

You only need to obtain a new RPC URL if:

- you change RPC provider
- the current RPC key stops working
- the team decides to rotate it

Otherwise, reuse the same RPC URL across new computers and new contract deployments.

## 6. New Computer Setup

### Step 1

Clone the repository.

### Step 2

Install dependencies:

```bash
cd "/path/to/DPP_Group17/frontend" && npm install
cd "/path/to/DPP_Group17/services" && npm install
```

### Step 3

Create the PostgreSQL database as described in section 3.

### Step 4

Create the local demo config by copying:

- `demo.env.example`

to:

- `demo.env.local`

Then fill:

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

### Step 5

Run the bootstrap script:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local"
```

This will:

1. write `frontend/.env.local`
2. write `services/.env.local`
3. start frontend and backend together

## 7. Updating After Deploying New Contracts

When you deploy a new Core / Escrow / Investment set, do not edit frontend and backend env files separately.

Only update:

- `demo.env.local`

Replace:

```env
CORE_CONTRACT_ADDRESS=0x...
ESCROW_CONTRACT_ADDRESS=0x...
INVESTMENT_CONTRACT_ADDRESS=0x...
SEPOLIA_START_BLOCK=...
```

Usually you will keep the same:

```env
SEPOLIA_RPC_URL=https://...
```

Then rerun:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local"
```

## 8. What The Bootstrap Script Actually Does

The script:

- reads `demo.env.local`
- writes `frontend/.env.local`
- writes `services/.env.local`
- starts the project through `scripts/runAll.sh`

If you only want to regenerate config files without starting the servers:

```bash
bash "./scripts/bootstrap-demo.sh" --config "./demo.env.local" --write-only
```

## 9. Why The Real RPC URL Is Not In `.env.example`

The real RPC URL is intentionally kept out of committed example files.

Reason:

- `.env.example` is a public template
- the real RPC URL is team infrastructure configuration
- it should be reused locally, not committed into the repository by default

So the correct pattern is:

- keep placeholders in `*.example`
- keep the real value in `demo.env.local`
- let the script copy it into local runtime config

## 10. Expected Verification After Startup

Once the system is up:

1. open `http://localhost:3000`
2. confirm the three contract address boxes are populated
3. open the `Admin` tab
4. confirm the indexer is enabled

You can also verify the backend directly:

```bash
curl -s http://localhost:8788/v4/admin/indexer/status
```

and PostgreSQL:

```bash
/opt/homebrew/opt/postgresql@16/bin/psql -d dpp_group17 -c "select count(*) from onchain_events;"
```

If the count is greater than zero after startup, the indexer is writing chain events into PostgreSQL.
