# 06 · Gas Cost Measurement & Optimization Analysis

Empirical gas measurement methodology, complete function-level cost tables extracted from [`docs/evidence/gas-report.txt`](evidence/gas-report.txt), per-bidder economic break-even modeling against `EnglishAuction`, and `ceteris paribus` ablation benchmarks for four EVM optimization techniques implemented in `SealedBidAuction.sol` and `EnglishAuction.sol`.

---

## 1. Measurement Environment & Methodology

- **Tooling**: `hardhat-gas-reporter` integrated via `@nomicfoundation/hardhat-toolbox`.
- **Compiler Configuration**: Solidity `0.8.24`, `optimizer: { enabled: true, runs: 200 }`, EVM target `paris`, Block Gas Limit `60,000,000`.
- **Reproduction Commands**:
  ```bash
  npm run gas
  CI=true REPORT_GAS=true GAS_REPORT_FILE=docs/evidence/gas-report.txt npx hardhat test
  ```
- **EVM Opcode Pricing Context (EIP-2929 / EIP-3529)**: Cold `SSTORE` (`0 → non-zero`) = `22,100` gas (`20,000` + `2,100` cold access); warm `SSTORE` update (`non-zero → non-zero`) = `2,900` gas; cold `SLOAD` = `2,100` gas; warm `SLOAD` = `100` gas; `SSTORE` clear refund (`non-zero → 0`) = `-4,800` gas; base transaction intrinsic cost = `21,000` gas.

---

## 2. Empirical Gas Cost per Function (`AC-GAS-01`)

Values extracted directly from [`docs/evidence/gas-report.txt`](evidence/gas-report.txt) across all 33 automated test cases:

| Contract | Function / Deployment | Min Gas | Max Gas | Avg Gas | Calls | Min / Max Variance Explanation |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `SealedBidAuction` | `deploy` | `1,061,082` | `1,061,082` | `1,061,082` | `20` | Initializes `Ownable`, `Pausable`, `ReentrancyGuard`, validates constructor args, and inlines 3 `immutable` parameters (`1.8%` of 60M block limit). |
| `SealedBidAuction` | `commitBid(bytes32)` | `77,695` | `94,795` | `88,847` | `23` | First commit initializes `unrevealedDeposits` (`0 → non-zero`, `+17,100` gas); subsequent commits perform a warm `SSTORE` update. |
| `SealedBidAuction` | `revealBid(uint256,bytes32)` | `60,819` | `107,447` | `82,159` | `16` | **Max (`107,447`)** when outbidding an existing leader and crediting both previous leader + excess deposit refund; **Min (`60,819`)** on a losing bid while `unrevealedDeposits` remains non-zero. |
| `SealedBidAuction` | `auctionEnd()` | `49,731` | `54,921` | `52,445` | `5` | Packs `ended = true` into the warm `highestBidder` slot, credits `pendingReturns[beneficiary]`, and zeroes `unrevealedDeposits = 0` (earning `4,800` EIP-3529 gas refund when forfeitures exist). |
| `SealedBidAuction` | `withdraw()` | `34,494` | `42,428` | `35,937` | `22` | **Min (`34,494`)** on standard `pendingReturns` pull (earns `4,800` gas clear refund); **Max (`42,428`)** when reclaiming an unrevealed deposit in `Cancelled` state. |
| `SealedBidAuction` | `cancelAuction()` | `46,557` | `46,557` | `46,557` | `2` | Checks `onlyOwner` + `onlyBefore(biddingEnd)`, sets `cancelled = true`, and emits `AuctionCancelled`. |
| `SealedBidAuction` | `pause()` / `unpause()` | `27,707` | `27,736` | `27,722` | `3` | Updates `_paused` packed inside Slot `0` alongside `_owner` (`pause`: `27,736`; `unpause`: `27,707`). |
| `EnglishAuction` | `deploy` | `693,840` | `693,840` | `693,840` | `9` | `34.6%` smaller deployment footprint than `SealedBidAuction` (`1.2%` of 60M block limit) since commit-reveal storage and `Pausable` are omitted. |
| `EnglishAuction` | `bid()` | `55,813` | `67,340` | `61,577` | `8` | **Max (`67,340`)** on opening bid (`0 → non-zero` writes to `highestBid` and `highestBidder`); **Min (`55,813`)** on subsequent overbids. |
| `EnglishAuction` | `auctionEnd()` | `47,367` | `52,660` | `49,484` | `5` | Sets `ended = true` in packed Slot `1` and credits `pendingReturns[beneficiary] += highestBid`. |
| `EnglishAuction` | `cancelAuction()` | `46,576` | `52,230` | `49,403` | `4` | **Min (`46,576`)** when no bids exist; **Max (`52,230`)** when refunding active `highestBid` to `pendingReturns[highestBidder]`. |
| `EnglishAuction` | `withdraw()` | `32,398` | `32,398` | `32,398` | `16` | Zeros `pendingReturns[msg.sender] = 0` (`4,800` clear refund) and transfers ETH via `.call{value}("")`. |

---

## 3. Per-Bidder Lifecycle Gas Comparison: Sealed-Bid vs. English Auction

Using the measured **Avg Gas** figures from Section 2:

- **Sealed-Bid Auction**: Every bidder executes a fixed count of **2 state-writing transactions** (`commitBid` + `revealBid`) plus **1 withdrawal** (`withdraw` if outbid or when `deposit > value` to mask valuation):
  $$\text{Gas}_{\text{Sealed}} = \underbrace{88,847}_{\text{commitBid}} + \underbrace{82,159}_{\text{revealBid}} + \underbrace{35,937}_{\text{withdraw}} = \mathbf{206,943\text{ gas}}$$
  *(If the winner deposits their exact bid `deposit == value` and needs no excess refund, $\text{Gas}_{\text{Sealed}} = 88,847 + 82,159 = \mathbf{171,006\text{ gas}}$).*

- **Open English Auction**: Each competitive bid costs `61,577` avg gas, plus `32,398` gas to pull outbid funds via `withdraw()`. For a bidder submitting $k$ incremental bids during a bidding war:
  $$\text{Gas}_{\text{English}}(k) = 61,577 \cdot k + 32,398$$

| Bids per Bidder ($k$) | `EnglishAuction` Total Gas ($61,577k + 32,398$) | `SealedBidAuction` Total Gas (`commit` + `reveal` + `withdraw`) | Delta (`English` $-$ `Sealed`) | Economic & Protocol Takeaway |
| ---: | ---: | ---: | ---: | :--- |
| $k = 1$ | `93,975` gas | `206,943` gas | `-112,968` gas (`-54.59%`) | English Auction is cheaper when every bidder places only a single uncontested bid. |
| $k = 2$ | `155,552` gas | `206,943` gas | `-51,391` gas (`-24.83%`) | Gap narrows sharply after a single counter-bid. |
| $k = 3$ | `217,129` gas | `206,943` gas | **`+10,186` gas (`+4.92%`)** | **Break-even crossover ($k \ge 3$)**: English Auction becomes more expensive than Sealed-Bid. |
| $k = 4$ | `278,706` gas | `206,943` gas | **`+71,763` gas (`+34.68%`)** | English Auction gas scales linearly with bidding war intensity ($O(k)$ vs $O(1)$). |

**Break-Even Threshold**: Solving $61,577 \cdot k^* + 32,398 = 206,943$ yields $k^* \approx \mathbf{2.83}$ bids per participant. In any contested auction where bidders revise their bids three or more times ($k \ge 3$), `SealedBidAuction` not only prevents MEV front-running and bid sniping, but also **consumes less total gas per bidder** than an open English auction (while avoiding wasted gas from reverted concurrent `bid()` transactions).

---

## 4. Empirical Ablation of Four Gas Optimizations (`AC-GAS-02`)

To isolate each optimization rigorously (`ceteris paribus`), four single-factor baseline variants were benchmarked against the production `SealedBidAuction` contract on identical deterministic 3-bidder scenarios (`Alice` 1 ETH, `Bob` 2 ETH bid / 3 ETH deposit outbidding `Alice` with excess refund, `Carol` 1.5 ETH unrevealed forfeiture, plus `cancelAuction` + cancelled `withdraw`).

### Optimization 1: Storage Variable & Struct Packing (`Bid` 3 Slots → 2 Slots; State Flags in 1 Slot)

- **Before (Unpacked)**: `struct BidUnpacked { bytes32 commitment; uint256 deposit; bool revealed; }` occupies **3 storage slots** (`revealed` wastes 31 bytes in a dedicated third slot), while `highestBidder`, `ended`, and `cancelled` sit in separate 32-byte slots.
- **After (Packed)**: `struct Bid { bytes32 commitment; uint96 deposit; bool revealed; }` packs `deposit` (`12B`) and `revealed` (`1B`) into **Slot 1** (`2` slots total per bid), and `address highestBidder` (`20B`) + `bool ended` (`1B`) + `bool cancelled` (`1B`) share **Slot 2** (`22 / 32` bytes).
- **Measured Savings**:
  - `revealBid` (outbid + excess refund): **`116,776` → `95,740` gas (`-21,036` gas, `-18.01%`)**; `revealBid` (1st leader): **`106,212` → `85,176` gas (`-21,036` gas, `-19.81%`)**. Setting `b.revealed = true` updates the already non-zero, warm `deposit` slot instead of executing a fresh `0 → non-zero` `SSTORE` (`20,000` gas).
  - `auctionEnd`: **`73,975` → `52,921` gas (`-21,054` gas, `-28.46%`)** because `ended = true` shares the non-zero `highestBidder` slot.
  - `commitBid` (warm): **`79,752` → `77,695` gas (`-2,057` gas, `-2.58%`)**.
  - `withdraw` (during `Cancelled` phase): **`59,570` → `42,428` gas (`-17,142` gas, `-28.78%`)**.
  - *Trade-off*: Deployment increases modestly (`1,006,546` → `1,061,082`, `+54,536` gas) due to `SafeCast.toUint96` and bitmasking opcodes, which is fully amortized after just **3 `revealBid` calls**.

### Optimization 2: `immutable` Configuration Constants (`beneficiary`, `biddingEnd`, `revealEnd`)

- **Before**: Stored in regular contract storage slots, incurring `2,100` gas per cold `SLOAD` inside `onlyBefore`, `onlyAfter`, and `auctionEnd`.
- **After**: Declared `immutable`, embedding values directly into runtime bytecode (`PUSH32` = `3` gas).
- **Measured Savings**:
  - `commitBid` (warm): **`79,798` → `77,695` gas (`-2,103` gas, `-2.64%` — eliminates 1 cold `SLOAD` for `biddingEnd`)**.
  - `revealBid` (outbid + refund): **`99,940` → `95,740` gas (`-4,200` gas, `-4.20%` — eliminates 2 cold `SLOAD`s for `biddingEnd` and `revealEnd`)**.
  - `auctionEnd`: **`57,121` → `52,921` gas (`-4,200` gas, `-7.35%` — eliminates 2 cold `SLOAD`s for `revealEnd` and `beneficiary`)**.
  - `cancelAuction`: **`48,657` → `46,557` gas (`-2,100` gas, `-4.32%`)**.

### Optimization 3: Solidity Custom Errors vs. `require(..., "descriptive string")`

- **Before**: Storing 15 ASCII `Error(string)` revert messages inside runtime bytecode and ABI-encoding dynamic strings in memory on revert.
- **After**: Using compact 4-byte selector Custom Errors (`TooEarly(uint256)`, `InvalidReveal()`, `InsufficientDeposit(uint256,uint256)`, etc.).
- **Measured Savings**:
  - Contract deployment: **`1,286,904` → `1,061,082` gas (`-225,822` gas, `-17.55%`)**.
  - Reverting execution overhead: **`7,978` → `7,873` gas (`-105` gas)** on `ZeroDeposit` and **`8,156` → `8,063` gas (`-93` gas)** on `TooEarly`.

### Optimization 4: Storage Pointer/Stack Caching & Refund-Aware Slot Zeroing

- **Before**: Repeatedly indexing `bids[msg.sender].deposit` (recomputing mapping `keccak256` + warm `SLOAD` + bit-shifting) and leaving `unrevealedDeposits` untouched after `auctionEnd`.
- **After**: Caching `Bid storage b = bids[msg.sender]` and `uint256 dep = b.deposit` on the EVM stack, and explicitly clearing `unrevealedDeposits = 0` inside `auctionEnd` to trigger the `4,800` gas EIP-3529 `SSTORE` clear refund (`2,900` warm write $-$ `4,800` refund = **`-1,900` net gas**).
- **Measured Savings**:
  - Contract deployment: **`1,116,375` → `1,061,082` gas (`-55,293` gas, `-4.95%`)**.
  - `revealBid` (outbid + refund): **`96,537` → `95,740` gas (`-797` gas, `-0.83%`)**.
  - `auctionEnd` (with unrevealed forfeiture): **`54,815` → `52,921` gas (`-1,894` gas, `-3.46%`)**.

### Cumulative Before vs. After Summary Table (`AC-GAS-02`)

| Operation | Naive Unoptimized Baseline (Before All 4) | Production `SealedBidAuction` (After All 4) | Net Gas Saved | % Reduction |
| :--- | ---: | ---: | ---: | ---: |
| **Contract Deployment** | `1,269,101` | **`1,061,082`** | **`-208,019`** | **`-16.39%`** |
| **`commitBid` (1st bidder, cold)** | `98,934` | **`94,783`** | **`-4,151`** | **`-4.20%`** |
| **`commitBid` (subsequent, warm)** | `81,834` | **`77,695`** | **`-4,139`** | **`-5.06%`** |
| **`revealBid` (1st highest bid)** | `110,982` | **`85,176`** | **`-25,806`** | **`-23.25%`** |
| **`revealBid` (outbid + excess refund)** | `121,801` | **`95,740`** | **`-26,061`** | **`-21.40%`** |
| **`auctionEnd` (with forfeiture)** | `80,069` | **`52,921`** | **`-27,148`** | **`-33.91%`** |
| **`cancelAuction`** | `48,628` | **`46,557`** | **`-2,071`** | **`-4.26%`** |
| **`withdraw` (`Cancelled` phase)** | `59,952` | **`42,428`** | **`-17,524`** | **`-29.23%`** |
| **`withdraw` (standard `pendingReturns`)** | `34,477` | **`34,494`** | `+17` | `+0.05%` |
