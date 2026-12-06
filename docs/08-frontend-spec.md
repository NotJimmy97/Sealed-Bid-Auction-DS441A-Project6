# 08 · Web3 Frontend Specification

Technical specification for the production Web3 DApp in [`frontend/`](../frontend/index.html), implementing all required user workflows (`AC-FE-01..06`), side-by-side protocol comparison (`SealedBidAuction` vs. `EnglishAuction`), and instantaneous bilingual localization (`EN | VI`).

---

## 1. Technology Stack & Provider Architecture

- **Core Stack**: Zero-build semantic HTML5, CSS3 custom properties, and native JavaScript ES Modules (`type="module"`), served via `http-server` (`npm run frontend`).
- **Web3 SDK**: `ethers` v6 (`6.13.4`) imported via ESM CDN (`https://cdn.jsdelivr.net/npm/ethers@6.13.4/dist/ethers.min.js`).
- **Authentic EIP-1193 Wallet Architecture**:
  1. **Authenticated Signing (`window.ethereum` / MetaMask)**: Every state-mutating transaction (`commitBid`, `revealBid`, `bid`, `withdraw`, `auctionEnd`, `pause`, `unpause`, `cancelAuction`) is signed strictly through `ethers.BrowserProvider(window.ethereum)`. On connection, `ensureGanacheNetwork()` checks `eth_chainId` and automatically invokes `wallet_switchEthereumChain` / `wallet_addEthereumChain` for **Ganache Local (`0x539` / `1337`, `http://127.0.0.1:8545`)**.
  2. **Silent Read-Only Public Dashboard**: Prior to MetaMask connection (or when viewing from a browser without an unlocked wallet), `probeLocalGanacheRpc()` connects a read-only `ethers.JsonRpcProvider("http://127.0.0.1:8545")` so live phase state, block-clock countdowns, highest bids, contract addresses, and historical/live on-chain events display immediately without prompting intrusive popups.
  3. **Reactive Account & Chain Synchronization**: Subscribes to `window.ethereum.on("accountsChanged")` and `window.ethereum.on("chainChanged")`, smoothly re-evaluating wallet balances, on-chain role badges (`Owner · Auctioneer`, `Beneficiary`, `Bidder`), personal commitment records, saved browser secrets, `pendingReturns`, and `onlyOwner` governance button permissions without reloading the page.
- **Visual Design System (Editorial Vault & Ledger)**:
  - Warm monochrome parchment surfaces (`#f5f2eb`, `#fffdf9`) paired with forest-ink accents (`#2f5e41`) and crisp `1px` borders (`#dfd9cd`).
  - Typography: `Fraunces` display headings, `Plus Jakarta Sans` UI copy (`16px` form inputs preventing mobile viewport auto-zoom), and `JetBrains Mono` (`tabular-nums`) for hashes, addresses, ETH amounts, and countdown timers.
  - Responsive layout verified across `375px`, `768px`, and `1440px` viewports (`scrollWidth <= innerWidth`, zero element overlap).

---

## 2. Feature-to-DOM Traceability Matrix

| Requirement | Capability | Key DOM Element IDs (`frontend/index.html`) | Handler Logic (`frontend/src/app.js`) |
| :--- | :--- | :--- | :--- |
| **AC-FE-01** | MetaMask EIP-1193 connection, Ganache network enforcement, role & balance display | `#btn-connect`, `#btn-switch-network`, `#network-status`, `#role-badge`, `#wallet-address`, `#wallet-balance`, `#connection-banner` | `connectMetaMask()`, `ensureGanacheNetwork()`, `syncWalletAndProviders()`, `renderWalletBar()` |
| **AC-FE-02** | Protocol tabs, 3-step lifecycle stepper, live countdown & status metrics | `#tab-sealed`, `#tab-english`, `#sealed-stepper`, `#phase-label`, `#countdown`, `#highest-bid`, `#highest-bidder`, `#unrevealed-deposits`, `#my-bid-status` | `switchTab()`, `refreshAll()`, `renderSealedView()`, `renderEnglishView()`, `renderClockDisplays()` |
| **AC-FE-03** | CSPRNG 32-byte secret generator, live off-chain commitment hash, `commitBid`, `.json` export | `#commit-value`, `#commit-deposit`, `#commit-secret`, `#btn-generate-secret`, `#commit-hash`, `#btn-commit`, `#btn-download-secret` | `computeCommitment()`, `saveSecretRecord()`, `contract.commitBid(hash, { value: deposit })` |
| **AC-FE-04** | Reveal submission with one-click saved secret auto-fill & `.json` backup import | `#reveal-value`, `#reveal-secret`, `#saved-secret-hint`, `#btn-load-secret`, `#btn-import-secret`, `#import-secret-file`, `#btn-reveal` | `loadSecretRecord()`, JSON file reader, `contract.revealBid(valueWei, secret)` |
| **AC-FE-05** | Pull-payment `pendingReturns`, `withdraw()`, `auctionEnd()`, and `onlyOwner` governance | `#pending-returns`, `#btn-withdraw`, `#btn-auction-end`, `#governance-section`, `#btn-pause`, `#btn-unpause`, `#btn-cancel` | `contract.withdraw()`, `contract.auctionEnd()`, `pause()`, `unpause()`, `cancelAuction()` |
| **Comparison** | Interactive Open English Auction baseline (`bid`, `minNextBid` helper, `withdraw`, `auctionEnd`, `cancelAuction`) | `#english-bid-amount`, `#btn-english-min-fill`, `#btn-english-bid`, `#english-pending-returns`, `#btn-english-withdraw`, `#btn-english-end`, `#btn-english-cancel` | `renderEnglishView()`, `contract.bid({ value })`, `withdraw()`, `auctionEnd()`, `cancelAuction()` |
| **AC-FE-06 & i18n** | Deduplicated real-time on-chain event ledger + **`EN | VI` language switcher** (default `EN`) | `#btn-lang-en`, `#btn-lang-vi`, `#event-log`, `#event-count`, `#toast` | `setLanguage()`, `syncPastEventsForContract()`, `refreshAll()`, `renderEventLog()` |

---

## 3. Off-Chain Commitment Formula & Secret Persistence

The client computes commitments using the exact packed preimage verified by `SealedBidAuction.revealBid`:

```javascript
const hash = ethers.solidityPackedKeccak256(
  ["uint256", "bytes32", "address", "address"],
  [valueWei, secretBytes32, state.account, sealedAuctionAddress]
);
```

- **Pre-Broadcast Backup Guarantee**: Immediately *before* invoking `contract.commitBid(...)`, `saveSecretRecord()` persists `{ version, value, deposit, secret, commitment, auction, account, savedAt }` into `localStorage` under the deterministic key `sba:<auction_address>:<wallet_address>`.
- **Portable JSON Export & Restore**: Users can export the backup as `sealed-bid-secret-<addr>.json` (`#btn-download-secret`) and import it on any browser (`#btn-import-secret`) during the Reveal phase.

---

## 4. Bilingual Engine (`EN | VI`), Custom Error Decoding & XSS Safety

- **Zero-Reload Localization (`frontend/src/i18n.js`)**: Defaults to `"en"` and stores preference in `localStorage["sba:lang"]`. Toggling `EN` or `VI` updates `<html lang>`, `document.title`, all `data-i18n*` attributes, cached contract state views, and re-formats every stored event record in `state.events` in `0 ms`.
- **ABI Custom Error Decoding**: `decodeError(err)` extracts 4-byte custom error revert data across MetaMask/Ethers nested error payloads and parses all Solidity `0.8.24` and OpenZeppelin `5.x` errors (`InvalidReveal`, `TooEarly`, `TooLate`, `InsufficientDeposit`, `BidTooLow`, `NothingToWithdraw`, `OwnableUnauthorizedAccount`, `EnforcedPause`, etc.) into human-readable English and Vietnamese explanations.
- **Strict DOM XSS Prevention**: Every dynamic address, hash, event parameter, and error string is injected strictly via `.textContent` and `document.createElement` (`renderEventLog()` never concatenates untrusted strings into `innerHTML`).
