# Technical Report: Commit-Reveal Sealed-Bid Auction vs. Open English Auction on Ethereum

- **Course Project**: Project 6 — Sealed-Bid Auction
- **Team 21**: Nguyễn Nhật Tú (`29211438698`) · Phạm Minh Toàn (`29211460545`)
- **Platform & Toolchain**: Solidity `0.8.24` (Optimizer `200 runs`, EVM `paris`), OpenZeppelin `5.x`, Hardhat `2.22`, Ethers.js `v6.13.4`, MetaMask (EIP-1193), Ganache (`chainId = 1337`)

---

## 1. Introduction & Motivation

Public blockchains enforce radical transparency: every pending transaction broadcasts its calldata and attached Ether (`msg.value`) to a global mempool prior to block inclusion. While transparency enables trustless settlement, it undermines naive on-chain auctions. In a standard open ascending **English Auction**, broadcasting cleartext bids exposes honest participants to three structural vulnerabilities:
1. **Mempool Front-Running & Maximal Extractable Value (MEV)**: Searchers and block builders observe a pending bid $v$ in the mempool and insert a competing transaction $v + \Delta$ with higher priority gas fees in the same block.
2. **Last-Block Sniping**: Rational bidders withhold valuations until the final seconds before `biddingEnd`, degrading price discovery into a network-latency race.
3. **Valuation Leakage & Anchoring**: Early bids reveal private pricing signals to competitors, encouraging free-riding and emotional overbidding (*winner's curse*).

To reconcile **verifiable on-chain execution** with **pre-deadline bid confidentiality**, we design and implement **`SealedBidAuction`**, a first-price sealed-bid auction governed by a two-phase cryptographic **Commit-Reveal** protocol and settled exclusively via the **Pull-Payment** pattern. Alongside it, we implement a baseline **`EnglishAuction`** contract to conduct a controlled comparison across security, game-theoretic behavior, user experience, and empirical EVM gas consumption.

---

## 2. Protocol Design & Comparison with Open English Auction

### 2.1 Domain-Separated Cryptographic Commitments & Deposit Masking

A sealed-bid auction proceeds across three deterministic phases bounded by immutable Unix timestamps `biddingEnd` and `revealEnd`:

1. **Bidding Phase (`block.timestamp < biddingEnd`)**: Off-chain, the bidder generates a 256-bit cryptographically random salt (`secret`) via CSPRNG and computes a domain-separated commitment hash:
   $$\text{commitment} = \text{keccak256}\left(\text{abi.encodePacked}(\text{uint256 value},\ \text{bytes32 secret},\ \text{address msg.sender},\ \text{address(this)})\right)$$
   The bidder invokes `commitBid(commitment)` accompanied by `msg.value = deposit`. Crucially, because `msg.value` is visible on-chain, requiring `deposit == value` would leak the bid immediately. Allowing **`deposit >= value`** (e.g., locking `3.0 ETH` for a `1.5 ETH` bid) conceals the true valuation behind an upper bound. Binding `msg.sender` into the hash prevents **commit-copying attacks** (where an adversary copies Alice's hash during `Bidding` and replays Alice's `(value, secret)` tuple once disclosed in `Reveal`), while binding `address(this)` prevents cross-contract replay. Because all four packed types have fixed byte widths (`32 + 32 + 20 + 20 = 104` bytes), `abi.encodePacked` is immune to dynamic-type hash collisions.
2. **Reveal Phase (`biddingEnd <= block.timestamp < revealEnd`)**: Each bidder submits `revealBid(value, secret)`. The contract recomputes the `keccak256` hash, verifies `deposit >= value`, marks the bid revealed, and deducts `deposit` from `unrevealedDeposits`. If `value > highestBid` (strict inequality, breaking ties deterministically in favor of the earlier revealer), the displaced leader's previous `highestBid` is credited to `pendingReturns[previousLeader]`, `highestBid` and `highestBidder` update to the new leader, and any excess collateral `deposit - value` is immediately credited to `pendingReturns[msg.sender]`. Losing or tied valid reveals receive their full `deposit` in `pendingReturns[msg.sender]`.
3. **Settlement & Non-Reveal Forfeiture (`block.timestamp >= revealEnd`)**: Anyone may invoke `auctionEnd()` once to finalize settlement, crediting `highestBid + unrevealedDeposits` to `pendingReturns[beneficiary]`. **Forfeiting unrevealed deposits** is an intentional game-theoretic defense: if unrevealed deposits were refundable, an attacker could commit multiple high bids across Sybil addresses and selectively reveal only when rival reveals made winning favorable (a zero-cost *free option*). To protect honest users from accidental secret loss, the Web3 DApp automatically persists `{ value, secret, commitment }` in `localStorage` before transaction signing and provides `.json` backup export/import.

### 2.2 Comparative Evaluation: Sealed-Bid vs. Open English Auction

Both contracts inherit `IAuction`, enforce `Ownable` emergency cancellation strictly prior to `biddingEnd`, and settle obligations via `pendingReturns` + `withdraw()`. Table 1 contrasts their architectural and economic properties.

| Dimension | `SealedBidAuction` (Commit-Reveal) | `EnglishAuction` (Open Ascending Baseline) |
| :--- | :--- | :--- |
| **On-Chain Bid Visibility** | Sealed until `Reveal`; `deposit` exposes only an upper bound ($\text{value} \le \text{deposit}$) | Fully transparent: `msg.value` reveals exact bid immediately |
| **MEV & Sniping Resistance** | **High**: Commitments are opaque in mempool; reveal order cannot alter winner (except ties) | **Low**: Vulnerable to automated mempool front-running and last-block sniping |
| **Transactions per Bidder** | Fixed: `commitBid` + `revealBid` (+ `withdraw` if outbid or over-deposited) | Variable: $k$ sequential `bid()` calls + `withdraw()` when outbid |
| **Gas Complexity per Bidder** | Constant $O(1)$ (`~206,943` avg gas including `withdraw`) | Linear $O(k)$ in bidding rounds (`61,577k + 32,398` avg gas; costlier for $k \ge 3$) |
| **Game-Theoretic Strategy** | Independent valuations; first-price rule incentivizes strategic *bid shading* | Dominant strategy in private-value auctions is bidding up to true valuation |
| **Operational UX Trade-off** | Bidders must retain `secret` and submit a second transaction during `Reveal` | Single-transaction bidding with zero client-side state retention |

---

## 3. Smart Contract Architecture & Diagrams

### 3.1 Storage Layout & Timestamp-Driven Finite State Machine

Rather than storing a mutable `Phase` variable requiring privileged `SSTORE` transitions, both contracts compute `currentPhase()` dynamically as a pure `view` function over `block.timestamp` and compact boolean flags (`ended`, `cancelled`). When running Ganache with `--miner.blockTime 2`, blocks advance every two seconds, transitioning `Bidding → Reveal → Ended` organically without centralized intervention.

To minimize expensive 32-byte EVM storage operations, `SealedBidAuction` packs each `Bid` struct into **2 slots** (`bytes32 commitment` in Slot `k`; `uint96 deposit` `12B` + `bool revealed` `1B` in Slot `k+1`, safely supporting deposits up to $2^{96}-1\text{ wei} \approx 79.2\text{B ETH}$ via `SafeCast.toUint96`) and packs `address highestBidder` (`20B`) + `bool ended` (`1B`) + `bool cancelled` (`1B`) into a single 32-byte contract slot (`22/32` bytes).

```mermaid
classDiagram
    direction LR
    class IAuction {
        <<interface>>
        +withdraw()
        +auctionEnd()
        +pendingReturns(address) uint256
    }
    class SealedBidAuction {
        +address beneficiary (immutable)
        +uint256 biddingEnd (immutable)
        +uint256 revealEnd (immutable)
        +address highestBidder
        +bool ended
        +bool cancelled
        +uint256 highestBid
        +uint256 unrevealedDeposits
        +commitBid(bytes32) payable
        +revealBid(uint256, bytes32)
        +auctionEnd()
        +withdraw()
        +cancelAuction() onlyOwner
        +pause() / unpause() onlyOwner
    }
    class Bid {
        <<2 packed slots>>
        +bytes32 commitment
        +uint96 deposit
        +bool revealed
    }
    class EnglishAuction {
        +address beneficiary (immutable)
        +uint256 biddingEnd (immutable)
        +uint256 minIncrement (immutable)
        +bid() payable
        +auctionEnd()
        +cancelAuction() onlyOwner
        +withdraw()
    }
    IAuction <|.. SealedBidAuction
    IAuction <|.. EnglishAuction
    SealedBidAuction *-- Bid : "bids[address]"
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Bidding : "Deploy"
    Bidding --> Reveal : "t >= biddingEnd"
    Bidding --> Cancelled : "cancelAuction() [onlyOwner]"
    Reveal --> Ended : "t >= revealEnd"
    Ended --> [*] : "auctionEnd() + withdraw()"
    Cancelled --> [*] : "withdraw() full deposit"
```

---

## 4. Security Analysis

Both contracts uphold core solvency invariant **`INV-1`**: $\text{address(this).balance} \ge \sum \text{pendingReturns} + \text{unrevealedDeposits} + (\text{ended} \lor \text{cancelled} \ ? \ 0 : \text{highestBid})$, and complexity invariant **`INV-7`**: zero loops over bidder arrays ($O(1)$ gas per transaction). Table 2 summarizes primary threat vectors and verified mitigations.

| Threat | Attack Mechanism | Implemented Defense & Verification |
| :--- | :--- | :--- |
| **Reentrancy (`T-01`)** | Malicious `receive()` re-enters `withdraw()` before balance reset | Pull-over-Push isolation + strict **CEI** (`pendingReturns[msg.sender] = 0` before `.call{value}("")`) + OpenZeppelin v5 ERC-7201 `nonReentrant` (`TC-SB-18`, `TC-EN-03`). |
| **Push-Refund DoS (`T-04`)** | Reverting `receive()` in a bidder contract blocks `revealBid` or `auctionEnd` | Zero outbound ETH transfers during bidding, reveal, cancellation, or settlement; `EthRejecter` reverts only its own `withdraw()` call (`TC-SB-18`, `TC-EN-03`). |
| **Commit-Copy & Replay (`T-03`)** | Copying another bidder's hash or replaying across deployments | Preimage binds `msg.sender` and `address(this)` (`TC-SB-00c`, `TC-SB-08` $\rightarrow$ `InvalidReveal()`). |
| **Forced ETH & Truncation (`T-08/09`)** | `selfdestruct` ETH injection or `msg.value >= 2^96` overflow | Internal accounting never reads `address(this).balance`; `SafeCast.toUint96` + Solidity `0.8.24` checked arithmetic prevent overflow/truncation. |
| **Admin Abuse & Misconfig (`T-10/11`)** | Owner cancels after seeing reveals, pauses withdrawals, or sets `0x0` beneficiary | Constructors reject zero `beneficiary`/durations (`TC-SB-00d`, `TC-EN-00c`); `cancelAuction` enforces `onlyBefore(biddingEnd)`; `withdraw()` omits `whenNotPaused` (`TC-SB-17`). |

---

## 5. Gas Cost Measurement & Optimization Analysis

### 5.1 Measured Execution Costs & English Auction Crossover

Gas consumption was profiled using `hardhat-gas-reporter` across all 33 tests (`Solc 0.8.24`, `optimizer: 200 runs`).

| Contract & Operation | Min Gas | Max Gas | Avg Gas | Calls | Key Cost Driver |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `SealedBidAuction` · `deploy` | `1,061,082` | `1,061,082` | `1,061,082` | `20` | `Ownable` + `Pausable` + `ReentrancyGuard` + 3 `immutable` slots (`1.8%` block limit) |
| `SealedBidAuction` · `commitBid` | `77,695` | `94,795` | `88,847` | `23` | `94,795` on 1st commit (`0 → non-zero` `unrevealedDeposits`); `77,695` warm thereafter |
| `SealedBidAuction` · `revealBid` | `60,819` | `107,447` | `82,159` | `16` | `107,447` when displacing previous leader + crediting excess refund; `60,819` on losing bid |
| `SealedBidAuction` · `auctionEnd` | `49,731` | `54,921` | `52,445` | `5` | Packed `ended = true` + `pendingReturns[beneficiary]` + `4,800` clear refund on forfeitures |
| `SealedBidAuction` · `withdraw` | `34,494` | `42,428` | `35,937` | `22` | `34,494` standard pull (`4,800` clear refund); `42,428` post-cancellation deposit recovery |
| `EnglishAuction` · `deploy` / `bid` | `55,813` | `67,340` | `61,577` | `8` | Deployment costs `693,840` gas; `bid()` costs `67,340` initial / `55,813` warm overbid |
| `EnglishAuction` · `auctionEnd` / `withdraw` | `32,398` | `52,660` | `49,484` / `32,398` | `5` / `16` | `49,484` avg `auctionEnd()`; `32,398` constant pull `withdraw()` |

In `SealedBidAuction`, a bidder's full cycle (`commitBid` + `revealBid` + `withdraw`) averages **`206,943` gas** (`171,006` gas without excess refund). In `EnglishAuction`, placing $k$ competitive bids plus one outbid withdrawal costs $61,577k + 32,398$ gas (`93,975` at $k=1$; `155,552` at $k=2$; **`217,129` at $k=3$**). Thus, beyond the break-even threshold **$k^* \approx 2.83$ bids per participant**, `SealedBidAuction` achieves **lower per-bidder gas cost** than an open English auction while eliminating mempool front-running.

### 5.2 Empirical Optimization Ablation Study

We conducted single-factor (`ceteris paribus`) and cumulative ablation benchmarks comparing an unoptimized baseline against production `SealedBidAuction` across four techniques:
1. **Struct & State Variable Packing (Primary Optimization)**: Packing `uint96 deposit` (`12B`) + `bool revealed` (`1B`) into a single slot inside `struct Bid` eliminates a cold `0 → non-zero` `SSTORE` (`22,100` gas) during `revealBid` because `b.revealed = true` updates the already non-zero, warm `deposit` slot — saving **`21,036` gas (`-18.01%` to `-19.81%`) per `revealBid`**. Packing `highestBidder` + `ended` + `cancelled` into Slot `2` similarly saves **`21,054` gas (`-28.46%`)** in `auctionEnd()`.
2. **`immutable` Parameters (`beneficiary`, `biddingEnd`, `revealEnd`)**: Replaces `2,100`-gas cold `SLOAD`s with `3`-gas bytecode constants (`PUSH32`), saving **`2,103` gas** in `commitBid` and **`4,200` gas** in `revealBid` and `auctionEnd`.
3. **Solidity Custom Errors**: Replacing 15 `require` error strings with 4-byte custom error selectors cuts deployment cost by **`225,822` gas (`-17.55%`)**.
4. **Storage Pointer Caching & EIP-3529 Slot Clearing**: Caching `Bid storage b` and `uint256 dep = b.deposit` trims **`55,293` deployment gas** and **`797` gas** on outbid reveals, while zeroing `unrevealedDeposits = 0` in `auctionEnd` captures a net **`-1,894` gas** refund.

| Benchmark Operation | Unoptimized Baseline | Optimized `SealedBidAuction` | Net Gas Saved | Reduction |
| :--- | ---: | ---: | ---: | ---: |
| **Contract Deployment** | `1,269,101` | **`1,061,082`** | **`-208,019`** | **`-16.39%`** |
| **`commitBid` (warm)** | `81,834` | **`77,695`** | **`-4,139`** | **`-5.06%`** |
| **`revealBid` (1st leader / outbid)** | `110,982` / `121,801` | **`85,176` / `95,740`** | **`-25,806` / `-26,061`** | **`-23.25%` / `-21.40%`** |
| **`auctionEnd` (with forfeiture)** | `80,069` | **`52,921`** | **`-27,148`** | **`-33.91%`** |
| **`withdraw` (`Cancelled` state)** | `59,952` | **`42,428`** | **`-17,524`** | **`-29.23%`** |

---

## 6. Automated Testing, Web3 DApp & Conclusion

- **Automated Verification (`100%` Coverage)**: The Mocha/Chai suite executes **33 passing tests** (`23` for `SealedBidAuction`, `10` for `EnglishAuction`) achieving **`100%` Statement, Branch, Function, and Line coverage** (`solidity-coverage`). Over 20 distinct revert paths are verified via custom error matchers, including phase violations (`TooEarly`, `TooLate`), tampered/copied commitments (`InvalidReveal`, `InsufficientDeposit`), unauthorized governance (`OwnableUnauthorizedAccount`), paused state (`EnforcedPause`), and live attack contracts (`ReentrancyAttacker`, `EthRejecter`).
- **Production EIP-1193 MetaMask DApp (`EN | VI`)**: Built with vanilla HTML5/CSS3/ES Modules and `ethers.js v6`, the frontend connects via MetaMask to Ganache (`chainId = 1337`), falls back cleanly to a read-only public dashboard when disconnected, exposes interactive tabs for both `SealedBidAuction` and `EnglishAuction`, decodes Solidity custom errors, prevents XSS via `.textContent` rendering, and provides an instantaneous **English / Vietnamese (`EN | VI`)** language toggle.
- **Conclusion**: Combining domain-separated `keccak256` commitments, over-collateralized deposit masking, timestamp-derived state transitions, Pull-Payment isolation, and storage slot packing yields a secure, front-running-resistant auction protocol that outperforms open English auctions in both bid confidentiality and competitive gas efficiency ($k \ge 3$).
