# Project 6: Sealed-Bid Auction (Team 21)

Decentralized **Commit-Reveal Sealed-Bid Auction (`SealedBidAuction`)** with an **Open English Auction (`EnglishAuction`)** baseline comparison, built with Solidity `0.8.24`, OpenZeppelin Contracts `5.x`, Hardhat, `ethers.js v6`, MetaMask (EIP-1193), and Ganache.

- **Course Project**: Project 6 — Sealed-Bid Auction
- **Team 21**:
  - **Nguyễn Nhật Tú** — Student ID: `29211438698`
  - **Phạm Minh Toàn** — Student ID: `29211460545`

---

## 1. Core Architecture & Highlights

- **Anti-Front-Running & Anti-Replay Commit-Reveal Scheme**:
  $$\text{commitment} = \text{keccak256}(\text{abi.encodePacked}(\text{uint256 value}, \text{bytes32 secret}, \text{address bidder}, \text{address auction}))$$
  Binding `msg.sender` (`bidder`) and `address(this)` (`auction`) into the preimage blocks mempool commit-copying and cross-contract replay attacks. Bidders submit `deposit >= value` during the `Bidding` phase to conceal true valuations behind an upper bound.
- **Timestamp-Derived Finite State Machine (FSM)**: Deterministic phase transitions (`Bidding → Reveal → Ended` or `Cancelled`) derived directly from `block.timestamp` and boolean settlement flags without owner-triggered transition transactions.
- **Pull-over-Push Settlement (`withdraw()`)**: Outbid refunds, excess deposit refunds (`deposit - value`), cancelled deposits, and `beneficiary` proceeds are isolated in `pendingReturns` and withdrawn via Checks-Effects-Interactions (CEI) + `ReentrancyGuard`, preventing Denial-of-Service (DoS) and reentrancy exploits.
- **EVM Gas Optimizations**: 2-slot `struct Bid` packing (`bytes32 commitment` + `uint96 deposit` + `bool revealed`), 1-slot state packing (`highestBidder` + `ended` + `cancelled`), `immutable` configuration constants, Solidity Custom Errors, and storage caching + EIP-3529 zeroing refunds — reducing deployment cost by **16.39%** (`-208,019` gas) and per-call runtime costs by **21.40%–33.91%** on `revealBid` and `auctionEnd`.
- **100% Verified Smart Contracts**: **33/33 automated tests passing** (`23` Sealed-Bid + `10` English Auction) with **100% coverage** across Statements, Branches, Functions, and Lines.
- **Authentic EIP-1193 MetaMask Web3 DApp (`EN | VI`)**: Zero-build HTML5/CSS3/ES Modules interface supporting both `SealedBidAuction` and `EnglishAuction`, read-only public state inspection prior to wallet connection, automatic secret backup/import, and instantaneous **English / Vietnamese (`EN | VI`)** language switching (defaulting to English).

---

## 2. Repository Structure

```text
Sealed-Bid Auction/
├── contracts/
│   ├── interfaces/IAuction.sol      # Shared pull-payment interface & lifecycle events
│   ├── mocks/AuctionTestMocks.sol   # Malicious ReentrancyAttacker & EthRejecter test harnesses
│   ├── SealedBidAuction.sol         # Two-phase Commit-Reveal sealed-bid auction contract
│   └── EnglishAuction.sol           # Open ascending-bid English auction baseline contract
├── test/
│   ├── helpers/commit.js            # Shared commitment hash & CSPRNG secret helpers
│   ├── SealedBidAuction.test.js     # 23 unit, failure/revert & adversarial security tests
│   └── EnglishAuction.test.js       # 10 unit, deadline, pull-refund & cancellation tests
├── scripts/
│   └── deploy.js                    # Deploys both contracts to Ganache & writes frontend/src/contracts.json
├── frontend/
│   ├── index.html                   # Dual-tab Web3 DApp (Sealed-Bid & Open English Auction)
│   ├── src/app.js                   # EIP-1193 MetaMask integration, off-chain hashing, event sync
│   ├── src/i18n.js                  # Complete EN / VI bilingual dictionary & error decoders
│   ├── src/styles.css               # Responsive Editorial Vault & Ledger design system
│   └── README.md                    # Frontend-specific architecture & operational notes
├── docs/
│   ├── 01-requirements.md           # Requirements breakdown & traceability matrix (AC-*)
│   ├── 02-architecture.md           # Commit-Reveal design, FSM, English comparison & ADRs
│   ├── 03-contract-spec.md          # Storage layout, function specs, errors & formal invariants
│   ├── 04-diagrams.md               # Mermaid v11 Class, State Machine, Sequence & Flowcharts
│   ├── 05-security.md               # Threat matrix (T-01..T-10), STRIDE & security checklist
│   ├── 06-gas-optimization.md       # Empirical gas report, break-even model & 4 optimizations
│   ├── 07-test-plan.md              # 33-test automated verification matrix
│   ├── 08-frontend-spec.md          # EIP-1193 MetaMask DApp & bilingual UI specification
│   ├── 09-demo-script.md            # 10-minute live presentation guide on Ganache
│   ├── evidence/                    # Verified test, gas & coverage execution logs
│   │   ├── test-output.txt          # Mocha test run output (33 passing)
│   │   ├── gas-report.txt           # hardhat-gas-reporter empirical table
│   │   └── coverage-output.txt      # solidity-coverage report (100% Stmts/Branch/Funcs/Lines)
│   └── report/
│       ├── report-outline.md        # 4–6 page report structure & verification checklist
│       └── technical-report.md      # Consolidated 4–6 page academic technical report
├── .env.example                     # Environment variable template
├── hardhat.config.js                # Solidity 0.8.24, Ganache (1337) & Gas Reporter config
└── package.json                     # NPM scripts & dependencies
```

---

## 3. Setup & Execution Guide

### Step 1: Prerequisites & Installation
- **Node.js** `>= 18.x`, **npm** `>= 9.x`, and a browser with the **MetaMask** extension installed.
```bash
npm install
cp .env.example .env
```

### Step 2: Compile, Run Automated Tests, Gas Report & Coverage
```bash
npm run compile          # Compile Solidity 0.8.24 smart contracts
npm test                 # Run all 33 automated Mocha/Chai tests
npm run gas              # Run test suite with hardhat-gas-reporter metrics
npm run coverage         # Verify 100% statement/branch/function/line coverage
```

### Step 3: Start Local Ganache Blockchain & Deploy Contracts
Open **Terminal 1** to launch a deterministic Ganache node (`chainId = 1337`, 6 accounts funded with 1,000 ETH each, mining a block every 2 seconds so `block.timestamp` progresses continuously):
```bash
npm run node
```

Open **Terminal 2** to deploy `SealedBidAuction` and `EnglishAuction` to Ganache and automatically generate `frontend/src/contracts.json`:
```bash
npm run deploy:ganache
# Optional custom phase durations (in seconds) for a 10-minute live presentation:
BIDDING_DURATION=120 REVEAL_DURATION=120 npm run deploy:ganache
```

### Step 4: Launch Web3 Frontend & Connect MetaMask
Open **Terminal 3** to serve the DApp at `http://127.0.0.1:5173`:
```bash
npm run frontend
```
1. Import 3–4 Ganache private keys printed in **Terminal 1** into MetaMask (Account #0 = Auctioneer/Owner/Beneficiary; Accounts #1–#3 = Bidders).
2. Open `http://127.0.0.1:5173` in your browser and click **Connect MetaMask**. The DApp will automatically add/switch MetaMask to **Ganache Local (`http://127.0.0.1:8545`, Chain ID `1337`)**.
3. Use the **`EN | VI`** toggle in the top header to switch languages at any time (defaults to `EN`).

---

## 4. Technical Documentation Index (`docs/`)

| Document | Summary |
| :--- | :--- |
| **[`docs/report/technical-report.md`](docs/report/technical-report.md)** | **Consolidated 4–6 page Technical Report covering Design, Diagrams, Security, Gas Analysis & Testing** |
| [`docs/report/report-outline.md`](docs/report/report-outline.md) | Page-budget allocation and deliverable verification checklist |
| [`docs/01-requirements.md`](docs/01-requirements.md) | Functional & non-functional requirements and acceptance criteria (`AC-*`) |
| [`docs/02-architecture.md`](docs/02-architecture.md) | System architecture, Commit-Reveal mechanics, English Auction comparison & ADRs |
| [`docs/03-contract-spec.md`](docs/03-contract-spec.md) | Storage slot layout, function signatures, custom errors & 7 formal invariants (`INV-1..7`) |
| [`docs/04-diagrams.md`](docs/04-diagrams.md) | Mermaid v11 Class, State Machine, Sequence, and Control-Flow diagrams |
| [`docs/05-security.md`](docs/05-security.md) | Threat modeling (`T-01..T-10`), STRIDE breakdown & security checklist |
| [`docs/06-gas-optimization.md`](docs/06-gas-optimization.md) | Empirical gas tables, break-even formula & 4 `ceteris paribus` optimization benchmarks |
| [`docs/07-test-plan.md`](docs/07-test-plan.md) | Traceability matrix for all 33 automated test cases (`TC-SB-*`, `TC-EN-*`) |
| [`docs/08-frontend-spec.md`](docs/08-frontend-spec.md) | EIP-1193 MetaMask DApp specification, dual tabs, secret storage & bilingual i18n |
| [`docs/09-demo-script.md`](docs/09-demo-script.md) | Step-by-step 10-minute live presentation guide on Ganache + MetaMask |
| [`docs/evidence/`](docs/evidence/) | Verified outputs: [`test-output.txt`](docs/evidence/test-output.txt), [`gas-report.txt`](docs/evidence/gas-report.txt), [`coverage-output.txt`](docs/evidence/coverage-output.txt) |
