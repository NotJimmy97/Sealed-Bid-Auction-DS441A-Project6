// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {IAuction} from "./interfaces/IAuction.sol";

/// @title SealedBidAuction - Commit-Reveal First-Price Sealed-Bid Auction (Project 6, Team 21)
/// @author Team 21
/// @notice Bidding phase: bidders submit a cryptographic commitment along with an ETH deposit.
///         Reveal phase: bidders disclose `(value, secret)` to validate their bid.
///         Settlement: `auctionEnd()` credits proceeds to `beneficiary`; all refunds use `withdraw()`.
/// @dev Commitment = `keccak256(abi.encodePacked(uint256 value, bytes32 secret, address bidder, address auction))`.
///      Binding `bidder` and `address(this)` prevents commitment copying and cross-contract replay attacks.
///      Lifecycle phases (FSM) derive deterministically from `block.timestamp` and `ended`/`cancelled` flags.
contract SealedBidAuction is IAuction, Ownable, Pausable, ReentrancyGuard {
    // ------------------------------------------------------------------
    // Types
    // ------------------------------------------------------------------

    /// @notice Represents a single committed bid.
    /// @dev Storage packing: `commitment` (slot 0, 32B) | `deposit` uint96 (12B) + `revealed` bool (1B) (slot 1) => 2 slots instead of 3.
    struct Bid {
        bytes32 commitment;
        uint96 deposit;
        bool revealed;
    }

    /// @notice Lifecycle phases of the sealed-bid auction.
    enum Phase {
        Bidding,
        Reveal,
        Ended,
        Cancelled
    }

    // ------------------------------------------------------------------
    // Immutable configuration (embedded in bytecode, zero SLOAD cost)
    // ------------------------------------------------------------------

    /// @notice Recipient of the winning bid and any forfeited unrevealed deposits.
    address payable public immutable beneficiary;
    /// @notice Unix timestamp marking the end of the Bidding phase.
    uint256 public immutable biddingEnd;
    /// @notice Unix timestamp marking the end of the Reveal phase.
    uint256 public immutable revealEnd;

    // ------------------------------------------------------------------
    // State
    // ------------------------------------------------------------------

    /// @notice Committed bid per bidder address (at most one bid per address).
    mapping(address => Bid) public bids;
    /// @notice Address of the current highest revealed bidder.
    /// @dev `highestBidder` (20B) + `ended` (1B) + `cancelled` (1B) pack into a single 32-byte storage slot.
    address public highestBidder;
    /// @notice True once `auctionEnd()` has been executed.
    bool public ended;
    /// @notice True if the owner cancelled the auction during the Bidding phase.
    bool public cancelled;
    /// @notice Highest valid revealed bid amount in wei.
    uint256 public highestBid;
    /// @notice Aggregate ETH deposit across all unrevealed commitments (forfeited to `beneficiary` at `auctionEnd()`).
    uint256 public unrevealedDeposits;
    /// @inheritdoc IAuction
    mapping(address => uint256) public pendingReturns;

    // ------------------------------------------------------------------
    // Events (HighestBidIncreased, AuctionEnded, Withdrawal, AuctionCancelled inherited from IAuction)
    // ------------------------------------------------------------------

    /// @notice Emitted when a bidder records a sealed commitment and deposit.
    /// @param bidder Address of the committing bidder.
    /// @param commitment Keccak-256 commitment hash.
    /// @param deposit ETH deposit sent with the commitment in wei.
    event BidCommitted(address indexed bidder, bytes32 commitment, uint256 deposit);

    /// @notice Emitted when a bidder validly reveals their bid.
    /// @param bidder Address of the revealing bidder.
    /// @param value Revealed bid value in wei.
    /// @param isHighest True if this bid became the new `highestBid`.
    event BidRevealed(address indexed bidder, uint256 value, bool isHighest);

    // ------------------------------------------------------------------
    // Custom errors (cheaper deployment & runtime gas than revert strings)
    // ------------------------------------------------------------------

    error InvalidBeneficiary();
    error InvalidDuration();
    error TooEarly(uint256 deadline);
    error TooLate(uint256 deadline);
    error ZeroCommitment();
    error ZeroDeposit();
    error AlreadyCommitted();
    error NoCommitment();
    error AlreadyRevealed();
    error InvalidReveal();
    error InsufficientDeposit(uint256 deposit, uint256 value);
    error AuctionAlreadyEnded();
    error AuctionCancelledError();
    error NothingToWithdraw();
    error TransferFailed();

    // ------------------------------------------------------------------
    // Modifiers
    // ------------------------------------------------------------------

    /// @dev Reverts with `TooLate` if `block.timestamp >= deadline`.
    modifier onlyBefore(uint256 deadline) {
        if (block.timestamp >= deadline) revert TooLate(deadline);
        _;
    }

    /// @dev Reverts with `TooEarly` if `block.timestamp < deadline`.
    modifier onlyAfter(uint256 deadline) {
        if (block.timestamp < deadline) revert TooEarly(deadline);
        _;
    }

    /// @dev Reverts with `AuctionCancelledError` if the auction has been cancelled.
    modifier notCancelled() {
        if (cancelled) revert AuctionCancelledError();
        _;
    }

    // ------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------

    /// @param biddingDuration Duration of the Bidding phase in seconds (must be > 0).
    /// @param revealDuration Duration of the Reveal phase in seconds (must be > 0).
    /// @param beneficiary_ Address receiving the winning proceeds (must not be zero address).
    constructor(uint256 biddingDuration, uint256 revealDuration, address payable beneficiary_)
        Ownable(msg.sender)
    {
        if (beneficiary_ == address(0)) revert InvalidBeneficiary();
        if (biddingDuration == 0 || revealDuration == 0) revert InvalidDuration();
        beneficiary = beneficiary_;
        biddingEnd = block.timestamp + biddingDuration;
        revealEnd = biddingEnd + revealDuration;
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------

    /// @notice Returns the current lifecycle phase derived from block timestamp and state flags.
    /// @dev Returns `Phase.Ended` as soon as `block.timestamp >= revealEnd`, even before `auctionEnd()` is called.
    /// @return Current `Phase` enum value.
    function currentPhase() public view returns (Phase) {
        if (cancelled) return Phase.Cancelled;
        if (ended || block.timestamp >= revealEnd) return Phase.Ended;
        if (block.timestamp >= biddingEnd) return Phase.Reveal;
        return Phase.Bidding;
    }

    // ------------------------------------------------------------------
    // Bidding phase
    // ------------------------------------------------------------------

    /// @notice Submits a sealed bid commitment with an ETH deposit. Bidders may over-deposit (`deposit > value`) to mask bid size.
    /// @param commitment `keccak256(abi.encodePacked(value, secret, msg.sender, address(this)))`.
    function commitBid(bytes32 commitment)
        external
        payable
        whenNotPaused
        notCancelled
        onlyBefore(biddingEnd)
    {
        if (commitment == bytes32(0)) revert ZeroCommitment();
        if (msg.value == 0) revert ZeroDeposit();
        if (bids[msg.sender].commitment != bytes32(0)) revert AlreadyCommitted();
        uint96 dep = SafeCast.toUint96(msg.value);
        bids[msg.sender] = Bid({commitment: commitment, deposit: dep, revealed: false});
        unrevealedDeposits += msg.value;
        emit BidCommitted(msg.sender, commitment, msg.value);
    }

    // ------------------------------------------------------------------
    // Reveal phase
    // ------------------------------------------------------------------

    /// @notice Reveals a previously committed bid. Recomputed hash must match `commitment` and `deposit >= value`.
    /// @param value True bid amount in wei.
    /// @param secret 32-byte random salt used when constructing the commitment.
    function revealBid(uint256 value, bytes32 secret)
        external
        whenNotPaused
        notCancelled
        onlyAfter(biddingEnd)
        onlyBefore(revealEnd)
    {
        Bid storage b = bids[msg.sender];
        if (b.commitment == bytes32(0)) revert NoCommitment();
        if (b.revealed) revert AlreadyRevealed();
        if (keccak256(abi.encodePacked(value, secret, msg.sender, address(this))) != b.commitment) revert InvalidReveal();
        uint256 dep = b.deposit;
        if (dep < value) revert InsufficientDeposit(dep, value);
        b.revealed = true;
        unrevealedDeposits -= dep;
        bool isHighest = value > highestBid;
        if (isHighest) {
            if (highestBidder != address(0)) {
                pendingReturns[highestBidder] += highestBid;
            }
            highestBid = value;
            highestBidder = msg.sender;
            uint256 refund = dep - value;
            if (refund > 0) {
                pendingReturns[msg.sender] += refund;
            }
            emit HighestBidIncreased(msg.sender, value);
        } else {
            pendingReturns[msg.sender] += dep;
        }
        emit BidRevealed(msg.sender, value, isHighest);
    }

    // ------------------------------------------------------------------
    // Settlement & withdrawal
    // ------------------------------------------------------------------

    /// @inheritdoc IAuction
    /// @dev Callable by anyone after `revealEnd`. Unrevealed deposits are forfeited to `beneficiary`.
    function auctionEnd() external onlyAfter(revealEnd) notCancelled {
        if (ended) revert AuctionAlreadyEnded();
        ended = true;
        uint256 payout = highestBid + unrevealedDeposits;
        unrevealedDeposits = 0;
        if (payout > 0) {
            pendingReturns[beneficiary] += payout;
        }
        emit AuctionEnded(highestBidder, highestBid);
    }

    /// @inheritdoc IAuction
    /// @dev Remains available even while paused so user funds are never locked. Follows CEI before external ETH call.
    function withdraw() external nonReentrant {
        uint256 amount = pendingReturns[msg.sender];
        if (cancelled) {
            Bid storage b = bids[msg.sender];
            if (!b.revealed && b.deposit > 0) {
                uint256 dep = b.deposit;
                amount += dep;
                unrevealedDeposits -= dep;
                b.deposit = 0;
                b.revealed = true;
            }
        }
        if (amount == 0) revert NothingToWithdraw();
        pendingReturns[msg.sender] = 0;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Withdrawal(msg.sender, amount);
    }

    // ------------------------------------------------------------------
    // Admin controls
    // ------------------------------------------------------------------

    /// @notice Cancels the auction during the Bidding phase. Committed bidders reclaim full deposits via `withdraw()`.
    function cancelAuction() external onlyOwner notCancelled onlyBefore(biddingEnd) {
        cancelled = true;
        emit AuctionCancelled();
    }

    /// @notice Emergency circuit breaker halting `commitBid` and `revealBid`; `withdraw()` remains open.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Lifts the emergency pause.
    function unpause() external onlyOwner {
        _unpause();
    }
}
