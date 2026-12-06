// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAuction} from "../interfaces/IAuction.sol";
import {SealedBidAuction} from "../SealedBidAuction.sol";
import {EnglishAuction} from "../EnglishAuction.sol";

/// @title ReentrancyAttacker - Malicious Receiver Simulating Reentrancy Against `withdraw()`
/// @notice Used in security test suites (TC-SB-18, TC-EN-03) to verify `nonReentrant` and CEI protections.
contract ReentrancyAttacker {
    IAuction public target;
    bool public attacking;
    uint256 public reenterCount;

    /// @notice Forwards a `commitBid` call to `SealedBidAuction`.
    function commit(SealedBidAuction auction, bytes32 commitment) external payable {
        auction.commitBid{value: msg.value}(commitment);
    }

    /// @notice Forwards a `revealBid` call to `SealedBidAuction`.
    function reveal(SealedBidAuction auction, uint256 value, bytes32 secret) external {
        auction.revealBid(value, secret);
    }

    /// @notice Places a public bid on `EnglishAuction`.
    function bid(EnglishAuction auction) external payable {
        auction.bid{value: msg.value}();
    }

    /// @notice Initiates `withdraw()` with the reentrancy attack flag armed.
    function attackWithdraw(IAuction auction) external {
        target = auction;
        attacking = true;
        auction.withdraw();
        attacking = false;
    }

    /// @dev Attempts to re-enter `target.withdraw()` upon receiving ETH.
    receive() external payable {
        if (attacking) {
            attacking = false;
            reenterCount += 1;
            target.withdraw();
        }
    }
}

/// @title EthRejecter - Contract Rejecting Incoming ETH Transfers to Exercise `TransferFailed()`
/// @notice Used to verify Pull-Payment isolation and `TransferFailed()` revert behavior in `withdraw()`.
contract EthRejecter {
    /// @notice Forwards a `commitBid` call to `SealedBidAuction`.
    function commit(SealedBidAuction auction, bytes32 commitment) external payable {
        auction.commitBid{value: msg.value}(commitment);
    }

    /// @notice Forwards a `revealBid` call to `SealedBidAuction`.
    function reveal(SealedBidAuction auction, uint256 value, bytes32 secret) external {
        auction.revealBid(value, secret);
    }

    /// @notice Places a public bid on `EnglishAuction`.
    function bid(EnglishAuction auction) external payable {
        auction.bid{value: msg.value}();
    }

    /// @notice Calls `withdraw()` from a contract that rejects ETH, triggering `TransferFailed()`.
    function triggerWithdraw(IAuction auction) external {
        auction.withdraw();
    }

    /// @dev Always reverts on incoming ETH transfers.
    receive() external payable {
        revert("EthRejecter: cannot accept ETH");
    }
}
