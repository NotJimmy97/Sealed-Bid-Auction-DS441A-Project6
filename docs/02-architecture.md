# 02 · System Architecture & Protocol Design

## 1. System Context

The platform cleanly separates off-chain cryptographic preparation inside the user's browser from deterministic on-chain verification and custody on the Ethereum Virtual Machine (EVM):

```mermaid
flowchart LR
    U["Bidder / Auctioneer"] --> FE["Web3 DApp (HTML/JS + ethers v6 + EN/VI i18n)"]
    FE -->|"EIP-1193 Signing"| MM["MetaMask Wallet"]
    MM -->|"JSON-RPC :8545"| G["Ganache Local Chain (chainId 1337, 2s blocks)"]
    FE -.->|"Read-Only Public Views"| G
    G --> SBA["SealedBidAuction.sol"]
    G --> EA["EnglishAuction.sol"]
    HH["Hardhat (compile / test / deploy)"] -->|"scripts/deploy.js"| G
    HH -->|"frontend/src/contracts.json"| FE
```

- **Off-Chain Layer (`frontend/src/app.js`, `test/helpers/commit.js`)**: Generates a 256-bit cryptographically secure secret (`ethers.randomBytes(32)`), computes the commitment hash locally, and persists `{ value, secret, commitment, auction, account }` to `localStorage` (plus optional `.json` file export) **before** broadcasting `commitBid`.
- **On-Chain Layer (`SealedBidAuction.sol`, `EnglishAuction.sol`)**: Stores only opaque `bytes32` commitments and ETH deposits during `Bidding`, verifies preimages in $O(1)$ time during `Reveal`, and isolates all ETH payouts inside `pendingReturns` for pull-based withdrawal.

---

## 2. Two-Phase Commit-Reveal Protocol

| Lifecycle Phase | Time Condition | Participant Action | On-Chain State Transition (`SealedBidAuction`) |
| :--- | :--- | :--- | :--- |
| **1. Bidding** | `t < biddingEnd` | `commitBid(C)` with `msg.value = deposit` | Validates `C != 0`, `deposit > 0`, first commitment; stores packed `Bid{C, uint96(deposit), false}`; increments `unrevealedDeposits += deposit` |
| **2. Reveal** | `biddingEnd <= t < revealEnd` | `revealBid(value, secret)` | Verifies `keccak256(abi.encodePacked(value, secret, msg.sender, address(this))) == C` and `deposit >= value`; decrements `unrevealedDeposits`; updates `highestBid`/`highestBidder` and credits excess or outbid funds to `pendingReturns` |
| **3. Ended** | `t >= revealEnd` | `auctionEnd()` (callable by anyone) | Marks `ended = true`; credits `pendingReturns[beneficiary] += highestBid + unrevealedDeposits`; zeroes `unrevealedDeposits = 0` |
| **Any Phase** | Anytime (`pending > 0`) | `withdraw()` |Zeros `pendingReturns[msg.sender]` (plus unrevealed deposit if `cancelled`) and transfers ETH via `.call{value: amount}("")` |

### 2.1 Domain-Bound Commitment Construction

$$\text{commitment} = \text{keccak256}\left(\text{abi.encodePacked}(\text{uint256 value},\ \text{bytes32 secret},\ \text{address msg.sender},\ \text{address(this)})\right)$$

1. **Mitigating Commit-Copy Attacks (`msg.sender` binding)**: Under a naive hash `keccak256(value, secret)`, an adversary observing `commitBid(C_Alice)` in the mempool could submit the identical `C_Alice`. Once Alice called `revealBid(value, secret)` in Phase 2, the adversary could copy `(value, secret)` from the public transaction data to reveal an identical bid without prior valuation knowledge. Binding `msg.sender` guarantees the adversary's computed hash evaluates over `msg.sender = Eve != Alice`, reverting with `InvalidReveal()` (`TC-SB-08`).
2. **Mitigating Cross-Contract Replay (`address(this)` binding)**: Prevents reusing a valid commitment across distinct auction deployments even if a bidder reuses a secret.
3. **Collision Safety of `abi.encodePacked`**: Every encoded argument has a fixed byte width (`32 + 32 + 20 + 20 = 104` bytes), eliminating dynamic-type boundary ambiguity.

### 2.2 Valuation Masking via Over-Collateralized Deposits (`deposit >= value`)

Because `msg.value` is publicly visible on Ethereum, enforcing `deposit == value` would leak the exact bid during `Bidding`. Allowing `deposit >= value` (e.g., bidding `1.5 ETH` while depositing `3.0 ETH`) reveals only an **upper bound** ($\text{value} \le \text{deposit}$). Upon a valid `revealBid`:
- **New Leader (`value > highestBid`)**: The previous `highestBid` is credited to `pendingReturns[previousHighestBidder]`, and the caller's excess collateral `deposit - value` is immediately credited to `pendingReturns[msg.sender]`.
- **Non-Winning Valid Bid (`value <= highestBid`)**: The caller's full `deposit` is immediately credited to `pendingReturns[msg.sender]`.

### 2.3 Game-Theoretic Deterrence: Forfeiture of Unrevealed Deposits

Deposits tied to commitments that are never revealed before `revealEnd` remain in `unrevealedDeposits` and are transferred to `pendingReturns[beneficiary]` upon `auctionEnd()`.
- **Rationale (Eliminating Free-Option Griefing)**: If unrevealed deposits were refundable, a strategic attacker could submit multiple Sybil commitments across different price points and selectively reveal only the lowest bid needed to win—or refuse to reveal high bids to distort price discovery at zero financial cost. Forfeiture makes non-reveal strictly dominated for honest bidders while preventing permanently stranded ETH inside the contract (`INV-1`).

---

## 3. Timestamp-Derived Finite State Machine (FSM)

Neither `SealedBidAuction` nor `EnglishAuction` stores a mutable `Phase` enum in contract storage. Instead, `currentPhase()` computes the phase purely from `block.timestamp` and packed boolean flags:

```solidity
function currentPhase() public view returns (Phase) {
    if (cancelled) return Phase.Cancelled;
    if (ended || block.timestamp >= revealEnd) return Phase.Ended;
    if (block.timestamp >= biddingEnd) return Phase.Reveal;
    return Phase.Bidding;
}
```

- **Zero Transition Gas**: Eliminates manual administrative transactions (`startReveal()`, `closeBidding()`) and their `SSTORE` costs.
- **Guaranteed Liveness**: Phase progression cannot stall if the `owner` goes offline.On local Ganache (`--miner.blockTime 2`), continuous 2-second block production advances `block.timestamp` organically.

---

## 4. Pull-over-Push Payment Architecture

Neither contract ever executes external ETH transfers inside `revealBid`, `bid`, `cancelAuction`, or `auctionEnd`. Instead, owed balances accumulate in `mapping(address => uint256) public pendingReturns` and recipients invoke `withdraw()` independently:
- **DoS Isolation**: A malicious smart contract bidder whose `receive()` hook always reverts (`EthRejecter`) cannot block other bidders from revealing, bidding, or settling the auction (`TC-SB-18`, `TC-EN-03`).
- **Reentrancy Immunity**: `withdraw()` zeroes `pendingReturns[msg.sender]` prior to `.call{value: amount}("")` (CEI) and applies OpenZeppelin's ERC-7201 `nonReentrant` lock.
- **Unstoppable Exit**: `withdraw()` deliberately omits `whenNotPaused`, ensuring users can always recover funds even during an emergency pause (`TC-SB-17`).

---

## 5. Comparative Analysis: Sealed-Bid vs. Open English Auction

| Dimension | Sealed-Bid Auction (`SealedBidAuction`) | Open English Auction (`EnglishAuction`) |
| :--- | :--- | :--- |
| **Bid Privacy** | True bid hidden until `Reveal`; only upper bound (`deposit`) visible during `Bidding` | Every bid (`msg.value`) is public immediately in the mempool and on-chain |
| **MEV & Front-Running Resistance** | **High**: Searchers cannot read concealed valuations during `Bidding`; reveal order does not alter winner (except exact ties) | **Low**: Vulnerable to mempool front-running, sandwiching, and last-block bid sniping |
| **Transactions per Bidder** | Fixed: `2` (`commitBid` + `revealBid`) + `1` (`withdraw` if outbid or `deposit > value`) | Variable: $k$ calls to `bid()` during price wars + `1` `withdraw()` if outbid |
| **Empirical Gas Profile** | `206,943` avg gas full cycle (`88,847` commit + `82,159` reveal + `35,937` withdraw); **cheaper for $k \ge 3$ bids** | `61,577` avg gas per `bid()` + `32,398` `withdraw()`; scales linearly as $61,577k + 32,398$ |
| **User Experience (UX)** | Requires secret management and returning within the `Reveal` window | Immediate single-step bidding; no secret retention required |
| **Primary User Risk** | Deposit forfeiture if secret is lost or `Reveal` window is missed | Being sniped in the final seconds before `biddingEnd` |
| **Game-Theoretic Equilibrium** | Independent private valuations; first-price induces strategic *bid shading* ($\beta(v) < v$). *(Second-price Vickrey induces truthful bidding $\beta(v)=v$)* | Dominant strategy in private-value settings is bidding incrementally up to true valuation $v$, but susceptible to anchoring and *winner's curse* |

---

## 6. Architecture Decision Records (ADRs)

| ID | Decision | Rejected Alternative | Technical Rationale |
| :--- | :--- | :--- | :--- |
| **ADR-01** | Bind `msg.sender` and `address(this)` inside commitment hash | `keccak256(abi.encodePacked(value, secret))` | Eliminates mempool commit-copying and cross-instance replay (`TC-SB-08`) |
| **ADR-02** | Single commitment per address (`mapping(address => Bid)`) | Dynamic array `Bid[]` per bidder | Guarantees $O(1)$ gas per call with zero unbounded loops (`INV-7`) |
| **ADR-03** | Timestamp-derived `currentPhase()` + `immutable` deadlines | Mutable storage enum advanced by `owner` | Saves `SSTORE` gas and eliminates liveness dependency on `owner` |
| **ADR-04** | Universal Pull-Payment (`pendingReturns`) including `beneficiary` | Direct ETH push transfer in `auctionEnd()` | Prevents griefing/DoS if `beneficiary` or a bidder is a reverting contract |
| **ADR-05** | Forfeit unrevealed deposits to `beneficiary` at `auctionEnd()` | Refund unrevealed deposits | Deters free-option griefing and ensures zero permanently locked ETH |
| **ADR-06** | Strict `>` comparison on reveal (First-Come-First-Served tie-break) | Pseudo-random or commit-timestamp tie-break | Deterministic, minimal gas, and immune to valuation manipulation since bids are already locked |
| **ADR-07** | OpenZeppelin `5.x` (`Ownable`, `Pausable`, `ReentrancyGuard`, `SafeCast`) | Custom access/lock modifiers | Battle-tested security primitives with ERC-7201 namespaced reentrancy storage |
| **ADR-08** | Pack `Bid` into 2 slots (`bytes32` + `uint96` + `bool`) and pack state flags | `uint256 deposit` (3 slots) + separate bool slots | Saves `21,036` gas per `revealBid` (`-18.01%`) and `21,054` gas on `auctionEnd` (`-28.46%`) |
