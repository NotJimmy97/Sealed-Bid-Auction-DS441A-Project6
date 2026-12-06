/**
 * Sealed-Bid Auction & Open English Auction — Production EIP-1193 MetaMask DApp
 * Zero-build ES Modules + ethers v6.13.4 + Modular EN/VI i18n.
 * All write transactions strictly require an authenticated MetaMask signer (ethers.BrowserProvider).
 */
import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/dist/ethers.min.js";
import {
  getSavedLang,
  saveLang,
  translate,
  formatDuration,
  formatPhaseLabel,
  formatDecodedCustomError,
  formatEventRecord,
} from "./i18n.js";

const GANACHE_CHAIN_ID = 1337n;
const GANACHE_CHAIN_HEX = "0x539";
const LOCAL_RPC_URL = "http://127.0.0.1:8545";

const FALLBACK_ERROR_IFACE = new ethers.Interface([
  "error TooEarly(uint256 deadline)",
  "error TooLate(uint256 deadline)",
  "error ZeroCommitment()",
  "error ZeroDeposit()",
  "error AlreadyCommitted()",
  "error NoCommitment()",
  "error AlreadyRevealed()",
  "error InvalidReveal()",
  "error InsufficientDeposit(uint256 deposit, uint256 value)",
  "error BidTooLow(uint256 required)",
  "error AuctionAlreadyEnded()",
  "error AuctionCancelledError()",
  "error NothingToWithdraw()",
  "error TransferFailed()",
  "error EnforcedPause()",
  "error ExpectedPause()",
  "error OwnableUnauthorizedAccount(address account)",
  "error OwnableInvalidOwner(address owner)",
  "error SafeCastOverflowedUintDowncast(uint8 bits, uint256 value)",
  "error ReentrancyGuardReentrantCall()",
  "error InvalidBeneficiary()",
  "error InvalidDuration()",
  "error InvalidMinIncrement()",
]);

const $ = (id) => document.getElementById(id);

const state = {
  lang: getSavedLang(),
  activeTab: "sealed", // "sealed" | "english"

  // Connection & providers
  connectionMode: "readonly", // "connected" | "readonly" | "wrong_network" | "disconnected" | "not_deployed"
  wrongChainId: null,
  bannerIssue: null, // null | { kind, vars }
  walletProvider: null,
  injectedEthereum: null,
  boundEthereum: null,
  readProvider: null,
  signer: null,
  account: null,
  walletBalance: null,

  // Contract metadata & read-only instances
  contractsMeta: null,
  sealedRead: null,
  englishRead: null,

  // Cached on-chain snapshots for instant 0ms language re-rendering
  sealedSnap: null,
  englishSnap: null,

  // Block clock interpolation
  lastBlockNumber: null,
  chainTimestamp: null,
  chainSyncedAtMs: 0,
  lastFullRefreshMs: 0,
  rpcFailCount: 0,
  isRefreshing: false,
  uiTimer: null,

  // Structured event ledger per contract
  events: {
    sealed: [],
    english: [],
  },
  seenEventKeys: {
    sealed: new Set(),
    english: new Set(),
  },
  blockTimeCache: new Map(),
};

const t = (key, vars = {}) => translate(state.lang, key, vars);
const short = (addr) => (addr && addr.length >= 10 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "—");

function fmtEth(wei, maxDecimals = 6) {
  const formatted = ethers.formatEther(wei ?? 0n);
  const [whole, frac = ""] = formatted.split(".");
  if (!frac || /^0+$/.test(frac)) return `${whole}.0 ETH`;
  const trimmed = frac.slice(0, maxDecimals).replace(/0+$/, "");
  return `${whole}.${trimmed || "0"} ETH`;
}

function fmtBalanceEth(wei) {
  const formatted = ethers.formatEther(wei ?? 0n);
  const [whole, frac = ""] = formatted.split(".");
  const trimmed = frac.slice(0, 4).replace(/0+$/, "");
  return `${whole}.${trimmed || "0"} ETH`;
}

// ------------------------------------------------------------------
// Toast & Alert Banner
// ------------------------------------------------------------------

function toast(msg, isError = false) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = `show${isError ? " error" : ""}`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    el.className = "";
  }, 6000);
}

function renderBanner() {
  const banner = $("connection-banner");
  const titleEl = $("connection-banner-title");
  const bodyEl = $("connection-banner-body");
  const switchBtn = $("btn-switch-network");
  if (!banner || !titleEl || !bodyEl || !switchBtn) return;

  if (!state.bannerIssue) {
    banner.hidden = true;
    switchBtn.hidden = true;
    return;
  }

  const { kind, vars = {} } = state.bannerIssue;
  banner.hidden = false;
  switchBtn.hidden = kind !== "wrongChain";

  if (kind === "missingContracts") {
    titleEl.textContent = t("banner.missingContractsTitle", vars);
    bodyEl.textContent = t("banner.missingContractsBody", vars);
  } else if (kind === "bytecodeMissing") {
    titleEl.textContent = t("banner.bytecodeMissingTitle", vars);
    bodyEl.textContent = t("banner.bytecodeMissingBody", vars);
  } else if (kind === "rpcOffline") {
    titleEl.textContent = t("banner.rpcOfflineTitle", vars);
    bodyEl.textContent = t("banner.rpcOfflineBody", vars);
  } else if (kind === "wrongChain") {
    titleEl.textContent = t("banner.wrongChainTitle", vars);
    bodyEl.textContent = t("banner.wrongChainBody", vars);
  }
}

// ------------------------------------------------------------------
// Bilingual Translation Engine
// ------------------------------------------------------------------

function applyStaticTranslations() {
  document.documentElement.lang = state.lang;
  document.title = t("meta.title");
  const metaDesc = $("meta-description");
  if (metaDesc) metaDesc.setAttribute("content", t("meta.description"));

  const btnEn = $("btn-lang-en");
  const btnVi = $("btn-lang-vi");
  if (btnEn && btnVi) {
    const isEn = state.lang === "en";
    btnEn.classList.toggle("is-active", isEn);
    btnEn.setAttribute("aria-pressed", String(isEn));
    btnVi.classList.toggle("is-active", !isEn);
    btnVi.setAttribute("aria-pressed", String(!isEn));
  }

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (key) el.setAttribute("placeholder", t(key));
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria");
    if (key) el.setAttribute("aria-label", t(key));
  });

  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (key) el.setAttribute("title", t(key));
  });
}

function setLanguage(lang) {
  if (lang !== "en" && lang !== "vi") return;
  state.lang = lang;
  saveLang(lang);
  applyStaticTranslations();
  renderAllDynamicViews();
}

function renderAllDynamicViews() {
  renderBanner();
  renderWalletBar();
  computeCommitment();
  renderSavedSecretHint();
  renderSealedView();
  renderEnglishView();
  renderClockDisplays();
  renderEventLog();
}

// ------------------------------------------------------------------
// Custom Error Decoder
// ------------------------------------------------------------------

function extractHexErrorData(err) {
  const candidates = [
    err?.data,
    err?.error?.data,
    err?.error?.error?.data,
    err?.info?.error?.data,
    err?.info?.error?.data?.data,
    err?.info?.error?.data?.result,
    err?.info?.error?.originalError?.data,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.startsWith("0x") && c.length >= 10) return c;
  }
  const raw = `${JSON.stringify(err?.info ?? err?.error ?? "")} ${err?.shortMessage ?? ""} ${err?.message ?? ""}`;
  const match = raw.match(/0x[0-9a-fA-F]{8,}/);
  return match ? match[0] : null;
}

function decodeError(err) {
  if (
    err?.code === "ACTION_REJECTED" ||
    err?.code === 4001 ||
    err?.info?.error?.code === 4001
  ) {
    return t("errors.ACTION_REJECTED");
  }
  if (err?.code === "INSUFFICIENT_FUNDS") {
    return t("errors.INSUFFICIENT_FUNDS");
  }

  const combinedMsg = `${err?.shortMessage ?? ""} ${err?.message ?? ""} ${err?.info?.error?.message ?? ""}`;
  if (/nonce has already been used|nonce too low|NONCE_EXPIRED/i.test(combinedMsg)) {
    return t("errors.NONCE_EXPIRED");
  }

  if (err?.revert?.name) {
    return formatDecodedCustomError(err.revert.name, err.revert.args ?? [], state.lang, {
      fmtEth,
      short,
    });
  }

  const hexData = extractHexErrorData(err);
  if (hexData) {
    const interfaces = [
      state.sealedRead?.interface,
      state.englishRead?.interface,
      FALLBACK_ERROR_IFACE,
    ].filter(Boolean);

    for (const iface of interfaces) {
      try {
        const parsed = iface.parseError(hexData);
        if (parsed) {
          return formatDecodedCustomError(parsed.name, parsed.args ?? [], state.lang, {
            fmtEth,
            short,
          });
        }
      } catch {
        /* try next ABI */
      }
    }
  }

  const customMatch = combinedMsg.match(/custom error ['"]?([A-Za-z0-9_]+)\(([^)]*)\)/i);
  if (customMatch) {
    const name = customMatch[1];
    const rawArgs = customMatch[2]
      ? customMatch[2].split(",").map((s) => s.trim())
      : [];
    return formatDecodedCustomError(name, rawArgs, state.lang, { fmtEth, short });
  }

  const innerMsg =
    err?.info?.error?.data?.message ||
    err?.info?.error?.message ||
    err?.error?.data?.message ||
    err?.error?.message ||
    err?.reason;
  const innerCode = err?.info?.error?.code ?? err?.error?.code;
  if (innerMsg) {
    return innerCode !== undefined ? `${innerMsg} (code ${innerCode})` : String(innerMsg);
  }

  return err?.shortMessage || err?.message || String(err);
}

// ------------------------------------------------------------------
// Secret Persistence & Off-Chain Commitment Hash
// ------------------------------------------------------------------

function getSealedAddress() {
  return state.contractsMeta?.sealedBidAuction?.address ?? null;
}

function secretStorageKey(account = state.account, auctionAddr = getSealedAddress()) {
  if (!account || !auctionAddr) return null;
  return `sba:${auctionAddr}:${account}`.toLowerCase();
}

function saveSecretRecord(record) {
  const key = secretStorageKey(record.account ?? state.account, record.auction ?? getSealedAddress());
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(record));
  } catch {
    /* ignore storage quota errors */
  }
}

function loadSecretRecord() {
  const key = secretStorageKey();
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function renderSavedSecretHint() {
  const el = $("saved-secret-hint");
  if (!el) return;
  if (!state.account) {
    el.textContent = t("sealed.savedSecretDisconnected");
    el.classList.remove("is-ready");
    return;
  }
  const rec = loadSecretRecord();
  if (rec && rec.value !== undefined && rec.secret) {
    el.textContent = t("sealed.savedSecretFound", {
      account: short(state.account),
      value: rec.value,
    });
    el.classList.add("is-ready");
  } else {
    el.textContent = t("sealed.savedSecretMissing");
    el.classList.remove("is-ready");
  }
}

function computeCommitment() {
  const out = $("commit-hash");
  if (!out) return null;

  const valueStr = $("commit-value")?.value?.trim() ?? "";
  const secret = $("commit-secret")?.value?.trim() ?? "";
  const auctionAddr = getSealedAddress();

  if (!state.account) {
    out.textContent = t("sealed.hashNeedWallet");
    out.classList.remove("is-valid");
    return null;
  }

  if (!valueStr || Number(valueStr) <= 0 || !ethers.isHexString(secret, 32) || !auctionAddr) {
    out.textContent = t("sealed.hashNeedInputs");
    out.classList.remove("is-valid");
    return null;
  }

  try {
    const value = ethers.parseEther(valueStr);
    if (value <= 0n) {
      out.textContent = t("sealed.hashNeedInputs");
      out.classList.remove("is-valid");
      return null;
    }
    const hash = ethers.solidityPackedKeccak256(
      ["uint256", "bytes32", "address", "address"],
      [value, secret, state.account, auctionAddr]
    );
    out.textContent = hash;
    out.classList.add("is-valid");
    return { value, secret, hash };
  } catch {
    out.textContent = t("sealed.hashNeedInputs");
    out.classList.remove("is-valid");
    return null;
  }
}

// ------------------------------------------------------------------
// Provider & Authentic EIP-1193 MetaMask Connection
// ------------------------------------------------------------------

async function loadContractsJson() {
  const res = await fetch("src/contracts.json", { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

async function probeLocalGanacheRpc() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1400);
    const res = await fetch(LOCAL_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const payload = await res.json();
    const chainId = BigInt(payload.result);
    return new ethers.JsonRpcProvider(LOCAL_RPC_URL, Number(chainId), {
      staticNetwork: true,
      batchMaxCount: 1,
    });
  } catch {
    return null;
  }
}

async function ensureGanacheNetwork() {
  const eth = await discoverEthereumProvider();
  if (!eth) throw new Error(t("toasts.noMetaMask"));
  const chainHex = await eth.request({ method: "eth_chainId" });
  if (BigInt(chainHex) === GANACHE_CHAIN_ID) return;

  try {
    await eth.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: GANACHE_CHAIN_HEX }],
    });
  } catch (switchErr) {
    const errCode = switchErr?.code ?? switchErr?.data?.originalError?.code;
    const isMissingChain =
      errCode === 4902 || /unrecognized chain|wallet_addEthereumChain/i.test(String(switchErr?.message ?? ""));
    if (!isMissingChain) throw switchErr;

    await eth.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: GANACHE_CHAIN_HEX,
          chainName: "Ganache Local",
          rpcUrls: [LOCAL_RPC_URL],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        },
      ],
    });
  }
}

const eip6963Providers = [];
if (typeof window !== "undefined") {
  window.addEventListener("eip6963:announceProvider", (event) => {
    const detail = event?.detail;
    if (!detail?.provider) return;
    if (!eip6963Providers.some((p) => p.provider === detail.provider)) {
      eip6963Providers.push(detail);
    }
    // Strictly prefer genuine MetaMask (io.metamask) and never let Brave Wallet overwrite it
    if (detail.info?.rdns === "io.metamask") {
      state.injectedEthereum = detail.provider;
    } else if (
      !state.injectedEthereum &&
      detail.provider?.isMetaMask &&
      !detail.provider?.isBraveWallet &&
      detail.info?.rdns !== "com.brave.wallet"
    ) {
      state.injectedEthereum = detail.provider;
    }
  });
}

function pickInjectedProvider() {
  if (state.injectedEthereum) return state.injectedEthereum;

  // 1. Exact EIP-6963 MetaMask RDNS
  const exactMetaMask = eip6963Providers.find((d) => d.info?.rdns === "io.metamask");
  if (exactMetaMask) {
    state.injectedEthereum = exactMetaMask.provider;
    return exactMetaMask.provider;
  }

  // 2. Non-Brave EIP-6963 MetaMask-compatible provider
  const nonBrave6963 = eip6963Providers.find(
    (d) => d.provider?.isMetaMask && !d.provider?.isBraveWallet && d.info?.rdns !== "com.brave.wallet"
  );
  if (nonBrave6963) {
    state.injectedEthereum = nonBrave6963.provider;
    return nonBrave6963.provider;
  }

  // 3. Legacy window.ethereum.providers array (prefer MetaMask over Brave Wallet)
  const winEth = window.ethereum;
  if (winEth && Array.isArray(winEth.providers) && winEth.providers.length > 0) {
    const mmLegacy =
      winEth.providers.find((p) => p.isMetaMask && !p.isBraveWallet) || winEth.providers[0];
    state.injectedEthereum = mmLegacy;
    return mmLegacy;
  }

  // 4. Fallback to any EIP-6963 provider or window.ethereum
  if (eip6963Providers.length > 0) return eip6963Providers[0].provider;
  return winEth || null;
}

async function discoverEthereumProvider() {
  if (typeof window !== "undefined" && eip6963Providers.length === 0) {
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  const found = pickInjectedProvider();
  if (found) bindEthereumListeners(found);
  return found;
}

function detachContractListeners() {
  try {
    state.sealedRead?.removeAllListeners();
  } catch {
    /* ignore */
  }
  try {
    state.englishRead?.removeAllListeners();
  } catch {
    /* ignore */
  }
}

async function syncWalletAndProviders() {
  const meta = await loadContractsJson();
  const prevSealedAddr = state.contractsMeta?.sealedBidAuction?.address;
  state.contractsMeta = meta;

  if (!meta?.sealedBidAuction?.address || !meta?.englishAuction?.address) {
    state.connectionMode = "not_deployed";
    state.bannerIssue = { kind: "missingContracts" };
    state.signer = null;
    state.account = null;
    state.walletBalance = null;
    state.sealedRead = null;
    state.englishRead = null;
    renderAllDynamicViews();
    return;
  }

  // Reset cached events if redeployed to a new contract address
  if (
    prevSealedAddr &&
    prevSealedAddr.toLowerCase() !== meta.sealedBidAuction.address.toLowerCase()
  ) {
    state.events.sealed = [];
    state.events.english = [];
    state.seenEventKeys.sealed.clear();
    state.seenEventKeys.english.clear();
  }

  state.bannerIssue = null;
  state.wrongChainId = null;

  const eth = await discoverEthereumProvider();
  const localRpc = await probeLocalGanacheRpc();

  if (eth) {
    try {
      const [accounts, chainHex] = await Promise.all([
        eth.request({ method: "eth_accounts" }),
        eth.request({ method: "eth_chainId" }),
      ]);
      const chainId = BigInt(chainHex);
      const browserProvider = new ethers.BrowserProvider(eth);

      if (Array.isArray(accounts) && accounts.length > 0) {
        state.walletProvider = browserProvider;
        state.account = ethers.getAddress(accounts[0]);

        if (chainId === GANACHE_CHAIN_ID) {
          state.signer = await browserProvider.getSigner();
          // Always prefer direct uncached local Ganache RPC for reads so MetaMask's
          // stale block-number cache after Ganache restarts never breaks getCode/views.
          state.readProvider = localRpc || browserProvider;
          state.connectionMode = "connected";
          state.walletBalance = await state.readProvider.getBalance(state.account);
        } else {
          state.signer = null;
          state.walletBalance = null;
          state.wrongChainId = Number(chainId);
          state.connectionMode = "wrong_network";
          state.bannerIssue = { kind: "wrongChain", vars: { chainId: state.wrongChainId } };
          state.readProvider = localRpc;
        }
      } else {
        // Silent Read-Only state (MetaMask locked or site not yet connected)
        state.walletProvider = null;
        state.signer = null;
        state.account = null;
        state.walletBalance = null;

        if (chainId === GANACHE_CHAIN_ID) {
          state.readProvider = localRpc || browserProvider;
          state.connectionMode = "readonly";
        } else {
          state.readProvider = localRpc;
          state.connectionMode = localRpc ? "readonly" : "disconnected";
        }
      }
    } catch {
      state.signer = null;
      state.account = null;
      state.walletBalance = null;
      state.readProvider = localRpc;
      state.connectionMode = localRpc ? "readonly" : "disconnected";
    }
  } else {
    // Clean Read-Only fallback via Ganache HTTP RPC when MetaMask is not installed
    state.walletProvider = null;
    state.signer = null;
    state.account = null;
    state.walletBalance = null;
    state.readProvider = localRpc;
    state.connectionMode = localRpc ? "readonly" : "disconnected";
  }

  if (!state.readProvider) {
    if (!state.bannerIssue) {
      state.bannerIssue = { kind: "rpcOffline" };
    }
    state.sealedRead = null;
    state.englishRead = null;
    renderAllDynamicViews();
    return;
  }

  // Verify contract bytecode exists on the active chain
  try {
    const code = await state.readProvider.getCode(meta.sealedBidAuction.address);
    if (!code || code === "0x") {
      state.bannerIssue = {
        kind: "bytecodeMissing",
        vars: { address: short(meta.sealedBidAuction.address) },
      };
      state.sealedRead = null;
      state.englishRead = null;
      renderAllDynamicViews();
      return;
    }
  } catch {
    if (!state.bannerIssue) {
      state.bannerIssue = { kind: "rpcOffline" };
    }
    state.sealedRead = null;
    state.englishRead = null;
    renderAllDynamicViews();
    return;
  }

  state.sealedRead = new ethers.Contract(
    meta.sealedBidAuction.address,
    meta.sealedBidAuction.abi,
    state.readProvider
  );
  state.englishRead = new ethers.Contract(
    meta.englishAuction.address,
    meta.englishAuction.abi,
    state.readProvider
  );

  // Event ledger is kept synchronized via refreshAll() + post-tx syncPastEventsForContract()
  // to avoid redundant HTTP eth_getFilterChanges polling loops on JsonRpcProvider.
  detachContractListeners();
  state.rpcFailCount = 0;
  await refreshAll();
}

async function connectMetaMask() {
  const eth = await discoverEthereumProvider();
  if (!eth) {
    toast(t("toasts.noMetaMask"), true);
    return;
  }

  try {
    const wasConnected = state.connectionMode === "connected" && Boolean(state.account);
    await eth.request({ method: "eth_requestAccounts" });
    await ensureGanacheNetwork();
    await syncWalletAndProviders();

    if (state.account) {
      toast(
        wasConnected
          ? t("toasts.walletSynced", {
              account: short(state.account),
              balance: fmtBalanceEth(state.walletBalance ?? 0n),
            })
          : t("toasts.walletConnected", { account: short(state.account) })
      );
    }
  } catch (err) {
    toast(decodeError(err), true);
  }
}

function requireWriteContext(kind) {
  const eth = pickInjectedProvider();
  if (!eth) {
    toast(t("toasts.noMetaMask"), true);
    return null;
  }
  if (!state.account || state.connectionMode !== "connected") {
    toast(t("toasts.connectFirst"), true);
    return null;
  }
  const meta =
    kind === "english"
      ? state.contractsMeta?.englishAuction
      : state.contractsMeta?.sealedBidAuction;
  const readContract = kind === "english" ? state.englishRead : state.sealedRead;
  if (!meta?.address || !meta?.abi || !readContract || !state.readProvider) {
    toast(t("toasts.contractsMissing"), true);
    return null;
  }
  return { eth, meta, readContract };
}

async function getSafeFeeOverrides() {
  const minPriority = 1_000_000_000n; // 1 gwei
  const minMaxFee = 2_000_000_000n; // 2 gwei
  try {
    const provider = state.readProvider || state.walletProvider;
    const latest = provider ? await provider.getBlock("latest") : null;
    if (latest && latest.baseFeePerGas !== null && latest.baseFeePerGas !== undefined) {
      const base = BigInt(latest.baseFeePerGas);
      const calcMax = base * 2n + minPriority;
      return {
        maxPriorityFeePerGas: minPriority,
        maxFeePerGas: calcMax > minMaxFee ? calcMax : minMaxFee,
      };
    }
  } catch {
    /* fallback to safe EIP-1559 defaults */
  }
  return {
    maxPriorityFeePerGas: minPriority,
    maxFeePerGas: minMaxFee,
  };
}

/**
 * Pre-simulates & estimates gas against direct Ganache readProvider (for clean Solidity 0.8.24
 * custom error decoding & zero MetaMask cache staleness), then signs natively via MetaMask EIP-1193.
 */
async function submitContractTx(kind, labelKey, methodName, args = [], value = 0n) {
  const ctx = requireWriteContext(kind);
  if (!ctx) return;
  const { eth, meta, readContract } = ctx;
  const actionLabel = t(`txLabels.${labelKey}`);

  try {
    const data = readContract.interface.encodeFunctionData(methodName, args);
    const estGas = await state.readProvider.estimateGas({
      from: state.account,
      to: meta.address,
      data,
      value,
    });
    const gasLimit = (estGas * 125n) / 100n;
    const fees = await getSafeFeeOverrides();

    // Resolve the exact authorized lowercase address from MetaMask (prevents EIP-1193 code 4100)
    let authorizedAccounts = await eth.request({ method: "eth_accounts" });
    let exactFrom = Array.isArray(authorizedAccounts)
      ? authorizedAccounts.find((a) => a.toLowerCase() === state.account.toLowerCase())
      : null;
    if (!exactFrom) {
      authorizedAccounts = await eth.request({ method: "eth_requestAccounts" });
      exactFrom = Array.isArray(authorizedAccounts)
        ? authorizedAccounts.find((a) => a.toLowerCase() === state.account.toLowerCase()) ||
          authorizedAccounts[0]
        : state.account.toLowerCase();
    }

    const txParams = {
      from: exactFrom,
      to: meta.address,
      data,
      gas: ethers.toQuantity(gasLimit),
      maxPriorityFeePerGas: ethers.toQuantity(fees.maxPriorityFeePerGas),
      maxFeePerGas: ethers.toQuantity(fees.maxFeePerGas),
    };
    if (value > 0n) {
      txParams.value = ethers.toQuantity(value);
    }

    let txHash;
    try {
      txHash = await eth.request({
        method: "eth_sendTransaction",
        params: [txParams],
      });
    } catch (sendErr) {
      // Auto-recover if MetaMask v12+ multichain permissions require re-authorizing on Ganache 1337
      const errCode = sendErr?.code ?? sendErr?.error?.code ?? sendErr?.info?.error?.code;
      if (errCode !== 4100) throw sendErr;
      try {
        await eth.request({
          method: "wallet_requestPermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch {
        /* fallback to eth_requestAccounts if wallet_requestPermissions unsupported */
      }
      const reAuth = await eth.request({ method: "eth_requestAccounts" });
      if (Array.isArray(reAuth) && reAuth[0]) {
        txParams.from = reAuth[0];
      }
      txHash = await eth.request({
        method: "eth_sendTransaction",
        params: [txParams],
      });
    }

    toast(t("toasts.txSubmitted", { action: actionLabel, hash: short(txHash) }));
    const receipt = await state.readProvider.waitForTransaction(txHash);
    if (receipt && receipt.status === 0) {
      throw new Error("Transaction reverted on-chain.");
    }
    await refreshAll();
    toast(t("toasts.txConfirmed", { action: actionLabel }));
  } catch (err) {
    console.error(`[DApp tx error: ${labelKey}]`, err);
    toast(t("toasts.txFailed", { action: actionLabel, reason: decodeError(err) }), true);
  }
}

// ------------------------------------------------------------------
// State Polling & Event History Synchronization
// ------------------------------------------------------------------

async function getBlockTimestampCached(blockNumber) {
  if (blockNumber === undefined || blockNumber === null) return null;
  if (state.blockTimeCache.has(blockNumber)) {
    return state.blockTimeCache.get(blockNumber);
  }
  if (!state.readProvider) return null;
  try {
    const blk = await state.readProvider.getBlock(blockNumber);
    if (blk) {
      const ts = Number(blk.timestamp);
      state.blockTimeCache.set(blockNumber, ts);
      return ts;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function ingestRawLog(contractType, name, args, log) {
  const txHash = log?.transactionHash;
  const logIndex = log?.index ?? log?.logIndex ?? 0;
  const blockNumber = log?.blockNumber ?? null;
  const txIndex = log?.transactionIndex ?? 0;
  const key = txHash ? `${txHash}:${logIndex}`.toLowerCase() : null;

  if (key) {
    if (state.seenEventKeys[contractType].has(key)) return;
    state.seenEventKeys[contractType].add(key);
  }

  const timestamp =
    (await getBlockTimestampCached(blockNumber)) ??
    state.chainTimestamp ??
    Math.floor(Date.now() / 1000);

  const plainArgs = Array.from(args ?? []);
  state.events[contractType].push({
    key,
    contractType,
    name,
    args: plainArgs,
    blockNumber,
    txIndex,
    logIndex,
    timestamp,
    txHash,
  });

  state.events[contractType].sort((a, b) => {
    if ((b.blockNumber ?? 0) !== (a.blockNumber ?? 0)) {
      return (b.blockNumber ?? 0) - (a.blockNumber ?? 0);
    }
    if ((b.txIndex ?? 0) !== (a.txIndex ?? 0)) {
      return (b.txIndex ?? 0) - (a.txIndex ?? 0);
    }
    return (b.logIndex ?? 0) - (a.logIndex ?? 0);
  });

  if (state.activeTab === contractType) {
    renderEventLog();
  }
}

async function syncPastEventsForContract(contractType, contract, eventNames) {
  if (!contract) return;
  try {
    const validNames = eventNames.filter((n) => {
      try {
        return Boolean(contract.interface.getEvent(n));
      } catch {
        return false;
      }
    });
    const batches = await Promise.all(
      validNames.map((n) => contract.queryFilter(contract.filters[n](), 0, "latest"))
    );
    const flat = batches.flat();
    // Pre-warm unique block timestamps in parallel
    const uniqueBlocks = [...new Set(flat.map((ev) => ev.blockNumber).filter((b) => b !== null))];
    await Promise.all(uniqueBlocks.map((b) => getBlockTimestampCached(b)));

    for (const ev of flat) {
      const name = ev.fragment?.name;
      if (!name) continue;
      await ingestRawLog(contractType, name, ev.args, ev);
    }
  } catch {
    /* ignore transient filter errors */
  }
}

async function refreshAll() {
  if (state.isRefreshing || !state.readProvider || !state.sealedRead || !state.englishRead) {
    renderAllDynamicViews();
    return;
  }

  state.isRefreshing = true;
  try {
    const block = await state.readProvider.getBlock("latest");
    if (block) {
      const blkTs = Number(block.timestamp);
      if (
        state.lastBlockNumber !== block.number ||
        state.chainTimestamp === null ||
        blkTs > state.chainTimestamp
      ) {
        state.lastBlockNumber = block.number;
        state.chainTimestamp = blkTs;
        state.chainSyncedAtMs = Date.now();
        state.blockTimeCache.set(block.number, blkTs);
      }
    }

    if (state.connectionMode === "connected" && state.readProvider && state.account) {
      state.walletBalance = await state.readProvider.getBalance(state.account);
    }

    // Read SealedBidAuction state
    const s = state.sealedRead;
    const [
      sPhase,
      sHighestBid,
      sHighestBidder,
      sUnrevealed,
      sOwner,
      sBeneficiary,
      sPaused,
      sEnded,
      sCancelled,
      sBiddingEnd,
      sRevealEnd,
      sPending,
      sMyBid,
    ] = await Promise.all([
      s.currentPhase(),
      s.highestBid(),
      s.highestBidder(),
      s.unrevealedDeposits(),
      s.owner(),
      s.beneficiary(),
      s.paused(),
      s.ended(),
      s.cancelled(),
      s.biddingEnd(),
      s.revealEnd(),
      state.account ? s.pendingReturns(state.account) : Promise.resolve(0n),
      state.account ? s.bids(state.account) : Promise.resolve([ethers.ZeroHash, 0n, false]),
    ]);

    state.sealedSnap = {
      address: state.contractsMeta.sealedBidAuction.address,
      phase: Number(sPhase),
      highestBid: sHighestBid,
      highestBidder: sHighestBidder,
      unrevealedDeposits: sUnrevealed,
      owner: sOwner,
      beneficiary: sBeneficiary,
      paused: Boolean(sPaused),
      ended: Boolean(sEnded),
      cancelled: Boolean(sCancelled),
      biddingEnd: Number(sBiddingEnd),
      revealEnd: Number(sRevealEnd),
      pendingReturns: sPending,
      myBid: {
        commitment: sMyBid[0],
        deposit: sMyBid[1],
        revealed: Boolean(sMyBid[2]),
      },
    };

    // Read EnglishAuction state (supports both upgraded currentPhase/cancelled ABI & baseline ABI)
    const e = state.englishRead;
    const hasEnglishPhaseFn = typeof e.currentPhase === "function";
    const hasEnglishCancelledFn = typeof e.cancelled === "function";
    const hasEnglishCancelTx = Boolean(e.interface.getFunction("cancelAuction"));

    const [
      eHighestBid,
      eHighestBidder,
      eMinIncrement,
      eMinNextBid,
      eOwner,
      eBeneficiary,
      eEnded,
      eBiddingEnd,
      eCancelled,
      ePhaseRaw,
      ePending,
    ] = await Promise.all([
      e.highestBid(),
      e.highestBidder(),
      e.minIncrement(),
      e.minNextBid(),
      e.owner(),
      e.beneficiary(),
      e.ended(),
      e.biddingEnd(),
      hasEnglishCancelledFn ? e.cancelled() : Promise.resolve(false),
      hasEnglishPhaseFn ? e.currentPhase() : Promise.resolve(null),
      state.account ? e.pendingReturns(state.account) : Promise.resolve(0n),
    ]);

    const nowSec = getEstimatedChainNow();
    let derivedEnglishPhase = 0;
    if (ePhaseRaw !== null && ePhaseRaw !== undefined) {
      derivedEnglishPhase = Number(ePhaseRaw);
    } else if (eCancelled) {
      derivedEnglishPhase = 2;
    } else if (eEnded || (nowSec !== null && nowSec >= Number(eBiddingEnd))) {
      derivedEnglishPhase = 1;
    }

    state.englishSnap = {
      address: state.contractsMeta.englishAuction.address,
      phase: derivedEnglishPhase, // 0=Bidding, 1=Ended, 2=Cancelled
      highestBid: eHighestBid,
      highestBidder: eHighestBidder,
      minIncrement: eMinIncrement,
      minNextBid: eMinNextBid,
      owner: eOwner,
      beneficiary: eBeneficiary,
      ended: Boolean(eEnded),
      cancelled: Boolean(eCancelled),
      biddingEnd: Number(eBiddingEnd),
      pendingReturns: ePending,
      supportsCancel: hasEnglishCancelTx,
    };

    await Promise.all([
      syncPastEventsForContract("sealed", s, [
        "BidCommitted",
        "BidRevealed",
        "HighestBidIncreased",
        "AuctionEnded",
        "Withdrawal",
        "AuctionCancelled",
        "Paused",
        "Unpaused",
      ]),
      syncPastEventsForContract("english", e, [
        "HighestBidIncreased",
        "AuctionEnded",
        "Withdrawal",
        "AuctionCancelled",
      ]),
    ]);

    state.rpcFailCount = 0;
    if (state.bannerIssue?.kind === "rpcOffline") {
      state.bannerIssue = null;
    }
    state.lastFullRefreshMs = Date.now();
  } catch {
    state.rpcFailCount += 1;
    state.lastFullRefreshMs = Date.now();
    if (state.rpcFailCount >= 2 && !state.bannerIssue) {
      state.bannerIssue = { kind: "rpcOffline" };
      if (state.connectionMode !== "connected") {
        state.connectionMode = "disconnected";
      }
    }
  } finally {
    state.isRefreshing = false;
    renderAllDynamicViews();
  }
}

// ------------------------------------------------------------------
// Rendering Functions
// ------------------------------------------------------------------

function getEstimatedChainNow() {
  if (state.chainTimestamp === null) return null;
  const elapsed = Math.max(0, Math.floor((Date.now() - state.chainSyncedAtMs) / 1000));
  return state.chainTimestamp + elapsed;
}

function getEffectiveSealedPhase(snap, estNow) {
  if (!snap) return 0;
  if (snap.cancelled || snap.phase === 3) return 3;
  if (snap.ended || (estNow !== null && estNow >= snap.revealEnd)) return 2;
  if (estNow !== null && estNow >= snap.biddingEnd) return 1;
  return snap.phase;
}

function getEffectiveEnglishPhase(snap, estNow) {
  if (!snap) return 0;
  if (snap.cancelled || snap.phase === 2) return 2;
  if (snap.ended || (estNow !== null && estNow >= snap.biddingEnd)) return 1;
  return snap.phase;
}

function renderWalletBar() {
  const netEl = $("network-status");
  const roleEl = $("role-badge");
  const addrEl = $("wallet-address");
  const balEl = $("wallet-balance");
  const btnEl = $("btn-connect");

  if (netEl) {
    if (state.connectionMode === "connected") {
      netEl.textContent = t("wallet.ganacheConnected");
      netEl.className = "pill pill-ok";
    } else if (state.connectionMode === "wrong_network") {
      netEl.textContent = t("wallet.wrongNetwork", { chainId: state.wrongChainId ?? "?" });
      netEl.className = "pill pill-warn";
    } else if (state.connectionMode === "readonly") {
      netEl.textContent = t("wallet.readOnlyGanache");
      netEl.className = "pill pill-muted";
    } else if (state.connectionMode === "not_deployed") {
      netEl.textContent = t("wallet.notDeployed");
      netEl.className = "pill pill-warn";
    } else {
      netEl.textContent = t("wallet.disconnected");
      netEl.className = "pill pill-warn";
    }
  }

  // On-chain role badge derived strictly from active contract's owner/beneficiary vs connected wallet
  const activeSnap = state.activeTab === "english" ? state.englishSnap : state.sealedSnap;
  if (roleEl) {
    if (!state.account) {
      roleEl.textContent =
        state.connectionMode === "readonly"
          ? t("wallet.roleReadOnly")
          : t("wallet.roleDisconnected");
      roleEl.className = "pill pill-muted";
    } else if (
      activeSnap?.owner &&
      state.account.toLowerCase() === activeSnap.owner.toLowerCase()
    ) {
      roleEl.textContent = t("wallet.roleOwner");
      roleEl.className = "pill pill-owner";
    } else if (
      activeSnap?.beneficiary &&
      state.account.toLowerCase() === activeSnap.beneficiary.toLowerCase()
    ) {
      roleEl.textContent = t("wallet.roleBeneficiary");
      roleEl.className = "pill pill-owner";
    } else {
      roleEl.textContent = t("wallet.roleBidder");
      roleEl.className = "pill pill-ok";
    }
  }

  if (addrEl) {
    if (state.account) {
      addrEl.textContent = short(state.account);
      addrEl.title = state.account;
    } else {
      addrEl.textContent = t("wallet.addressPlaceholder");
      addrEl.removeAttribute("title");
    }
  }

  if (balEl) {
    if (state.connectionMode === "connected" && state.walletBalance !== null) {
      balEl.hidden = false;
      balEl.textContent = fmtBalanceEth(state.walletBalance);
    } else {
      balEl.hidden = true;
    }
  }

  if (btnEl) {
    if (state.connectionMode === "wrong_network") {
      btnEl.textContent = t("wallet.switchNetwork");
      btnEl.className = "btn btn-primary";
    } else if (state.connectionMode === "connected") {
      btnEl.textContent = t("wallet.connected");
      btnEl.className = "btn btn-connected";
    } else {
      btnEl.textContent = t("wallet.connect");
      btnEl.className = "btn btn-primary";
    }
  }
}

function renderSealedStepper(phase) {
  const s1 = $("step-bidding");
  const s2 = $("step-reveal");
  const s3 = $("step-ended");
  if (!s1 || !s2 || !s3) return;

  [s1, s2, s3].forEach((el) => {
    el.classList.remove("is-active", "is-complete", "is-cancelled");
    el.removeAttribute("aria-current");
  });

  if (phase === 3) {
    s1.classList.add("is-cancelled");
    return;
  }
  if (phase === 0) {
    s1.classList.add("is-active");
    s1.setAttribute("aria-current", "step");
  } else if (phase === 1) {
    s1.classList.add("is-complete");
    s2.classList.add("is-active");
    s2.setAttribute("aria-current", "step");
  } else {
    s1.classList.add("is-complete");
    s2.classList.add("is-complete");
    s3.classList.add("is-active");
    s3.setAttribute("aria-current", "step");
  }
}

function renderResultBanner(prefix, snap, isEndedPhase, isCancelledPhase) {
  const banner = $(`${prefix}-result-banner`);
  const eyebrow = $(`${prefix}-result-eyebrow`);
  const title = $(`${prefix}-result-title`);
  const sub = $(`${prefix}-result-sub`);
  const pill = $(`${prefix}-result-pill`);
  if (!banner || !eyebrow || !title || !sub || !pill) return;

  if (!snap || (!isEndedPhase && !isCancelledPhase)) {
    banner.hidden = true;
    return;
  }

  banner.hidden = false;
  banner.classList.remove("is-cancelled", "is-pending");
  eyebrow.textContent = t("sealed.resultEyebrow");

  if (isCancelledPhase) {
    banner.classList.add("is-cancelled");
    title.textContent = t("sealed.resultCancelledTitle");
    sub.textContent = t("sealed.resultCancelledSub");
    pill.textContent = t("sealed.resultPillCancelled");
    pill.className = "pill pill-warn";
    return;
  }

  const hasWinner =
    snap.highestBidder &&
    snap.highestBidder !== ethers.ZeroAddress &&
    (snap.highestBid ?? 0n) > 0n;
  const isActiveWinner =
    hasWinner &&
    Boolean(state.account) &&
    state.account.toLowerCase() === snap.highestBidder.toLowerCase();

  if (!hasWinner) {
    title.textContent = t("sealed.resultNoWinnerTitle");
  } else if (isActiveWinner) {
    title.textContent = t("sealed.resultYouWonTitle", { amount: fmtEth(snap.highestBid) });
  } else {
    title.textContent = t("sealed.resultWinnerTitle", {
      winner: short(snap.highestBidder),
      amount: fmtEth(snap.highestBid),
    });
  }

  if (snap.ended) {
    sub.textContent = t("sealed.resultSettledSub");
    pill.textContent = isActiveWinner ? t("sealed.resultPillYouWon") : t("sealed.resultPillSettled");
    pill.className = isActiveWinner ? "pill pill-owner" : "pill pill-ok";
  } else {
    banner.classList.add("is-pending");
    sub.textContent =
      prefix === "english" ? t("sealed.resultPendingEnglishSub") : t("sealed.resultPendingSub");
    pill.textContent = t("sealed.resultPillPending");
    pill.className = "pill pill-warn";
  }
}

function renderSealedView() {
  const snap = state.sealedSnap;
  const estNow = getEstimatedChainNow();
  const phase = getEffectiveSealedPhase(snap, estNow);

  renderSealedStepper(phase);
  renderResultBanner("sealed", snap, phase === 2, phase === 3);

  const phaseEl = $("phase-label");
  if (phaseEl) {
    phaseEl.textContent = formatPhaseLabel("sealed", phase, state.lang);
    phaseEl.classList.toggle("is-cancelled", phase === 3);
    phaseEl.classList.toggle("is-ended", phase === 2);
  }

  const pausedEl = $("paused-badge");
  if (pausedEl) {
    pausedEl.hidden = !snap?.paused;
    pausedEl.textContent = t("phases.paused");
  }

  if ($("contract-address")) {
    $("contract-address").textContent =
      snap?.address ?? state.contractsMeta?.sealedBidAuction?.address ?? "—";
  }
  if ($("beneficiary-address")) {
    $("beneficiary-address").textContent = snap?.beneficiary ?? "—";
  }

  if (!snap) return;

  if ($("highest-bid")) $("highest-bid").textContent = fmtEth(snap.highestBid);
  if ($("highest-bidder")) {
    const hasLeader = snap.highestBidder && snap.highestBidder !== ethers.ZeroAddress;
    $("highest-bidder").textContent = hasLeader ? short(snap.highestBidder) : t("status.noLeader");
    $("highest-bidder").title = hasLeader ? snap.highestBidder : "";
  }
  if ($("unrevealed-deposits")) {
    $("unrevealed-deposits").textContent = fmtEth(snap.unrevealedDeposits);
  }

  const myStatusEl = $("my-bid-status");
  if (myStatusEl) {
    if (!state.account) {
      myStatusEl.textContent = t("status.connectToInspect");
    } else if (snap.myBid.commitment === ethers.ZeroHash) {
      myStatusEl.textContent = t("status.noCommitment");
    } else if (snap.cancelled && !snap.myBid.revealed && snap.myBid.deposit > 0n) {
      myStatusEl.textContent = t("status.cancelledRefundReady", {
        deposit: fmtEth(snap.myBid.deposit),
      });
    } else if (snap.myBid.revealed) {
      myStatusEl.textContent = t("status.revealedStatus", {
        deposit: fmtEth(snap.myBid.deposit),
        hash: `${snap.myBid.commitment.slice(0, 10)}…`,
      });
    } else {
      myStatusEl.textContent = t("status.committedStatus", {
        deposit: fmtEth(snap.myBid.deposit),
        hash: `${snap.myBid.commitment.slice(0, 10)}…`,
      });
    }
  }

  // Withdrawable balance (accounts for unrevealed deposit refund when auction is cancelled)
  const cancelledExtra =
    snap.cancelled && !snap.myBid.revealed && snap.myBid.deposit > 0n ? snap.myBid.deposit : 0n;
  const totalWithdrawable = (snap.pendingReturns ?? 0n) + cancelledExtra;
  if ($("pending-returns")) {
    $("pending-returns").textContent =
      cancelledExtra > 0n
        ? t("sealed.pendingIncludesCancelled", { amount: fmtEth(totalWithdrawable) })
        : fmtEth(totalWithdrawable);
  }

  // Finalize Auction button & hint
  const canFinalize =
    !snap.ended && !snap.cancelled && estNow !== null && estNow >= snap.revealEnd;
  const finalizeBtn = $("btn-auction-end");
  const finalizeHint = $("sealed-finalize-hint");
  if (finalizeBtn) {
    finalizeBtn.disabled = !canFinalize;
    finalizeBtn.classList.toggle("btn-ready", canFinalize);
  }
  if (finalizeHint) {
    finalizeHint.classList.toggle("is-ready", canFinalize);
    if (snap.cancelled) {
      finalizeHint.textContent = t("sealed.finalizeCancelledHint");
    } else if (snap.ended) {
      finalizeHint.textContent = t("sealed.finalizeSettledHint");
    } else if (canFinalize) {
      finalizeHint.textContent = t("sealed.finalizeReadyHint");
    } else {
      finalizeHint.textContent = t("sealed.finalizeWaitHint");
    }
  }

  // Governance controls (onlyOwner)
  const isOwner =
    Boolean(state.account) &&
    state.connectionMode === "connected" &&
    Boolean(snap.owner) &&
    state.account.toLowerCase() === snap.owner.toLowerCase();

  if ($("owner-address")) {
    $("owner-address").textContent = snap.owner ?? "—";
  }
  const authBadge = $("owner-auth-badge");
  if (authBadge) {
    authBadge.textContent = isOwner ? t("sealed.authOwnerBadge") : t("sealed.ownerOnlyBadge");
    authBadge.className = isOwner ? "pill pill-owner" : "pill pill-muted";
  }
  if ($("btn-pause")) {
    $("btn-pause").disabled = !isOwner || snap.paused || snap.ended || snap.cancelled;
  }
  if ($("btn-unpause")) {
    $("btn-unpause").disabled = !isOwner || !snap.paused;
  }
  if ($("btn-cancel")) {
    $("btn-cancel").disabled = !isOwner || phase !== 0 || snap.cancelled;
  }
}

function renderEnglishView() {
  const snap = state.englishSnap;
  const estNow = getEstimatedChainNow();
  const phase = getEffectiveEnglishPhase(snap, estNow);

  renderResultBanner("english", snap, phase === 1, phase === 2);

  const phaseEl = $("english-phase-label");
  if (phaseEl) {
    phaseEl.textContent = formatPhaseLabel("english", phase, state.lang);
    phaseEl.classList.toggle("is-cancelled", phase === 2);
    phaseEl.classList.toggle("is-ended", phase === 1);
  }

  if ($("english-contract-address")) {
    $("english-contract-address").textContent =
      snap?.address ?? state.contractsMeta?.englishAuction?.address ?? "—";
  }
  if ($("english-beneficiary-address")) {
    $("english-beneficiary-address").textContent = snap?.beneficiary ?? "—";
  }

  if (!snap) return;

  if ($("english-highest-bid")) {
    $("english-highest-bid").textContent = fmtEth(snap.highestBid);
  }
  if ($("english-highest-bidder")) {
    const hasLeader = snap.highestBidder && snap.highestBidder !== ethers.ZeroAddress;
    $("english-highest-bidder").textContent = hasLeader
      ? short(snap.highestBidder)
      : t("status.noLeader");
    $("english-highest-bidder").title = hasLeader ? snap.highestBidder : "";
  }
  if ($("english-min-increment")) {
    $("english-min-increment").textContent = fmtEth(snap.minIncrement);
  }
  if ($("english-min-next-bid")) {
    $("english-min-next-bid").textContent =
      snap.minNextBid === 1n ? t("status.oneWeiFloor") : fmtEth(snap.minNextBid);
  }
  if ($("english-pending-returns")) {
    $("english-pending-returns").textContent = fmtEth(snap.pendingReturns);
  }

  const canFinalize =
    !snap.ended && !snap.cancelled && estNow !== null && estNow >= snap.biddingEnd;
  const endBtn = $("btn-english-end");
  const endHint = $("english-finalize-hint");
  if (endBtn) {
    endBtn.disabled = !canFinalize;
    endBtn.classList.toggle("btn-ready", canFinalize);
  }
  if (endHint) {
    endHint.classList.toggle("is-ready", canFinalize);
    if (snap.cancelled) {
      endHint.textContent = t("english.finalizeCancelledHint");
    } else if (snap.ended) {
      endHint.textContent = t("english.finalizeSettledHint");
    } else if (canFinalize) {
      endHint.textContent = t("english.finalizeReadyHint");
    } else {
      endHint.textContent = t("english.finalizeWaitHint");
    }
  }

  const isOwner =
    Boolean(state.account) &&
    state.connectionMode === "connected" &&
    Boolean(snap.owner) &&
    state.account.toLowerCase() === snap.owner.toLowerCase();

  if ($("english-owner-address")) {
    $("english-owner-address").textContent = snap.owner ?? "—";
  }
  const authBadge = $("english-owner-auth-badge");
  if (authBadge) {
    authBadge.textContent = isOwner ? t("sealed.authOwnerBadge") : t("sealed.ownerOnlyBadge");
    authBadge.className = isOwner ? "pill pill-owner" : "pill pill-muted";
  }

  const cancelBtn = $("btn-english-cancel");
  if (cancelBtn) {
    cancelBtn.disabled = !isOwner || phase !== 0 || snap.cancelled || !snap.supportsCancel;
    cancelBtn.title = !snap.supportsCancel ? t("english.cancelUnsupportedHint") : "";
  }
}

function renderClockDisplays() {
  const estNow = getEstimatedChainNow();

  // Sealed-Bid countdown
  const sSnap = state.sealedSnap;
  const sEl = $("countdown");
  if (sEl) {
    if (!sSnap || estNow === null) {
      sEl.textContent = state.readProvider ? t("status.countdownSyncing") : "—";
    } else if (sSnap.cancelled) {
      sEl.textContent = t("status.countdownCancelled");
    } else if (sSnap.ended) {
      sEl.textContent = t("status.countdownSettled");
    } else if (estNow < sSnap.biddingEnd) {
      sEl.textContent = t("status.countdownBidding", {
        time: formatDuration(sSnap.biddingEnd - estNow, state.lang),
      });
    } else if (estNow < sSnap.revealEnd) {
      sEl.textContent = t("status.countdownReveal", {
        time: formatDuration(sSnap.revealEnd - estNow, state.lang),
      });
    } else {
      sEl.textContent = t("status.countdownEnded");
    }
  }

  // English Auction countdown
  const eSnap = state.englishSnap;
  const eEl = $("english-countdown");
  if (eEl) {
    if (!eSnap || estNow === null) {
      eEl.textContent = state.readProvider ? t("status.countdownSyncing") : "—";
    } else if (eSnap.cancelled) {
      eEl.textContent = t("status.countdownCancelled");
    } else if (eSnap.ended) {
      eEl.textContent = t("status.countdownSettled");
    } else if (estNow < eSnap.biddingEnd) {
      eEl.textContent = t("status.countdownBidding", {
        time: formatDuration(eSnap.biddingEnd - estNow, state.lang),
      });
    } else {
      eEl.textContent = t("status.countdownEnded");
    }
  }
}

function renderEventLog() {
  const listEl = $("event-log");
  const contractTag = $("event-log-contract");
  const countEl = $("event-count");
  if (!listEl) return;

  const isEnglish = state.activeTab === "english";
  const records = isEnglish ? state.events.english : state.events.sealed;

  if (contractTag) {
    contractTag.textContent = isEnglish ? "EnglishAuction" : "SealedBidAuction";
  }

  if (countEl) {
    if (records.length === 0) countEl.textContent = t("events.countZero");
    else if (records.length === 1) countEl.textContent = t("events.countOne");
    else countEl.textContent = t("events.countMany", { count: records.length });
  }

  listEl.replaceChildren();
  if (records.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "empty";
    emptyLi.textContent = t("events.empty");
    listEl.appendChild(emptyLi);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const rec of records) {
    const formatted = formatEventRecord(rec, state.lang, {
      fmtEth,
      short,
      zeroAddress: ethers.ZeroAddress,
    });
    const li = document.createElement("li");

    const metaSpan = document.createElement("span");
    metaSpan.className = "ev-meta";
    metaSpan.textContent = `[${formatted.metaText}]`;

    const nameSpan = document.createElement("span");
    nameSpan.className = "ev-name";
    nameSpan.textContent = formatted.eventName;

    const detailSpan = document.createElement("span");
    detailSpan.className = "ev-detail";
    detailSpan.textContent = formatted.detailText;

    li.append(metaSpan, nameSpan, detailSpan);
    frag.appendChild(li);
  }
  listEl.appendChild(frag);
}

// ------------------------------------------------------------------
// Periodic UI & Chain Heartbeat
// ------------------------------------------------------------------

function startHeartbeat() {
  clearInterval(state.uiTimer);
  state.uiTimer = setInterval(() => {
    renderClockDisplays();
    renderSealedView();
    renderEnglishView();

    const nowMs = Date.now();
    if (state.readProvider && nowMs - state.lastFullRefreshMs >= 4000) {
      refreshAll();
    }
  }, 1000);
}

// ------------------------------------------------------------------
// Tabs & User Interactions
// ------------------------------------------------------------------

function switchTab(tabName) {
  if (tabName !== "sealed" && tabName !== "english") return;
  state.activeTab = tabName;

  const isSealed = tabName === "sealed";
  const tabSealed = $("tab-sealed");
  const tabEnglish = $("tab-english");
  const panelSealed = $("panel-sealed");
  const panelEnglish = $("panel-english");

  if (tabSealed && tabEnglish) {
    tabSealed.classList.toggle("is-active", isSealed);
    tabSealed.setAttribute("aria-selected", String(isSealed));
    tabSealed.tabIndex = isSealed ? 0 : -1;

    tabEnglish.classList.toggle("is-active", !isSealed);
    tabEnglish.setAttribute("aria-selected", String(!isSealed));
    tabEnglish.tabIndex = !isSealed ? 0 : -1;
  }

  if (panelSealed) panelSealed.hidden = !isSealed;
  if (panelEnglish) panelEnglish.hidden = isSealed;

  renderWalletBar();
  renderEventLog();
}

function bindDomEvents() {
  // Language toggle
  $("btn-lang-en")?.addEventListener("click", () => setLanguage("en"));
  $("btn-lang-vi")?.addEventListener("click", () => setLanguage("vi"));

  // MetaMask wallet & network switch
  $("btn-connect")?.addEventListener("click", connectMetaMask);
  $("btn-switch-network")?.addEventListener("click", async () => {
    try {
      await ensureGanacheNetwork();
      await syncWalletAndProviders();
      toast(t("toasts.networkSwitched"));
    } catch (err) {
      toast(decodeError(err), true);
    }
  });

  // Tabs + WAI-ARIA keyboard navigation
  $("tab-sealed")?.addEventListener("click", () => switchTab("sealed"));
  $("tab-english")?.addEventListener("click", () => switchTab("english"));
  document.querySelector(".tabs-bar")?.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      ev.preventDefault();
      const next = state.activeTab === "sealed" ? "english" : "sealed";
      switchTab(next);
      $(next === "sealed" ? "tab-sealed" : "tab-english")?.focus();
    }
  });

  // Sealed-Bid: Secret generation & live commitment hash
  $("btn-generate-secret")?.addEventListener("click", () => {
    const secretInput = $("commit-secret");
    if (!secretInput) return;
    secretInput.value = ethers.hexlify(ethers.randomBytes(32));
    computeCommitment();
    toast(t("toasts.secretGenerated"));
  });

  ["commit-value", "commit-secret"].forEach((id) => {
    $(id)?.addEventListener("input", computeCommitment);
  });

  // Sealed-Bid: Submit Commit
  $("btn-commit")?.addEventListener("click", () => {
    if (!requireWriteContext("sealed")) return;

    const c = computeCommitment();
    if (!c) {
      toast(t("toasts.invalidCommitInputs"), true);
      return;
    }

    const depositRaw = ($("commit-deposit")?.value?.trim() || $("commit-value")?.value?.trim()) ?? "";
    let deposit;
    try {
      deposit = ethers.parseEther(depositRaw);
    } catch {
      toast(t("toasts.invalidCommitInputs"), true);
      return;
    }

    if (deposit < c.value) {
      toast(t("toasts.depositBelowBid"), true);
      return;
    }

    // Persist secret to localStorage BEFORE sending transaction so user never loses deposit on tab close
    saveSecretRecord({
      version: 1,
      value: ethers.formatEther(c.value),
      deposit: ethers.formatEther(deposit),
      secret: c.secret,
      commitment: c.hash,
      auction: getSealedAddress(),
      account: state.account,
      savedAt: new Date().toISOString(),
    });
    renderSavedSecretHint();

    submitContractTx("sealed", "commit", "commitBid", [c.hash], deposit);
  });

  // Sealed-Bid: Export Secret (.json)
  $("btn-download-secret")?.addEventListener("click", () => {
    const computed = computeCommitment();
    const fallbackValue = $("commit-value")?.value?.trim() ?? "";
    const fallbackSecret = $("commit-secret")?.value?.trim() ?? "";

    let rec = null;
    if (computed) {
      rec = {
        version: 1,
        value: ethers.formatEther(computed.value),
        secret: computed.secret,
        commitment: computed.hash,
        auction: getSealedAddress(),
        account: state.account,
        exportedAt: new Date().toISOString(),
      };
    } else if (fallbackValue && Number(fallbackValue) > 0 && ethers.isHexString(fallbackSecret, 32)) {
      rec = {
        version: 1,
        value: fallbackValue,
        secret: fallbackSecret,
        commitment: null,
        auction: getSealedAddress(),
        account: state.account,
        exportedAt: new Date().toISOString(),
      };
    } else {
      rec = loadSecretRecord();
    }

    if (!rec || !rec.secret) {
      toast(t("toasts.noSecretToExport"), true);
      return;
    }

    const acctTag = state.account ? short(state.account).replace("…", "-") : "draft";
    const blob = new Blob([JSON.stringify(rec, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sealed-bid-secret-${acctTag}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast(t("toasts.secretExported", { account: state.account ? short(state.account) : "local" }));
  });

  // Sealed-Bid: Auto-Fill Saved Secret
  $("btn-load-secret")?.addEventListener("click", () => {
    if (!state.account) {
      toast(t("toasts.connectFirst"), true);
      return;
    }
    const rec = loadSecretRecord();
    if (!rec || rec.value === undefined || !rec.secret) {
      toast(t("toasts.noSavedSecret", { account: short(state.account) }), true);
      return;
    }
    $("reveal-value").value = rec.value;
    $("reveal-secret").value = rec.secret;
    toast(t("toasts.secretLoaded", { value: rec.value }));
  });

  // Sealed-Bid: Import Secret (.json)
  $("btn-import-secret")?.addEventListener("click", () => {
    $("import-secret-file")?.click();
  });

  $("import-secret-file")?.addEventListener("change", async (ev) => {
    const input = ev.target;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valStr = String(parsed?.value ?? "").trim();
      const secStr = String(parsed?.secret ?? "").trim();

      const wei = ethers.parseEther(valStr);
      if (wei <= 0n || !ethers.isHexString(secStr, 32)) {
        throw new Error("Invalid backup fields");
      }

      $("reveal-value").value = valStr;
      $("reveal-secret").value = secStr;

      const currentAuction = getSealedAddress();
      const mismatch =
        parsed.auction &&
        currentAuction &&
        String(parsed.auction).toLowerCase() !== currentAuction.toLowerCase();

      if (!mismatch && state.account) {
        saveSecretRecord({
          version: 1,
          value: valStr,
          secret: secStr,
          commitment: parsed.commitment ?? null,
          auction: currentAuction,
          account: state.account,
          savedAt: new Date().toISOString(),
        });
        renderSavedSecretHint();
      }

      toast(
        mismatch
          ? t("toasts.secretImportMismatch", { value: valStr })
          : t("toasts.secretImported", { value: valStr }),
        Boolean(mismatch)
      );
    } catch {
      toast(t("toasts.secretImportInvalid"), true);
    } finally {
      input.value = "";
    }
  });

  // Sealed-Bid: Reveal Bid
  $("btn-reveal")?.addEventListener("click", () => {
    if (!requireWriteContext("sealed")) return;

    const valStr = $("reveal-value")?.value?.trim() ?? "";
    const secStr = $("reveal-secret")?.value?.trim() ?? "";
    if (!valStr || !ethers.isHexString(secStr, 32)) {
      toast(t("toasts.invalidRevealInputs"), true);
      return;
    }

    let valueWei;
    try {
      valueWei = ethers.parseEther(valStr);
      if (valueWei <= 0n) throw new Error("Zero value");
    } catch {
      toast(t("toasts.invalidRevealInputs"), true);
      return;
    }

    submitContractTx("sealed", "reveal", "revealBid", [valueWei, secStr]);
  });

  // Sealed-Bid: Withdraw & Finalize
  $("btn-withdraw")?.addEventListener("click", () => {
    submitContractTx("sealed", "withdraw", "withdraw");
  });

  $("btn-auction-end")?.addEventListener("click", () => {
    submitContractTx("sealed", "finalize", "auctionEnd");
  });

  // Sealed-Bid: Governance (onlyOwner)
  $("btn-pause")?.addEventListener("click", () => {
    submitContractTx("sealed", "pause", "pause");
  });

  $("btn-unpause")?.addEventListener("click", () => {
    submitContractTx("sealed", "unpause", "unpause");
  });

  $("btn-cancel")?.addEventListener("click", () => {
    submitContractTx("sealed", "cancel", "cancelAuction");
  });

  // Open English Auction: Quick-fill Min Next Bid & Place Open Bid
  $("btn-english-min-fill")?.addEventListener("click", () => {
    const snap = state.englishSnap;
    const input = $("english-bid-amount");
    if (!input) return;

    let fillWei = 0n;
    if (snap) {
      fillWei =
        snap.minNextBid === 1n && snap.minIncrement > 0n
          ? snap.minIncrement
          : snap.minNextBid;
    } else {
      fillWei = ethers.parseEther("0.01");
    }

    const ethStr = ethers.formatEther(fillWei);
    input.value = ethStr;
    toast(t("toasts.minBidFilled", { amount: ethStr }));
  });

  $("btn-english-bid")?.addEventListener("click", () => {
    if (!requireWriteContext("english")) return;

    const amtStr = $("english-bid-amount")?.value?.trim() ?? "";
    let amtWei;
    try {
      amtWei = ethers.parseEther(amtStr);
      if (amtWei <= 0n) throw new Error("Non-positive");
    } catch {
      toast(t("toasts.invalidOpenBid"), true);
      return;
    }

    submitContractTx("english", "openBid", "bid", [], amtWei);
  });

  $("btn-english-withdraw")?.addEventListener("click", () => {
    submitContractTx("english", "withdraw", "withdraw");
  });

  $("btn-english-end")?.addEventListener("click", () => {
    submitContractTx("english", "finalize", "auctionEnd");
  });

  $("btn-english-cancel")?.addEventListener("click", () => {
    const ctx = requireWriteContext("english");
    if (!ctx) return;
    if (!ctx.readContract.interface.getFunction("cancelAuction")) {
      toast(t("english.cancelUnsupportedHint"), true);
      return;
    }
    submitContractTx("english", "cancel", "cancelAuction");
  });

  // EIP-1193 listeners are attached dynamically via bindEthereumListeners(eth)
}

function bindEthereumListeners(eth) {
  if (!eth?.on || state.boundEthereum === eth) return;
  state.boundEthereum = eth;

  eth.on("accountsChanged", async (accounts) => {
    const prevAccount = state.account;
    await syncWalletAndProviders();
    if (!accounts || accounts.length === 0) {
      toast(t("toasts.walletDisconnected"));
    } else if (!prevAccount || prevAccount.toLowerCase() !== accounts[0].toLowerCase()) {
      toast(t("toasts.accountSwitched", { account: short(accounts[0]) }));
    }
  });

  eth.on("chainChanged", async () => {
    await syncWalletAndProviders();
    if (state.connectionMode === "connected") {
      toast(t("toasts.networkSwitched"));
    }
  });
}

// ------------------------------------------------------------------
// Bootstrap
// ------------------------------------------------------------------

async function bootstrap() {
  applyStaticTranslations();
  bindDomEvents();
  startHeartbeat();
  await syncWalletAndProviders();
}

bootstrap();
