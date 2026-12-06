// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IAuction
/// @author Team 21
/// @notice Shared interface and lifecycle events for SealedBidAuction and EnglishAuction.
/// @dev Both auction contracts enforce the Pull-Payment pattern: refundable balances accrue in `pendingReturns`.
interface IAuction {
    /// @notice Emitted when a new highest bid is recorded (on public bid or valid reveal).
    /// @param bidder Address of the new highest bidder.
    /// @param amount New highest bid amount in wei.
    event HighestBidIncreased(address indexed bidder, uint256 amount);

    /// @notice Emitted when the auction is finalized via `auctionEnd()`.
    /// @param winner Address of the winning bidder (`address(0)` if no valid bids).
    /// @param amount Winning bid amount in wei (`0` if no valid bids).
    event AuctionEnded(address winner, uint256 amount);

    /// @notice Emitted when an account withdraws its refundable or settled balance.
    /// @param account Recipient address executing the withdrawal.
    /// @param amount Amount of ETH transferred in wei.
    event Withdrawal(address indexed account, uint256 amount);

    /// @notice Emitted when the owner cancels the auction during the Bidding phase.
    event AuctionCancelled();

    /// @notice Withdraws the caller's entire refundable balance.
    function withdraw() external;

    /// @notice Finalizes the auction after its deadline and credits proceeds to the beneficiary.
    function auctionEnd() external;

    /// @notice Returns the withdrawable ETH balance currently credited to `account`.
    /// @param account Address to query.
    /// @return Pending withdrawable amount in wei.
    function pendingReturns(address account) external view returns (uint256);
}
