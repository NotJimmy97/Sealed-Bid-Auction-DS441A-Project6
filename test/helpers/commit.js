const { ethers } = require("hardhat");

/**
 * Computes a sealed-bid commitment matching the contract specification:
 * keccak256(abi.encodePacked(uint256 value, bytes32 secret, address bidder, address auction))
 * @param {bigint} value   True bid amount in wei
 * @param {string} secret  32-byte hex salt
 * @param {string} bidder  Bidder wallet address
 * @param {string} auction Deployed SealedBidAuction contract address
 * @returns {string} 32-byte keccak256 commitment hash
 */
function makeCommitment(value, secret, bidder, auction) {
  return ethers.solidityPackedKeccak256(
    ["uint256", "bytes32", "address", "address"],
    [value, secret, bidder, auction]
  );
}

/** Generates a cryptographically random 32-byte hex salt. */
function randomSecret() {
  return ethers.hexlify(ethers.randomBytes(32));
}

const BIDDING_DURATION = 300n; // seconds
const REVEAL_DURATION = 300n; // seconds
const MIN_INCREMENT = ethers.parseEther("0.01");

module.exports = { makeCommitment, randomSecret, BIDDING_DURATION, REVEAL_DURATION, MIN_INCREMENT };
