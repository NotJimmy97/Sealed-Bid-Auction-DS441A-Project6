# 07 · Automated Test Plan & Traceability Matrix

Test architecture and complete traceability matrix for [`test/SealedBidAuction.test.js`](../test/SealedBidAuction.test.js) and [`test/EnglishAuction.test.js`](../test/EnglishAuction.test.js), mapped directly to [`01-requirements.md`](01-requirements.md).

---

## 1. Testing Framework & Conventions

- **Stack**: Hardhat `2.22` + Mocha + Chai (`@nomicfoundation/hardhat-chai-matchers`) + `@nomicfoundation/hardhat-network-helpers` (`loadFixture`, `time.increaseTo`, `time.latest`).
- **Snapshot Isolation**: Every test invokes `loadFixture(deployFixture)` to reset EVM state deterministically via `evm_snapshot` / `evm_revert`.
- **Execution Commands**:
  ```bash
  npm test                  # Execute all 33 unit, revert & adversarial tests
  npm run coverage          # Generate solidity-coverage report (100% across all metrics)
  npm run gas               # Execute tests with hardhat-gas-reporter profiling
  ```
- **Achieved Coverage (`docs/evidence/coverage-output.txt`)**:
  - `SealedBidAuction.sol`: **100% Statements · 100% Branches · 100% Functions · 100% Lines**
  - `EnglishAuction.sol`: **100% Statements · 100% Branches · 100% Functions · 100% Lines**

---

## 2. `SealedBidAuction` Test Matrix (`23` Tests — `test/SealedBidAuction.test.js`)

| Test ID | Category | Scenario & Execution Steps | Expected Assertion | Mapped ACs |
| :--- | :--- | :--- | :--- | :--- |
| **TC-SB-00** | Deployment | Deploy with `biddingDuration=300`, `revealDuration=300`, `beneficiary` | `owner`, `beneficiary`, `biddingEnd`, `revealEnd` initialized accurately; `currentPhase() == Phase.Bidding (0)` | `AC-SC-06` |
| **TC-SB-00b** | FSM | Advance time to `biddingEnd` and then `revealEnd` | `currentPhase()` transitions `Bidding (0) -> Reveal (1) -> Ended (2)` | `AC-SC-06` |
| **TC-SB-00c** | Cryptography | Compute `makeCommitment(value, secret, bidder, auction)` for Alice and Bob | Produces valid 32-byte hex; Alice's hash != Bob's hash for identical `(value, secret)` | `AC-SC-02` |
| **TC-SB-00d** | Deployment Guard | Deploy with `beneficiary = address(0)`, `biddingDuration = 0`, or `revealDuration = 0` | Reverts with `InvalidBeneficiary()` or `InvalidDuration()` | `AC-SC-06`, `AC-QA-04` |
| **TC-SB-01** | Happy Path | 3 bidders commit (`Alice` 1/1 ETH, `Bob` 2/3 ETH, `Carol` 1.5/1.5 ETH) → advance to `Reveal` → all 3 reveal → advance to `Ended` → `auctionEnd()` → all parties `withdraw()` | `highestBidder == Bob`, `highestBid == 2 ETH`; emits all lifecycle events; exact wei balance deltas verified (`contractBalance == 0`) | `AC-SC-01..05`, `AC-SC-08`, `AC-QA-01` |
| **TC-SB-02** | Phase Revert #1 | Call `commitBid` and `cancelAuction` at/after `biddingEnd` | Reverts with `TooLate(biddingEnd)` | `AC-SC-01`, `AC-SC-07`, `AC-QA-02` |
| **TC-SB-03** | Phase Revert #2 | Call `revealBid` before `biddingEnd` | Reverts with `TooEarly(biddingEnd)` | `AC-SC-03`, `AC-QA-02` |
| **TC-SB-04** | Phase Revert #3 | Call `auctionEnd` during `Bidding` and during `Reveal` (`t < revealEnd`) | Reverts with `TooEarly(revealEnd)` | `AC-SC-05`, `AC-QA-02` |
| **TC-SB-05** | Phase Revert #4 | Call `revealBid` at/after `revealEnd` | Reverts with `TooLate(revealEnd)` | `AC-SC-03`, `AC-QA-02` |
| **TC-SB-06** | Fraud Revert #1 | Commit with `secret1`, attempt `revealBid` with `secret2` | Reverts with `InvalidReveal()` | `AC-SC-03`, `AC-QA-03` |
| **TC-SB-07** | Fraud Revert #2 | Commit `value = 1 ETH`, attempt `revealBid` claiming `value = 2 ETH` | Reverts with `InvalidReveal()` | `AC-SC-03`, `AC-QA-03` |
| **TC-SB-08** | Fraud Revert #3 | Attacker copies Alice's exact `bytes32 commitment` during `Bidding` and calls `revealBid(value_Alice, secret_Alice)` | Reverts with `InvalidReveal()` due to `msg.sender` mismatch | `AC-SC-02`, `AC-QA-03` |
| **TC-SB-09** | Fraud Revert #4 | Commit `value = 2 ETH` with `deposit = 1 ETH`, then call `revealBid(2 ETH, secret)` | Reverts with `InsufficientDeposit(1 ETH, 2 ETH)` | `AC-SC-03`, `AC-QA-03` |
| **TC-SB-10** | Access / Pull #1 | Call `withdraw()` when `pendingReturns[caller] == 0` | Reverts with `NothingToWithdraw()` | `AC-SC-04`, `AC-QA-04` |
| **TC-SB-11** | Access / Pull #2 | Non-owner calls `pause()`, `unpause()`, or `cancelAuction()` | Reverts with `OwnableUnauthorizedAccount(caller)` | `AC-SC-07`, `AC-QA-04` |
| **TC-SB-12** | Input Guard | Submit `bytes32(0)`, `0 wei` deposit, or a second `commitBid` from the same address | Reverts with `ZeroCommitment()`, `ZeroDeposit()`, and `AlreadyCommitted()` | `AC-SC-01` |
| **TC-SB-13** | Reveal Guard | Uncommitted user calls `revealBid`; valid revealer calls `revealBid` a second time | Reverts with `NoCommitment()` and `AlreadyRevealed()` | `AC-SC-03` |
| **TC-SB-14** | Settlement Guard | Finalize zero-bid auction; call `auctionEnd()` a second time | Emits `AuctionEnded(0x0, 0)` on first call; second call reverts `AuctionAlreadyEnded()` | `AC-SC-05` |
| **TC-SB-15** | Forfeiture | Alice reveals `1 ETH`; Carol commits `2 ETH` deposit and misses `revealEnd`; call `auctionEnd()` | `pendingReturns[beneficiary] == 3 ETH` (`1` + `2` forfeited); `unrevealedDeposits == 0` | `AC-SC-05` |
| **TC-SB-16** | Cancellation | Alice commits `2 ETH`; Owner calls `cancelAuction()`; Alice withdraws; test blocked lifecycle calls | `currentPhase() == Cancelled`; Alice pulls full `2 ETH`; `commitBid`/`revealBid`/`auctionEnd` revert `AuctionCancelledError()` | `AC-SC-06`, `AC-SC-07` |
| **TC-SB-17** | Emergency Pause | Owner calls `pause()` in `Bidding` and `Reveal`; Alice calls `withdraw()` while paused | `commitBid` & `revealBid` revert `EnforcedPause()`; `withdraw()` succeeds cleanly | `AC-SC-04`, `AC-SC-07` |
| **TC-SB-18** | Adversarial Security | `ReentrancyAttacker` attempts nested `withdraw()`; `EthRejecter` refuses ETH transfer | Reentrant call blocked (`TransferFailed`), `INV-1` solvency preserved identically | `AC-SC-04`, `AC-QA-04` |
| **TC-SB-19** | Tie-Break | Alice and Bob commit identical `2 ETH` bids; Alice reveals first, Bob reveals second | `highestBidder` remains Alice; Bob's full `2 ETH` deposit credited to `pendingReturns[Bob]` | `AC-SC-03` |

---

## 3. `EnglishAuction` Test Matrix (`10` Tests — `test/EnglishAuction.test.js`)

| Test ID | Category | Scenario & Execution Steps | Expected Assertion | Mapped ACs |
| :--- | :--- | :--- | :--- | :--- |
| **TC-EN-00** | Deployment | Deploy with `biddingDuration`, `minIncrement`, `beneficiary` | `owner`, `beneficiary`, `biddingEnd`, `minIncrement` match; `minNextBid() == 1 wei`; `currentPhase() == Bidding` | `AC-SC-09` |
| **TC-EN-00b** | FSM | Advance time to `biddingEnd` and settle | `currentPhase()` transitions `Bidding (0) -> Ended (1)` | `AC-SC-06`, `AC-SC-09` |
| **TC-EN-00c** | Deployment Guard | Deploy with `beneficiary = address(0)`, `biddingDuration = 0`, or `minIncrement = 0` | Reverts with `InvalidBeneficiary()`, `InvalidDuration()`, and `InvalidMinIncrement()` | `AC-SC-06`, `AC-SC-09` |
| **TC-EN-01** | Happy Path | Alice bids `1.0 ETH` → Bob outbids `1.5 ETH` → `auctionEnd()` → Alice & `beneficiary` `withdraw()` | `highestBidder == Bob`; Alice pulls `1.0 ETH`, `beneficiary` pulls `1.5 ETH`; contract balance `0` | `AC-SC-09`, `AC-QA-01` |
| **TC-EN-02** | Minimum Increment | Bid `0 wei` initially; bid `highestBid + minIncrement - 1 wei` after Alice's bid | Reverts with `BidTooLow(1)` and `BidTooLow(required)` | `AC-SC-09` |
| **TC-EN-03** | Pull & Adversarial | `EthRejecter` & `ReentrancyAttacker` outbid by Alice & Bob; test `withdraw()` isolation | Honest Alice withdraws mid-auction; `EthRejecter` & `ReentrancyAttacker` revert `TransferFailed` in isolation | `AC-SC-04`, `AC-SC-09`, `AC-QA-04` |
| **TC-EN-04** | Phase Deadlines | Call `auctionEnd()` before `biddingEnd`; call `bid()` and `cancelAuction()` at/after `biddingEnd` | Reverts with `TooEarly(biddingEnd)` and `TooLate(biddingEnd)` | `AC-SC-09`, `AC-QA-02` |
| **TC-EN-05** | Settlement Guard | Settle zero-bid auction; call `auctionEnd()` twice | First emits `AuctionEnded(0x0, 0)`; second reverts `AuctionAlreadyEnded()` | `AC-SC-09` |
| **TC-EN-06** | Admin Access | Non-owner calls `cancelAuction()`; owner cancels zero-bid auction | Non-owner reverts `OwnableUnauthorizedAccount`; owner emits `AuctionCancelled()` (`Phase.Cancelled`) | `AC-SC-07`, `AC-SC-09` |
| **TC-EN-07** | Active Cancel | Alice leads with `1.0 ETH`; owner calls `cancelAuction()`; Alice calls `withdraw()` | Leader reset to `0x0`, `pendingReturns[Alice] == 1.0 ETH`, Alice withdraws `1.0 ETH`; `bid`/`cancel`/`end` revert `AuctionCancelledError` | `AC-SC-07`, `AC-SC-09` |

---

## 4. Evidence Generation Commands (`AC-DEL-02`)

```bash
NO_COLOR=1 npx hardhat test > docs/evidence/test-output.txt
CI=true REPORT_GAS=true GAS_REPORT_FILE=docs/evidence/gas-report.txt npx hardhat test
NO_COLOR=1 npx hardhat coverage > docs/evidence/coverage-output.txt
```
