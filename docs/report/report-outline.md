# Technical Report Outline & Deliverable Checklist (4–6 Pages · `AC-DEL-03`)

> **Complete Consolidated Report**: [**`docs/report/technical-report.md`**](technical-report.md)

Structural blueprint and page-budget specification for Team 21's final academic report (**Project 6 — Sealed-Bid Auction**), calibrated to render cleanly within **4 to 6 A4 pages** (11pt body font, single-spaced tables and compact diagrams).

---

## Page Budget Allocation (Target: ~5.0–5.5 Pages A4)

| Section | Report Heading ([`technical-report.md`](technical-report.md)) | Target Length | Source Specification Docs | Included Figures & Tables |
| :---: | :--- | ---: | :--- | :--- |
| **1** | **Introduction & Motivation** | `0.6 pages` | [`01-requirements.md`](../01-requirements.md) | System scope & adversarial mempool motivation |
| **2** | **Protocol Design & Comparison with Open English Auction** | `1.3 pages` | [`02-architecture.md`](../02-architecture.md)<br>[`03-contract-spec.md`](../03-contract-spec.md) | • Domain-separated commitment equation<br>• Multi-dimensional comparison table (`SealedBidAuction` vs. `EnglishAuction`)<br>• Key design decisions (forfeiture, Pull-Payment, timestamp FSM) |
| **3** | **Smart Contract Architecture & Diagrams** | `1.1 pages` | [`03-contract-spec.md`](../03-contract-spec.md)<br>[`04-diagrams.md`](../04-diagrams.md) | • Storage slot layout (`Bid` 2-slot packing)<br>• UML Class Diagram & FSM State Diagram<br>• Commit-Reveal-Withdraw Sequence Diagram |
| **4** | **Security Analysis** | `1.0 pages` | [`05-security.md`](../05-security.md) | • Threat Matrix (`T-01..T-10`) & formal solvency invariants (`INV-1..7`)<br>• Reentrancy, Front-Running/MEV, Commit-Copy, Push-DoS & Owner bounds |
| **5** | **Gas Cost Measurement & Optimization Analysis** | `0.9 pages` | [`06-gas-optimization.md`](../06-gas-optimization.md) | • Empirical `hardhat-gas-reporter` function table<br>• Break-even model ($k^* \approx 2.83$) vs. `EnglishAuction`<br>• Controlled ablation table across 4 EVM optimizations |
| **6** | **Automated Testing, Web3 DApp & Conclusion** | `0.6 pages` | [`07-test-plan.md`](../07-test-plan.md)<br>[`08-frontend-spec.md`](../08-frontend-spec.md) | • Summary of 33 automated tests (`100%` coverage across all metrics)<br>• EIP-1193 MetaMask DApp & `EN | VI` localization summary |

---

## Final Deliverable Verification Checklist

- [x] **Team Metadata Included**: Team 21 — Nguyễn Nhật Tú (`29211438698`) & Phạm Minh Toàn (`29211460545`).
- [x] **100% English Documentation**: Report, modular docs (`01..09`), `README.md`, Solidity NatSpec, and Mocha test suite written in English.
- [x] **Exact Empirical Synchronization**: All gas figures match [`docs/evidence/gas-report.txt`](../evidence/gas-report.txt) (`SealedBidAuction` deploy `1,061,082`, `commitBid` avg `88,847`, `revealBid` avg `82,159`, `withdraw` avg `35,937`, `auctionEnd` avg `52,445`; `EnglishAuction` deploy `693,840`, `bid` avg `61,577`).
- [x] **Verified Test & Coverage Evidence**: `33 passing (0 failing)` in [`docs/evidence/test-output.txt`](../evidence/test-output.txt) covering `20+` distinct custom error reverts, with `100%` Statements/Branches/Functions/Lines in [`docs/evidence/coverage-output.txt`](../evidence/coverage-output.txt).
- [x] **Authentic Product Architecture**: Pure EIP-1193 MetaMask Web3 DApp connected to Ganache (`--miner.blockTime 2`) with dual-protocol tabs and `EN | VI` toggle (zero simulated wallet dropdowns or UI time-travel cheats).
