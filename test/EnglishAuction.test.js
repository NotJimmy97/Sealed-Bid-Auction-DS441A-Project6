const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { BIDDING_DURATION, MIN_INCREMENT } = require("./helpers/commit");

// Phase enum: 0 Bidding, 1 Ended, 2 Cancelled
const Phase = { Bidding: 0n, Ended: 1n, Cancelled: 2n };

describe("EnglishAuction", function () {
  async function deployFixture() {
    const [owner, alice, bob, carol, beneficiary] = await ethers.getSigners();
    const Auction = await ethers.getContractFactory("EnglishAuction");
    const auction = await Auction.deploy(BIDDING_DURATION, MIN_INCREMENT, beneficiary.address);
    await auction.waitForDeployment();
    return { auction, owner, alice, bob, carol, beneficiary };
  }

  describe("Deployment", function () {
    it("TC-EN-00: initializes owner, beneficiary, biddingEnd, minIncrement, and Bidding phase", async function () {
      const { auction, owner, beneficiary } = await loadFixture(deployFixture);
      const deployedAt = BigInt(await time.latest());
      expect(await auction.owner()).to.equal(owner.address);
      expect(await auction.beneficiary()).to.equal(beneficiary.address);
      expect(await auction.biddingEnd()).to.equal(deployedAt + BIDDING_DURATION);
      expect(await auction.minIncrement()).to.equal(MIN_INCREMENT);
      expect(await auction.minNextBid()).to.equal(1n);
      expect(await auction.currentPhase()).to.equal(Phase.Bidding);
    });

    it("TC-EN-00b: transitions currentPhase from Bidding -> Ended over time and after auctionEnd", async function () {
      const { auction } = await loadFixture(deployFixture);
      expect(await auction.currentPhase()).to.equal(Phase.Bidding);

      await time.increaseTo(await auction.biddingEnd());
      expect(await auction.currentPhase()).to.equal(Phase.Ended);

      await auction.auctionEnd();
      expect(await auction.currentPhase()).to.equal(Phase.Ended);
    });

    it("TC-EN-00c: reverts constructor on zero beneficiary, zero duration, or zero minIncrement", async function () {
      const [, , , , beneficiary] = await ethers.getSigners();
      const Auction = await ethers.getContractFactory("EnglishAuction");

      await expect(Auction.deploy(BIDDING_DURATION, MIN_INCREMENT, ethers.ZeroAddress))
        .to.be.revertedWithCustomError(Auction, "InvalidBeneficiary");

      await expect(Auction.deploy(0n, MIN_INCREMENT, beneficiary.address))
        .to.be.revertedWithCustomError(Auction, "InvalidDuration");

      await expect(Auction.deploy(BIDDING_DURATION, 0n, beneficiary.address))
        .to.be.revertedWithCustomError(Auction, "InvalidMinIncrement");
    });
  });

  describe("Bidding & settlement", function () {
    it("TC-EN-01: happy path Alice bids -> Bob outbids -> auctionEnd -> Alice and beneficiary withdraw", async function () {
      const { auction, alice, bob, beneficiary } = await loadFixture(deployFixture);
      const auctionAddr = await auction.getAddress();
      const bidAlice = ethers.parseEther("1.0");
      const bidBob = ethers.parseEther("1.5");

      await expect(auction.connect(alice).bid({ value: bidAlice }))
        .to.emit(auction, "HighestBidIncreased")
        .withArgs(alice.address, bidAlice);

      expect(await auction.highestBidder()).to.equal(alice.address);
      expect(await auction.highestBid()).to.equal(bidAlice);
      expect(await auction.minNextBid()).to.equal(bidAlice + MIN_INCREMENT);

      await expect(auction.connect(bob).bid({ value: bidBob }))
        .to.emit(auction, "HighestBidIncreased")
        .withArgs(bob.address, bidBob);

      expect(await auction.highestBidder()).to.equal(bob.address);
      expect(await auction.highestBid()).to.equal(bidBob);
      expect(await auction.pendingReturns(alice.address)).to.equal(bidAlice);

      await time.increaseTo(await auction.biddingEnd());
      await expect(auction.auctionEnd())
        .to.emit(auction, "AuctionEnded")
        .withArgs(bob.address, bidBob);

      const txAlice = auction.connect(alice).withdraw();
      await expect(txAlice).to.emit(auction, "Withdrawal").withArgs(alice.address, bidAlice);
      await expect(txAlice).to.changeEtherBalances([auction, alice], [-bidAlice, bidAlice]);

      const txBeneficiary = auction.connect(beneficiary).withdraw();
      await expect(txBeneficiary).to.emit(auction, "Withdrawal").withArgs(beneficiary.address, bidBob);
      await expect(txBeneficiary).to.changeEtherBalances([auction, beneficiary], [-bidBob, bidBob]);

      expect(await ethers.provider.getBalance(auctionAddr)).to.equal(0n);
    });

    it("TC-EN-02: reverts bid below highestBid + minIncrement with BidTooLow", async function () {
      const { auction, alice, bob } = await loadFixture(deployFixture);
      const bidAlice = ethers.parseEther("1.0");

      // Initial bid with 0 wei reverts BidTooLow(1)
      await expect(auction.connect(alice).bid({ value: 0n }))
        .to.be.revertedWithCustomError(auction, "BidTooLow")
        .withArgs(1n);

      await auction.connect(alice).bid({ value: bidAlice });

      const required = bidAlice + MIN_INCREMENT;
      await expect(auction.connect(bob).bid({ value: required - 1n }))
        .to.be.revertedWithCustomError(auction, "BidTooLow")
        .withArgs(required);
    });

    it("TC-EN-03: enforces pull-payment withdrawal and blocks ETH-rejecting or reentrant contracts", async function () {
      const { auction, alice, bob } = await loadFixture(deployFixture);
      const auctionAddr = await auction.getAddress();
      const bidAlice = ethers.parseEther("1.0");
      const bidBob = ethers.parseEther("1.5");

      const RejecterFactory = await ethers.getContractFactory("EthRejecter");
      const rejecter = await RejecterFactory.deploy();
      await rejecter.waitForDeployment();

      const AttackerFactory = await ethers.getContractFactory("ReentrancyAttacker");
      const attacker = await AttackerFactory.deploy();
      await attacker.waitForDeployment();

      // Rejecter bids (0.4 ETH), Attacker outbids (0.5 ETH), Alice outbids (1.0 ETH), Bob outbids (1.5 ETH)
      await rejecter.bid(auctionAddr, { value: ethers.parseEther("0.4") });
      await attacker.bid(auctionAddr, { value: ethers.parseEther("0.5") });
      await auction.connect(alice).bid({ value: bidAlice });
      await auction.connect(bob).bid({ value: bidBob });

      // Alice withdraws immediately while auction is still in Bidding phase
      const txWithdraw = auction.connect(alice).withdraw();
      await expect(txWithdraw).to.emit(auction, "Withdrawal").withArgs(alice.address, bidAlice);
      await expect(txWithdraw).to.changeEtherBalances([auction, alice], [-bidAlice, bidAlice]);

      // Second withdraw by Alice reverts NothingToWithdraw
      await expect(auction.connect(alice).withdraw())
        .to.be.revertedWithCustomError(auction, "NothingToWithdraw");

      // EthRejecter attempting withdraw reverts TransferFailed
      await expect(rejecter.triggerWithdraw(auctionAddr))
        .to.be.revertedWithCustomError(auction, "TransferFailed");

      // ReentrancyAttacker attempting reentrant withdraw reverts TransferFailed
      await expect(attacker.attackWithdraw(auctionAddr))
        .to.be.revertedWithCustomError(auction, "TransferFailed");
    });

    it("TC-EN-04: enforces phase deadlines (TooEarly for auctionEnd, TooLate for bid and cancelAuction)", async function () {
      const { auction, owner, alice } = await loadFixture(deployFixture);
      const biddingEnd = await auction.biddingEnd();

      // Calling auctionEnd before biddingEnd reverts TooEarly
      await expect(auction.auctionEnd())
        .to.be.revertedWithCustomError(auction, "TooEarly")
        .withArgs(biddingEnd);

      await time.increaseTo(biddingEnd);
      await expect(auction.connect(alice).bid({ value: ethers.parseEther("1.0") }))
        .to.be.revertedWithCustomError(auction, "TooLate")
        .withArgs(biddingEnd);

      await expect(auction.connect(owner).cancelAuction())
        .to.be.revertedWithCustomError(auction, "TooLate")
        .withArgs(biddingEnd);
    });

    it("TC-EN-05: finalizes zero-bid auction cleanly and reverts second auctionEnd with AuctionAlreadyEnded", async function () {
      const { auction, beneficiary } = await loadFixture(deployFixture);
      await time.increaseTo(await auction.biddingEnd());

      // First auctionEnd (with no bids, highestBid == 0)
      await expect(auction.auctionEnd())
        .to.emit(auction, "AuctionEnded")
        .withArgs(ethers.ZeroAddress, 0n);

      expect(await auction.ended()).to.equal(true);
      expect(await auction.pendingReturns(beneficiary.address)).to.equal(0n);

      // Second auctionEnd reverts AuctionAlreadyEnded
      await expect(auction.auctionEnd())
        .to.be.revertedWithCustomError(auction, "AuctionAlreadyEnded");
    });
  });

  describe("Admin cancellation", function () {
    it("TC-EN-06: reverts non-owner cancelAuction and cancels cleanly when no bids exist", async function () {
      const { auction, owner, alice } = await loadFixture(deployFixture);

      await expect(auction.connect(alice).cancelAuction())
        .to.be.revertedWithCustomError(auction, "OwnableUnauthorizedAccount")
        .withArgs(alice.address);

      await expect(auction.connect(owner).cancelAuction())
        .to.emit(auction, "AuctionCancelled");

      expect(await auction.cancelled()).to.equal(true);
      expect(await auction.currentPhase()).to.equal(Phase.Cancelled);
    });

    it("TC-EN-07: cancelAuction refunds active highest bidder via pendingReturns and blocks bid/cancel/auctionEnd", async function () {
      const { auction, owner, alice, bob } = await loadFixture(deployFixture);
      const bidAlice = ethers.parseEther("1.25");

      await auction.connect(alice).bid({ value: bidAlice });

      await expect(auction.connect(owner).cancelAuction())
        .to.emit(auction, "AuctionCancelled");

      expect(await auction.currentPhase()).to.equal(Phase.Cancelled);
      expect(await auction.highestBidder()).to.equal(ethers.ZeroAddress);
      expect(await auction.highestBid()).to.equal(0n);
      expect(await auction.pendingReturns(alice.address)).to.equal(bidAlice);

      // Active highest bidder withdraws full bid amount
      const txAlice = auction.connect(alice).withdraw();
      await expect(txAlice).to.emit(auction, "Withdrawal").withArgs(alice.address, bidAlice);
      await expect(txAlice).to.changeEtherBalances([auction, alice], [-bidAlice, bidAlice]);

      // Subsequent bid, cancelAuction, and auctionEnd calls revert with AuctionCancelledError
      await expect(auction.connect(bob).bid({ value: ethers.parseEther("2.0") }))
        .to.be.revertedWithCustomError(auction, "AuctionCancelledError");

      await expect(auction.connect(owner).cancelAuction())
        .to.be.revertedWithCustomError(auction, "AuctionCancelledError");

      await time.increaseTo(await auction.biddingEnd());
      await expect(auction.auctionEnd())
        .to.be.revertedWithCustomError(auction, "AuctionCancelledError");
    });
  });
});
