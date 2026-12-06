# 03 · Smart Contract Specification

Canonical technical specification for [`contracts/interfaces/IAuction.sol`](../contracts/interfaces/IAuction.sol), [`contracts/SealedBidAuction.sol`](../contracts/SealedBidAuction.sol), and [`contracts/EnglishAuction.sol`](../contracts/EnglishAuction.sol).

**Toolchain**: Solidity `0.8.24` (`optimizer: enabled, runs: 200`, EVM target `paris`), OpenZeppelin Contracts `5.0.2`.

---

## 1. Shared Interface — `IAuction`

```solidity
interface IAuction {
    event HighestBidIncreased(address indexed bidder, uint256 amount);
    event AuctionEnded(address winner, uint256 amount);
    event Withdrawal(address indexed account, uint256 amount);
    event AuctionCancelled();

    function withdraw() external;
    function auctionEnd() external;
    function pendingReturns(address account) external view returns (uint256);
}
```

---

## 2. `SealedBidAuction`

`contract SealedBidAuction is IAuction, Ownable, Pausable, ReentrancyGuard`

### 2.1 Constructor & Validation

```solidity
constructor(uint256 biddingDuration, uint256 revealDuration, address payable beneficiary_)
```

- Reverts with `InvalidBeneficiary()` if `beneficiary_ == address(0)` (prevents burning settlement proceeds into an unspendable zero address).
- Reverts with `InvalidDuration()` if `biddingDuration == 0 || revealDuration == 0`.
- Initializes `owner = msg.sender`, `beneficiary = beneficiary_` (`immutable`), `biddingEnd = block.timestamp + biddingDuration` (`immutable`), and `revealEnd = biddingEnd + revealDuration` (`immutable`).

### 2.2 EVM Storage Layout

| Slot | Variables | Types & Sizes | Packing & Gas Notes |
| :--- | :--- | :--- | :--- |
| `0` | `_owner` + `_paused` | `address` (20B) + `bool` (1B) | Inherited from OpenZeppelin `Ownable` + `Pausable` (`21 / 32` bytes) |
| `1` | `bids` | `mapping(address => Bid)` | Each `Bid` entry occupies **2 slots** instead of 3 |
| `2` | `highestBidder` + `ended` + `cancelled` | `address` (20B) + `bool` (1B) + `bool` (1B) | Tightly packed into a single slot (`22 / 32` bytes) |
| `3` | `highestBid` | `uint256` (32B) | Highest valid revealed bid in wei |
| `4` | `unrevealedDeposits` | `uint256` (32B) | Aggregate wei locked in unrevealed commitments (zeroed on `auctionEnd`) |
| `5` | `pendingReturns` | `mapping(address => uint256)` | Pull-payment ledger for refunds and beneficiary proceeds |
| Bytecode | `beneficiary`, `biddingEnd`, `revealEnd` | `immutable` constants | Inlined into runtime bytecode (`PUSH32`, `3` gas vs `2,100` cold `SLOAD`) |
| ERC-7201 | `_status` (`ReentrancyGuard`) | `uint256` | OpenZeppelin v5 namespaced storage slot |

```solidity
struct Bid {
    bytes32 commitment; // Slot k   (32 bytes)
    uint96  deposit;    // Slot k+1 (12 bytes — max ~79.2B ETH, exceeds total ETH supply)
    bool    revealed;   // Slot k+1 ( 1 byte  — shares warm slot with deposit)
}
```

### 2.3 Phase Derivation (`currentPhase()`)

```solidity
enum Phase { Bidding, Reveal, Ended, Cancelled }
```

| Priority Condition | Returned `Phase` |
| :--- | :--- |
| `cancelled == true` | `Phase.Cancelled (3)` |
| `ended == true \|\| block.timestamp >= revealEnd` | `Phase.Ended (2)` |
| `block.timestamp >= biddingEnd` | `Phase.Reveal (1)` |
| Otherwise (`block.timestamp < biddingEnd`) | `Phase.Bidding (0)` |

### 2.4 Modifiers

| Modifier | Revert Condition & Error |
| :--- | :--- |
| `onlyBefore(deadline)` | `block.timestamp >= deadline` → `TooLate(deadline)` |
| `onlyAfter(deadline)` | `block.timestamp < deadline` → `TooEarly(deadline)` |
| `notCancelled` | `cancelled == true` → `AuctionCancelledError()` |
| `whenNotPaused` (OZ) | `paused() == true` → `EnforcedPause()` |
| `onlyOwner` (OZ) | `msg.sender != owner()` → `OwnableUnauthorizedAccount(msg.sender)` |
| `nonReentrant` (OZ) | Nested reentrant call → `ReentrancyGuardReentrantCall()` |

### 2.5 External & Public Functions

| Function | Guards | CEI Execution Logic | Emitted Events | Possible Custom Errors |
| :--- | :--- | :--- | :--- | :--- |
| `commitBid(bytes32 commitment) payable` | `whenNotPaused`, `notCancelled`, `onlyBefore(biddingEnd)` | **Checks**: `commitment != 0`, `msg.value > 0`, `bids[sender].commitment == 0`, `SafeCast.toUint96(msg.value)` → **Effects**: writes `bids[sender]`, `unrevealedDeposits += msg.value` | `BidCommitted(bidder, commitment, deposit)` | `EnforcedPause`, `AuctionCancelledError`, `TooLate`, `ZeroCommitment`, `ZeroDeposit`, `AlreadyCommitted`, `SafeCastOverflowedUintDowncast` |
| `revealBid(uint256 value, bytes32 secret)` | `whenNotPaused`, `notCancelled`, `onlyAfter(biddingEnd)`, `onlyBefore(revealEnd)` | **Checks**: `commitment != 0`, `!revealed`, `keccak256(abi.encodePacked(value, secret, msg.sender, address(this))) == commitment`, `dep >= value` → **Effects**: `b.revealed = true`, `unrevealedDeposits -= dep`; if `value > highestBid`, credits previous `highestBidder`, updates `highestBid`/`highestBidder`, credits `dep - value` to `pendingReturns[sender]`; else credits full `dep` to `pendingReturns[sender]` | `BidRevealed(bidder, value, isHighest)` (+ `HighestBidIncreased` if `isHighest`) | `EnforcedPause`, `AuctionCancelledError`, `TooEarly`, `TooLate`, `NoCommitment`, `AlreadyRevealed`, `InvalidReveal`, `InsufficientDeposit(deposit, value)` |
| `auctionEnd()` | `onlyAfter(revealEnd)`, `notCancelled` | **Checks**: `!ended` → **Effects**: `ended = true`, `payout = highestBid + unrevealedDeposits`, `unrevealedDeposits = 0`, credits `pendingReturns[beneficiary] += payout` | `AuctionEnded(highestBidder, highestBid)` | `TooEarly`, `AuctionCancelledError`, `AuctionAlreadyEnded` |
| `withdraw()` | `nonReentrant` *(no `whenNotPaused`)* | **Checks/Effects**: reads `amount = pendingReturns[sender]`; if `cancelled` and unrevealed deposit exists, adds `dep`, decrements `unrevealedDeposits`, zeroes `b.deposit = 0`, marks `b.revealed = true`; reverts if `amount == 0`; zeroes `pendingReturns[sender] = 0` → **Interactions**: `payable(msg.sender).call{value: amount}("")` | `Withdrawal(account, amount)` | `ReentrancyGuardReentrantCall`, `NothingToWithdraw`, `TransferFailed` |
| `cancelAuction()` | `onlyOwner`, `notCancelled`, `onlyBefore(biddingEnd)` | Sets `cancelled = true` | `AuctionCancelled()` | `OwnableUnauthorizedAccount`, `AuctionCancelledError`, `TooLate` |
| `pause()` / `unpause()` | `onlyOwner` | Toggles OpenZeppelin emergency pause flag | `Paused(account)` / `Unpaused(account)` | `OwnableUnauthorizedAccount`, `EnforcedPause`, `ExpectedPause` |

### 2.6 Formal Contract Invariants (`INV-1..7`)

Let $P = \sum_a \text{pendingReturns}[a]$, $U = \text{unrevealedDeposits}$, and $H = \text{highestBid}$.

| ID | Formal Invariant Statement |
| :--- | :--- |
| **INV-1 (Solvency)** | $\text{address(this).balance} \ge P + U + (\text{ended} \lor \text{cancelled} ?\ 0 : H)$ *(strict equality absent forced `selfdestruct`/coinbase ETH)* |
| **INV-2 (Deposit Accounting)** | $U = \sum_{a:\ \neg\text{bids}[a].\text{revealed}} \text{bids}[a].\text{deposit}$ prior to `auctionEnd()` |
| **INV-3 (Leader Consistency)** | $\text{highestBidder} = \text{address}(0) \iff H = 0$ |
| **INV-4 (Collateral Sufficiency)** | Whenever $H > 0$, $H \le \text{bids}[\text{highestBidder}].\text{deposit}$ |
| **INV-5 (Terminal Exclusivity)** | `ended` transitions `false → true` at most once; `!(ended && cancelled)` always holds |
| **INV-6 (Single Envelope)** | Every address executes `commitBid` at most once and `revealBid` at most once |
| **INV-7 ($O(1)$ Bounded Gas)** | Zero storage arrays or loops over bidders exist in any function; every call executes in $O(1)$ gas |

---

## 3. `EnglishAuction` (Baseline Comparison)

`contract EnglishAuction is IAuction, Ownable, ReentrancyGuard`

### 3.1 Constructor & Storage Layout

```solidity
constructor(uint256 biddingDuration, uint256 minIncrement_, address payable beneficiary_)
```
- Validates `beneficiary_ != address(0)` (`InvalidBeneficiary()`), `biddingDuration > 0` (`InvalidDuration()`), and `minIncrement_ > 0` (`InvalidMinIncrement()`).
- **Storage Slots**:
  - Slot `0`: `_owner` (`address`, `Ownable`).
  - Slot `1`: `highestBidder` (`20B`) + `ended` (`1B`) + `cancelled` (`1B`) — **packed into 1 slot (`22 / 32` bytes)**.
  - Slot `2`: `highestBid` (`uint256`).
  - Slot `3`: `pendingReturns` (`mapping(address => uint256)`).
  - Bytecode (`immutable`): `beneficiary`, `biddingEnd`, `minIncrement`.

### 3.2 External & Public Functions

| Function | Guards | Execution Logic | Emitted Events | Custom Errors |
| :--- | :--- | :--- | :--- | :--- |
| `currentPhase() view` | — | `cancelled -> Cancelled (2)`; `ended \|\| t >= biddingEnd -> Ended (1)`; else `Bidding (0)` | — | — |
| `minNextBid() view` | — | Returns `1` wei when `highestBid == 0`, else `highestBid + minIncrement` | — | — |
| `bid() payable` | `notCancelled`, `onlyBefore(biddingEnd)` | Requires `msg.value >= minNextBid()`; credits `pendingReturns[prevBidder] += prevBid`; sets `highestBidder = msg.sender`, `highestBid = msg.value` | `HighestBidIncreased(bidder, value)` | `AuctionCancelledError`, `TooLate`, `BidTooLow(required)` |
| `cancelAuction()` | `onlyOwner`, `notCancelled`, `onlyBefore(biddingEnd)` | Sets `cancelled = true`; if `highestBidder != address(0)`, moves `highestBid` to `pendingReturns[highestBidder]` and zeroes leader state | `AuctionCancelled()` | `OwnableUnauthorizedAccount`, `AuctionCancelledError`, `TooLate` |
| `auctionEnd()` | `onlyAfter(biddingEnd)`, `notCancelled` | Requires `!ended`; sets `ended = true`; credits `pendingReturns[beneficiary] += highestBid` | `AuctionEnded(highestBidder, highestBid)` | `TooEarly`, `AuctionCancelledError`, `AuctionAlreadyEnded` |
| `withdraw()` | `nonReentrant` | Zeros `pendingReturns[msg.sender]` and transfers ETH via `.call{value: amount}("")` | `Withdrawal(account, amount)` | `ReentrancyGuardReentrantCall`, `NothingToWithdraw`, `TransferFailed` |
