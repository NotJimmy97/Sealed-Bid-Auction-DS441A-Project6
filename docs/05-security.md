# 05 · Security Considerations & Threat Model

Adversarial security analysis for `SealedBidAuction` and `EnglishAuction` targeting EVM-specific attack surfaces and the **STRIDE** threat modeling framework on Solidity `0.8.24`.

---

## 1. Threat Matrix & On-Chain Mitigations

| ID | Threat | Attack Scenario | Potential Impact | On-Chain Mitigation | Residual Risk & Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T-01** | **Reentrancy on Withdrawal** | Malicious contract bidder invokes `withdraw()` and re-enters `withdraw()` inside its `receive()` fallback before its balance is zeroed. | Drains all ETH held by the auction contract. | 1. **Pull-over-Push** isolation in `withdraw()`.<br>2. **Strict CEI**: `pendingReturns[msg.sender] = 0` executed prior to `.call{value: amount}("")`.<br>3. OpenZeppelin v5 ERC-7201 `nonReentrant` guard. | **Zero** — verified against `ReentrancyAttacker` in `TC-SB-18` and `TC-EN-03`. |
| **T-02** | **Mempool Front-Running & MEV Sniping** | In an open auction, MEV bots inspect pending transactions in the mempool and insert a slightly higher bid with higher priority gas, or snipe in the final block. | Honest bidders lose unfairly or overpay. | `SealedBidAuction.commitBid` broadcasts only an opaque `bytes32` commitment and an upper-bound `deposit`. True valuations stay off-chain until `biddingEnd` has passed, when new commitments are blocked. | `msg.value` reveals an upper bound (`value <= deposit`); mitigated by depositing `deposit > value`. |
| **T-03** | **Commit-Copy & Cross-Contract Replay** | Attacker copies Alice's `commitment` hash in `Bidding`, waits for Alice to reveal `(value, secret)` in `Reveal`, and submits the identical pair. | Free-riding on honest price discovery or forcing ties. | Commitment formula binds both `msg.sender` and `address(this)`:<br>`keccak256(abi.encodePacked(value, secret, msg.sender, address(this)))`. | **Zero** — `TC-SB-08` proves copied commitments revert with `InvalidReveal()`. |
| **T-04** | **Denial-of-Service (Push Refund / Gas Limit)** | 1. Iterating over `bidders[]` hits the block gas limit.<br>2. A contract bidder reverts inside `receive()`, freezing `revealBid` or `auctionEnd`. | Permanent auction freeze and locked funds. | **Zero dynamic arrays or loops** ($O(1)$ gas per call, `INV-7`). All refunds accrue in `pendingReturns` for independent pull withdrawal. | **Zero** — verified via `EthRejecter` in `TC-SB-18` and `TC-EN-03`. |
| **T-05** | **Selective Non-Reveal (Free-Option Griefing)** | Attacker commits multiple high bids and selectively refuses to reveal unfavorable ones to manipulate auction outcomes at zero cost. | Distorts price discovery and harms seller revenue. | `unrevealedDeposits` tracks unrevealed collateral and **forfeits** 100% of unrevealed deposits to `beneficiary` upon `auctionEnd()`. | Honest users who lose their secret forfeit their deposit; mitigated in the DApp via automatic `localStorage` persistence + `.json` backup export/import. |
| **T-06** | **Block Timestamp Manipulation** | Validators skew `block.timestamp` within protocol bounds (~12–15 seconds) near `biddingEnd` or `revealEnd`. | Marginal boundary advantage at phase cutoffs. | Phase durations (`biddingDuration`, `revealDuration`) are configured in minutes/hours (`>> 15s`), and constructor rejects zero durations (`InvalidDuration()`). | Operational: avoid deploying with durations `< 60s` on public networks. |
| **T-07** | **Low-Entropy Commitment Brute-Force** | Because ETH bid amounts often follow round denominations, an attacker could brute-force `value` off-chain if `secret` has low entropy. | Early disclosure of bid valuations during `Bidding`. | `secret` is a full 256-bit `bytes32` salt generated via Web Crypto CSPRNG (`ethers.randomBytes(32)`). | Users manually typing weak hex strings reduce entropy; UI provides a 1-click CSPRNG generator. |
| **T-08** | **Arithmetic Overflow & `uint96` Downcast** | Submitting `msg.value >= 2^96` wei to overflow `uint96 deposit` in the packed `Bid` struct. | Understated deposit accounting or insolvent state. | Solidity `0.8.24` enforces checked arithmetic, and `SafeCast.toUint96(msg.value)` reverts cleanly above $2^{96} - 1\text{ wei} \approx 79.2\text{B ETH}$ (exceeding total ETH supply). | **Zero**. |
| **T-09** | **Forced Ether Injection (`selfdestruct` / Coinbase)** | Attacker forces ETH into the contract without calling `commitBid()` to break strict equality checks on `address(this).balance`. | Broken settlement if logic relies on `address(this).balance == ...`. | Internal accounting uses `highestBid`, `unrevealedDeposits`, and `pendingReturns` exclusively — `address(this).balance` is never read in contract logic (`INV-1` uses `>=`). | **Zero**. |
| **T-10** | **Privileged Owner Misuse & Zero-Address Lockup** | 1. Deploying with `beneficiary == address(0)` burns winning funds.<br>2. Owner cancels after seeing reveals or pauses to trap user ETH. | Permanent fund loss or centralized censorship. | 1. Constructor enforces `beneficiary != address(0)` (`InvalidBeneficiary()`).<br>2. `cancelAuction()` is strictly gated by `onlyBefore(biddingEnd)`.<br>3. `withdraw()` omits `whenNotPaused` so funds remain withdrawable while paused. | Owner can temporarily pause during `Reveal`; production deployments should assign `owner` to a multisig/timelock. |

---

## 2. STRIDE Classification Summary

- **Spoofing**: Prevented by EVM ECDSA transaction signatures (`msg.sender`) and explicit `msg.sender` domain binding inside every commitment hash.
- **Tampering**: Critical auction parameters (`beneficiary`, `biddingEnd`, `revealEnd`, `minIncrement`) are declared `immutable` in bytecode and cannot be altered post-deployment.
- **Repudiation**: Every state-mutating transaction emits an immutable on-chain event (`BidCommitted`, `BidRevealed`, `HighestBidIncreased`, `AuctionEnded`, `Withdrawal`, `AuctionCancelled`, `Paused`, `Unpaused`).
- **Information Disclosure**: Bid valuations are concealed behind 256-bit salted `keccak256` commitments and masked on-chain via over-collateralized deposits (`deposit >= value`).
- **Denial of Service**: Eliminated via $O(1)$ storage mappings and strict Pull-over-Push `withdraw()` isolation.
- **Elevation of Privilege**: Restricted via OpenZeppelin `Ownable` (`onlyOwner`) combined with strict temporal guards (`onlyBefore(biddingEnd)`) that bound even the owner's authority.

---

## 3. Pre-Delivery Security Verification Checklist

| Security Control | Contract / Test Verification |
| :--- | :--- |
| Zero usage of deprecated `.transfer()` / `.send()` (2,300 gas stipend hazard); uses `.call{value: amount}("")` with checked return boolean | `SealedBidAuction.sol`, `EnglishAuction.sol`, `TC-SB-18`, `TC-EN-03` |
| Constructor validates non-zero `beneficiary`, phase durations, and `minIncrement` | `TC-SB-00d`, `TC-EN-00c` |
| Every withdrawal path zeroes state balances prior to external interaction (CEI + `nonReentrant`) | `INV-1`, `TC-SB-18`, `TC-EN-03` |
| Zero loops or dynamic arrays scaling with participant count | `INV-7` |
| Neither `owner` nor any external caller can cancel an auction once `Bidding` ends | `TC-SB-02`, `TC-EN-04` |
| Users can withdraw unlocked refunds at all times, including during `Paused` or `Cancelled` states | `TC-SB-16`, `TC-SB-17`, `TC-EN-07` |
