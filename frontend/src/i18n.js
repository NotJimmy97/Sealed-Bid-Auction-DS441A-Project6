/**
 * Modular Bilingual Dictionary & Formatting Helpers (EN / VI)
 * Default language: English ("en") for live presentation.
 */

export const SUPPORTED_LANGS = ["en", "vi"];
export const DEFAULT_LANG = "en";
export const LANG_STORAGE_KEY = "sba:lang";

export const DICTIONARY = {
  en: {
    meta: {
      title: "Sealed-Bid Auction · Commit-Reveal Web3 DApp (Team 21)",
      description:
        "Production EIP-1193 MetaMask DApp for Sealed-Bid Commit-Reveal Auction and Open English Auction comparison on Ethereum / Ganache.",
    },
    aria: {
      langSwitcher: "Interface language switcher",
      auctionTabs: "Auction protocol views",
      sealedStatus: "Sealed-Bid Auction live metrics",
      englishStatus: "Open English Auction live metrics",
      phaseStepper: "Sealed-Bid Auction lifecycle phases",
    },
    brand: {
      title: "Sealed-Bid Auction",
      subtitle: "Team 21 · Commit-Reveal Protocol",
    },
    wallet: {
      connect: "Connect MetaMask",
      connected: "MetaMask Connected",
      switchNetwork: "Switch to Ganache (1337)",
      readOnlyGanache: "Read-Only · Ganache",
      ganacheConnected: "Ganache · 1337",
      wrongNetwork: "Wrong Network · Chain {chainId}",
      disconnected: "Disconnected",
      notDeployed: "Contracts Not Deployed",
      roleReadOnly: "Read-Only",
      roleDisconnected: "Unconnected",
      roleOwner: "Owner · Auctioneer",
      roleBeneficiary: "Beneficiary",
      roleBidder: "Bidder",
      addressPlaceholder: "Not connected",
      balanceTitle: "Active wallet ETH balance on Ganache",
    },
    banner: {
      missingContractsTitle: "Deployment Artifact Missing",
      missingContractsBody:
        "Could not load src/contracts.json. Start Ganache (port 8545, Chain ID 1337) and run `npm run deploy:ganache` to publish contract addresses and ABIs.",
      bytecodeMissingTitle: "Contract Bytecode Not Found on Active Node",
      bytecodeMissingBody:
        "No contract code exists at {address}. If Ganache was restarted, run `npm run deploy:ganache` again (and clear MetaMask activity tab data if nonces reset).",
      rpcOfflineTitle: "Ganache Node Unreachable",
      rpcOfflineBody:
        "Unable to reach http://127.0.0.1:8545 or an active MetaMask RPC. Start your local Ganache node (Chain ID 1337, --miner.blockTime 2) and refresh.",
      wrongChainTitle: "MetaMask Connected to Unsupported Network (Chain ID {chainId})",
      wrongChainBody:
        "Write transactions require Ganache Local (http://127.0.0.1:8545, Chain ID 1337). Switch networks in MetaMask to submit bids or withdrawals.",
      switchBtn: "Switch Network to Ganache 1337",
    },
    hero: {
      eyebrow: "ETHEREUM SMART CONTRACTS · SOLIDITY 0.8.24 · EIP-1193 METAMASK",
      title: "Two-Phase Commit-Reveal Sealed-Bid Auction",
      descBefore:
        "True bid valuations remain cryptographically sealed off-chain inside",
      descAfter:
        "until the Reveal window opens. Back up your 32-byte secret carefully — unrevealed deposits are forfeited at settlement.",
    },
    tabs: {
      sealedTitle: "Sealed-Bid Auction",
      sealedTag: "Commit-Reveal",
      englishTitle: "Open English Auction",
      englishTag: "Baseline Comparison",
    },
    stepper: {
      step1Title: "Bidding (Commit)",
      step1Desc: "Lock cryptographic hash + ETH deposit",
      step2Title: "Reveal",
      step2Desc: "Disclose true bid & 32-byte secret",
      step3Title: "Settlement (Ended)",
      step3Desc: "Finalize payout & pull-payment refunds",
    },
    phases: {
      sealed: ["Bidding", "Reveal", "Ended", "Cancelled"],
      english: ["Bidding", "Ended", "Cancelled"],
      paused: "Paused",
    },
    status: {
      currentPhase: "Current Phase",
      timeRemaining: "Live Countdown",
      highestRevealedBid: "Highest Revealed Bid",
      currentHighestBid: "Current Highest Bid",
      leadingBidder: "Leading Bidder",
      unrevealedDeposits: "Unrevealed Deposits",
      myCommitmentStatus: "Your Commitment Status",
      minIncrement: "Minimum Increment",
      minNextBid: "Minimum Next Bid",
      sealedContractAddr: "SealedBidAuction Contract",
      englishContractAddr: "EnglishAuction Contract",
      beneficiaryAddr: "Beneficiary Address",
      noLeader: "No bids yet (0x0)",
      connectToInspect: "Connect MetaMask to view",
      noCommitment: "Not committed (0 ETH)",
      committedStatus: "Committed · Deposit {deposit} ({hash})",
      revealedStatus: "Revealed · Deposit {deposit} ({hash})",
      cancelledRefundReady: "Cancelled · Refundable {deposit}",
      countdownCancelled: "Auction cancelled",
      countdownEnded: "Auction window closed",
      countdownSettled: "Settled on-chain",
      countdownBidding: "{time} left in Bidding",
      countdownReveal: "{time} left in Reveal",
      countdownSyncing: "Syncing block clock…",
      oneWeiFloor: "1 wei (> 0 ETH)",
    },
    sealed: {
      commitTitle: "1 · Commit Sealed Bid",
      commitNote:
        "Send an ETH deposit greater than or equal to your true bid to mask your valuation on-chain.",
      trueBidLabel: "True Bid Value (ETH)",
      trueBidPlaceholder: "1.50",
      depositLabel: "Deposit Sent (ETH, >= true bid to mask valuation)",
      depositPlaceholder: "3.00",
      secretLabel: "Random 32-Byte Secret (bytes32)",
      secretPlaceholder: "0x… (64 hex characters)",
      generateBtn: "Generate",
      hashLabel: "Off-Chain Commitment Hash Preview",
      hashNeedWallet: "Connect MetaMask to bind your bidder address into the hash",
      hashNeedInputs: "Enter a valid ETH bid value and 32-byte hex secret",
      commitBtn: "Submit Commit",
      exportSecretBtn: "Export Secret (.json)",

      revealTitle: "2 · Reveal Sealed Bid",
      revealNote:
        "Submit the exact true bid value and 32-byte secret committed during Phase 1 before the Reveal deadline expires.",
      revealValueLabel: "Committed Bid Value (ETH)",
      revealValuePlaceholder: "1.50",
      revealSecretLabel: "Committed Secret (bytes32)",
      revealSecretPlaceholder: "0x… (64 hex characters)",
      savedSecretFound: "Saved browser secret available for {account} ({value} ETH)",
      savedSecretMissing: "No browser-saved secret for active wallet — enter manually or import JSON",
      savedSecretDisconnected: "Connect MetaMask to check saved secrets for your account",
      autoFillBtn: "Auto-Fill Saved Secret",
      importSecretBtn: "Import Secret (.json)",
      revealBtn: "Reveal Bid",

      withdrawTitle: "3 · Settlement & Pull-Payment Withdrawal",
      pendingReturnsLabel: "Withdrawable Balance (pendingReturns)",
      pendingIncludesCancelled: "{amount} (includes unrevealed deposit from cancelled auction)",
      withdrawNote:
        "Follows Checks-Effects-Interactions + nonReentrant Pull-Payment: outbid bidders, winners reclaiming excess deposit, and the Beneficiary withdraw independently.",
      withdrawBtn: "Withdraw Funds",
      finalizeBtn: "Finalize Auction",
      finalizeReadyHint: "Reveal window complete — ready to finalize payout.",
      finalizeSettledHint: "Auction payout has already been finalized on-chain.",
      finalizeCancelledHint: "Auction was cancelled — committed deposits are refundable via Withdraw.",
      finalizeWaitHint: "Unlocks automatically once the Reveal phase concludes.",
      resultEyebrow: "AUCTION RESULT",
      resultWinnerTitle: "Winner: {winner} · Winning Bid {amount}",
      resultYouWonTitle: "You Won! · Winning Bid {amount}",
      resultNoWinnerTitle: "Auction Ended · No Valid Revealed Bids",
      resultCancelledTitle: "Auction Cancelled by Owner",
      resultSettledSub: "Settled on-chain. Winners reclaiming excess deposits, outbid bidders, and the Beneficiary can click Withdraw Funds now.",
      resultPendingSub: "Reveal window closed. Click Finalize Auction below to credit proceeds and complete settlement.",
      resultPendingEnglishSub: "Bidding window closed. Click Finalize Auction below to credit proceeds and complete settlement.",
      resultCancelledSub: "All committed deposits are unlocked — click Withdraw Funds to reclaim 100% of your ETH.",
      resultPillSettled: "Finalized On-Chain",
      resultPillPending: "Ready to Finalize",
      resultPillYouWon: "Winner · Active Wallet",
      resultPillCancelled: "Cancelled",

      govTitle: "Contract Governance (onlyOwner)",
      govNote:
        "Emergency controls restricted on-chain to the contract Owner. Pausing halts commitBid and revealBid while keeping withdraw() open; Cancel Auction is strictly limited to the Bidding phase.",
      ownerAddressLabel: "On-Chain Owner",
      authOwnerBadge: "Authorized Owner",
      ownerOnlyBadge: "Owner Only",
      pauseBtn: "Pause",
      unpauseBtn: "Unpause",
      cancelBtn: "Cancel Auction",
    },
    english: {
      calloutTitle: "Protocol Contrast · Why Commit-Reveal Matters",
      calloutBody:
        "Open English bids broadcast exact valuations on-chain immediately via msg.value, exposing bidders to mempool front-running and last-block sniping. Sealed-Bid Auction conceals valuations inside cryptographic commitments until the Reveal phase.",
      bidTitle: "1 · Place Open Bid",
      bidNote:
        "Every bid is publicly visible immediately. A valid bid must meet or exceed Minimum Next Bid; the previous leader's ETH is credited to pendingReturns.",
      bidAmountLabel: "Public Bid Amount (ETH)",
      bidAmountPlaceholder: "1.00",
      minFillBtn: "Fill Min Next Bid",
      placeBidBtn: "Place Open Bid",

      withdrawTitle: "2 · Settlement, Withdrawal & Governance",
      pendingReturnsLabel: "Withdrawable Balance (pendingReturns)",
      withdrawNote:
        "Outbid participants and the Beneficiary (after finalization) claim funds safely via pull-payment withdraw().",
      withdrawBtn: "Withdraw Outbid Refund / Payout",
      finalizeBtn: "Finalize Auction",
      finalizeReadyHint: "Bidding deadline passed — ready to finalize payout.",
      finalizeSettledHint: "Auction payout has already been finalized on-chain.",
      finalizeCancelledHint: "Auction was cancelled by Owner — highest bid refunded to pendingReturns.",
      finalizeWaitHint: "Unlocks automatically once the Bidding phase concludes.",
      ownerControlsLabel: "Owner Governance (Bidding Phase Only)",
      cancelBtn: "Cancel Auction",
      cancelUnsupportedHint: "Redeploy updated EnglishAuction to enable cancelAuction().",
    },
    events: {
      title: "Real-Time On-Chain Event Ledger",
      empty: "No on-chain events recorded for this contract yet.",
      countZero: "0 events",
      countOne: "1 event",
      countMany: "{count} events",
      blockTag: "Block #{block}",
      names: {
        BidCommitted: "BidCommitted",
        BidRevealed: "BidRevealed",
        HighestBidIncreased: "HighestBidIncreased",
        AuctionEnded: "AuctionEnded",
        Withdrawal: "Withdrawal",
        AuctionCancelled: "AuctionCancelled",
        Paused: "Paused",
        Unpaused: "Unpaused",
      },
      details: {
        BidCommitted: "{bidder} locked commitment {hash} · Deposit {deposit}",
        BidRevealedHighest: "{bidder} revealed {value} (New Leading Bid)",
        BidRevealedStandard: "{bidder} revealed {value}",
        HighestBidIncreased: "{bidder} raised highest bid to {amount}",
        AuctionEndedWinner: "Settled · Winner {winner} at {amount}",
        AuctionEndedNoWinner: "Settled · No valid revealed bids (0 ETH)",
        Withdrawal: "{account} withdrew {amount}",
        AuctionCancelled: "Auction cancelled by Owner — deposits unlocked for refund",
        Paused: "Emergency pause activated by Owner ({account})",
        Unpaused: "Emergency pause lifted by Owner ({account})",
      },
    },
    toasts: {
      noMetaMask:
        "MetaMask not detected. Install MetaMask and connect to Ganache (http://127.0.0.1:8545, Chain ID 1337).",
      connectFirst: "Connect MetaMask on Ganache (Chain ID 1337) to sign transactions.",
      contractsMissing: "Contract metadata not loaded. Run `npm run deploy:ganache` first.",
      walletConnected: "MetaMask connected: {account}",
      walletSynced: "Wallet synced: {account} ({balance})",
      walletDisconnected: "Wallet disconnected. Viewing public state in read-only mode.",
      accountSwitched: "Switched active MetaMask account to {account}",
      networkSwitched: "Connected to Ganache Local (Chain ID 1337).",
      secretGenerated: "Generated fresh 32-byte cryptographic secret.",
      invalidCommitInputs: "Enter a positive ETH bid value and a valid 32-byte hex secret (0x + 64 hex chars).",
      depositBelowBid: "Deposit sent must be greater than or equal to your true bid value.",
      noSecretToExport: "Generate or save a valid commitment secret before exporting.",
      secretExported: "Exported secret backup JSON for {account}.",
      noSavedSecret: "No saved secret found in browser storage for wallet {account}.",
      secretLoaded: "Auto-filled saved secret ({value} ETH).",
      secretImported: "Imported secret backup ({value} ETH).",
      secretImportMismatch:
        "Imported secret ({value} ETH) — note: backup auction address differs from current deployment.",
      secretImportInvalid:
        "Invalid secret JSON file. Expected JSON containing `value` (ETH) and 32-byte hex `secret`.",
      invalidRevealInputs: "Enter your committed ETH bid value and valid 32-byte hex secret.",
      invalidOpenBid: "Enter a valid positive ETH bid amount.",
      minBidFilled: "Filled minimum next bid ({amount} ETH).",
      txSubmitted: "{action}: transaction broadcast ({hash})…",
      txConfirmed: "{action}: confirmed on-chain.",
      txFailed: "{action} failed: {reason}",
    },
    txLabels: {
      commit: "Submit Commit",
      reveal: "Reveal Bid",
      withdraw: "Withdraw Funds",
      finalize: "Finalize Auction",
      pause: "Pause Auction",
      unpause: "Unpause Auction",
      cancel: "Cancel Auction",
      openBid: "Place Open Bid",
    },
    errors: {
      ACTION_REJECTED: "Transaction or network request was rejected in MetaMask.",
      INSUFFICIENT_FUNDS: "Insufficient wallet ETH balance to cover value plus gas.",
      NONCE_EXPIRED:
        "Transaction nonce mismatch. In MetaMask, go to Settings -> Advanced -> Clear activity tab data.",
      TooEarly: "Action called too early — unlocks after {deadline}.",
      TooLate: "Phase deadline already passed at {deadline}.",
      ZeroCommitment: "Commitment hash cannot be empty (bytes32(0)).",
      ZeroDeposit: "ETH deposit must be greater than 0.",
      AlreadyCommitted: "This wallet address has already submitted a commitment in this auction.",
      NoCommitment: "No commitment found on-chain for the active wallet address.",
      AlreadyRevealed: "This wallet has already revealed its committed bid.",
      InvalidReveal:
        "Hash mismatch! Ensure Bid Value, 32-byte Secret, Wallet Address, and Contract Address match your original commitment.",
      InsufficientDeposit:
        "Committed deposit ({deposit}) is smaller than the revealed bid value ({value}).",
      BidTooLow: "Bid amount is too low — minimum required bid is {required}.",
      AuctionAlreadyEnded: "Auction has already been finalized on-chain.",
      AuctionCancelledError: "Action unavailable because this auction was cancelled.",
      NothingToWithdraw: "No withdrawable ETH balance available for this wallet.",
      TransferFailed: "ETH transfer reverted at recipient address.",
      EnforcedPause: "Contract is currently paused by the Owner.",
      ExpectedPause: "Contract is not paused.",
      OwnableUnauthorizedAccount: "Unauthorized: only the contract Owner can execute this action.",
      OwnableInvalidOwner: "Invalid owner address specified.",
      SafeCastOverflowedUintDowncast: "Deposit exceeds maximum uint96 limit.",
      ReentrancyGuardReentrantCall: "Reentrancy guard blocked nested call.",
    },
  },

  vi: {
    meta: {
      title: "Đấu giá kín Commit-Reveal · Web3 DApp (Nhóm 21)",
      description:
        "Ứng dụng phi tập trung EIP-1193 MetaMask cho Đấu giá kín Commit-Reveal và đối chiếu Đấu giá mở kiểu Anh trên Ethereum / Ganache.",
    },
    aria: {
      langSwitcher: "Chuyển đổi ngôn ngữ giao diện",
      auctionTabs: "Chế độ xem giao thức đấu giá",
      sealedStatus: "Chỉ số trực tiếp phiên Đấu giá kín",
      englishStatus: "Chỉ số trực tiếp phiên Đấu giá mở kiểu Anh",
      phaseStepper: "Tiến trình các pha của phiên Đấu giá kín",
    },
    brand: {
      title: "Sealed-Bid Auction",
      subtitle: "Nhóm 21 · Giao thức Commit-Reveal",
    },
    wallet: {
      connect: "Kết nối MetaMask",
      connected: "Đã nối MetaMask",
      switchNetwork: "Chuyển sang Ganache (1337)",
      readOnlyGanache: "Chỉ đọc · Ganache",
      ganacheConnected: "Ganache · 1337",
      wrongNetwork: "Sai mạng · Chain {chainId}",
      disconnected: "Mất kết nối",
      notDeployed: "Chưa triển khai hợp đồng",
      roleReadOnly: "Chỉ đọc",
      roleDisconnected: "Chưa kết nối",
      roleOwner: "Chủ phiên · Điều phối",
      roleBeneficiary: "Người thụ hưởng",
      roleBidder: "Người đấu giá",
      addressPlaceholder: "Chưa kết nối ví",
      balanceTitle: "Số dư ETH của ví đang hoạt động trên Ganache",
    },
    banner: {
      missingContractsTitle: "Chưa có thông tin triển khai hợp đồng",
      missingContractsBody:
        "Không tìm thấy tệp src/contracts.json. Hãy bật Ganache (cổng 8545, Chain ID 1337) và chạy `npm run deploy:ganache` để xuất địa chỉ và ABI.",
      bytecodeMissingTitle: "Không tìm thấy mã hợp đồng trên nút mạng hiện tại",
      bytecodeMissingBody:
        "Không có bytecode tại địa chỉ {address}. Nếu Ganache vừa khởi động lại, hãy chạy lại `npm run deploy:ganache` (và xóa dữ liệu tab hoạt động trong MetaMask nếu bị lệch nonce).",
      rpcOfflineTitle: "Không thể kết nối nút mạng Ganache",
      rpcOfflineBody:
        "Không phản hồi từ http://127.0.0.1:8545 hoặc RPC của MetaMask. Hãy khởi chạy Ganache (Chain ID 1337, --miner.blockTime 2) rồi tải lại.",
      wrongChainTitle: "MetaMask đang ở mạng không hỗ trợ (Chain ID {chainId})",
      wrongChainBody:
        "Giao dịch ghi lên chuỗi yêu cầu mạng Ganache Local (http://127.0.0.1:8545, Chain ID 1337). Hãy chuyển mạng trong MetaMask để đặt giá hoặc rút tiền.",
      switchBtn: "Chuyển mạng sang Ganache 1337",
    },
    hero: {
      eyebrow: "HỢP ĐỒNG THÔNG MINH ETHEREUM · SOLIDITY 0.8.24 · EIP-1193 METAMASK",
      title: "Đấu giá kín hai pha Commit-Reveal",
      descBefore:
        "Giá đặt thật được niêm phong mật mã ngoài chuỗi bên trong hàm băm",
      descAfter:
        "cho tới khi pha Mở giá (Reveal) bắt đầu. Hãy sao lưu khóa bí mật 32-byte cẩn thận — tiền cọc không mở giá đúng hạn sẽ bị tịch thu khi tất toán.",
    },
    tabs: {
      sealedTitle: "Đấu giá kín (Sealed-Bid)",
      sealedTag: "Commit-Reveal",
      englishTitle: "Đấu giá mở kiểu Anh",
      englishTag: "Đối chuẩn cơ sở",
    },
    stepper: {
      step1Title: "Đấu giá (Commit)",
      step1Desc: "Gửi mã băm cam kết + tiền cọc ETH",
      step2Title: "Mở giá (Reveal)",
      step2Desc: "Tiết lộ giá thật & khóa bí mật 32-byte",
      step3Title: "Tất toán (Ended)",
      step3Desc: "Chốt doanh thu & rút tiền hoàn (Pull-Payment)",
    },
    phases: {
      sealed: ["Đấu giá (Bidding)", "Mở giá (Reveal)", "Kết thúc (Ended)", "Đã hủy (Cancelled)"],
      english: ["Đang đặt giá (Bidding)", "Kết thúc (Ended)", "Đã hủy (Cancelled)"],
      paused: "Tạm dừng",
    },
    status: {
      currentPhase: "Pha hiện tại",
      timeRemaining: "Đếm ngược trực tiếp",
      highestRevealedBid: "Giá cao nhất đã mở",
      currentHighestBid: "Giá cao nhất hiện tại",
      leadingBidder: "Người dẫn đầu",
      unrevealedDeposits: "Tổng cọc chưa mở",
      myCommitmentStatus: "Trạng thái cam kết của bạn",
      minIncrement: "Bước giá tối thiểu",
      minNextBid: "Giá đặt tối thiểu kế tiếp",
      sealedContractAddr: "Hợp đồng SealedBidAuction",
      englishContractAddr: "Hợp đồng EnglishAuction",
      beneficiaryAddr: "Địa chỉ Người thụ hưởng",
      noLeader: "Chưa có lượt đặt giá (0x0)",
      connectToInspect: "Kết nối MetaMask để xem",
      noCommitment: "Chưa cam kết (0 ETH)",
      committedStatus: "Đã cam kết · Cọc {deposit} ({hash})",
      revealedStatus: "Đã mở giá · Cọc {deposit} ({hash})",
      cancelledRefundReady: "Đã hủy · Chờ hoàn {deposit}",
      countdownCancelled: "Phiên đấu giá đã hủy",
      countdownEnded: "Đã hết thời gian phiên",
      countdownSettled: "Đã tất toán trên chuỗi",
      countdownBidding: "Còn {time} trong pha Đấu giá",
      countdownReveal: "Còn {time} trong pha Mở giá",
      countdownSyncing: "Đang đồng bộ thời gian khối…",
      oneWeiFloor: "1 wei (> 0 ETH)",
    },
    sealed: {
      commitTitle: "1 · Nộp cam kết kín (Commit)",
      commitNote:
        "Gửi kèm tiền cọc ETH lớn hơn hoặc bằng giá đặt thật để che giấu định giá thực trên chuỗi.",
      trueBidLabel: "Giá đặt thật (ETH)",
      trueBidPlaceholder: "1.50",
      depositLabel: "Tiền cọc gửi kèm (ETH, >= giá đặt thật để che giá)",
      depositPlaceholder: "3.00",
      secretLabel: "Khóa bí mật ngẫu nhiên 32-Byte (bytes32)",
      secretPlaceholder: "0x… (64 ký tự thập lục phân)",
      generateBtn: "Tạo mã",
      hashLabel: "Mã băm cam kết (Tính ngoài chuỗi)",
      hashNeedWallet: "Kết nối MetaMask để gắn địa chỉ ví người đặt giá vào mã băm",
      hashNeedInputs: "Nhập giá đặt ETH hợp lệ và khóa bí mật 32-byte dạng hex",
      commitBtn: "Gửi cam kết",
      exportSecretBtn: "Xuất Secret (.json)",

      revealTitle: "2 · Mở giá công khai (Reveal)",
      revealNote:
        "Gửi đúng mức giá đặt thật và khóa bí mật 32-byte đã cam kết ở Pha 1 trước khi thời hạn Mở giá kết thúc.",
      revealValueLabel: "Giá đặt đã cam kết (ETH)",
      revealValuePlaceholder: "1.50",
      revealSecretLabel: "Khóa bí mật đã cam kết (bytes32)",
      revealSecretPlaceholder: "0x… (64 ký tự thập lục phân)",
      savedSecretFound: "Đã tìm thấy secret lưu trên trình duyệt cho {account} ({value} ETH)",
      savedSecretMissing: "Chưa có secret lưu cục bộ cho ví này — hãy nhập tay hoặc tải tệp JSON",
      savedSecretDisconnected: "Kết nối MetaMask để kiểm tra secret đã lưu của tài khoản",
      autoFillBtn: "Tự điền Secret đã lưu",
      importSecretBtn: "Nhập Secret (.json)",
      revealBtn: "Mở giá (Reveal)",

      withdrawTitle: "3 · Tất toán & Rút tiền (Pull-Payment)",
      pendingReturnsLabel: "Số dư khả dụng chờ rút (pendingReturns)",
      pendingIncludesCancelled: "{amount} (bao gồm tiền cọc hoàn lại do hủy phiên)",
      withdrawNote:
        "Áp dụng mẫu thiết kế Pull-Payment (CEI + nonReentrant): người bị vượt giá, người thắng nhận cọc dư và Người thụ hưởng chủ động rút tiền an toàn.",
      withdrawBtn: "Rút tiền",
      finalizeBtn: "Chốt phiên đấu giá",
      finalizeReadyHint: "Pha Mở giá đã khép lại — sẵn sàng chốt phiên tất toán.",
      finalizeSettledHint: "Phiên đấu giá đã được chốt tất toán trên chuỗi.",
      finalizeCancelledHint: "Phiên đã bị hủy — người tham gia rút lại tiền cọc qua nút Rút tiền.",
      finalizeWaitHint: "Tự động mở khóa ngay khi thời hạn pha Mở giá kết thúc.",
      resultEyebrow: "KẾT QUẢ PHIÊN ĐẤU GIÁ",
      resultWinnerTitle: "Người thắng: {winner} · Giá trúng thầu {amount}",
      resultYouWonTitle: "Chúc mừng — Bạn đã thắng! · Giá trúng thầu {amount}",
      resultNoWinnerTitle: "Phiên đã kết thúc · Không có lượt mở giá hợp lệ",
      resultCancelledTitle: "Phiên đấu giá đã bị Chủ sở hữu hủy",
      resultSettledSub: "Đã chốt kết quả trên chuỗi. Người thắng (hoàn cọc dư), người thua và Người thụ hưởng có thể bấm Rút tiền ngay.",
      resultPendingSub: "Đã hết thời gian Mở giá. Hãy bấm nút Chốt phiên đấu giá bên dưới để hoàn tất tất toán.",
      resultPendingEnglishSub: "Đã hết thời gian Đặt giá. Hãy bấm nút Chốt phiên đấu giá bên dưới để hoàn tất tất toán.",
      resultCancelledSub: "Toàn bộ tiền cọc đã mở khóa — bấm Rút tiền để nhận lại 100% ETH.",
      resultPillSettled: "Đã tất toán trên chuỗi",
      resultPillPending: "Sẵn sàng chốt phiên",
      resultPillYouWon: "Ví của bạn đã thắng",
      resultPillCancelled: "Đã hủy phiên",

      govTitle: "Quản trị Hợp đồng (onlyOwner)",
      govNote:
        "Quyền điều phối khẩn cấp giới hạn trên chuỗi cho Chủ sở hữu (Owner). Tạm dừng sẽ khóa commitBid và revealBid nhưng vẫn mở withdraw(); Hủy phiên chỉ hợp lệ trong pha Đấu giá.",
      ownerAddressLabel: "Chủ sở hữu trên chuỗi",
      authOwnerBadge: "Chủ sở hữu hợp lệ",
      ownerOnlyBadge: "Chỉ Chủ sở hữu",
      pauseBtn: "Tạm dừng",
      unpauseBtn: "Tiếp tục",
      cancelBtn: "Hủy phiên đấu giá",
    },
    english: {
      calloutTitle: "Đối chiếu Giao thức · Vai trò của Commit-Reveal",
      calloutBody:
        "Đấu giá mở kiểu Anh phát tán công khai mức giá chính xác lên chuỗi ngay lập tức qua msg.value, khiến người tham gia lộ chiến thuật, dễ bị front-running trên mempool và trả giá chót (sniping) ở khối cuối. Đấu giá kín che giấu định giá bằng cam kết mật mã cho tới pha Mở giá.",
      bidTitle: "1 · Đặt giá công khai (Open Bid)",
      bidNote:
        "Mọi lượt đặt giá đều hiển thị công khai tức thì. Giá đặt mới phải đạt từ Giá đặt tối thiểu kế tiếp trở lên; tiền của người dẫn đầu trước đó được cộng vào pendingReturns.",
      bidAmountLabel: "Số tiền đặt giá công khai (ETH)",
      bidAmountPlaceholder: "1.00",
      minFillBtn: "Điền giá tối thiểu",
      placeBidBtn: "Đặt giá công khai",

      withdrawTitle: "2 · Tất toán, Rút tiền & Quản trị",
      pendingReturnsLabel: "Số dư khả dụng chờ rút (pendingReturns)",
      withdrawNote:
        "Người bị vượt giá và Người thụ hưởng (sau khi chốt phiên) tự rút tiền an toàn thông qua hàm withdraw().",
      withdrawBtn: "Rút tiền hoàn / Thanh toán",
      finalizeBtn: "Chốt phiên đấu giá",
      finalizeReadyHint: "Đã hết hạn đặt giá — sẵn sàng chốt phiên tất toán.",
      finalizeSettledHint: "Phiên đấu giá đã được chốt tất toán trên chuỗi.",
      finalizeCancelledHint: "Phiên đã bị hủy bởi Chủ sở hữu — giá dẫn đầu được hoàn vào pendingReturns.",
      finalizeWaitHint: "Tự động mở khóa ngay khi thời hạn Đặt giá kết thúc.",
      ownerControlsLabel: "Quản trị Chủ sở hữu (Chỉ trong pha Đặt giá)",
      cancelBtn: "Hủy phiên đấu giá",
      cancelUnsupportedHint: "Triển khai lại EnglishAuction bản mới để dùng cancelAuction().",
    },
    events: {
      title: "Nhật ký Sự kiện Trên chuỗi Thời gian thực",
      empty: "Chưa có sự kiện nào được ghi nhận trên hợp đồng này.",
      countZero: "0 sự kiện",
      countOne: "1 sự kiện",
      countMany: "{count} sự kiện",
      blockTag: "Khối #{block}",
      names: {
        BidCommitted: "BidCommitted",
        BidRevealed: "BidRevealed",
        HighestBidIncreased: "HighestBidIncreased",
        AuctionEnded: "AuctionEnded",
        Withdrawal: "Withdrawal",
        AuctionCancelled: "AuctionCancelled",
        Paused: "Paused",
        Unpaused: "Unpaused",
      },
      details: {
        BidCommitted: "{bidder} gửi cam kết {hash} · Cọc {deposit}",
        BidRevealedHighest: "{bidder} mở giá {value} (Dẫn đầu mới)",
        BidRevealedStandard: "{bidder} mở giá {value}",
        HighestBidIncreased: "{bidder} nâng giá cao nhất lên {amount}",
        AuctionEndedWinner: "Tất toán · Người thắng {winner} với mức {amount}",
        AuctionEndedNoWinner: "Tất toán · Không có lượt mở giá hợp lệ (0 ETH)",
        Withdrawal: "{account} đã rút {amount}",
        AuctionCancelled: "Chủ sở hữu đã hủy phiên — mở khóa hoàn trả tiền cọc",
        Paused: "Chủ sở hữu ({account}) đã kích hoạt tạm dừng khẩn cấp",
        Unpaused: "Chủ sở hữu ({account}) đã gỡ bỏ tạm dừng khẩn cấp",
      },
    },
    toasts: {
      noMetaMask:
        "Không tìm thấy MetaMask. Hãy cài đặt MetaMask và kết nối mạng Ganache (http://127.0.0.1:8545, Chain ID 1337).",
      connectFirst: "Hãy kết nối MetaMask trên mạng Ganache (Chain ID 1337) để ký giao dịch.",
      contractsMissing: "Chưa tải được thông tin hợp đồng. Hãy chạy `npm run deploy:ganache` trước.",
      walletConnected: "Đã kết nối MetaMask: {account}",
      walletSynced: "Đã đồng bộ ví: {account} ({balance})",
      walletDisconnected: "Đã ngắt kết nối ví. Đang xem dữ liệu công khai ở chế độ chỉ đọc.",
      accountSwitched: "Đã chuyển tài khoản MetaMask sang {account}",
      networkSwitched: "Đã chuyển sang mạng Ganache Local (Chain ID 1337).",
      secretGenerated: "Đã tạo khóa bí mật mật mã 32-byte mới.",
      invalidCommitInputs:
        "Hãy nhập giá đặt ETH dương và khóa bí mật 32-byte hợp lệ (0x kèm 64 ký tự hex).",
      depositBelowBid: "Tiền cọc gửi kèm phải lớn hơn hoặc bằng giá đặt thật.",
      noSecretToExport: "Hãy tạo hoặc lưu cam kết hợp lệ trước khi xuất tệp.",
      secretExported: "Đã xuất tệp JSON sao lưu secret cho ví {account}.",
      noSavedSecret: "Không tìm thấy secret lưu trên trình duyệt cho ví {account}.",
      secretLoaded: "Đã tự động điền secret đã lưu ({value} ETH).",
      secretImported: "Đã nhập bản sao lưu secret ({value} ETH).",
      secretImportMismatch:
        "Đã nhập secret ({value} ETH) — lưu ý: địa chỉ hợp đồng trong tệp khác với phiên triển khai hiện tại.",
      secretImportInvalid:
        "Tệp JSON không hợp lệ. Cần chứa trường `value` (ETH) và `secret` 32-byte dạng hex.",
      invalidRevealInputs: "Hãy nhập đúng giá đặt ETH đã cam kết và khóa bí mật 32-byte hợp lệ.",
      invalidOpenBid: "Hãy nhập số tiền đặt giá ETH hợp lệ lớn hơn 0.",
      minBidFilled: "Đã điền mức giá đặt tối thiểu ({amount} ETH).",
      txSubmitted: "{action}: đã phát giao dịch ({hash})…",
      txConfirmed: "{action}: đã xác nhận trên chuỗi.",
      txFailed: "{action} thất bại: {reason}",
    },
    txLabels: {
      commit: "Gửi cam kết",
      reveal: "Mở giá",
      withdraw: "Rút tiền",
      finalize: "Chốt phiên",
      pause: "Tạm dừng",
      unpause: "Tiếp tục",
      cancel: "Hủy phiên",
      openBid: "Đặt giá công khai",
    },
    errors: {
      ACTION_REJECTED: "Người dùng đã từ chối yêu cầu ký giao dịch hoặc chuyển mạng trong MetaMask.",
      INSUFFICIENT_FUNDS: "Số dư ETH trong ví không đủ để chi trả giá trị giao dịch và phí gas.",
      NONCE_EXPIRED:
        "Lệch số thứ tự giao dịch (nonce). Trong MetaMask, vào Cài đặt -> Nâng cao -> Xóa dữ liệu tab hoạt động.",
      TooEarly: "Chưa đến thời điểm thực hiện — mở khóa sau {deadline}.",
      TooLate: "Đã quá thời hạn của pha vào lúc {deadline}.",
      ZeroCommitment: "Mã băm cam kết không được để rỗng (bytes32(0)).",
      ZeroDeposit: "Tiền cọc ETH gửi kèm phải lớn hơn 0.",
      AlreadyCommitted: "Địa chỉ ví này đã nộp cam kết trong phiên đấu giá này rồi.",
      NoCommitment: "Không tìm thấy cam kết nào trên chuỗi cho địa chỉ ví hiện tại.",
      AlreadyRevealed: "Địa chỉ ví này đã mở giá cam kết trước đó.",
      InvalidReveal:
        "Sai lệch mã băm! Hãy kiểm tra lại Giá đặt thật, Secret 32-byte, Địa chỉ ví và Địa chỉ hợp đồng.",
      InsufficientDeposit:
        "Tiền cọc đã gửi ({deposit}) nhỏ hơn mức giá mở ({value}).",
      BidTooLow: "Giá đặt quá thấp — mức tối thiểu yêu cầu là {required}.",
      AuctionAlreadyEnded: "Phiên đấu giá đã được chốt kết thúc trên chuỗi từ trước.",
      AuctionCancelledError: "Thao tác bị từ chối do phiên đấu giá đã bị hủy.",
      NothingToWithdraw: "Không có số dư ETH nào khả dụng để rút cho ví này.",
      TransferFailed: "Giao dịch chuyển trả ETH tới địa chỉ nhận bị hoàn tác.",
      EnforcedPause: "Hợp đồng hiện đang bị Chủ sở hữu tạm dừng khẩn cấp.",
      ExpectedPause: "Hợp đồng hiện không ở trạng thái tạm dừng.",
      OwnableUnauthorizedAccount: "Không đủ quyền: chỉ Chủ sở hữu (Owner) mới được gọi thao tác này.",
      OwnableInvalidOwner: "Địa chỉ Chủ sở hữu không hợp lệ.",
      SafeCastOverflowedUintDowncast: "Tiền cọc vượt quá giới hạn kiểu uint96.",
      ReentrancyGuardReentrantCall: "Bộ bảo vệ chống gọi lại (ReentrancyGuard) đã chặn lệnh lồng nhau.",
    },
  },
};

export function getSavedLang() {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw && SUPPORTED_LANGS.includes(raw)) return raw;
  } catch {
    /* ignore storage privacy restrictions */
  }
  return DEFAULT_LANG;
}

export function saveLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignore storage privacy restrictions */
  }
}

function lookupPath(obj, path) {
  return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function translate(lang, key, vars = {}) {
  const dict = DICTIONARY[lang] || DICTIONARY[DEFAULT_LANG];
  const raw = lookupPath(dict, key) ?? lookupPath(DICTIONARY[DEFAULT_LANG], key) ?? key;
  if (typeof raw !== "string") return String(raw);
  return raw.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
  );
}

export function formatDuration(seconds, lang = DEFAULT_LANG) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s === 0) return "0s";
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const minUnit = lang === "vi" ? "p" : "m";
  const hrUnit = lang === "vi" ? "g" : "h";
  const pad = (n) => String(n).padStart(2, "0");
  if (hrs > 0) return `${hrs}${hrUnit} ${pad(mins)}${minUnit} ${pad(secs)}s`;
  if (mins > 0) return `${mins}${minUnit} ${pad(secs)}s`;
  return `${secs}s`;
}

export function formatUnixTimestamp(unixSec, lang = DEFAULT_LANG) {
  const n = Number(unixSec);
  if (!Number.isFinite(n) || n <= 0) return String(unixSec ?? "—");
  const locale = lang === "vi" ? "vi-VN" : "en-US";
  return new Date(n * 1000).toLocaleTimeString(locale, { hour12: false });
}

export function formatPhaseLabel(contractType, phaseIndex, lang = DEFAULT_LANG) {
  const dict = DICTIONARY[lang] || DICTIONARY[DEFAULT_LANG];
  const list = contractType === "english" ? dict.phases.english : dict.phases.sealed;
  return list[Number(phaseIndex)] ?? "—";
}

export function formatDecodedCustomError(name, args, lang, { fmtEth, short }) {
  const vars = {};
  if (name === "TooEarly" || name === "TooLate") {
    vars.deadline = formatUnixTimestamp(args?.[0], lang);
  } else if (name === "InsufficientDeposit") {
    vars.deposit = fmtEth(args?.[0] ?? 0n);
    vars.value = fmtEth(args?.[1] ?? 0n);
  } else if (name === "BidTooLow") {
    const req = args?.[0] ?? 0n;
    vars.required = req === 1n ? "1 wei (> 0 ETH)" : fmtEth(req);
  } else if (name === "OwnableUnauthorizedAccount" || name === "OwnableInvalidOwner") {
    vars.account = short(args?.[0]);
    vars.owner = short(args?.[0]);
  }
  const key = `errors.${name}`;
  const msg = translate(lang, key, vars);
  return msg !== key ? msg : `${name}(${(args ?? []).join(", ")})`;
}

export function formatEventRecord(record, lang, { fmtEth, short, zeroAddress }) {
  const { name, args, blockNumber, timestamp } = record;
  const timeStr = timestamp ? formatUnixTimestamp(timestamp, lang) : "--:--:--";
  const blockLabel = blockNumber !== undefined && blockNumber !== null
    ? translate(lang, "events.blockTag", { block: blockNumber })
    : "";
  const title = translate(lang, `events.names.${name}`);

  let detail = "";
  if (name === "BidCommitted") {
    const [bidder, commitment, deposit] = args;
    detail = translate(lang, "events.details.BidCommitted", {
      bidder: short(bidder),
      hash: `${String(commitment).slice(0, 12)}…`,
      deposit: fmtEth(deposit),
    });
  } else if (name === "BidRevealed") {
    const [bidder, value, isHighest] = args;
    detail = translate(
      lang,
      isHighest ? "events.details.BidRevealedHighest" : "events.details.BidRevealedStandard",
      { bidder: short(bidder), value: fmtEth(value) }
    );
  } else if (name === "HighestBidIncreased") {
    const [bidder, amount] = args;
    detail = translate(lang, "events.details.HighestBidIncreased", {
      bidder: short(bidder),
      amount: fmtEth(amount),
    });
  } else if (name === "AuctionEnded") {
    const [winner, amount] = args;
    const hasWinner = winner && winner !== zeroAddress && BigInt(amount ?? 0n) > 0n;
    detail = hasWinner
      ? translate(lang, "events.details.AuctionEndedWinner", {
          winner: short(winner),
          amount: fmtEth(amount),
        })
      : translate(lang, "events.details.AuctionEndedNoWinner");
  } else if (name === "Withdrawal") {
    const [account, amount] = args;
    detail = translate(lang, "events.details.Withdrawal", {
      account: short(account),
      amount: fmtEth(amount),
    });
  } else if (name === "AuctionCancelled") {
    detail = translate(lang, "events.details.AuctionCancelled");
  } else if (name === "Paused") {
    detail = translate(lang, "events.details.Paused", { account: short(args?.[0]) });
  } else if (name === "Unpaused") {
    detail = translate(lang, "events.details.Unpaused", { account: short(args?.[0]) });
  } else {
    detail = (args ?? []).map(String).join(", ");
  }

  return {
    metaText: blockLabel ? `${blockLabel} · ${timeStr}` : timeStr,
    eventName: title,
    detailText: detail,
  };
}
