---
title: Sealed-Bid Auction Production Refactoring & English Documentation Plan
status: completed
priority: P1
effort: high
branch: main
tags: [solidity, hardhat, gas-optimization, metamask, i18n, technical-report]
updated: 2026-12-07
---

# Project 6: Sealed-Bid Auction — Production Engineering & English Documentation Plan (Team 21)

## Completed Workstreams

- [x] **Workstream 1: Smart Contracts, Hardhat Scripts & English Test Suite (`contracts/`, `scripts/`, `test/`)**
  - [x] Added constructor validation (`InvalidBeneficiary`, `InvalidDuration`, `InvalidMinIncrement`) across `SealedBidAuction.sol` and `EnglishAuction.sol`.
  - [x] Added `currentPhase()`, `notCancelled`, and `onlyOwner` `cancelAuction()` to `EnglishAuction.sol` with 1-slot state packing (`highestBidder` + `ended` + `cancelled`).
  - [x] Removed CLI demo-mode artifacts (`scripts/demo-scenario.js`, `docs/evidence/demo-output.txt`) and configured Ganache with `--miner.blockTime 2` for organic real-time block progression.
  - [x] Translated all NatSpec comments and Mocha/Chai test suites into English (`33 passing`, `100%` Statements / Branches / Functions / Lines) and regenerated `docs/evidence/*.txt`.

- [x] **Workstream 2: Authentic EIP-1193 MetaMask Frontend & `EN | VI` Localization (`frontend/`)**
  - [x] Removed all demo-mode cheats (`#role-selector`, `useLocalRpc` signer impersonation, and UI `evm_increaseTime` time-travel buttons).
  - [x] Implemented pure `ethers.BrowserProvider(window.ethereum)` MetaMask signing with read-only public Ganache fallback when disconnected.
  - [x] Added dual interactive protocol tabs (`Sealed-Bid Auction` & `Open English Auction`), `.json` secret backup/import, and instantaneous **`EN | VI` bilingual switching** defaulting to English (`EN`).

- [x] **Workstream 3: Consolidated English Documentation & 4–6 Page Technical Report (`README.md`, `docs/`)**
  - [x] Rewrote root `README.md`, `frontend/README.md`, `docs/01-requirements.md` .. `docs/09-demo-script.md`, `docs/report/report-outline.md`, and `docs/report/technical-report.md` completely in academic English with verified metrics.
