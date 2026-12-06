# 04 · Contract Architecture & Workflow Diagrams (Mermaid v11)

Unified UML and workflow diagrams supporting the system specification and the 4–6 page Technical Report ([`report/technical-report.md`](report/technical-report.md)).

---

## 1. Smart Contract Class Diagram

```mermaid
classDiagram
    direction TB

    class IAuction {
        <<interface>>
        +withdraw() external
        +auctionEnd() external
        +pendingReturns(address account) uint256
        +HighestBidIncreased(address bidder, uint256 amount)*
        +AuctionEnded(address winner, uint256 amount)*
        +Withdrawal(address account, uint256 amount)*
        +AuctionCancelled()*
    }

    class Ownable {
        <<OpenZeppelin v5>>
        -address _owner
        +owner() address
        +transferOwnership(address newOwner)
    }

    class Pausable {
        <<OpenZeppelin v5>>
        -bool _paused
        +paused() bool
    }

    class ReentrancyGuard {
        <<OpenZeppelin v5 ERC-7201>>
        #nonReentrant()
    }

    class SealedBidAuction {
        +address payable beneficiary
        +uint256 biddingEnd
        +uint256 revealEnd
        +mapping~address, Bid~ bids
        +address highestBidder
        +bool ended
        +bool cancelled
        +uint256 highestBid
        +uint256 unrevealedDeposits
        +mapping~address, uint256~ pendingReturns
        +currentPhase() Phase
        +commitBid(bytes32 commitment) payable
        +revealBid(uint256 value, bytes32 secret)
        +auctionEnd()
        +withdraw()
        +cancelAuction()
        +pause()
        +unpause()
    }

    class Bid {
        <<struct 2 slots>>
        +bytes32 commitment
        +uint96 deposit
        +bool revealed
    }

    class EnglishAuction {
        +address payable beneficiary
        +uint256 biddingEnd
        +uint256 minIncrement
        +address highestBidder
        +bool ended
        +bool cancelled
        +uint256 highestBid
        +mapping~address, uint256~ pendingReturns
        +currentPhase() Phase
        +minNextBid() uint256
        +bid() payable
        +cancelAuction()
        +withdraw()
        +auctionEnd()
    }

    IAuction <|.. SealedBidAuction
    IAuction <|.. EnglishAuction
    Ownable <|-- SealedBidAuction
    Pausable <|-- SealedBidAuction
    ReentrancyGuard <|-- SealedBidAuction
    Ownable <|-- EnglishAuction
    ReentrancyGuard <|-- EnglishAuction
    SealedBidAuction *-- Bid : "bids[address]"
```

---

## 2. Finite State Machine — `SealedBidAuction`

Contract phases are derived deterministically via `currentPhase()` from `block.timestamp` and the packed boolean flags `ended` and `cancelled`:

```mermaid
stateDiagram-v2
    [*] --> Bidding : "constructor(biddingDuration, revealDuration, beneficiary)"

    state Bidding {
        [*] --> AcceptingCommits
        AcceptingCommits --> AcceptingCommits : "commitBid(commitment) [msg.value > 0]"
    }

    Bidding --> Cancelled : "cancelAuction() [onlyOwner, t < biddingEnd]"
    Bidding --> Reveal : "block.timestamp >= biddingEnd"

    state Reveal {
        [*] --> AcceptingReveals
        AcceptingReveals --> AcceptingReveals : "revealBid(value, secret) [hash match & deposit >= value]"
    }

    Reveal --> Ended : "block.timestamp >= revealEnd"

    state Ended {
        [*] --> AwaitingSettlement
        AwaitingSettlement --> Settled : "auctionEnd() [pendingReturns[beneficiary] += highestBid + unrevealedDeposits]"
    }

    Cancelled --> [*] : "withdraw() refunds 100% of deposit"
    Ended --> [*] : "withdraw() settles refunds & payout"

    note right of Bidding
        Emergency Pause (pause()):
        - Blocks commitBid() and revealBid() (EnforcedPause)
        - Keeps withdraw() open so user funds are never frozen
    end note
```

---

## 3. Sequence Diagram — Commit-Reveal-Withdraw Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor A as Bidder A (1.0 ETH)
    actor B as Bidder B (1.5 ETH bid, 3.0 ETH deposit)
    actor C as Bidder C (2.0 ETH, fails to reveal)
    participant FE as Web3 DApp (ethers v6)
    participant SC as SealedBidAuction
    actor Ben as Beneficiary

    Note over A,SC: Phase 1: Bidding (block.timestamp < biddingEnd)
    A->>FE: Enter value=1.0, deposit=1.0, generate secret_A
    FE->>FE: C_A = keccak256(1.0, secret_A, A, SC)
    A->>SC: commitBid(C_A) {value: 1.0 ETH}
    SC-->>FE: emit BidCommitted(A, C_A, 1.0 ETH)

    B->>FE: Enter value=1.5, deposit=3.0 (masks bid), generate secret_B
    FE->>FE: C_B = keccak256(1.5, secret_B, B, SC)
    B->>SC: commitBid(C_B) {value: 3.0 ETH}
    SC-->>FE: emit BidCommitted(B, C_B, 3.0 ETH)

    C->>SC: commitBid(C_C) {value: 2.0 ETH}
    SC-->>FE: emit BidCommitted(C, C_C, 2.0 ETH)

    Note over A,SC: Phase 2: Reveal (biddingEnd <= block.timestamp < revealEnd)
    A->>SC: revealBid(1.0 ETH, secret_A)
    SC-->>FE: highestBidder=A, highestBid=1.0 ETH, emit HighestBidIncreased

    B->>SC: revealBid(1.5 ETH, secret_B)
    SC-->>FE: pendingReturns[A]+=1.0, pendingReturns[B]+=1.5 (excess), highestBidder=B, highestBid=1.5

    Note over C,SC: Bidder C misses revealEnd deadline (unrevealedDeposits = 2.0 ETH)

    Note over A,Ben: Phase 3: Ended & Pull-Payment Settlement (block.timestamp >= revealEnd)
    A->>SC: withdraw()
    SC-->>A: Transfer 1.0 ETH (emit Withdrawal)

    B->>SC: withdraw()
    SC-->>B: Transfer 1.5 ETH excess deposit (emit Withdrawal)

    Ben->>SC: auctionEnd()
    SC-->>FE: pendingReturns[Ben] += 1.5 (winning bid) + 2.0 (forfeited C) = 3.5 ETH
    Ben->>SC: withdraw()
    SC-->>Ben: Transfer 3.5 ETH (emit Withdrawal)
```

---

## 4. Sequence Diagram — `EnglishAuction` Baseline Comparison

```mermaid
sequenceDiagram
    autonumber
    actor A as Bidder A
    actor B as Bidder B
    participant EA as EnglishAuction
    actor Ben as Beneficiary

    Note over A,EA: Bidding Phase (block.timestamp < biddingEnd)
    A->>EA: bid() {value: 1.0 ETH}
    EA-->>A: highestBidder=A, highestBid=1.0 ETH (public on-chain)

    B->>EA: bid() {value: 1.5 ETH >= 1.0 + minIncrement}
    EA-->>B: pendingReturns[A] += 1.0 ETH, highestBidder=B, highestBid=1.5 ETH

    A->>EA: withdraw()
    EA-->>A: Refund 1.0 ETH via Pull-Payment

    Note over A,Ben: Ended Phase (block.timestamp >= biddingEnd)
    Ben->>EA: auctionEnd()
    EA-->>Ben: pendingReturns[Ben] += 1.5 ETH (emit AuctionEnded)
    Ben->>EA: withdraw()
    EA-->>Ben: Transfer 1.5 ETH
```

---

## 5. Control-Flow Flowchart — `revealBid(value, secret)`

```mermaid
flowchart TD
    Start(["revealBid(value, secret)"]) --> G1{"!paused & !cancelled & biddingEnd <= t < revealEnd?"}
    G1 -- "No" --> RevPhase["Revert EnforcedPause / AuctionCancelledError / TooEarly / TooLate"]
    G1 -- "Yes" --> G2{"bids[sender].commitment != 0?"}
    G2 -- "No" --> RevNo["Revert NoCommitment()"]
    G2 -- "Yes" --> G3{"!bids[sender].revealed?"}
    G3 -- "No" --> RevDup["Revert AlreadyRevealed()"]
    G3 -- "Yes" --> G4{"keccak256(value, secret, sender, this) == commitment?"}
    G4 -- "No" --> RevHash["Revert InvalidReveal()"]
    G4 -- "Yes" --> G5{"deposit >= value?"}
    G5 -- "No" --> RevDep["Revert InsufficientDeposit(deposit, value)"]
    G5 -- "Yes" --> Mark["bids[sender].revealed = true; unrevealedDeposits -= deposit"]
    Mark --> G6{"value > highestBid?"}
    G6 -- "Yes (New Leader)" --> UpdHigh["Credit old highestBid to old leader; set highestBidder = sender, highestBid = value; credit (deposit - value) to sender; emit HighestBidIncreased + BidRevealed(true)"]
    G6 -- "No (Loser / Tie)" --> RefundAll["pendingReturns[sender] += deposit; emit BidRevealed(false)"]
    UpdHigh --> End(["Transaction Confirmed"])
    RefundAll --> End
```
