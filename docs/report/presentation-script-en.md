# English Presentation Script (7-Minute Slide Talk + Live Demo Narration)

- **Course**: DS 441 A: Blockchain — Duy Tan University
- **Project**: Project 6 — Sealed-Bid Auction (Team 21)
- **Presenters**: **Speaker 1 — Nguyễn Nhật Tú (`29211438698`)** & **Speaker 2 — Phạm Minh Toàn (`29211460545`)**
- **Matching Slide Deck**: [`docs/report/Sealed-Bid-Auction-Presentation.pptx`](Sealed-Bid-Auction-Presentation.pptx)
- **Speaking Style**: Everyday English words, short clear sentences, easy to pronounce slowly and confidently (~125–135 words per minute).

> **Tip for smooth delivery**: Speak calmly, pause briefly after every bold cue (`[PAUSE]`), and point to the numbers or diagram on the slide as you mention them.

---

## Part 1: Slide Presentation (~7 Minutes Total)

### Slide 1 — Cover Slide (`0:00 – 0:25` · Speaker 1: Tú)
> Good morning / Good afternoon, teacher and everyone.  
> We are **Team 21**: I am **Nguyễn Nhật Tú**, and my partner is **Phạm Minh Toàn**.  
> Today we present **Project 6: Sealed-Bid Auction on Ethereum**.  
> In seven minutes, we will explain the problem, how our smart contracts work, our tests and gas savings, and then run a live demo on **Ganache** with **MetaMask**.

---

### Slide 2 — Problem & Motivation (`0:25 – 1:05` · Speaker 1: Tú)
> Let's start with the problem.  
> On Ethereum, every transaction is public before it enters a block. In an open auction, anyone can see your bid right away.  
> This causes three problems:  
> - **Front-running**: bots see your bid and pay higher gas to beat you first.  
> - **Last-second sniping**: people wait until the final second to bid.  
> - **Price leakage**: early bids show what you are willing to pay.  
>
> So our goal is simple: build a **Sealed-Bid Auction** that hides bids during bidding, uses **Pull-Payment** for safe refunds, and compares directly with an open **English Auction**.

---

### Slide 3 — How the Three-Phase Sealed-Bid Auction Works (`1:05 – 2:00` · Speaker 1: Tú)
> Our auction runs in **three clear phases**.  
>
> **Phase 1 is Bidding, or Commit.**  
> Each bidder picks a real bid price and a random 32-byte secret.  
> The web app makes a **keccak-256 hash** in the browser and sends only the hash plus an ETH deposit.  
> The deposit must be **at least** the real bid. For example, sending a **3 ETH deposit** hides a real bid of **1.5 ETH**.  
>
> **Phase 2 is Reveal.**  
> After bidding ends, bidders send their real price and secret. The contract checks the hash and deposit. The highest valid bid becomes the leader, and outbid users or extra deposits get credited right away.  
>
> **Phase 3 is Settlement and Withdraw.**  
> After reveal ends, anyone calls `auctionEnd()`. The winning bid and unrevealed deposits go to the beneficiary, and every user pulls their money safely via `withdraw()`.  
> Notice the hash also includes `msg.sender` and the contract address, so nobody can copy another user's hash.

---

### Slide 4 — Smart Contract Architecture, Events & Access Control (`2:00 – 2:45` · Speaker 1: Tú)
> Slide 4 shows our Solidity `0.8.24` design.  
> Both `SealedBidAuction` and `EnglishAuction` share one interface, `IAuction`, and use **OpenZeppelin v5** (`Ownable`, `Pausable`, `ReentrancyGuard`, `SafeCast`).  
>
> Phase changes are **automatic** using `block.timestamp`, so the auction never gets stuck waiting for an admin.  
> For **access control**, only the **Owner** can call `pause()`, `unpause()`, and `cancelAuction()`. Importantly, `cancelAuction()` only works during **Bidding**, so the owner cannot cancel after seeing revealed bids.  
> Every key state change emits an **event** — such as `BidCommitted`, `BidRevealed`, `AuctionEnded`, and `Withdrawal` — so the web app updates live.

---

### Slide 5 — Pull-Payment Pattern & Security Protections (`2:45 – 3:35` · Speaker 2: Toàn)
> Thank you, Tú. Now I will cover security and testing.  
>
> We use the **Pull-Payment** pattern instead of Push-Payment.  
> Sending ETH automatically to losers in a loop can hit the gas limit, and one bad contract that rejects ETH can freeze the whole auction.  
>
> With Pull-Payment, we only record balances in `pendingReturns` in constant $O(1)$ gas, and each user calls `withdraw()` themselves.  
> Inside `withdraw()`, we set the balance to zero **before** sending ETH and use `nonReentrant`. Even when paused, `withdraw()` stays open so funds are never locked.  
> Finally, unrevealed deposits go to the beneficiary at `auctionEnd()` to stop fake bidding.

---

### Slide 6 — Comparison: Sealed-Bid vs. Open English Auction (`3:35 – 4:20` · Speaker 2: Toàn)
> Slide 6 compares **Sealed-Bid** with an open **English Auction**.  
>
> - **Privacy**: Sealed-Bid hides bids and blocks front-running; English Auction shows every bid right away.  
> - **User Experience**: English Auction is simpler — one step, no secret to save. Sealed-Bid needs two steps: Commit and Reveal.  
> - **Gas Cost**: One bid in English Auction is cheaper, but in a bidding war gas grows with every bid. Once each user bids **3 times or more**, Sealed-Bid is **cheaper in total gas** and much more private.

---

### Slide 7 — Automated Testing & 100% Code Coverage (`4:20 – 5:05` · Speaker 2: Toàn)
> We verified both contracts with **33 automated tests** in Hardhat and Mocha — 23 for Sealed-Bid and 10 for English Auction.  
> All **33 tests pass** with **100% code coverage** across statements, branches, functions, and lines.  
>
> The course requires at least **3 failure cases**. We tested **over 20 revert cases**, including:  
> - Wrong time phase (`TooLate`, `TooEarly`),  
> - Wrong secret, wrong bid, or copied hash (`InvalidReveal`),  
> - Deposit smaller than bid (`InsufficientDeposit`),  
> - Unauthorized owner actions, and  
> - Live attack mocks (`ReentrancyAttacker` and `EthRejecter`).

---

### Slide 8 — Gas Cost Analysis & Primary Optimization (`5:05 – 5:55` · Speaker 2: Toàn)
> Slide 8 shows our measured gas costs and our main optimization: **Storage Slot Packing**.  
>
> In Solidity, each storage slot is 32 bytes. Instead of using three slots for `Bid`, we pack `uint96 deposit` (12 bytes) and `bool revealed` (1 byte) into **one single slot**.  
> During `revealBid()`, setting `revealed = true` updates an already warm slot instead of paying 22,100 gas for a new slot. That alone saves **over 21,000 gas per reveal — about 21%!**  
>
> Together with `immutable` deadlines, **Custom Errors** (cutting deploy gas by **16.39%**), and clearing `unrevealedDeposits` for a gas refund, we reduced `auctionEnd()` gas by **33.91%**.

---

### Slide 9 — Web3 Frontend DApp & Live Demo Flow (`5:55 – 6:35` · Speaker 1: Tú)
> Slide 9 shows our Web3 frontend built with HTML, JavaScript, and **Ethers.js v6**, connected to **MetaMask** and local **Ganache** on Chain ID `1337` with 2-second blocks.  
>
> It has **two tabs** — **Sealed-Bid** and **Open English Auction** — plus an **English / Vietnamese** toggle.  
> It creates the 32-byte secret in the browser, backs it up to `localStorage` and `.json`, shows clear error messages, and displays a live event log.

---

### Slide 10 — Deliverables, Team Contributions & Transition (`6:35 – 7:00` · Speaker 1: Tú)
> To finish our slides: we delivered all four items — our GitHub repo with README, 33 passing tests at 100% coverage, our 5-page LaTeX/PDF report, and this live DApp.  
> Both team members shared the work equally, **50% each**.  
> Thank you for listening! Now let's switch to the browser for our **live demo on Ganache and MetaMask**.

---

## Part 2: Easy-to-Speak Live Demo Narration (On Ganache + MetaMask)

Use these short, clear spoken lines while clicking through **http://127.0.0.1:5173** during your live demonstration:

### 1. Connecting MetaMask & Checking the Board
> "Here is our live Web3 app running on local Ganache with 2-second blocks. Notice the language toggle at the top right — it is set to **English**, and we can switch to Vietnamese anytime.  
> First, I click **Connect MetaMask**. MetaMask connects to **Ganache Local, Chain ID 1337**. You can see the active wallet address, ETH balance, and the live countdown timer for Phase 1: **Bidding**."

### 2. Phase 1 — Submitting Sealed Bids (`Commit`)
> "Now let's place sealed bids from different MetaMask accounts.  
> - With **Bidder A**, I enter a true bid of **1.0 ETH** and a deposit of **1.0 ETH**. I click **Generate** to create a random 32-byte secret. You can see the commitment hash preview updates right away. Now I click **Submit Commit** and confirm in MetaMask.  
> - Next, I switch to **Bidder B** in MetaMask. Bidder B enters a true bid of **1.5 ETH**, but sends a **3.0 ETH deposit** to hide their real price. I click **Generate**, click **Export Secret** to save a JSON backup, and click **Submit Commit**.  
> - Look at the **On-Chain Event Ledger** at the bottom: we see `BidCommitted` events with only opaque hashes — the **Highest Revealed Bid** is still **0.0 ETH**, so nobody knows who bid higher."

### 3. Quick Contrast on the Open English Auction Tab
> "While the Bidding timer finishes, let's click the **Open English Auction** tab to compare.  
> Here, Bidder A places an open bid of **1.0 ETH**, and Bidder B outbids with **1.5 ETH**. Notice that everyone sees **1.5 ETH** right away on the screen — there is zero privacy. Bidder A can immediately click **Withdraw Outbid Refund** to pull their **1.0 ETH** back."

### 4. Phase 2 — Revealing Bids & Showing Failure Revert (`Reveal`)
> "Now let's switch back to **Sealed-Bid Auction**. The phase has automatically moved to **Phase 2: Reveal**!  
> - As **Bidder A**, I click **Auto-Fill Saved Secret** and click **Reveal Bid**. After MetaMask confirms, **Highest Revealed Bid** updates to **1.0 ETH**.  
> - Next, let's show what happens if a bidder tries to cheat. If I change the bid value to **2.5 ETH** (which does not match the committed hash) and click **Reveal Bid**, the smart contract rejects it immediately and our app shows a red error message: **Hash mismatch!** (`InvalidReveal`).  
> - Now, as **Bidder B**, I click **Auto-Fill Saved Secret** for the honest **1.5 ETH** bid and click **Reveal Bid**. Bidder B becomes the new leader at **1.5 ETH**, Bidder A gets **1.0 ETH** credited to `pendingReturns`, and Bidder B immediately gets **1.5 ETH** of extra deposit credited back."

### 5. Phase 3 — Settlement, Winner Banner & Pull-Payment Withdrawals (`Ended`)
> "Now the Reveal timer has finished, and the auction moves to **Phase 3: Settlement (Ended)**.  
> Look at the **Auction Result Banner** at the top — it clearly shows the winning bidder and winning bid of **1.5 ETH**, and the **Finalize Auction** button is unlocked.  
> I click **Finalize Auction** (`auctionEnd()`). The event ledger records `AuctionEnded`.  
> Finally, let's demonstrate **Pull-Payment**:  
> - **Bidder A** (the loser) clicks **Withdraw Funds** and receives **1.0 ETH** back in MetaMask.  
> - **Bidder B** (the winner) clicks **Withdraw Funds** and receives **1.5 ETH** of extra deposit back.  
> - **Account #0 (the Beneficiary / Owner)** switches in MetaMask, sees the winning payout in `pendingReturns`, and clicks **Withdraw Funds**.  
> Every single wei is accounted for, and the contract balance is now zero. That completes our live demo — we are ready for your questions!"
