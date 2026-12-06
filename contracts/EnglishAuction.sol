// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IAuction} from "./interfaces/IAuction.sol";

/// @title EnglishAuction - Open Ascending-Bid Auction Baseline (Project 6, Team 21)
/// @author Team 21
/// @notice All bids are public ETH transfers; each new bid must be at least `highestBid + minIncrement` (or `1 wei` initially).
///         Outbid participants and the beneficiary withdraw funds safely via `withdraw()` (Pull-Payment).
contract EnglishAuction is IAuction, Ownable, ReentrancyGuard {
    /// @notice Lifecycle phases of the English auction.
    enum Phase {
        Bidding,
        Ended,
        Cancelled
    }

    /// @notice Recipient of the winning bid proceeds.
    address payable public immutable beneficiary;
    /// @notice Unix timestamp marking the end of the Bidding phase.
    uint256 public immutable biddingEnd;
    /// @notice Minimum bid increment above `highestBid` in wei.
    uint256 public immutable minIncrement;

    /// @notice Address of the current highest bidder.
    /// @dev `highestBidder` (20B) + `ended` (1B) + `cancelled` (1B) pack into a single 32-byte storage slot.
    address public highestBidder;
    /// @notice True once `auctionEnd()` has been executed.
    bool public ended;
    /// @notice True if the owner cancelled the auction during the Bidding phase.
    bool public cancelled;
    /// @notice Current highest bid in wei.
    uint256 public highestBid;
    /// @inheritdoc IAuction
    mapping(address => uint256) public pendingReturns;

    error InvalidBeneficiary();
    error InvalidDuration();
    error InvalidMinIncrement();
    error TooEarly(uint256 deadline);
    error TooLate(uint256 deadline);
    error BidTooLow(uint256 required);
    error AuctionAlreadyEnded();
    error AuctionCancelledError();
    error NothingToWithdraw();
    error TransferFailed();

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

    /// @param biddingDuration Duration of the Bidding phase in seconds (must be > 0).
    /// @param minIncrement_ Minimum bid increment in wei (must be > 0).
    /// @param beneficiary_ Address receiving the winning proceeds (must not be zero address).
    constructor(uint256 biddingDuration, uint256 minIncrement_, address payable beneficiary_)
        Ownable(msg.sender)
    {
        if (beneficiary_ == address(0)) revert InvalidBeneficiary();
        if (biddingDuration == 0) revert InvalidDuration();
        if (minIncrement_ == 0) revert InvalidMinIncrement();
        beneficiary = beneficiary_;
        biddingEnd = block.timestamp + biddingDuration;
        minIncrement = minIncrement_;
    }

    /// @notice Returns the current lifecycle phase derived from block timestamp and state flags.
    /// @return Current `Phase` enum value.
    function currentPhase() public view returns (Phase) {
        if (cancelled) return Phase.Cancelled;
        if (ended || block.timestamp >= biddingEnd) return Phase.Ended;
        return Phase.Bidding;
    }

    /// @notice Returns the minimum `msg.value` required for the next valid bid.
    /// @return Minimum next bid in wei (`1` when no bid exists yet, otherwise `highestBid + minIncrement`).
    function minNextBid() public view returns (uint256) {
        return highestBid == 0 ? 1 : highestBid + minIncrement;
    }

    /// @notice Places a public ascending bid backed by `msg.value`.
    function bid() external payable notCancelled onlyBefore(biddingEnd) {
        uint256 required = minNextBid();
        if (msg.value < required) revert BidTooLow(required);
        if (highestBidder != address(0)) {
            pendingReturns[highestBidder] += highestBid;
        }
        highestBidder = msg.sender;
        highestBid = msg.value;
        emit HighestBidIncreased(msg.sender, msg.value);
    }

    /// @inheritdoc IAuction
    function withdraw() external nonReentrant {
        uint256 amount = pendingReturns[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        pendingReturns[msg.sender] = 0;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Withdrawal(msg.sender, amount);
    }

    /// @inheritdoc IAuction
    function auctionEnd() external notCancelled onlyAfter(biddingEnd) {
        if (ended) revert AuctionAlreadyEnded();
        ended = true;
        if (highestBid > 0) {
            pendingReturns[beneficiary] += highestBid;
        }
        emit AuctionEnded(highestBidder, highestBid);
    }

    /// @notice Cancels the auction during the Bidding phase and credits any active highest bid back to `pendingReturns`.
    function cancelAuction() external onlyOwner notCancelled onlyBefore(biddingEnd) {
        cancelled = true;
        if (highestBidder != address(0)) {
            address prevBidder = highestBidder;
            uint256 prevBid = highestBid;
            highestBidder = address(0);
            highestBid = 0;
            pendingReturns[prevBidder] += prevBid;
        }
        emit AuctionCancelled();
    }
}
