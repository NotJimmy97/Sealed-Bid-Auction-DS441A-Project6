# 01 · Requirements & Acceptance Criteria

> Every requirement carries a unique identifier (`AC-*`) traced directly to automated test cases in [`07-test-plan.md`](07-test-plan.md) and empirical evidence in [`docs/evidence/`](evidence/).

---

## 1. Project Objectives

1. Implement **`SealedBidAuction`** in Solidity `0.8.24` using a two-phase cryptographic **Commit-Reveal** protocol where bidders submit a hashed bid and an ETH deposit during the `Bidding` phase, reveal `(value, secret)` during the `Reveal` phase, and the highest valid bid wins.
2. Enforce the **Pull-Payment** pattern (`withdraw()`) for all loser refunds, winner excess-deposit refunds, cancelled deposits, and beneficiary proceeds.
3. Implement an open ascending-bid **`EnglishAuction`** baseline to compare privacy, MEV/front-running resistance, user experience, game-theoretic behavior, and empirical gas costs.
4. Build a clean Web3 frontend (`HTML5/CSS3/ES Modules` + `ethers.js v6`) integrated with **MetaMask** on a local **Ganache** blockchain (`chainId = 1337`), complete with an instantaneous **`EN | VI`** language switcher for live English presentation.
5. Deliver automated unit/adversarial tests (including `>= 3` revert cases), gas cost measurements with documented optimizations, a 4–6 page technical report, and a 10-minute live demonstration on Ganache.

---

## 2. System Scope

| In Scope | Out of Scope |
| :--- | :--- |
| Single auction instance per contract deployment; 1 sealed commitment per wallet address | Multi-auction Factory contracts; ERC-721 / ERC-1155 asset escrow |
| Native Ether (`ETH`) for deposits, bids, and pull-payment settlements | ERC-20 token payments or multi-currency pricing |
| Local Ganache & Hardhat EVM networks (`chainId = 1337`) | Public mainnet deployment, zk-SNARK circuits, or private Flashbots relays |
| First-price sealed-bid settlement (winner pays their own revealed bid) | Second-price Vickrey on-chain settlement (analyzed theoretically in [`02-architecture.md`](02-architecture.md)) |

---

## 3. Acceptance Criteria Matrix

### 3.1 Smart Contracts (`AC-SC`)

| ID | Requirement Specification | Verification / Test Trace |
| :--- | :--- | :--- |
| **AC-SC-01** | `commitBid(bytes32)` records a non-zero commitment and positive ETH deposit strictly during the `Bidding` phase (`1` commitment per address). | `TC-SB-01`, `TC-SB-02`, `TC-SB-12` |
| **AC-SC-02** | Commitment formula binds `value`, `secret`, `msg.sender`, and `address(this)` via `keccak256(abi.encodePacked(...))`, preventing commit-copying and cross-contract replay. | `TC-SB-00c`, `TC-SB-08` |
| **AC-SC-03** | `revealBid(value, secret)` executes strictly during `Reveal`, verifies hash equality and `deposit >= value`, updates `highestBid`/`highestBidder`, and credits refunds to `pendingReturns`. | `TC-SB-01`, `TC-SB-03`, `TC-SB-05..09`, `TC-SB-13`, `TC-SB-19` |
| **AC-SC-04** | All ETH outflows occur exclusively via `withdraw()` (Pull-Payment) using Checks-Effects-Interactions (CEI) + OpenZeppelin `ReentrancyGuard`, remaining open even when paused. | `TC-SB-10`, `TC-SB-17`, `TC-SB-18`, `TC-EN-03` |
| **AC-SC-05** | `auctionEnd()` executes strictly after `revealEnd` (once only), crediting `highestBid + unrevealedDeposits` to `pendingReturns[beneficiary]`. | `TC-SB-04`, `TC-SB-14`, `TC-SB-15` |
| **AC-SC-06** | Deterministic FSM (`Bidding → Reveal → Ended` or `Cancelled`) derived from `block.timestamp` and settlement flags; constructor validates non-zero beneficiary and durations. | `TC-SB-00..00d`, `TC-SB-16`, `TC-EN-00..00c` |
| **AC-SC-07** | Administrative functions (`pause`, `unpause`, `cancelAuction`) enforce `onlyOwner` access control (`Ownable`), with `cancelAuction` restricted to `Bidding`. | `TC-SB-02`, `TC-SB-11`, `TC-SB-16`, `TC-EN-06`, `TC-EN-07` |
| **AC-SC-08** | Every state change emits an indexed event (`BidCommitted`, `BidRevealed`, `HighestBidIncreased`, `AuctionEnded`, `Withdrawal`, `AuctionCancelled`, `Paused`, `Unpaused`). | `TC-SB-01`, `TC-SB-16`, `TC-SB-17`, `TC-EN-01` |
| **AC-SC-09** | `EnglishAuction` enforces `msg.value >= minNextBid()`, credits outbid leaders via `pendingReturns`, supports `onlyOwner` `cancelAuction()`, and settles via `withdraw()`. | `TC-EN-01..07` |
| **AC-SC-10** | Written in Solidity `0.8.24` with custom errors, zero compiler warnings, and complete English NatSpec comments on all public/external interfaces. | `npm run compile` |

### 3.2 Automated Quality Assurance (`AC-QA`)

| ID | Requirement Specification | Verification / Test Trace |
| :--- | :--- | :--- |
| **AC-QA-01** | End-to-end happy-path lifecycle passes with exact wei balance conservation (`changeEtherBalances`) on both contracts. | `TC-SB-01`, `TC-EN-01` |
| **AC-QA-02** | Out-of-phase calls revert deterministically with `TooEarly(deadline)` or `TooLate(deadline)`. | `TC-SB-02..05`, `TC-EN-04` |
| **AC-QA-03** | Fraudulent reveals (wrong secret, altered bid value, copied commitment, `deposit < value`) revert with `InvalidReveal` or `InsufficientDeposit`. | `TC-SB-06..09` |
| **AC-QA-04** | Unauthorized admin calls, empty withdrawals, reentrancy attacks, and ETH-rejecting contracts are safely rejected without locking other users' funds. | `TC-SB-10`, `TC-SB-11`, `TC-SB-18`, `TC-EN-03`, `TC-EN-06` |
| **AC-QA-05** | `npm test` passes with `0` failures (`33 passing`); `npm run coverage` achieves `100%` Statements, Branches, Functions, and Lines across both contracts. | [`evidence/test-output.txt`](evidence/test-output.txt), [`evidence/coverage-output.txt`](evidence/coverage-output.txt) |

### 3.3 Gas Measurement & Optimization (`AC-GAS`)

| ID | Requirement Specification | Verification / Test Trace |
| :--- | :--- | :--- |
| **AC-GAS-01** | Report empirical min/max/avg gas costs for deployment and all primary functions across `SealedBidAuction` and `EnglishAuction`. | [`06-gas-optimization.md`](06-gas-optimization.md) §2, [`evidence/gas-report.txt`](evidence/gas-report.txt) |
| **AC-GAS-02** | Document and benchmark `>= 1` concrete gas optimization (4 implemented: Struct/State Packing, `immutable`, Custom Errors, Storage Caching & Zeroing) with before/after measurements. | [`06-gas-optimization.md`](06-gas-optimization.md) §4 |

### 3.4 Web3 Frontend (`AC-FE`)

| ID | Requirement Specification | Verification / Test Trace |
| :--- | :--- | :--- |
| **AC-FE-01** | Authentic EIP-1193 MetaMask connection on Ganache (`chainId = 1337`), reactive `accountsChanged`/`chainChanged` handling, plus Read-Only public state before wallet authorization. | `#btn-connect`, `#network-status`, `#wallet-address`, [`08-frontend-spec.md`](08-frontend-spec.md) |
| **AC-FE-02** | Live auction phase stepper, real-time countdown synchronized to `block.timestamp`, and dual tabs comparing `SealedBidAuction` and `EnglishAuction`. | `#tab-sealed`, `#tab-english`, `#phase-label`, `#countdown` |
| **AC-FE-03** | Off-chain CSPRNG 32-byte secret generation, live commitment hash preview, automatic `localStorage` persistence, and `.json` secret export. | `#commit-value`, `#commit-deposit`, `#commit-secret`, `#commit-hash`, `#btn-commit`, `#btn-download-secret` |
| **AC-FE-04** | Reveal form supporting 1-click saved secret auto-fill, `.json` backup file import, and `revealBid` transaction submission. | `#reveal-value`, `#reveal-secret`, `#btn-load-secret`, `#btn-import-secret`, `#btn-reveal` |
| **AC-FE-05** | Pull-payment balance display (`pendingReturns`), `withdraw()`, `auctionEnd()`, and `onlyOwner` governance controls (`pause`, `unpause`, `cancelAuction`). | `#pending-returns`, `#btn-withdraw`, `#btn-auction-end`, `#governance-section` |
| **AC-FE-06** | Real-time deduplicated on-chain event ledger (`#event-log`), decoded custom error toasts, and complete **`EN | VI`** bilingual toggle defaulting to English. | `#btn-lang-en`, `#btn-lang-vi`, `#event-log`, `#toast` |

### 3.5 Deliverables (`AC-DEL`)

| ID | Deliverable | Artifact Location |
| :--- | :--- | :--- |
| **AC-DEL-01** | Clean repository (`contracts/`, `test/`, `scripts/`, `frontend/`, `docs/`) with reproducible setup instructions in `README.md`. | [`README.md`](../README.md) |
| **AC-DEL-02** | Automated test execution logs, coverage table, and empirical gas report. | [`docs/evidence/`](evidence/) |
| **AC-DEL-03** | 4–6 page English technical report covering design, contract diagrams, security considerations, and gas analysis. | [`docs/report/technical-report.md`](report/technical-report.md) |
| **AC-DEL-04** | 10-minute live demonstration on Ganache using MetaMask and the Web3 frontend. | [`docs/09-demo-script.md`](09-demo-script.md) |
