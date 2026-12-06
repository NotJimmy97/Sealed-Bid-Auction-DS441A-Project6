# Frontend — Sealed-Bid & English Auction Web3 DApp

Zero-build vanilla HTML5, CSS3, and ES Modules frontend powered by `ethers` v6 (`6.13.4` via ESM CDN) and authentic **EIP-1193 MetaMask** wallet connectivity against a local **Ganache** blockchain (`http://127.0.0.1:8545`, Chain ID `1337`).

---

## Key Capabilities

1. **Authentic EIP-1193 MetaMask Integration**:
   - All state-changing transactions (`commitBid`, `revealBid`, `bid`, `withdraw`, `auctionEnd`, `pause`, `unpause`, `cancelAuction`) are signed exclusively through `ethers.BrowserProvider(window.ethereum)`.
   - Automatically prompts `wallet_switchEthereumChain` / `wallet_addEthereumChain` for **Ganache Local (`0x539` / `1337`)**.
   - Reactively updates active account, wallet ETH balance, personal commitment status, saved secret availability, `pendingReturns`, and `onlyOwner` governance permissions on MetaMask `accountsChanged` and `chainChanged`.
   - Falls back cleanly to a **Read-Only** public dashboard via `JsonRpcProvider("http://127.0.0.1:8545")` before wallet authorization so visitors can monitor live auction metrics and event logs immediately.
2. **Dual-Protocol Interactive Views**:
   - **Tab 1 — Sealed-Bid Auction (`SealedBidAuction`)**: 3-step lifecycle stepper (`Bidding → Reveal → Ended`), live countdown synchronized to on-chain `block.timestamp`, off-chain cryptographic commitment calculator (`keccak256(abi.encodePacked(value, secret, bidder, auction))`), automatic `localStorage` secret persistence + `.json` backup export/import, Reveal submission, Pull-Payment `withdraw()` & `auctionEnd()`, and `onlyOwner` emergency governance (`pause`, `unpause`, `cancelAuction`).
   - **Tab 2 — Open English Auction (`EnglishAuction`)**: Interactive baseline comparison demonstrating public `msg.value` bidding, `minIncrement` / `minNextBid` progression, outbid Pull-Payment refunds, `auctionEnd()`, and `onlyOwner` `cancelAuction()`.
3. **Instantaneous Bilingual Switcher (`EN | VI`)**:
   - Defaults to **English (`EN`)** for live academic presentation and persists user preference under `localStorage["sba:lang"]`.
   - Translates 100% of static labels, placeholders, ARIA attributes, dynamic statuses, countdown strings, decoded Solidity `0.8.24` / OpenZeppelin `5.x` custom errors, and historical/live on-chain event log records with zero page reload.

---

## Running Locally

```bash
# Terminal 1: Start Ganache (Chain ID 1337, 2-second block mining)
npm run node

# Terminal 2: Deploy SealedBidAuction + EnglishAuction and generate frontend/src/contracts.json
npm run deploy:ganache

# Terminal 3: Serve the frontend at http://127.0.0.1:5173
npm run frontend
```

> Do not open `index.html` directly via `file://` — ES Modules and `fetch("src/contracts.json")` require an HTTP server.

---

## Directory Structure

| File | Responsibility |
| :--- | :--- |
| `index.html` | Semantic HTML5 layout with ARIA tabs, lifecycle stepper, bilingual `data-i18n*` hooks, and responsive cards |
| `src/app.js` | EIP-1193 MetaMask connection, read-only Ganache fallback, off-chain commitment hashing, secret backup/import, custom error decoding, and deduplicated event synchronization (`syncPastEventsForContract` + post-tx refresh) |
| `src/i18n.js` | Complete English (`en`) and Vietnamese (`vi`) dictionary and localized formatters for phases, durations, custom errors, and on-chain events |
| `src/styles.css` | Editorial Vault & Ledger design system (`Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono`), responsive across `375px`, `768px`, and `1440px` (`font-size: 16px` inputs, zero horizontal overflow) |
| `src/contracts.json` | Auto-generated deployment artifact containing Chain ID, deployed addresses, config, and ABIs (written by `scripts/deploy.js`) |

---

## Operational Notes

- **Secret Backup Discipline**: Before broadcasting `commitBid`, the DApp writes `{ value, deposit, secret, commitment, auction, account }` to `localStorage` under `sba:<auction_address>:<wallet_address>`. Use **Export Secret (.json)** (`#btn-download-secret`) and **Import Secret (.json)** (`#btn-import-secret`) to back up or restore secrets across browsers.
- **Ganache Restarts & MetaMask Nonces**: Restarting `npm run node` resets chain state to block `0`. Re-run `npm run deploy:ganache` and, if MetaMask caches stale account nonces, reset them via *MetaMask → Settings → Advanced → Clear activity tab data*.
