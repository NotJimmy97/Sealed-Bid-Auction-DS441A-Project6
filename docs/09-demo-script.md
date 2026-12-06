# 09 · 10-Minute Live Demonstration Guide on Ganache

Structured live presentation script fulfilling **`AC-DEL-04`**, conducted **100% in English** using the production Web3 DApp, real **MetaMask** accounts, and a local **Ganache** blockchain (`chainId = 1337` with 2-second block mining).

---

## 1. Participant Roles & Prepared Valuation Matrix

Running `npm run node` starts a deterministic 6-account Ganache network (`1000 ETH` per account) mining blocks every 2 seconds (`--miner.blockTime 2`) so on-chain `block.timestamp` progresses naturally without artificial time manipulation:

| Role in Presentation | Ganache Account | True Bid (`value`) | Sent Deposit (`deposit`) | Planned Action | Expected Settlement Outcome |
| :--- | :--- | ---: | ---: | :--- | :--- |
| **Owner / Beneficiary** | Account `#0` | — | — | Deploys contracts; finalizes settlement; withdraws proceeds | Collects `1.5 ETH` (winning bid) + `2.0 ETH` (forfeited C) = **`3.5 ETH`** |
| **Bidder A** *(Honest Loser)* | Account `#1` | `1.0 ETH` | `1.0 ETH` | Commits in Phase 1; reveals honestly in Phase 2 | Reclaims full **`1.0 ETH`** refund via `withdraw()` |
| **Bidder B** *(Honest Winner, Masked)* | Account `#2` | `1.5 ETH` | `3.0 ETH` | Over-deposits `3.0 ETH` to hide `1.5 ETH` valuation; reveals honestly | Wins auction at `1.5 ETH`; reclaims **`1.5 ETH`** excess deposit via `withdraw()` |
| **Bidder C** *(Invalid Reveal / Forfeited)* | Account `#3` | `2.0 ETH` | `2.0 ETH` | Demonstrates `InvalidReveal` revert on tampered secret, then misses deadline | `2.0 ETH` unrevealed deposit forfeited to Beneficiary at `auctionEnd()` |

---

## 2. Pre-Demo Setup Checklist (2 Minutes Before Presenting)

1. **Terminal 1 — Start Deterministic Ganache Node (2s Block Time)**:
   ```bash
   npm run node
   ```
2. **Terminal 2 — Deploy Contracts (Default `60s` Bidding + `60s` Reveal for Live Demo)**:
   ```bash
   npm run deploy:ganache
   ```
   *(Override via `BIDDING_DURATION=120 REVEAL_DURATION=120 npm run deploy:ganache` if extra time is needed).*
3. **Terminal 3 — Serve the Web3 Frontend**:
   ```bash
   npm run frontend
   ```
4. **Browser & MetaMask**:
   - Open `http://127.0.0.1:5173`. Confirm the top-right language switcher is set to **`EN`** ( briefly click `VI` $\rightarrow$ `EN` to demonstrate instantaneous bilingual support).
   - Ensure Ganache Accounts `#0`, `#1`, `#2`, and `#3` are imported into MetaMask on **Ganache Local (`http://127.0.0.1:8545`, Chain ID `1337`)**.

---

## 3. Minute-by-Minute 10-Minute Live Walkthrough

| Time Window | Segment | Live Screen Actions | Key Technical Talking Points |
| :--- | :--- | :--- | :--- |
| **00:00 – 01:15** | **1. Problem & Architecture** | Connect MetaMask as **Account `#0` (`Owner · Auctioneer`)**. Point out the live `Bidding` stepper, countdown timer, and `EN | VI` language toggle. | Explain why public mempools break open auctions via MEV front-running, and how `keccak256(value, secret, msg.sender, address(this))` + `deposit >= value` seals valuations. |
| **01:15 – 03:30** | **2. Phase 1: Sealed Commitments** | • Switch MetaMask to **Account `#1` (Bidder A)**: enter `True Bid = 1.0`, `Deposit = 1.0`, click **Generate**, click **Submit Commit**.<br>• Switch to **Account `#2` (Bidder B)**: enter `True Bid = 1.5`, `Deposit = 3.0`, click **Generate** $\rightarrow$ **Export Secret (.json)** $\rightarrow$ **Submit Commit**.<br>• Switch to **Account `#3` (Bidder C)**: enter `True Bid = 2.0`, `Deposit = 2.0`, click **Generate** $\rightarrow$ **Submit Commit**. | • Highlight the **On-Chain Event Ledger**: three `BidCommitted` events appear with opaque hashes.<br>• Point out that `Highest Revealed Bid` is still `0.0 ETH` while `Unrevealed Deposits` equals `6.0 ETH`. Even though B deposited `3.0 ETH` (> C's `2.0 ETH`), nobody knows B's true bid is `1.5 ETH`. |
| **03:30 – 05:00** | **3. Live Contrast: Open English Auction** *(while Sealed Bidding timer completes)* | Click the **Open English Auction** tab.<br>• As **Account `#1`**, place an open bid of `1.0 ETH`.<br>• Switch to **Account `#2`**, click **Fill Min Next Bid** (`1.01 ETH`), raise to `1.2 ETH`, and submit.<br>• Switch back to **Account `#1`**, observe `pendingReturns = 1.0 ETH`, and click **Withdraw Outbid Refund**. | • Contrast live: in `EnglishAuction`, `1.0 ETH` and `1.2 ETH` are exposed immediately in cleartext on-chain, allowing trivial outbidding by `minIncrement`, whereas Sealed-Bid kept all three valuations completely hidden! |
| **05:00 – 07:30** | **4. Phase 2: Honest Reveals & Fraud Prevention** | Return to the **Sealed-Bid Auction** tab (now automatically in **`Reveal`** phase via Ganache's 2-second block clock).<br>• **Account `#1` (A)**: Click **Auto-Fill Saved Secret** $\rightarrow$ **Reveal Bid** (`Highest Revealed Bid` becomes `1.0 ETH`).<br>• **Account `#3` (C — Revert Demo)**: Click **Auto-Fill Saved Secret**, change `Committed Bid Value` from `2.0` to `2.5` (or alter 1 hex char of secret) $\rightarrow$ click **Reveal Bid** (reverts!). Leave C unrevealed.<br>• **Account `#2` (B)**: Click **Import Secret (.json)** (or **Auto-Fill**) $\rightarrow$ **Reveal Bid** (`1.5 ETH`). | • When C tampers with its bid, the DApp decodes Solidity's `InvalidReveal()` custom error in a red toast — proving cryptographic immutability.<br>• When B reveals `1.5 ETH`, B becomes `Leading Bidder` (`1.5 ETH`), A's `1.0 ETH` moves to `pendingReturns[A]`, and B's `1.5 ETH` excess deposit (`3.0 - 1.5`) is immediately credited to `pendingReturns[B]`. |
| **07:30 – 09:15** | **5. Phase 3: Settlement & Pull-Payment Withdrawals** | Once the `Reveal` countdown expires (`Phase = Ended`, C's `2.0 ETH` still unrevealed):<br>• Click **Finalize Auction** (`auctionEnd()`).<br>• **Account `#1` (A)**: Click **Withdraw Funds** (`+1.0 ETH`).<br>• **Account `#2` (B)**: Click **Withdraw Funds** (`+1.5 ETH` excess refund).<br>• **Account `#0` (Beneficiary)**: Observe `pendingReturns = 3.5 ETH` $\rightarrow$ click **Withdraw Funds** (`+3.5 ETH`). | • Explain why Beneficiary receives `3.5 ETH` (`1.5 ETH` winning bid from B + `2.0 ETH` forfeited deposit from C to deter selective non-reveal griefing).<br>• Emphasize **Pull-over-Push** (`CEI + nonReentrant`): every participant pulls independently, preventing `receive()` revert DoS and leaving `0 ETH` locked in the contract. |
| **09:15 – 10:00** | **6. Verification & Gas Summary** | Show Terminal running `npm test` (`33 passing`, `100%` coverage) and highlight the Gas Optimization summary in [`docs/report/technical-report.md`](report/technical-report.md). | Conclude with measured gas highlights: **-16.39%** deployment cost, **-21.40% to -23.25%** `revealBid` gas via 2-slot `Bid` struct packing, and the $k \ge 3$ gas crossover vs. English Auction. |

---

## 4. Operational Troubleshooting

- **MetaMask Nonce Mismatch After Restarting Ganache**: Whenever `npm run node` is restarted from block `0`, reset MetaMask's cached transaction history via *MetaMask → Settings → Advanced → Clear activity tab data*.
- **Adjusting Phase Windows**: Default deployment uses `60s` Bidding + `60s` Reveal for balanced live demonstration. Override via environment variables if needed (e.g., `BIDDING_DURATION=120 REVEAL_DURATION=120 npm run deploy:ganache`).
