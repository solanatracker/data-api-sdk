// Core interfaces for the Solana Tracker Data API

export interface TokenInfo {
  name: string;
  symbol: string;
  mint: string;
  uri?: string;
  decimals: number;
  description?: string;
  image?: string;
  hasFileMetaData?: boolean;
  strictSocials?: {
    twitter?: string;
    telegram?: string;
    discord?: string;
    website?: string;
  };
  showName?: boolean;
  twitter?: string;
  telegram?: string;
  website?: string;
  discord?: string;
  createdOn?: string;
  creation?: {
    creator: string;
    created_tx: string;
    created_time: number;
  };
  [key: string]: any;
}

export interface TokenSecurity {
  freezeAuthority: string | null;
  mintAuthority: string | null;
}

export interface TokenPoolTxns {
  buys: number;
  sells: number;
  total: number;
  volume: number;
  volume24h: number;  // New field
}


export interface TokenValuePair {
  quote: number;
  usd: number;
}

export interface LaunchpadLiquidity {
  amount: number;
  usd: number;
}

export interface Launchpad {
  name: string;
  url: string;
  logo: string;
  baseLiquidity: LaunchpadLiquidity;
  quoteLiquidity: LaunchpadLiquidity;
}

export interface MeteoraCurveLiquidity {
  base?: number;  // For baseLiquidity
  quote?: number; // For quoteLiquidity
  usd: number;
}

export interface MeteoraCurve {
  baseLiquidity: MeteoraCurveLiquidity;
  quoteLiquidity: MeteoraCurveLiquidity;
  fee: number;
  name?: string;  // Optional
  url?: string;   // Optional
  logo?: string;  // Optional
}

/** Exact wallet entry returned on the Data API wire. */
export interface RiskWalletWire {
  /** Wallet public key */
  wallet: string;
  /** Token balance held by this wallet (UI amount) */
  balance: number;
  /** Percent of supply held by this wallet */
  percentage: number;
}

/** SDK-normalized risk wallet with the legacy `address` alias. */
export interface RiskWallet {
  /**
   * Correct wire field. Optional in this compatibility type so 0.3.x object
   * literals containing only `address` continue to compile. SDK responses
   * always populate it; use `RiskWalletWire` for the exact wire shape.
   */
  wallet?: string;
  /**
   * @deprecated Use `wallet`. Retained as a normalized SDK alias for 0.3.x
   * compatibility; the Data API wire response uses `wallet`.
   */
  address: string;
  balance: number;
  percentage: number;
}

export interface RiskCategory {
  count: number;
  totalBalance: number;
  totalPercentage: number;
  wallets: RiskWallet[];
}

/**
 * How an insider is linked to the token's creator.
 * - `creatorFunded`: the creator funded the wallet, directly or through other wallets.
 * - `fundedCreator`: the wallet funded the creator, directly or through other wallets.
 * - `sharedFunder`: one private wallet funded both.
 * - `creatorSent`: the creator sent it SOL at or before its first buy, around launch.
 * - `batch`: one of a batch of wallets funded with the same amount, tied to the creator.
 * - `cluster`: one of a batch of same-amount wallets from a private funder, with no tie to the creator, that trade little else.
 * - `creatorPaid`: the creator paid the fee of its buy.
 * - `insiderPaid`: another insider paid the fee of its buy.
 * - `receivedFromCreator` / `receivedFromInsider`: never bought, got the token by a transfer from the creator or an insider.
 */
export type InsiderLink =
  | 'creatorFunded'
  | 'fundedCreator'
  | 'sharedFunder'
  | 'creatorSent'
  | 'batch'
  | 'cluster'
  | 'creatorPaid'
  | 'insiderPaid'
  | 'receivedFromCreator'
  | 'receivedFromInsider';

/** Fields that say how an insider is linked to the creator. Absent on lists from before December 11, 2026. */
export interface InsiderLinkFields {
  /** How the wallet is linked to the creator. */
  link?: InsiderLink;
  /**
   * The wallet the link goes through: the creator, the wallet itself for `fundedCreator`,
   * the shared funder, the batch funder, or the other insider.
   */
  via?: string;
}

/** An insider in `risk.insiders.wallets`, with the SDK's legacy `address` alias. */
export interface InsiderRiskWallet extends RiskWallet, InsiderLinkFields {}

/** `risk.insiders`: `count` and the totals cover every insider; `wallets` lists the 30 holding the most. */
export interface InsiderRiskCategory extends RiskCategory {
  wallets: InsiderRiskWallet[];
}

/** An insider of a token: a wallet linked to its creator by funding, transfers or fee payments. */
export interface InsiderWallet extends InsiderLinkFields {
  /** Wallet public key */
  wallet: string;
  /** Tokens the wallet holds now (UI amount) */
  balance: number;
  /** Percent of the supply the wallet holds now */
  percentage: number;
}

/** `getTokenInsiders()`: every insider of a token, the ones holding the most first. */
export interface InsidersResponse {
  /** Number of insiders found */
  total: number;
  /** Tokens all insiders hold now */
  balance: number;
  /** Percent of the supply all insiders hold now */
  percentage: number;
  /**
   * `true` when the list was found by funding links to the creator. `false` for a list from
   * before December 11, 2026, made by the old rule (holders that never traded); those
   * wallets carry no `link` or `via`.
   */
  linked: boolean;
  wallets: InsiderWallet[];
}

/** A fresh wallet: it first got the token within 24 hours of its first funding. */
export interface FreshWallet {
  /** Wallet public key */
  wallet: string;
  /** Tokens the wallet got first (UI amount) */
  initialBalance: number;
  /** That first amount as a percent of the supply */
  initialPercentage: number;
  /** Tokens the wallet holds now (UI amount) */
  balance: number;
  /** Percent of the supply the wallet holds now */
  percentage: number;
  /** When the wallet was created (its first funding), Unix milliseconds; null when that time isn't known */
  createdAt: number | null;
  /** When the wallet first got the token, by a buy or a transfer, Unix milliseconds */
  buyTime: number;
}

/** `getTokenFreshWallets()`: up to 500 fresh wallets, the ones holding the most first. */
export interface FreshWalletsResponse {
  /** Number of fresh wallets ever found, including ones beyond the 500 returned */
  total: number;
  /** Tokens fresh wallets hold now */
  balance: number;
  /** Percent of the supply fresh wallets hold now */
  percentage: number;
  /** Tokens all fresh wallets got first */
  initialBalance: number;
  /** That first amount as a percent of the supply */
  initialPercentage: number;
  wallets: FreshWallet[];
}

/**
 * `risk.fresh`: `count` and the totals cover every fresh wallet; `wallets` lists up to 30
 * holding the most, but can be empty for tokens with several hundred fresh wallets.
 * Use `getTokenFreshWallets()` for the full list.
 */
export interface FreshCategory {
  count: number;
  /** Tokens fresh wallets hold now */
  totalBalance: number;
  /** Percent of the supply fresh wallets hold now */
  totalPercentage: number;
  /** Tokens fresh wallets got first */
  totalInitialBalance: number;
  /** That first amount as a percent of the supply */
  totalInitialPercentage: number;
  wallets: FreshWallet[];
}

export interface BundlerWallet {
  wallet: string;
  initialBalance: number;
  initialPercentage: number;
  balance: number;
  percentage: number;
  bundleTime: number;
}

export interface BundlersCategory {
  count: number;
  totalBalance: number;
  totalPercentage: number;
  totalInitialBalance: number;
  totalInitialPercentage: number;
  wallets: BundlerWallet[];
}

export interface BundlersResponse {
  total: number;
  balance: number;
  percentage: number;
  initialBalance: number;
  initialPercentage: number;
  wallets: BundlerWallet[];
}

export interface MultiTokensResponse {
  tokens: {
    [tokenAddress: string]: TokenDetailResponse;
  };
}

export interface PoolInfo {
  poolId: string;
  liquidity: TokenValuePair;
  price: TokenValuePair;
  tokenSupply: number;
  lpBurn: number;
  tokenAddress: string;
  marketCap: TokenValuePair;
  market: string;
  quoteToken: string;
  decimals: number;
  security: TokenSecurity;
  lastUpdated: number;
  deployer?: string;
  txns?: TokenPoolTxns;  // Now includes volume24h
  curvePercentage?: number;
  curve?: string;
  createdAt?: number;
  bundleId?: string;
  launchpad?: Launchpad;
  meteoraCurve?: MeteoraCurve;
  raydium?: {
    baseLiquidity: number;
    quoteLiquidity: number;
  };
  heaven?: {
    baseLiquidity: number;
    quoteLiquidity: number;
    is_migrated: boolean;
    migrationTime?: number; 
  };
  pumpfun?: {
    tokenProgram?: string;
    isMayhemMode?: boolean;
    /** Quote mint of the curve. Pump.fun v3 coins can be quoted in another Pump.fun coin. */
    quoteMint?: string;
    /** 0 when quoted in SOL or a stablecoin; the quote coin's depth + 1 when quoted in a Pump.fun coin. */
    quoteDepth?: number;
  };
  'pumpfun-amm'?: {
    tokenProgram?: string;
    isMayhemMode?: boolean;
  };
  /** Pool creation data - only present on new/graduated pool messages */
  creation?: {
    creator: string;
    created_tx: string;
    created_time: number;
  };
}

export interface PriceChangeData {
  priceChangePercentage: number;
}

export interface TokenEvents {
  "1m"?: PriceChangeData;
  "5m"?: PriceChangeData;
  "15m"?: PriceChangeData;
  "30m"?: PriceChangeData;
  "1h"?: PriceChangeData;
  "2h"?: PriceChangeData;
  "3h"?: PriceChangeData;
  "4h"?: PriceChangeData;
  "5h"?: PriceChangeData;
  "6h"?: PriceChangeData;
  "12h"?: PriceChangeData;
  "24h"?: PriceChangeData;
}

export interface DevHolding {
  percentage: number;
  amount: number;
}

export interface RiskFees {
  jito?: number;
  network?: number;
  bloom?: number;
  maestro?: number;
  soltradingbot?: number;
  bullx?: number;
  photon?: number;
  trojan?: number;
  padre?: number;
  nextblock?: number;
  totalTrading?: number;
  totalTips?: number;
  total?: number;
  [key: string]: number | undefined;
}

export interface TokenRisk {
  snipers: RiskCategory;
  /** Wallets linked to the creator by funding, transfers or fee payments. */
  insiders: InsiderRiskCategory;
  /**
   * The wire response may omit this summary. The SDK normalizes omission to an
   * empty category for 0.3.x compatibility; use the dedicated bundlers endpoint
   * for a complete list.
   */
  bundlers: BundlersCategory;
  top10: number;
  dev: DevHolding;
  fees?: RiskFees;
  rugged: boolean;
  risks: TokenRiskFactor[];
  score: number;
  jupiterVerified?: boolean;
}

/** A sniper in `risk.snipers.wallets`, with the SDK's legacy `address` alias. */
export interface SniperRiskWallet extends RiskWallet {
  /** When the wallet first bought, Unix milliseconds */
  buyTime?: number;
}

/** `risk.snipers`: sniper wallets, the ones holding the most first. */
export interface SniperRiskCategory extends RiskCategory {
  wallets: SniperRiskWallet[];
}

/** `risk.dev`: the creator's holding, and what it sold once it has sold some of the token. */
export interface RiskDevHolding extends DevHolding {
  /** Percent of the tokens the creator bought that it sold; null when it has no recorded buys */
  soldPercentage?: number | null;
  /**
   * Of the tokens the creator bought in the first 5 minutes after launch, the percent it sold
   * in that time; null when it bought none then
   */
  soldEarlyPercentage?: number | null;
  /** USD value of what the creator sold */
  soldUsd?: number;
  /** Time of the creator's first sell, Unix seconds */
  firstSellTime?: number | null;
}

/** `risk.creator`: the creator's launches and first funding. */
export interface RiskCreator {
  /** Tokens the creator launched in the last 30 days */
  tokens30d: number;
  /** Tokens the creator launched in the last 7 days */
  tokens7d: number;
  /** Tokens the creator launched in the last 24 hours */
  tokens24h: number;
  /**
   * Other creators that launched in the last 24 hours and were first funded by the same
   * wallet; exchange wallets are not counted
   */
  funderCreators: number | null;
  /** The creator's first funding, in SOL; a funding in tokens counts at its SOL value at that hour */
  firstFundingSol: number | null;
  /** The token of that first funding, when it wasn't SOL */
  firstFundingMint: string | null;
  /** When the creator was first funded, Unix seconds */
  fundedAt: number | null;
  /** The wallet that first funded the creator */
  funder: string | null;
}

/** `risk.token2022`: the mint's risky Token-2022 extensions. Each key is present only when it applies. */
export interface RiskToken2022 {
  /** Permanent delegate: an address that can move or burn any holder's tokens */
  pd?: string;
  /** Non-transferable: holders cannot sell or send it */
  nt?: 1;
  /** New token accounts start frozen */
  fz?: 1;
  /** Pausable: the pause authority, or `'paused'` */
  pa?: string;
  /** Transfer hook program */
  th?: string;
  /** Transfer hook authority */
  tha?: string;
  /** Transfer fee, in basis points */
  fb?: number;
  /** The transfer fee has an authority that can change it */
  fa?: 1;
}

/**
 * The `risk` object of token responses and of the `risk:{token}` room: `TokenRisk` plus
 * `fresh`, `creator`, `token2022`, the creator's sells on `dev` and `buyTime` on sniper
 * wallets, each of which may be absent.
 * A Jupiter-verified token has `jupiterVerified: true`, no `fresh`, `creator` or `token2022`,
 * an empty `risks` list and a score of 0.
 */
export interface TokenRiskWithFresh extends TokenRisk {
  /** Sniper wallets, with when each first bought. */
  snipers: SniperRiskCategory;
  /** Wallets that first got the token within 24 hours of their first funding. */
  fresh?: FreshCategory;
  /** The creator's holding; the sold fields appear once the creator has sold some of the token. */
  dev: RiskDevHolding;
  /** The creator's launches and first funding. Present when the creator is known. */
  creator?: RiskCreator;
  /** The mint's risky Token-2022 extensions. Present only when it has one. */
  token2022?: RiskToken2022;
}

export interface TokenRiskFactor {
  name: string;
  description: string;
  value?: string | number;
  level: "warning" | "danger";
  score: number;
}

export interface TokenDetailResponse {
  token: TokenInfo;
  pools: PoolInfo[];
  events: TokenEvents;
  risk: TokenRiskWithFresh;
  buys: number;
  sells: number;
  txns: number;
  holders?: number;
}

export interface Holder {
  wallet: string;
  amount: number;
  value: TokenValuePair;
  percentage: number;
}

export interface TopHolder {
  address: string;
  amount: number;
  percentage: number;
  value: TokenValuePair;
}

/**
 * Flat per-token PnL returned in `/tokens/:tokenAddress/holders?enrich=walletPnl`.
 *
 * Distinct from the nested `PnlV2Position` shape: holder enrichment uses flat
 * field names (`buys`/`sells`, `totalBought`/`totalSold`, `avgBuy`/`avgSell`)
 * for backwards compatibility.
 */
export interface EnrichedTokenPnl {
  realized: number | null;
  unrealized: number | null;
  total: number | null;
  invested: number | null;
  proceeds: number | null;
  buys: number;
  sells: number;
  totalTrades: number;
  roi: number | null;
  /** Current token balance (native units). */
  balance: number | null;
  /** Cost basis of remaining held tokens (USD). */
  costBasis: number | null;
  /** Current USD value of held tokens. */
  value: number | null;
  /** Current token price (USD). */
  price: number | null;
  /** Total tokens purchased (native units). */
  totalBought: number | null;
  /** Total tokens sold (native units). */
  totalSold: number | null;
  /** Average buy size (USD). */
  avgBuy: number | null;
  /** Average sell size (USD). */
  avgSell: number | null;
  /** Average cost per token (USD). */
  avgCost?: number | null;
  /** Unix ms. */
  firstBuy: number | null;
  /** Unix ms. */
  lastBuy: number | null;
  /** Unix ms. */
  firstSell: number | null;
  /** Unix ms. */
  lastSell: number | null;
  /** Unix ms. */
  firstTrade: number | null;
  /** Unix ms. */
  lastTrade: number | null;
  /** Hold duration in seconds. */
  holdTimeSecs: number | null;
}

/** One enrichment of the holder routes. `age` is when each holder was first funded and by whom. */
export type HolderEnrichModule = 'identity' | 'walletPnl' | 'age';

/** `enrich` of the holder routes: one module, several (a list or joined by commas), or `all` (`*`). */
export type HolderEnrich =
  | HolderEnrichModule
  | 'identity,walletPnl'
  | 'identity,age'
  | 'walletPnl,age'
  | 'identity,walletPnl,age'
  | 'all'
  | '*'
  | HolderEnrichModule[];

/** What `enrich` adds to a holder. Each field is absent unless its module was asked for. */
export interface HolderEnrichment {
  /** With `walletPnl`. */
  pnl?: {
    wallet?: PnlV2WalletLifetimePnl;
    token?: EnrichedTokenPnl;
  };
  /** With `identity`. */
  identity?: PnlV2Identity | null;
  /** With `age`: the holder's first incoming transfer and its funder, as in `getWalletOverviewV2`. Null when unknown. */
  age?: WalletV2Age | null;
}

export interface TokenHoldersResponse {
  total: number;
  /** The modules applied; absent without `enrich`. */
  enrich?: string[];
  accounts: (Holder & HolderEnrichment)[];
}

export interface AthPrice {
  highest_price: number;
  highest_market_cap: number;
  timestamp: number;
  pool_id: string;
}

export interface DeployerToken {
  name: string;
  symbol: string;
  mint: string;
  image?: string;
  decimals: number;
  hasSocials: boolean;
  poolAddress?: string;
  liquidityUsd: number;
  marketCapUsd: number;
  priceUsd: number;
  lpBurn: number;
  market: string;
  freezeAuthority: string | null;
  mintAuthority: string | null;
  createdAt: number;
  lastUpdated: number;
  buys: number;
  sells: number;
  totalTransactions: number;
}

export interface DeployerTokensResponse<T = DeployerToken> {
  total: number;
  tokens: T[];
}

/**
 * Parameters for the deployer endpoint (/deployer/:wallet)
 */
export interface DeployerParams {
  /** Page number (default: 1) */
  page?: number;
  /** Number of items per page (default: 250, max: 500, max: 100 when format=full) */
  limit?: number;
  /** Filter by market(s) - single value or array (e.g., 'raydium' or ['raydium', 'orca', 'pumpfun']) */
  market?: string | string[];
  /** Filter by launchpad(s) - single value or array (e.g., 'pumpfun' or ['pumpfun', 'boop']) */
  launchpad?: string | string[];
  /** Return full token objects (same shape as /tokens/:token). Max limit is capped at 100. */
  format?: 'full';
}

export interface SearchParams {
  // Search & Pagination
  query?: string;
  symbol?: string;
  page?: number;
  limit?: number;
  cursor?: string;
  /** Result field to sort by, e.g. `createdAt`, `liquidityUsd`, `volume`, `migrationSeconds`. */
  sortBy?: string;
  sortOrder?: string;
  showAllPools?: boolean;
  showPriceChanges?: boolean;
  
  // Creation Filters
  minCreatedAt?: number;
  maxCreatedAt?: number;
  /** Token (mint) creation time, not the pool's. Unix seconds or milliseconds. */
  minTokenCreatedAt?: number;
  /** Token (mint) creation time, not the pool's. Unix seconds or milliseconds. */
  maxTokenCreatedAt?: number;
  
  // Liquidity & Market Cap Filters
  minLiquidity?: number;
  maxLiquidity?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  
  // Volume Filters
  minVolume?: number;
  maxVolume?: number;
  volumeTimeframe?: string;
  minVolume_5m?: number;
  maxVolume_5m?: number;
  minVolume_15m?: number;
  maxVolume_15m?: number;
  minVolume_30m?: number;
  maxVolume_30m?: number;
  minVolume_1h?: number;
  maxVolume_1h?: number;
  minVolume_6h?: number;
  maxVolume_6h?: number;
  minVolume_12h?: number;
  maxVolume_12h?: number;
  minVolume_24h?: number;
  maxVolume_24h?: number;
  
  // Transaction Filters
  minBuys?: number;
  maxBuys?: number;
  minSells?: number;
  maxSells?: number;
  minTotalTransactions?: number;
  maxTotalTransactions?: number;
  
  // Holder Filters
  minHolders?: number;
  maxHolders?: number;
  minTop10?: number;
  maxTop10?: number;
  minDev?: number;
  maxDev?: number;
  /** Percent of the supply insiders hold now (0-100). For a count, use `minInsiderCount`. */
  minInsiders?: number;
  /** Percent of the supply insiders hold now (0-100). For a count, use `maxInsiderCount`. */
  maxInsiders?: number;
  minInsiderCount?: number;
  maxInsiderCount?: number;
  /** Tokens insiders hold now. */
  minInsiderBalance?: number;
  /** Tokens insiders hold now. */
  maxInsiderBalance?: number;
  /** Number of fresh wallets. */
  minFresh?: number;
  /** Number of fresh wallets. */
  maxFresh?: number;
  /** Percent of the supply fresh wallets hold now (0-100). */
  minFreshPercentage?: number;
  /** Percent of the supply fresh wallets hold now (0-100). */
  maxFreshPercentage?: number;
  /** Tokens fresh wallets hold now. */
  minFreshBalance?: number;
  /** Tokens fresh wallets hold now. */
  maxFreshBalance?: number;
  /**
   * Only the tokens where this wallet is a fresh wallet, with every other filter. When
   * `insiderWallet` is also set, tokens where it is either. Considers up to 10,000 of its tokens.
   */
  freshWallet?: string;
  /**
   * Only the tokens where this wallet is an insider, with every other filter. When
   * `freshWallet` is also set, tokens where it is either. Considers up to 10,000 of its tokens.
   */
  insiderWallet?: string;
  minSnipers?: number;
  maxSnipers?: number;
  
  // Token Characteristics
  lpBurn?: number;
  /** Filter by market(s) - single value or array (e.g., 'raydium' or ['raydium', 'orca', 'pumpfun']) */
  market?: string | string[];
  freezeAuthority?: string;
  mintAuthority?: string;
  deployer?: string;
  creator?: string;
  status?: string;
  minCurvePercentage?: number;
  maxCurvePercentage?: number;
  
  // Social Media Filters
  twitter?: string;
  telegram?: string;
  discord?: string;
  website?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  reddit?: string;
  tiktok?: string;
  github?: string;
  
  // Bundler Filters
  minBundlers?: number;
  maxBundlers?: number;
  minBundlerPercentage?: number;
  maxBundlerPercentage?: number;
  /** Tokens held by bundler wallets. */
  minBundlerBalance?: number;
  /** Tokens held by bundler wallets. */
  maxBundlerBalance?: number;

  /** Quote token(s) by mint or symbol, e.g. `'SOL'` or `['SOL', 'USDC']`. */
  quoteToken?: string | string[];
  
  // Risk Score Filters
  minRiskScore?: number;
  maxRiskScore?: number;
  
  // Fees Filters
  minFeesTotal?: number;
  maxFeesTotal?: number;
  minFeesTrading?: number;
  maxFeesTrading?: number;
  minFeesTips?: number;
  maxFeesTips?: number;
  
  // Image Filters
  hasImage?: boolean;
  image?: string;
  
  // Socials Filter
  hasSocials?: boolean;

  // Coin Communities (live message counts from monitored community chat)
  /** When `true`, only tokens with at least one monitored community message. When `false`, only tokens with zero messages. */
  hasCoinCommunity?: boolean;
  /** Minimum live community message count (inclusive). */
  minCommunityMessages?: number;
  /** Maximum live community message count (inclusive). */
  maxCommunityMessages?: number;

  // Launchpad Filter
  /** Filter by launchpad(s) - single value or array (e.g., 'pumpfun' or ['pumpfun', 'boop']) */
  launchpad?: string | string[];
  
  // Graduated Filters
  minGraduatedAt?: number;
  maxGraduatedAt?: number;

  // Migration Filters
  /**
   * Seconds from token creation to migration, exclusive: `5` keeps tokens
   * that took more than 5 seconds. Only migrated tokens have a value.
   */
  minMigrationSeconds?: number;
  /** Seconds from token creation to migration, inclusive: `0` finds same-block migrations. */
  maxMigrationSeconds?: number;
  
  /** Return full token objects (same shape as /tokens/:token). Max limit is capped at 100. */
  format?: 'full';
  
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface SearchResult {
  id: string;
  name: string;
  symbol: string;
  mint: string;
  image?: string;
  decimals: number;
  hasSocials: boolean;
  poolAddress: string;
  liquidityUsd: number;
  marketCapUsd: number;
  priceUsd: number;
  lpBurn: number;
  market: string;
  quoteToken: string;
  freezeAuthority: string | null;
  mintAuthority: string | null;
  deployer: string;
  status: string;
  createdAt: number;
  lastUpdated: number;
  holders: number;
  buys: number;
  sells: number;
  totalTransactions: number;
  volume: number;
  volume_5m: number;
  volume_15m: number;
  volume_30m: number;
  volume_1h: number;
  volume_6h: number;
  volume_12h: number;
  volume_24h: number;
  jupiter?: boolean;
  verified?: boolean;
  top10?: number;
  dev?: number;
  insiders?: number;
  snipers?: number;
  bundlers?: {
    count: number;
    balance: number;
    percentage: number;
  };
  riskScore?: number;
  socials?: {
    twitter?: string;
    telegram?: string;
    discord?: string;
    website?: string;
    facebook?: string;
    instagram?: string;
    youtube?: string;
    reddit?: string;
    tiktok?: string;
    github?: string;
  };
  fees?: {
    total?: number;
    totalTrading?: number;
    totalTips?: number;
  };
  tokenDetails?: {
    creator: string;
    tx: string;
    time: number;
  };
  launchpad?: {
    name: string;
    curvePercentage?: number;
  };
  /** Unix milliseconds of the on-chain migration; migrated tokens only. */
  graduatedAt?: number;
  /** Whether the token has monitored Coin Communities chat activity. */
  hasCoinCommunity?: boolean;
  /** Live community message count (messages observed since the feed monitor started). */
  communityMessages?: number;
  events?: {
    "1m"?: { priceChangePercentage: number };
    "5m"?: { priceChangePercentage: number };
    "15m"?: { priceChangePercentage: number };
    "30m"?: { priceChangePercentage: number };
    "1h"?: { priceChangePercentage: number };
    "2h"?: { priceChangePercentage: number };
    "3h"?: { priceChangePercentage: number };
    "4h"?: { priceChangePercentage: number };
    "5h"?: { priceChangePercentage: number };
    "6h"?: { priceChangePercentage: number };
    "12h"?: { priceChangePercentage: number };
    "24h"?: { priceChangePercentage: number };
  };
}

/** A `searchTokens` result. Separate from `SearchResult` so that type's keys stay unchanged. */
export interface SearchTokenResult extends SearchResult {
  /** Seconds from token creation to migration (0 for the same block, may be fractional); migrated tokens only. */
  migrationSeconds?: number | null;
}

/** A `searchTokens` result with insider and fresh wallet totals. */
export interface SearchTokenRiskResult extends SearchTokenResult {
  /** Number of insiders found. */
  insiderCount?: number;
  /** Tokens insiders hold now. */
  insiderBalance?: number;
  /** Fresh wallets: wallets that first got the token within 24 hours of their first funding. */
  fresh?: {
    count: number;
    /** Tokens they hold now */
    balance: number;
    /** Percent of the supply they hold now */
    percentage: number;
  };
}

export interface SearchResponse<T = SearchResult> {
  status: string;
  data: T[];
  total?: number;
  pages?: number;
  page?: number;
  cursor?: string;
  nextCursor?: string;
  hasMore?: boolean;
}

export interface TokenOverview {
  latest: TokenDetailResponse[];
  graduating: TokenDetailResponse[];
  graduated: TokenDetailResponse[];
}

/** Price change percentage for a single timeframe (percent units, e.g. `-3.91`). */
export interface PriceChangePercentage {
  priceChangePercentage: number;
}

/**
 * Present when `priceChanges=true` on price endpoints.
 * Timeframe keys may be omitted when unavailable.
 */
export interface PriceChanges {
  '1m'?: PriceChangePercentage;
  '5m'?: PriceChangePercentage;
  '15m'?: PriceChangePercentage;
  '30m'?: PriceChangePercentage;
  '1h'?: PriceChangePercentage;
  '2h'?: PriceChangePercentage;
  '3h'?: PriceChangePercentage;
  '4h'?: PriceChangePercentage;
  '5h'?: PriceChangePercentage;
  '6h'?: PriceChangePercentage;
  '12h'?: PriceChangePercentage;
  '24h'?: PriceChangePercentage;
}

export interface PriceData {
  /** Token price in USD */
  price: number;
  /** Token price in quote units when available */
  priceQuote?: number;
  /** Liquidity in USD */
  liquidity: number;
  /** Market cap in USD */
  marketCap: number;
  /** Unix timestamp in milliseconds */
  lastUpdated: number;
  /** Present when `priceChanges=true` */
  priceChanges?: PriceChanges;
}

export interface PriceHistoryData {
  current: number;
  "3d"?: number;
  "5d"?: number;
  "7d"?: number;
  "14d"?: number;
  "30d"?: number;
}

export interface PriceTimestampData {
  price: number;
  timestamp: number;
  timestamp_unix: number;
  pool: string;
}

export interface PriceRangeData {
  token: string;
  price: {
    lowest: {
      price: number;
      time: number;
    };
    highest: {
      price: number;
      time: number;
    };
  };
}

export interface PriceChange {
  timeframe: string;
  percentage: number;
}

export interface MultiPriceResponse {
  [tokenAddress: string]: PriceData;
}

export interface WalletTokenData {
  address: string;
  balance: number;
  value: number;
  price: TokenValuePair;
  marketCap: TokenValuePair;
  liquidity: TokenValuePair;
}

export interface WalletBasicResponse {
  tokens: WalletTokenData[];
  total: number;
  totalSol: number;
}

export interface TokenMetadata {
  name: string;
  symbol: string;
  image?: string;
  decimals: number;
}

export interface TradeTokenInfo {
  address: string;
  amount: number;
  token: TokenMetadata;
}

export interface TradeTransaction {
  tx: string;
  from?: TradeTokenInfo;
  to?: TradeTokenInfo;
  amount?: number;
  priceUsd?: number;
  volume?: number;
  solVolume?: number;
  type?: string;
  wallet: string;
  time: number;
  program: string;
  pools?: string[];
  token?: {
    from: TradeTokenInfo;
    to: TradeTokenInfo;
  };
}

/** Event selection on the four token-scoped trade history routes. */
export type TradeEvents = 'trades' | 'all' | 'liquidity';

/** LP modes require an explicit opt-in; an omitted events field means swaps. */
export type TradeParams<E extends TradeEvents = TradeEvents> = TradeQueryParams &
  (E extends 'trades' ? { events?: E } : { events: E });

interface TradeQueryParams {
  /** Keep scope, events and sortDirection unchanged when reusing nextCursor. */
  cursor?: number | string;
  /** Page size: 1–500; server default: 250. */
  limit?: number;
  sortDirection?: 'ASC' | 'DESC';
  enrich?: 'identity' | 'all' | '*' | 'pool' | 'developer';
  /** Adds token metadata to swaps only. */
  showMeta?: boolean;
  /** Retained for existing API consumers. */
  parseJupiter?: boolean;
  /** Filters swap legs; liquidity actions are retained. */
  hideArb?: boolean;
  /**
   * Adds `price` to each swap in this currency at the time of the trade.
   * Swaps against SOL use their own amounts; others convert at that second.
   */
  currency?: TradeCurrency;
  /** Adds `marketCap` to each swap (and `price`, in USD unless `currency` is set): `price` times the token's current supply. */
  marketCap?: boolean;
}

/** Currencies the trade history `currency` option accepts. */
export type TradeCurrency = 'usd' | 'eur' | 'sol';

export interface LiquidityTokenAmount {
  address: string;
  /** Exact decimal token amount. Do not coerce to a floating-point number. */
  amount: string;
  amountRaw: string;
  decimals: number;
  feeAmountRaw?: string;
  transferredAmountRaw?: string;
}

export interface LiquidityEvent {
  tx: string;
  type: 'add_liquidity' | 'remove_liquidity';
  program: string;
  programId: string;
  instruction: string;
  pool: string;
  wallet: string;
  /** Unix milliseconds (live events can differ from confirmed REST history). */
  time: number;
  slot: number;
  amountBasis: 'transfer' | 'principal';
  tokens: LiquidityTokenAmount[];
  /** Present when identity enrichment is requested; unknown wallets return null. */
  identity?: PnlV2Identity | null;
}

/** Live LP activity is provisional at processed commitment. */
export interface LiquidityUpdate extends LiquidityEvent {
  /** Incomplete lookup; no later identity correction is sent. */
  identityStatus?: 'partial';
}

export interface EnrichedStreamOptions {
  /** Subscribe to the :enriched room for current wallet identity. */
  enriched?: boolean;
}

/** Identity fields on the opt-in history API; legacy Trade keys stay unchanged. */
export interface EnrichedTrade extends Trade {
  identity?: PnlV2Identity | null;
  /** With `currency` or `marketCap: true`: the price in the response's `currency` at the trade's time; null when no rate was found. */
  price?: number | null;
  /** With `marketCap: true`: `price` times the token's current supply; null without a price. */
  marketCap?: number | null;
}

export type TradeEvent = EnrichedTrade | LiquidityEvent;
export type TradeEventFor<E extends TradeEvents> =
  E extends 'liquidity' ? LiquidityEvent : E extends 'all' ? TradeEvent : EnrichedTrade;

/** Legacy swaps-only response. Retains the 0.4 numeric cursor type. */
export interface TradesResponse {
  trades: Trade[];
  nextCursor?: number;
  hasNextPage?: boolean;
}

/** Exact history response used by the opt-in trade history methods. */
export interface TradeHistoryResponse<T extends TradeEvent = TradeEvent> {
  trades: T[];
  /** Number for swaps; opaque cursor for mixed/LP feeds; null at the end. */
  nextCursor?: number | string | null;
  hasNextPage?: boolean;
  sortDirection?: 'ASC' | 'DESC';
  /** Present when `currency` is set or `marketCap` is true (`usd` unless `currency` says otherwise). */
  currency?: TradeCurrency;
}

export interface WalletTradesResponse {
  trades: WalletTrade[];
  /**
   * Typed as a number since 0.4, but the API now sends an opaque string: pass it back
   * unchanged as `cursor`. `getWalletTradesV2` returns the same trades with a typed string cursor.
   */
  nextCursor?: number;
  hasNextPage?: boolean;
}

export interface WalletTokenDetail {
  token: TokenInfo;
  pools?: PoolInfo[];
  events?: TokenEvents;
  risk?: TokenRiskWithFresh;
  balance: number;
  value: number;
}

export interface WalletResponse {
  tokens: WalletTokenDetail[];
  total: number;
  totalSol: number;
  timestamp: string;
}

export interface OHLCVData {
  open: number;
  close: number;
  low: number;
  high: number;
  volume: number;
  time: number;
}

export interface ChartResponse {
  oclhv: OHLCVData[];
}

export interface HolderChartData {
  holders: number;
  time: number;
}

export interface HoldersChartResponse {
  holders: HolderChartData[];
}

export interface SnipersChartData {
  percentage: number;
  time: number;
}

export interface SnipersChartResponse {
  snipers: SnipersChartData[];
}

export interface InsidersChartData {
  percentage: number;
  time: number;
}

export interface InsidersChartResponse {
  insiders: InsidersChartData[];
}

export interface BundlersChartData {
  percentage: number;
  time: number;
}

export interface BundlersChartResponse {
  bundlers: BundlersChartData[];
}

export interface FreshChartData {
  /** Percent of the supply fresh wallets held */
  percentage: number;
  /** Unix seconds */
  time: number;
}

/** `getFreshWalletsChart()`. History starts on December 11, 2026. */
export interface FreshChartResponse {
  fresh: FreshChartData[];
}

export type WalletRole = 'fresh' | 'insider';

export interface WalletRolesParams {
  /** `'fresh'`, `'insider'` or both (the default). */
  role?: WalletRole | WalletRole[];
  /** Maximum number of tokens across both lists, 1 to 1000 (default 1000). */
  limit?: number;
}

export interface WalletFreshRole {
  /** Token mint */
  token: string;
  /** When the wallet first got the token, Unix milliseconds */
  time: number;
}

export interface WalletInsiderRole {
  /** Token mint */
  token: string;
  /** When the wallet was found to be an insider, Unix milliseconds */
  time: number;
  /** How the wallet is linked to the creator; null for lists from before December 11, 2026 */
  link?: InsiderLink | null;
}

/** `getWalletRoles()`: the tokens where a wallet is a fresh wallet or an insider, newest first. */
export interface WalletRolesResponse {
  wallet: string;
  fresh: WalletFreshRole[];
  insider: WalletInsiderRole[];
}

export interface PnLData {
  holding: number;
  held: number;
  sold: number;
  realized: number;
  unrealized: number;
  total: number;
  total_sold: number;
  total_invested: number;
  average_buy_amount: number;
  current_value: number;
  cost_basis: number;
  sold_usd?: number;
  first_buy_time?: number;
  last_buy_time?: number;
  last_sell_time?: number;
  last_trade_time?: number;
  buy_transactions?: number;
  sell_transactions?: number;
  total_transactions?: number;
}

export interface PnLSummary {
  realized: number;
  unrealized: number;
  total: number;
  totalInvested: number;
  averageBuyAmount: number;
  totalWins: number;
  totalLosses: number;
  winPercentage: number;
  lossPercentage: number;
  neutralPercentage?: number;
}

export interface PnLResponse {
  tokens: {
    [tokenAddress: string]: PnLData;
  };
  summary: PnLSummary;
}

export interface TokenPnLResponse extends PnLData { }

export interface FirstBuyTransaction {
  signature: string;
  amount: number;
  volume_usd: number;
  time: number;
}

export interface FirstBuyerData {
  wallet: string;
  first_buy_time: number;
  first_buy: FirstBuyTransaction;
  first_sell_time: number | null;
  last_transaction_time: number;
  held: number;
  sold: number;
  sold_usd: number;
  holding: number;
  realized: number;
  unrealized: number;
  total: number;
  total_invested: number;
  buy_transactions: number;
  sell_transactions: number;
  total_transactions: number;
  average_buy_amount: number;
  average_sell_amount: number;
  current_value: number;
  cost_basis: number;
}

export interface TopTrader {
  wallet: string;
  summary: PnLSummary;
}

export interface TopTradersResponse {
  wallets: TopTrader[];
}

export interface TimeframeStats {
  buyers: number;
  sellers: number;
  volume: {
    buys: number;
    sells: number;
    total: number;
  };
  transactions: number;
  buys: number;
  sells: number;
  wallets: number;
  price: number;
  priceChangePercentage: number;
}

export interface TokenStats {
  "1m"?: TimeframeStats;
  "5m"?: TimeframeStats;
  "15m"?: TimeframeStats;
  "30m"?: TimeframeStats;
  "1h"?: TimeframeStats;
  "4h"?: TimeframeStats;
  "24h"?: TimeframeStats;
}

export interface TokenStatsTotal {
  buys: number;
  sells: number;
  total: number;
  volume: number;
}

export interface WalletChartDataPoint {
  date: string;
  value: number;
  timestamp: number;
  pnlPercentage: number;
}

export interface WalletChartPnLPeriod {
  value: number;
  percentage: number;
}

export interface WalletChartResponse {
  chartData: WalletChartDataPoint[];
  pnl: {
    '24h': WalletChartPnLPeriod;
    '30d': WalletChartPnLPeriod;
  };
}

export interface CreditsResponse {
  credits: number;
}

export interface TradeMetadataToken {
  name: string;
  symbol: string;
  image?: string;
  decimals: number;
  amount: number;
  address: string;
  priceUsd: number;
  // Additional fields that may be present from on-chain metadata
  mint?: string;
  uri?: string;
  isMutable?: boolean;
  description?: string;
  tags?: string[];
  extensions?: {
    website?: string;
    twitter?: string;
    telegram?: string;
  };
  hasFileMetaData?: boolean;
  [key: string]: any; // Allow any additional on-chain metadata fields
}

export interface TradeMetadata {
  from: TradeMetadataToken;
  to: TradeMetadataToken;
}

// Trade structure for /trades endpoint
export interface Trade {
  tx: string;
  amount: number;
  priceUsd: number;
  volume: number;
  volumeSol: number;
  type: "buy" | "sell";
  wallet: string;
  time: number;
  program: string;
  pools: string[];
  meta?: TradeMetadata; // Only present when showMeta is true
}

// Trade structure for /wallet/:wallet/trades endpoint
export interface WalletTrade {
  tx: string;
  from: {
    address: string;
    amount: number;
    token?: {
      name: string;
      symbol: string;
      image: string;
      decimals: number;
      price?: { usd: number };
    };
    priceUsd: number;
  };
  to: {
    address: string;
    amount: number;
    token?: {
      name: string;
      symbol: string;
      image: string;
      decimals: number;
      price?: { usd: number };
    };
    priceUsd: number;
  };
  price: {
    usd: number;
    sol?: string;
  };
  volume: {
    usd: number;
    sol?: number;
  };
  wallet: string;
  program: string;
  time: number;
}

export interface EventsParams {
  /** Whether to decode the binary data into events array */
  decode?: boolean;
  /** Whether to process events into statistics */
  process?: boolean;
  /** Whether to process events asynchronously (for large datasets) */
  async?: boolean;
}

export interface ProcessedEvent {
  wallet: string;
  amount: number;
  priceUsd: number;
  volume: number;
  type: 'buy' | 'sell';
  time: number;
}

export interface TimeframeStats {
  buyers: number;
  sellers: number;
  volume: {
    buys: number;
    sells: number;
    total: number;
  };
  transactions: number;
  buys: number;
  sells: number;
  wallets: number;
  price: number;
  priceChangePercentage: number;
}

export interface ProcessedStats {
  '1m'?: TimeframeStats;
  '5m'?: TimeframeStats;
  '15m'?: TimeframeStats;
  '30m'?: TimeframeStats;
  '1h'?: TimeframeStats;
  '2h'?: TimeframeStats;
  '3h'?: TimeframeStats;
  '4h'?: TimeframeStats;
  '5h'?: TimeframeStats;
  '6h'?: TimeframeStats;
  '12h'?: TimeframeStats;
  '24h'?: TimeframeStats;
}


export interface ProcessedEvent {
  wallet: string;
  amount: number;
  priceUsd: number;
  volume: number;
  type: 'buy' | 'sell';
  time: number;
}

export interface SubscriptionResponse {
  credits: number;
  plan: string;
  next_billing_date: string;
  status: string;
}

export interface WalletBalanceUpdate {
  wallet: string;
  token: string;
  amount: number;
}

// ======== PNL V2 TYPES ========

export type PnlMode = 'strict' | 'adjusted' | 'raw';

export interface PnlV2Block {
  realized: number | null;
  realizedRaw?: number | null;
  unrealized: number | null;
  total: number | null;
}

export interface PnlV2Pagination {
  hasMore: boolean;
  nextCursor: string | null;
  count: number;
  total: number;
  pnlMode?: PnlMode;
  enrich?: string[];
}

export interface PnlV2IdentityBot {
  name: string | null;
  avatar: string | null;
}

export interface PnlV2IdentityPool {
  program: string | null;
  poolAddress: string | null;
  tokenA?: string | null;
  tokenB?: string | null;
}

export interface PnlV2IdentityDeveloper {
  token?: string | null;
  via?: string[];
  pools?: string[];
  creationTx?: string | null;
  createdAt?: number | null;
  tokens?: string[];
}

export interface PnlV2IdentityHacker {
  label: string | null;
}

export interface PnlV2IdentitySpamDusting {
  label: string | null;
}

export interface PnlV2IdentityExchange {
  name: string | null;
}

/** An exchange label with its logo. Separate from `PnlV2IdentityExchange` so that type's keys stay unchanged. */
export interface IdentityExchange extends PnlV2IdentityExchange {
  /** The exchange's logo; absent when the label names no known exchange. */
  image?: string;
}

/** Primary `.sol` domain from Ridge (Solscan-style domain label). */
export interface PnlV2IdentitySns {
  domain: string;
}

export interface PnlV2Identity {
  /**
   * Display name. For SNS-only wallets this is the primary domain (e.g. `solanatracker.sol`).
   * When a higher-priority label exists (KOL, exchange, bot, etc.), that label keeps `name`
   * and the domain is still available on `sns.domain`.
   */
  name?: string | null;
  twitter?: string | null;
  avatar?: string | null;
  /** Primary label type, e.g. `kol`, `sns`, `bot`, `developer`, `pool`, `exchange`. */
  type?: string | null;
  /** All resolved labels, e.g. `['kol', 'sns']`. */
  tags?: string[];
  platforms?: string[];
  /** Present when the wallet has a primary `.sol` domain (may coexist with other tags). */
  sns?: PnlV2IdentitySns;
  bot?: PnlV2IdentityBot;
  pool?: PnlV2IdentityPool;
  developer?: PnlV2IdentityDeveloper;
  hacker?: PnlV2IdentityHacker;
  spamDusting?: PnlV2IdentitySpamDusting;
  exchange?: IdentityExchange;
}

export interface PnlV2WalletLifetimePnl {
  realized: number | null;
  unrealized: number | null;
  total: number | null;
  invested: number | null;
  proceeds: number | null;
  totalTrades: number;
  tokensTraded: number;
}

export interface PnlV2TokenScopedPnl {
  token: PnlV2Block;
  /**
   * Lifetime wallet PnL summary. Only populated when the underlying response
   * is enriched with wallet PnL data (always on for `/v2/pnl/tokens/...` endpoints,
   * opt-in for `/tokens/:token/holders?enrich=walletPnl`).
   */
  wallet?: PnlV2WalletLifetimePnl;
}

export interface PnlV2PnlAdjustments {
  mode: PnlMode;
  invalidPnl: number | null;
  adjustedCorrection: number | null;
}

export interface PnlV2TokenMeta {
  symbol: string | null;
  name: string | null;
  image?: string;
  decimals: number | null;
  price: number | null;
  snapshotPrice?: number | null;
  marketCap: number | null;
  liquidity: number | null;
  primaryMarket: string | null;
}

export interface PnlV2WalletQueued {
  indexed: false;
  queued: true;
  message: string;
}

// -- Leaderboard Types --

export interface PnlV2Trader {
  wallet: string;
  pnl: PnlV2Block;
  invested: number | null;
  proceeds: number | null;
  openPositions: {
    cost: number | null;
    value: number | null;
  };
  counts: {
    buys: number;
    sells: number;
    trades: number;
    tokensTraded: number;
    tokensHeldEver: number;
  };
  averages: {
    buy: number | null;
    sell: number | null;
  };
  tokens: {
    profitable: number;
    losing: number;
    closed: number;
  };
  winRate: number | null;
  roi: number | null;
  timing: {
    firstTrade: number | null;
    lastTrade: number | null;
  };
  updatedAt: string | null;
}

export interface PnlV2TraderWithIdentity extends PnlV2Trader {
  identity: PnlV2Identity | null;
}

export interface PnlV2PeriodTrader {
  wallet: string;
  period: {
    realized: number | null;
    volume: number | null;
    tradingDays: number;
  };
  ending: {
    pnl: PnlV2Block;
  };
  lastSnapshotDate: string | null;
}

export interface PnlV2PeriodTraderWithIdentity extends PnlV2PeriodTrader {
  identity: PnlV2Identity | null;
}

export interface PnlV2DayTrader {
  wallet: string;
  day: {
    realized: number | null;
    volume: number | null;
    cost: number | null;
    buys: number;
    sells: number;
  };
  cumulative: {
    pnl: PnlV2Block;
    invested: number | null;
    proceeds: number | null;
  };
}

export interface PnlV2DayTraderWithIdentity extends PnlV2DayTrader {
  identity: PnlV2Identity | null;
}

export interface PnlV2Top90dTrader {
  wallet: string;
  period: {
    realized: number | null;
    realizedRaw?: number | null;
    volume: number | null;
    tradingDays: number;
    roi: number | null;
    days?: {
      profitable: number;
      losing: number;
      maxSinglePnl: number | null;
      winRate: number | null;
    };
  };
  pnlAdjustments?: PnlV2PnlAdjustments;
  ending: {
    pnl: {
      realized: number | null;
      total: number | null;
    };
  };
  invested: number | null;
  proceeds: number | null;
  counts: {
    buys: number;
    sells: number;
    trades: number;
    tokensTraded: number;
  };
  averages: {
    buy: number | null;
    sell: number | null;
  };
  tokens: {
    profitable: number;
    losing: number;
    closed: number;
  };
  winRate: number | null;
  timing: {
    firstTrade: number | null;
    lastTrade: number | null;
  };
  lastSnapshotDate: string | null;
  updatedAt: string | null;
  identity?: PnlV2Identity | null;
}

// -- Token Types --

export interface PnlV2Holder {
  wallet: string;
  pnl: PnlV2TokenScopedPnl;
  identity?: PnlV2Identity | null;
  /** Legacy current-position snapshot. Same values as `current` (kept for compatibility). */
  position: {
    balance: number | null;
    costBasis: number | null;
    value: number | null;
    price: number | null;
  };
  /** Legacy. Same as `volume.buyUsd` / `invested`. */
  buyUsd: number | null;
  /** Legacy. Same as `volume.sellUsd` / `proceeds`. */
  sellUsd: number | null;
  counts: {
    buys: number;
    sells: number;
    total: number;
  };
  roi: number | null;
  /** Total cost basis (USD spent buying). */
  invested: number | null;
  /** Total USD received from selling. */
  proceeds: number | null;
  volume: {
    tokensBought: number | null;
    tokensSold: number | null;
    buyUsd: number | null;
    sellUsd: number | null;
  };
  averages: {
    buy: number | null;
    sell: number | null;
  };
  current: {
    balance: number | null;
    costBasis: number | null;
    value: number | null;
    price: number | null;
    avgCost: number | null;
  };
  /** Trade timing. All values are unix ms except `holdTimeSecs` (seconds). */
  timing: {
    firstTrade: number | null;
    lastTrade: number | null;
    firstBuy: number | null;
    lastBuy: number | null;
    firstSell: number | null;
    lastSell: number | null;
    holdTimeSecs: number | null;
  };
}

// -- Wallet Types --

export interface PnlV2Summary {
  pnl: PnlV2Block;
  invested: number | null;
  proceeds: number | null;
  openPositions: {
    cost: number | null;
    value: number | null;
  };
  counts: {
    buys: number;
    sells: number;
    trades: number;
    tokensTraded: number;
    tokensHeldEver: number;
  };
  averages: {
    buy: number | null;
    sell: number | null;
  };
  roi: number | null;
  timing: {
    firstTrade: number | null;
    lastTrade: number | null;
    /** Average hold time in seconds across all positions with a first buy. */
    avgHoldTimeSecs?: number | null;
  };
}

export interface PnlV2Position {
  token: string;
  pnl: PnlV2Block;
  invested: number | null;
  proceeds: number | null;
  roi: number | null;
  current: {
    balance: number | null;
    costBasis: number | null;
    value: number | null;
    price: number | null;
    avgCost: number | null;
  };
  volume: {
    tokensBought: number | null;
    tokensSold: number | null;
    buyUsd: number | null;
    sellUsd: number | null;
  };
  averages: {
    buy: number | null;
    sell: number | null;
  };
  counts: {
    buys: number;
    sells: number;
    total: number;
  };
  timing: {
    firstBuy: number | null;
    lastBuy: number | null;
    firstSell: number | null;
    lastSell: number | null;
    firstTrade: number | null;
    lastTrade: number | null;
    holdTimeSecs: number | null;
  };
  meta?: PnlV2TokenMeta;
  portfolioPercent?: number | null;
}

export interface PnlV2PositionWithWallet extends PnlV2Position {
  wallet: string;
}

export interface PnlV2Snapshot {
  date: string;
  cumulative: {
    pnl: PnlV2Block;
    cost: number | null;
    proceeds: number | null;
    openPositions: {
      cost: number | null;
      value: number | null;
    };
    counts: {
      buys: number;
      sells: number;
      tokensTraded: number;
    };
  };
  activity: {
    pnl: {
      realized: number | null;
    };
    counts: {
      buys: number;
      sells: number;
    };
    volume: {
      costUsd: number | null;
      total: number | null;
    };
    averages: {
      buy: number | null;
      sell: number | null;
      realizedPnl: number | null;
      holdTimeSecs: number | null;
    };
  };
}

export interface PnlV2ChartPoint {
  date: string;
  time: number;
  pnl: {
    realized: number | null;
    total: number | null;
  };
  invested: number | null;
  proceeds: number | null;
  activity: {
    realizedPnl: number | null;
    buys: number;
    sells: number;
    volume: number | null;
    avgHoldTimeSecs: number | null;
  };
  counts: {
    buys: number;
    sells: number;
    tokensTraded: number;
  };
}

// -- Params Interfaces --

export interface PnlV2KOLLeaderboardParams {
  sort?: 'total' | 'realized' | 'unrealized' | 'invested' | 'proceeds' | 'value' | 'trades' | 'tokens' | 'roi' | 'win_percentage' | 'last_trade';
  direction?: 'asc' | 'desc';
  limit?: number;
  cursor?: string;
}

export interface PnlV2KOLPeriodParams {
  sort?: 'realized' | 'volume' | 'days' | 'ending_total';
  direction?: 'asc' | 'desc';
  limit?: number;
  cursor?: string;
  period?: '1d' | '7d' | '14d' | '30d' | '90d' | 'all';
  start?: string;
  end?: string;
}

export interface PnlV2KOLCalendarParams {
  year?: number;
  month?: number;
}

export interface PnlV2KOLByDateParams {
  date?: string;
}

export interface PnlV2TopTradersParams {
  sort?: 'realized' | 'volume' | 'days' | 'roi' | 'win_percentage' | 'trades' | 'tokens';
  direction?: 'asc' | 'desc';
  limit?: number;
  cursor?: string;
  platform?: string;
  excludeArbitrage?: string;
  pnlMode?: PnlMode;
  days?: number;
  minTrades?: number;
  minInvested?: number;
  minDays?: number;
  minWinRate?: number;
  minRoi?: number;
  minClosedTokens?: number;
  maxSingleTokenPct?: number;
}

export interface PnlV2TokenTradersParams {
  sort?: 'holding' | 'value' | 'pnl' | 'realized' | 'unrealized' | 'invested' | 'roi' | 'last_trade' | 'first_trade';
  direction?: 'asc' | 'desc';
  limit?: number;
  cursor?: string;
  platform?: string;
  excludeArbitrage?: string;
  excludeZeroBuys?: string;
  activeOnly?: string;
  minTrades?: number;
}

export interface PnlV2TokenFirstBuyersParams {
  sort?: 'first_trade';
  direction?: 'asc';
  limit?: number;
  cursor?: string;
  platform?: string;
  excludeArbitrage?: string;
  excludeZeroBuys?: string;
  activeOnly?: string;
  minTrades?: number;
}

export interface PnlV2WalletHistoryParams {
  period?: '1d' | '7d' | '14d' | '30d' | '90d' | 'all';
  start?: string;
  end?: string;
  limit?: number;
  /**
   * Denomination for monetary fields. Defaults to `usd`.
   * Pass `sol` or `eur` to convert USD snapshot values at read time.
   * Historical endpoints use the daily rate for each snapshot date.
   * Counts, percentages, timestamps, and ROI are not converted.
   */
  currency?: 'usd' | 'sol' | 'eur';
}

export interface PnlV2WalletPerformanceParams {
  period?: '1d' | '7d' | '14d' | '30d' | '90d' | 'all';
  days?: number;
  /**
   * Denomination for monetary fields. Defaults to `usd`.
   * Pass `sol` or `eur` to convert USD snapshot values at read time.
   * Counts, percentages, timestamps, and ROI are not converted.
   */
  currency?: 'usd' | 'sol' | 'eur';
}

export interface PnlV2WalletPositionsParams {
  sort?: 'last_trade' | 'pnl' | 'realized' | 'unrealized' | 'roi' | 'value' | 'holding' | 'invested' | 'cost' | 'proceeds' | 'buys' | 'sells';
  direction?: 'asc' | 'desc';
  cursor?: string;
  limit?: number;
  filter?: 'all' | 'holding' | 'active' | 'sold' | 'profitable' | 'losing';
  period?: '1d' | '7d' | '14d' | '30d' | '90d' | 'all';
  pnlMode?: PnlMode;
  tokens?: string;
  minValue?: number;
  maxValue?: number;
  minPnl?: number;
  maxPnl?: number;
  minInvested?: number;
  maxInvested?: number;
  minRoi?: number;
  maxRoi?: number;
  minTrades?: number;
  minHolding?: number;
  market?: string;
  minLiquidity?: number;
  minMarketCap?: number;
}

export interface PnlV2WalletChartParams {
  time_from?: number;
  time_to?: number;
}

export interface PnlV2WalletOverviewParams {
  pnlMode?: PnlMode;
  /**
   * Denomination for monetary fields. Defaults to `usd`.
   * Pass `sol` or `eur` to convert USD snapshot values at read time using current spot.
   * Counts, percentages, timestamps, and ROI are not converted.
   */
  currency?: 'usd' | 'sol' | 'eur';
}

export interface PnlV2WalletTokenPositionParams {
  pnlMode?: PnlMode;
}

export interface PnlV2BatchParams {
  pnlMode?: PnlMode;
}

// -- Response Interfaces --

export interface PnlV2KOLLeaderboardResponse {
  traders: PnlV2TraderWithIdentity[];
  pagination: PnlV2Pagination;
}

export interface PnlV2KOLPeriodResponse {
  traders: PnlV2PeriodTraderWithIdentity[];
  pagination: PnlV2Pagination;
}

export interface PnlV2KOLCalendarDayData {
  realizedPnl: number | null;
  volume: number | null;
  buys: number;
  sells: number;
  traders: number;
}

export interface PnlV2KOLCalendarResponse {
  year: number;
  month: number;
  days: { [day: string]: PnlV2KOLCalendarDayData };
  summary: {
    tradingDays: number;
    positiveDays: number;
    negativeDays: number;
    totalRealizedPnl: number | null;
    totalVolume: number | null;
  };
}

export interface PnlV2KOLByDateResponse {
  traders: PnlV2DayTraderWithIdentity[];
  summary: {
    totalRealizedPnl: number | null;
    totalVolume: number | null;
  };
  date: string;
}

export interface PnlV2TopTradersResponse {
  traders: PnlV2Top90dTrader[];
  pagination: PnlV2Pagination;
}

export interface PnlV2TokenTradersResponse {
  meta: PnlV2TokenMeta;
  traders: PnlV2Holder[];
  pagination: PnlV2Pagination;
}

export interface PnlV2WalletTokenPositionResponse extends PnlV2Position {
  wallet?: string;
  identity?: PnlV2Identity | null;
  pnlMode?: PnlMode;
}

export interface PnlV2WalletHistoryResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  /** Present when a non-USD `currency` was requested (`sol` or `eur`). */
  currency?: 'sol' | 'eur';
  days: PnlV2Snapshot[];
  summary: {
    days: {
      trading: number;
      positive: number;
      negative: number;
      breakEven: number;
    };
    totals: {
      realizedPnl: number | null;
      volume: number | null;
    };
    winRate: number | null;
    totalDays: number;
    deltas: {
      realized: number | null;
      total: number | null;
    } | null;
  };
}

export interface PnlV2WalletPerformanceDay {
  date: string;
  realizedPnl: number | null;
  unrealizedPnl: number | null;
  totalPnl: number | null;
  volume: number | null;
  /** Daily activity within the window (`day_buys + day_sells`), not cumulative lifetime totals. */
  trades: number;
}

export interface PnlV2WalletPerformanceResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  /** Present when a non-USD `currency` was requested (`sol` or `eur`). */
  currency?: 'sol' | 'eur';
  window: number;
  totals: {
    realizedPnl: number | null;
    volume: number | null;
    /** Sum of daily activity trades within the window (`day_buys + day_sells`). */
    trades: number;
  };
  bestDay: {
    date: string;
    realizedPnl: number | null;
    volume: number | null;
    totalPnl: number | null;
    trades: number;
  } | null;
  worstDay: {
    date: string;
    realizedPnl: number | null;
    volume: number | null;
    totalPnl: number | null;
    trades: number;
  } | null;
  streaks: {
    positive: number | null;
    negative: number | null;
    currentPositive: number | null;
    currentNegative: number | null;
  };
  drawdown: {
    /** Maximum drawdown in the response currency. */
    amount: number | null;
    percent: number | null;
  };
  days: PnlV2WalletPerformanceDay[];
  updatedAt: string | null;
}

export interface PnlV2WalletHighlightsResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  counts: {
    positions: number;
    open: number;
    closed: number;
  };
  highlights: {
    biggestWinner: PnlV2Position | null;
    biggestLoser: PnlV2Position | null;
    biggestBag: PnlV2Position | null;
    mostProfitableClosed: PnlV2Position | null;
    fastestFlip: PnlV2Position | null;
    longestHold: PnlV2Position | null;
    mostActive: PnlV2Position | null;
  };
  updatedAt: string | null;
}

export interface PnlV2WalletRiskResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  openPositions: {
    count: number;
    cost: number | null;
    value: number | null;
    profitableValue: number | null;
    profitableValuePercent: number | null;
  };
  concentration: {
    top1Percent: number | null;
    top5Percent: number | null;
    score: number | null;
  };
  pnlMix: {
    realized: number | null;
    unrealized: number | null;
    realizedPercent: number | null;
    unrealizedPercent: number | null;
  };
  largestPositions: PnlV2Position[];
  updatedAt: string | null;
}

export interface PnlV2WalletPositionsResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  positions: PnlV2Position[];
  stats: {
    total: number;
    filtered: number;
    holding: number;
    sold: number;
    profitable: number;
    losing: number;
  };
  pagination: PnlV2Pagination;
}

export interface PnlV2WalletChartResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  points: PnlV2ChartPoint[];
  summary: {
    days: {
      trading: number;
      positive: number;
      negative: number;
      breakEven: number;
    };
    totals: {
      realizedPnl: number | null;
      volume: number | null;
    };
    winRate: number | null;
    bestDay: { date: string; realizedPnl: number | null } | null;
    worstDay: { date: string; realizedPnl: number | null } | null;
    streaks: {
      positive: number;
      negative: number;
      currentPositive: number;
      currentNegative: number;
    };
    drawdown: {
      amount: number | null;
      percent: number | null;
    };
    averages: {
      dailyVolume: number | null;
      dailyRealizedPnl: number | null;
      holdTimeSecs: number | null;
    };
  };
  pagination: {
    count: number;
    hasMore: boolean;
    nextTimeTo: number | null;
  };
}

export interface PnlV2WalletOverviewResponse {
  wallet?: string;
  identity?: PnlV2Identity | null;
  pnlMode?: PnlMode;
  /** Present when a non-USD `currency` was requested (`sol` or `eur`). */
  currency?: 'sol' | 'eur';
  summary: PnlV2Summary;
  analysis: {
    winRate: number | null;
    avgPnlPerAsset: number | null;
    avgBuyValue: number | null;
    tokens: {
      closed: number;
      winning: number;
      losing: number;
    };
    distribution: Array<{
      range: string;
      count: number;
      rate: number | null;
    }>;
  };
  stats: {
    total: number;
    holding: number;
    sold: number;
    profitable: number;
    losing: number;
  };
  tags: {
    isArbitrage: boolean;
    platforms: string[];
  };
  updatedAt: string | null;
}

export interface PnlV2BatchWalletPositionsResponse {
  wallet: string;
  identity?: PnlV2Identity | null;
  pnlMode?: PnlMode;
  count: number;
  positions: PnlV2Position[];
  notFound: string[];
  invalid?: string[];
}

export interface PnlV2BatchWalletSummary {
  wallet: string;
  identity?: PnlV2Identity | null;
  summary: PnlV2Summary;
  tags: {
    isArbitrage: boolean;
    platforms: string[];
  };
  updatedAt: string | number | null;
}

export interface PnlV2BatchWalletSummariesResponse {
  count: number;
  wallets: PnlV2BatchWalletSummary[];
  notFound?: string[];
  invalid?: string[];
  truncated?: {
    requested: number;
    limit: number;
  };
}

export interface PnlV2TokenScopedPositionWithWallet extends Omit<PnlV2Position, 'pnl'> {
  wallet: string;
  identity?: PnlV2Identity | null;
  pnl: PnlV2TokenScopedPnl;
}

export interface PnlV2BatchTokenPositionsResponse {
  token: string;
  pnlMode?: PnlMode;
  count: number;
  positions: PnlV2TokenScopedPositionWithWallet[];
  notFound: string[];
  invalid?: string[];
}

export interface PnlV2BatchPositionPairsResponse {
  pnlMode?: PnlMode;
  count: number;
  positions: (PnlV2PositionWithWallet & { identity?: PnlV2Identity | null })[];
  notFound: Array<{ wallet: string; token: string }>;
  invalid?: Array<{ wallet?: string; token?: string }>;
}

export interface ChartDataParams {
  /** Token address */
  tokenAddress: string;
  /** Pool address (only for pool-specific charts) */
  poolAddress?: string;
  /**
   * Candle interval, e.g. "1s", "1m", "1h", "4h", "1d", "3d". Hour and longer candles are cut at UTC
   * midnight unless `timezone` is set: `5h` candles start at 00, 05, 10, 15 and 20 UTC.
   */
  type?: string;
  /** Start time (Unix timestamp in seconds). Without `timeTo`, candles run to now. */
  timeFrom?: number;
  /** End time (Unix timestamp in seconds) */
  timeTo?: number;
  /** Return chart for market cap instead of pricing */
  marketCap?: boolean;
  /** Disable outlier removal if set to false (default: true) */
  removeOutliers?: boolean;
  /** Dynamically picks the main pool over time for consistent charts (default: true, only applies without pool) */
  dynamicPools?: boolean;
  /**
   * Cut hour and longer candles at this zone's midnight instead of UTC's. An IANA name ("America/New_York")
   * or an abbreviation ("PST"); "GMT" is UTC. Use "current" for this machine's zone. Candle times stay UTC.
   */
  timezone?: string | 'current';
  /** Enable live cache for faster response times (default: false) */
  fastCache?: boolean;
  /** Currency for price data (default: "usd") */
  currency?: 'usd' | 'eur' | 'sol';
}

/**
 * Represents a holder in the paginated response with account address
 */
export interface PaginatedHolder {
  wallet: string;
  account: string;
  amount: number;
  value: TokenValuePair;
  percentage: number;
}

/**
 * Response for paginated token holders endpoint
 */
export interface PaginatedTokenHoldersResponse {
  total: number;
  accounts: PaginatedHolder[];
  cursor: string;
  hasMore: boolean;
  limit: number;
}

/** Options of `getTokenHoldersPaginated`. */
export interface TokenHoldersPaginatedParams {
  /** Holders per page, 1 to 5000 (default 1000). At most 1000 with `enrich`; the response's `limit` is the size used. */
  limit?: number;
  /** `cursor` of the previous page. */
  cursor?: string;
  /** Adds identity, PnL or wallet age to each holder. */
  enrich?: HolderEnrich;
}

/**
 * A page of `getTokenHoldersPaginated` called with options. Separate from
 * `PaginatedTokenHoldersResponse` so that type's keys stay unchanged.
 */
export interface TokenHoldersPageResponse {
  total: number;
  /** Each holder, with the fields `enrich` adds. */
  accounts: (PaginatedHolder & HolderEnrichment)[];
  /** Pass as `cursor` for the next page; null on the last one. */
  cursor: string | null;
  hasMore: boolean;
  /** The page size used. */
  limit: number;
  /** The modules applied; absent without `enrich`. */
  enrich?: string[];
}

// ============================================================================
// Jupiter DCA (Recurring Orders)
// ============================================================================

/** Status of a single DCA order. */
export type DcaOrderStatus = 'active' | 'paused' | 'completed' | 'pending';

/** Status filter accepted by DCA list endpoints (adds `'all'`). */
export type DcaOrderStatusFilter = DcaOrderStatus | 'all';

/** Trade direction relative to the wallet across its DCA orders. */
export type DcaDirection = 'buying' | 'selling' | 'mixed';

/** Sort field accepted by DCA list endpoints. */
export type DcaSort =
  | 'volume'
  | 'deposited'
  | 'remaining'
  | 'progress'
  | 'recent'
  | 'created'
  | 'status';

/** A supported DCA program. */
export interface DcaProgram {
  id: string;
  label: string;
  programId: string;
}

export interface DcaProgramsResponse {
  programs: DcaProgram[];
}

/** Token metadata embedded on a DCA order. */
export interface DcaToken {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  image?: string | null;
  uri?: string | null;
  description?: string | null;
  twitter?: string | null;
  website?: string | null;
  hasFileMetaData?: boolean;
  /** Current USD price; null/omitted when unavailable. */
  priceUsd?: number | null;
}

/** Raw on-chain amounts (strings, base units). Keys depend on program. */
export type DcaOrderRaw = Record<string, string>;

/** A single DCA (recurring) order. */
export interface DcaOrder {
  program: string;
  programId: string;
  /** DCA account pubkey. */
  address: string;
  owner: string;
  status: DcaOrderStatus;
  direction: DcaDirection;
  /** Human readable pair, e.g. "USDC → SOL". */
  pair: string;
  input: DcaToken;
  output: DcaToken;
  deposited: number;
  depositedUsd?: number | null;
  used: number;
  usedUsd?: number | null;
  remaining: number;
  remainingUsd?: number | null;
  received: number;
  receivedUsd?: number | null;
  perCycle: number;
  perCycleUsd?: number | null;
  /** Cycle frequency, e.g. "1h". */
  frequency: string;
  progressPercent: number;
  volume: number;
  volumeUsd?: number | null;
  /** ISO 8601 timestamp. */
  createdAt: string;
  /** ISO 8601 timestamp; null when no further cycle is scheduled. */
  nextCycleAt: string | null;
  raw: DcaOrderRaw;
}

/** Status counts for a wallet's DCA orders. */
export interface DcaSummary {
  total: number;
  active: number;
  paused: number;
  completed: number;
  pending: number;
}

/** Pagination block returned by paginated DCA endpoints. */
export interface DcaPagination {
  limit: number;
  /** Cursor to pass as `cursor` for the next page; null when no more results. */
  nextCursor: string | null;
  hasMore: boolean;
  count: number;
  total: number;
}

/** Common query parameters for DCA list endpoints. */
export interface DcaListParams {
  /** DCA program id (default `"jupiter"`). */
  program?: string;
  /** Alias for `program`. */
  dex?: string;
  /** Alias for `program`. */
  platform?: string;
  /**
   * Page size. Defaults differ by endpoint:
   * - wallet / wallet orders / pair: default `50`, max `100`
   * - token buyers / sellers / users: default `200`, max `1000`
   */
  limit?: number;
  /** Opaque cursor (the previous page's last order `address`). */
  cursor?: string;
  sort?: DcaSort;
  /** Alias for `sort`. */
  sortBy?: DcaSort;
  status?: DcaOrderStatusFilter;
}

/** Query parameters accepted by single-order/program endpoints. */
export interface DcaProgramParams {
  /** DCA program id (default `"jupiter"`). */
  program?: string;
  /** Alias for `program`. */
  dex?: string;
  /** Alias for `program`. */
  platform?: string;
}

/** Standard error envelope returned by DCA endpoints on failure. */
export interface DcaErrorResponse {
  error: {
    code:
      | 'INVALID_WALLET'
      | 'INVALID_MINT'
      | 'INVALID_ORDER'
      | 'NOT_FOUND'
      | 'INVALID_SORT'
      | 'INVALID_STATUS'
      | 'INVALID_LIMIT'
      | 'INVALID_PROGRAM'
      | 'PROGRAM_PARAM_CONFLICT'
      | 'INVALID_CURSOR'
      | 'TIMEOUT'
      | 'SERVER_ERROR';
    message: string;
  };
}

export interface DcaWalletResponse {
  wallet: string;
  summary: DcaSummary;
  orders: DcaOrder[];
  pagination: DcaPagination;
}

export interface DcaOrdersListResponse {
  orders: DcaOrder[];
  pagination: DcaPagination;
}

export interface DcaTokenFlowResponse {
  mint: string;
  buyers: { count: number; volumeUsd: number | null };
  sellers: { count: number; volumeUsd: number | null };
}

export interface DcaTokenOrdersResponse {
  mint: string;
  orders: DcaOrder[];
  pagination: DcaPagination;
}

export interface DcaTokenUser {
  wallet: string;
  orderCount: number;
  volumeUsd: number | null;
}

export interface DcaTokenUsersResponse {
  mint: string;
  users: DcaTokenUser[];
}

export interface DcaPairResponse {
  inputMint: string;
  outputMint: string;
  pair: string;
  orders: DcaOrder[];
  pagination: DcaPagination;
}

// --- DCA Datastream events ---

/** Map of mint address → USD price at event time. */
export type DcaPricesMap = Record<string, number>;

/**
 * Order snapshot embedded on a DCA stream event.
 *
 * Position events carry the full {@link DcaOrder} shape; transaction events
 * (Filled, Deposit, etc.) often include only a subset of fields, so all
 * properties are typed as optional.
 */
export type DcaOrderSnapshot = Partial<DcaOrder>;

interface DcaEventBase {
  program: string;
  programId: string;
  /** DCA account address. */
  address: string;
  owner: string;
  signature: string;
  slot: number;
  /** Unix ms. */
  timestamp: number;
  eventIndex: number;
  dcaKey: string;
  /** Snapshot of the order at event time. */
  order: DcaOrderSnapshot;
}

export interface DcaOpenedEvent extends DcaEventBase {
  eventName: 'Opened';
  openInstruction: 'openDca' | 'openDcaV2';
  userKey: string;
  inputMint: string;
  outputMint: string;
  /** Raw deposited amount as base-units string. */
  inDeposited: string;
  /** Cycle frequency in seconds, as string. */
  cycleFrequency: string;
  /** Raw amount per cycle as base-units string. */
  inAmountPerCycle: string;
  /** Created at as unix seconds string. */
  createdAt: string;
  usd: {
    inDepositedUsd?: number;
    inAmountPerCycleUsd?: number;
  };
  prices: DcaPricesMap;
}

export interface DcaFilledEvent extends DcaEventBase {
  eventName: 'Filled';
  userKey: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  feeMint: string;
  fee: string;
  fillInstruction: string;
  usd: {
    inAmountUsd?: number;
    outAmountUsd?: number;
    feeUsd?: number;
  };
  prices: DcaPricesMap;
}

export interface DcaClosedEvent extends DcaEventBase {
  eventName: 'Closed';
  userKey: string;
  inputMint: string;
  outputMint: string;
  inDeposited: string;
  totalInWithdrawn: string;
  totalOutWithdrawn: string;
  unfilledAmount: string;
  userClosed: boolean;
  usd: {
    totalInWithdrawnUsd?: number;
    totalOutWithdrawnUsd?: number;
    unfilledAmountUsd?: number;
  };
  prices: DcaPricesMap;
}

export interface DcaDepositEvent extends DcaEventBase {
  eventName: 'Deposit';
  amount: string;
  usd: { amountUsd?: number };
}

export interface DcaWithdrawEvent extends DcaEventBase {
  eventName: 'Withdraw';
  inAmount: string;
  outAmount: string;
  userWithdraw: boolean;
  usd: { inAmountUsd?: number; outAmountUsd?: number };
}

export interface DcaCollectedFeeEvent extends DcaEventBase {
  eventName: 'CollectedFee';
  userKey: string;
  mint: string;
  amount: string;
  usd: { amountUsd?: number };
  prices: DcaPricesMap;
}

/** DCA account snapshot. No transaction signature; throttled per account. */
export interface DcaPositionEvent {
  program: string;
  programId: string;
  /** DCA account pubkey (alias of `address`). */
  pubkey: string;
  address: string;
  owner: string;
  slot: number;
  /** Unix ms. */
  timestamp: number;
  /** Account write version. */
  writeVersion: number;
  order: DcaOrder;
}

/** Discriminated union over all DCA stream events. */
export type DcaStreamEvent =
  | DcaOpenedEvent
  | DcaFilledEvent
  | DcaClosedEvent
  | DcaDepositEvent
  | DcaWithdrawEvent
  | DcaCollectedFeeEvent
  | DcaPositionEvent;

/** Transaction events (everything except the position snapshot). */
export type DcaTransactionEvent = Exclude<DcaStreamEvent, DcaPositionEvent>;

// ============================================================================
// Lighthouse (memecoin market activity overview)
// ============================================================================

/** Metric with current-window total and percent change vs the previous equal-length window. */
export interface MetricWithChange {
  /** Value for the current window. */
  total: number;
  /** Percent change vs the previous equal-length window. `0` when the previous window total is `0`. */
  changePct: number;
}

/** Buy/sell split metric with percent change on `total`. */
export interface SideSplitMetric {
  /** Total for the current window. */
  total: number;
  /** Buy-side portion of the current window. */
  buys: number;
  /** Sell-side portion of the current window. */
  sells: number;
  /** Percent change of `total` vs the previous equal-length window. */
  changePct: number;
}

export interface LighthouseTimeframeStats {
  transactions: SideSplitMetric;
  /** Approximate unique trader wallets (HyperLogLog). */
  wallets: MetricWithChange;
  /** USD volume for the window. */
  volume: SideSplitMetric;
  tokensCreated: MetricWithChange;
  migrations: MetricWithChange;
}

export interface LighthouseMarketStats {
  '5m': LighthouseTimeframeStats;
  '1h': LighthouseTimeframeStats;
  '6h': LighthouseTimeframeStats;
  '24h': LighthouseTimeframeStats;
}

/** One DEX, launchpad, or aggregate market row from `GET /lighthouse`. */
export interface LighthouseMarket {
  /** Market key (e.g. `all`, `pumpfun`, `raydium-all`, `meteora-curve:bags`). */
  market: string;
  /** Human-readable display name. */
  label: string;
  /** Logo URL, or an empty string when unavailable. */
  icon: string;
  /** DEX or launchpad URL, or an empty string when unavailable. */
  url: string;
  /** Parent DEX/launchpad key for child markets. Omitted for top-level markets. */
  parent?: string;
  stats: LighthouseMarketStats;
}

/** Response for `GET /lighthouse` — top-level array of markets. */
export type LighthouseResponse = LighthouseMarket[];

// ============================================================================
// Whale & KOL Trades
// ============================================================================

/** Allowed minimum USD volume thresholds for whale trade feeds. */
export type WhaleMinVolume = 1000 | 2500 | 5000 | 10000;

/** Allowed minimum USD volume thresholds for KOL trade feeds (`0` = all eligible). */
export type KolMinVolume = 0 | 1000 | 2500 | 5000 | 10000;

/** KOL identity metadata when the wallet is on the shared KOL roster. */
export interface TradeIdentity {
  name?: string | null;
  twitter?: string | null;
  avatar?: string;
}

export interface WhaleKolTokenMetaSide {
  name?: string | null;
  symbol?: string | null;
  image?: string | null;
  decimals?: number | null;
  amount?: number;
  address?: string;
  priceUsd?: number | null;
  [key: string]: unknown;
}

/** A single whale or KOL trade row. */
export interface WhaleKolTrade {
  tx: string;
  amount: number;
  priceUsd: number | null;
  /** USD volume at or above `$minVolume`. */
  volume: number;
  volumeSol: number;
  type: 'buy' | 'sell';
  wallet: string;
  /** Unix timestamp in milliseconds. */
  time: number;
  program: string;
  pools: string[];
  /** Present when the wallet is on the shared KOL roster. */
  identity?: TradeIdentity;
  /** Present when `showMeta=true`. */
  meta?: {
    from?: WhaleKolTokenMetaSide;
    to?: WhaleKolTokenMetaSide;
  };
}

export interface WhaleTradesParams {
  /** Minimum absolute USD volume. Allowed: `1000`, `2500`, `5000`, `10000`. Default `1000`. */
  minVolume?: WhaleMinVolume;
  /** Opaque `nextCursor` from a previous response, or a raw millisecond timestamp. */
  cursor?: string;
  /** Page size. Default `250`, max `500`. */
  limit?: number;
  /** When true, attach `meta.from` / `meta.to` token metadata and historical prices. */
  showMeta?: boolean;
  /** Keep rows where either swap side matches the selected/main token. */
  hideArb?: boolean;
  /** Only `DESC` is supported. */
  sortDirection?: 'DESC';
}

export interface KolTradesParams {
  /** Minimum absolute USD volume. Use `0` or omit for all eligible KOL trades. Default `0`. */
  minVolume?: KolMinVolume;
  cursor?: string;
  limit?: number;
  showMeta?: boolean;
  /** Keep rows where either swap side matches the selected/main token. */
  hideArb?: boolean;
  sortDirection?: 'DESC';
}

/** Params for `GET /trades/kols/{token}`. */
export type KolTokenTradesParams = KolTradesParams;

export interface WhaleKolTradesResponse {
  trades: WhaleKolTrade[];
  /** Opaque base64url cursor for the next page. */
  nextCursor: string | null;
  hasNextPage: boolean;
  sortDirection: 'DESC';
  /** Echoed request filter when the effective threshold is at least $1,000. */
  minVolume?: WhaleMinVolume;
}

// ======== TRADES V2 ========

/** One side of a v2 swap, with exact amounts. Raw amounts are base-unit strings: they can exceed 2^53. */
export interface TradeLegV2 {
  mint: string;
  decimals: number;
  /** In whole tokens. */
  amount: number;
  amountRaw: string;
  /** USD price of this mint at the trade; null when it has none. */
  priceUsd: number | null;
  /** Other movement of this mint in the transaction beside the swap (rent, tips, a platform fee). */
  residualRaw: string;
  /** The owner's balance change in this mint over the transaction: `amountRaw + residualRaw`, negative on `from`. Includes rent and tips, not the network fee. */
  walletChangeRaw: string;
}

/** Fees of the whole transaction, repeated on each of its swaps. */
export interface TradeFeesV2 {
  /** Network fee in lamports, priority fee included. */
  txLamports: number;
  priorityLamports: number;
  signatures: number;
  /** Tip paid to a landing service, in lamports. */
  tipLamports: number;
  /** e.g. `jito` or `helius-sender`. */
  tipService: string | null;
  /** In `platformFeeMint` base units. `'0'` when none was found. */
  platformFeeRaw: string;
  platformFeeMint: string | null;
  /** The app that received the platform fee, e.g. `axiom`. */
  platformFeeApp: string | null;
  /** Network fee, tip and platform fee in USD. */
  totalUsd: number | null;
}

export interface TradeComputeV2 {
  unitsConsumed: number;
  /** null when the transaction set no limit. */
  unitLimit: number | null;
  unitPriceMicroLamports: number | null;
}

export interface TradeRouteV2 {
  /** Address of the program in `program`. */
  programId: string | null;
  router: string | null;
  /** The mint the trade's price was derived from. */
  priceMint: string | null;
  instructionIndex: number;
  /** Every program the transaction called. */
  txPrograms: string[];
}

/** A v2 trade as `fields: 'basic'` returns it. */
export interface BasicTradeV2 {
  /** Transaction signature; null when it is not known. */
  tx: string | null;
  slot: number;
  /** Position of the transaction in its block. */
  txIndex: number;
  /** Position of the swap in its transaction. */
  swapIndex: number;
  /** Block time in Unix milliseconds. Blocks carry whole seconds: order by `slot`, `txIndex`, `swapIndex`. */
  time: number;
  /** Buy or sell of `token`. */
  type: 'buy' | 'sell';
  /** The trader: `owner`, or `feePayer` when the owner is a program vault. */
  wallet: string;
  /** The account whose token balances changed. */
  owner: string;
  /** The account that signed and paid the fee. Differs from `owner` on relayed and routed trades. */
  feePayer: string;
  /** Mint of the traded token; its metadata is in the page's `tokens`. */
  token: string;
  /** Amount of `token`, in whole tokens. */
  amount: number;
  priceUsd: number | null;
  priceSol: number | null;
  /** `priceUsd` times the token's current supply. */
  marketCapUsd: number | null;
  /** Mint of the other side of the swap. */
  quoteToken: string;
  quoteAmount: number;
  quotePriceUsd: number | null;
  /** 0 when the trade could not be priced. */
  volumeUsd: number;
  volumeSol: number | null;
  solPriceUsd: number | null;
  /** e.g. `pumpfun-amm`, `meteora-dlmm`, `jupiter`. */
  program: string;
  /** The trading app, e.g. `axiom`, `photon`, `gmgn`, when known. */
  platform: string | null;
  /** Pools the swap went through, in order. */
  pools: string[];
  /** The same transaction also traded this token the other way in the same pool. */
  roundTrip: boolean;
  /** Someone other than `owner` paid the transaction fee. */
  relayed: boolean;
  /** Priced through another token's USD price, so less exact. */
  priceEstimated: boolean;
  /** The pool could not be identified; `pools` may be empty. */
  noPool: boolean;
  /** A Token-2022 transfer fee was withheld on this swap. */
  transferFee: boolean;
}

/** A v2 trade with its details. Each detail is null when it is not available for the trade. */
export interface TradeV2 extends BasicTradeV2 {
  /** What went into the swap. */
  from: TradeLegV2 | null;
  /** What came out of the swap. */
  to: TradeLegV2 | null;
  fees: TradeFeesV2 | null;
  compute: TradeComputeV2 | null;
  route: TradeRouteV2 | null;
}

/** Token metadata on a `fields: 'basic'` page, current at the time of the request. */
export interface BasicTradeTokenV2 {
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  image: string | null;
  /** Current supply, in whole tokens. */
  supply: number | null;
}

export interface TradeTokenV2 extends BasicTradeTokenV2 {
  uri: string | null;
  /** At most 2,000 characters. */
  description: string | null;
  creator: string | null;
  createdOn: string | null;
  twitter: string | null;
  telegram: string | null;
  website: string | null;
}

/** The pool as it is now, not at the time of the trade. */
export interface TradePoolV2 {
  /** DEX of the pool. */
  market: string | null;
  tokenAddress: string | null;
  quoteToken: string | null;
  liquidityUsd: number | null;
  /** Percentage of LP tokens burned. */
  lpBurn: number | null;
  /** Unix milliseconds. */
  createdAt: number | null;
}

/** What is known about a wallet. Only known fields are set; current labels, not a snapshot. */
export type WalletIdentityV2 = TransferIdentity;

export interface ArbitrageSideV2 {
  mint: string;
  decimals: number;
  amount: number;
  amountRaw: string;
}

/** One arbitrage transaction: its swaps end in the mint they started with. Never in `trades` or volume. */
export interface ArbitrageV2 {
  tx: string;
  slot: number;
  txIndex: number;
  /** Unix milliseconds. */
  time: number;
  type: 'arbitrage';
  wallet: string;
  traders: string[];
  feePayer: string;
  /** The mint the profit is in. */
  token: string;
  decimals: number;
  amountIn: number;
  amountInRaw: string;
  amountOut: number;
  amountOutRaw: string;
  profit: number;
  profitRaw: string;
  /** Profit less the tips, fees and sweeps the traders paid, network fee not counted. Can be negative. */
  netProfit: number;
  netProfitRaw: string;
  profitUsd: number | null;
  netProfitUsd: number | null;
  solPriceUsd: number | null;
  flashLoan: boolean;
  loss: boolean;
  legs: Array<{ program: string | null; programId: string; pool: string | null; from: ArbitrageSideV2; to: ArbitrageSideV2 }>;
  loans: Array<{ programId: string; mint: string; borrowedRaw: string; repaidRaw: string }>;
  fees: {
    txLamports: number;
    tipLamports: number;
    tipService: string | null;
    /** SOL sent out beside the swaps. */
    sideSolOutLamports: number;
    /** SOL received beside the swaps. */
    sideSolInLamports: number;
    /** Profit swept to another wallet. */
    sweptRaw: string;
  };
  compute: TradeComputeV2;
  txPrograms: string[];
}

/** Query options shared by every `/v2` trade route. */
export interface TradesV2Params {
  /** 1–500; server default 100. */
  limit?: number;
  /** `nextCursor` of the previous page, unchanged. Send the same options with it. */
  cursor?: string;
  /** Default `DESC` (newest first). */
  sortDirection?: 'ASC' | 'DESC';
  /** Unix seconds, inclusive. Milliseconds are rejected. Sent as `time_from`. */
  timeFrom?: number;
  /** Unix seconds, inclusive. Milliseconds are rejected. Sent as `time_to`. */
  timeTo?: number;
  /** `basic` leaves out trade details, the `pools` map and most token metadata. Default `full`. */
  fields?: 'full' | 'basic';
  /** With `fields: 'basic'`, `identity` adds the `wallets` map. Full pages always have it. */
  enrich?: 'identity';
}

/** Options for the `/v2/trades/{token}` routes. */
export interface TokenTradesV2Params extends TradesV2Params {
  /** Add the arbitrage through this token in the slots the page's trades span. */
  arbitrage?: boolean;
}

/** Options for `GET /v2/wallet/{wallet}/trades`. */
export interface WalletTradesV2Params extends TradesV2Params {
  /** Only trades of this token mint. */
  token?: string;
}

/** Present on token route pages requested with `arbitrage: true`. */
export interface TradesV2Arbitrage {
  /** In the page's order, at most 500. Consecutive pages cover their slots with no gap or overlap unless `arbitrageComplete` is false. */
  arbitrage?: ArbitrageV2[];
  /** False when the search stopped early. */
  arbitrageComplete?: boolean;
  arbitrageFromSlot?: number | null;
  /** null on a first newest-first page, which searches up to the newest slot. */
  arbitrageToSlot?: number | null;
}

interface TradesV2PageFields {
  /** Pass as `cursor` for the next page; null when there is none. */
  nextCursor: string | null;
  /** A page can be short or empty and still have a next page. */
  hasNextPage: boolean;
  sortDirection: 'ASC' | 'DESC';
}

/** A full `/v2` trades page (the default). */
export interface TradesV2Response extends TradesV2PageFields, TradesV2Arbitrage {
  trades: TradeV2[];
  /** Each mint on the page, once, by mint address: traded tokens and quote tokens. */
  tokens: Record<string, TradeTokenV2>;
  /** The page's pools, by pool address. */
  pools: Record<string, TradePoolV2>;
  /** Known wallets by each trade's `wallet`. */
  wallets: Record<string, WalletIdentityV2>;
}

/** A `fields: 'basic'` page: no trade details, no `pools`, and `wallets` only with `enrich: 'identity'`. */
export interface BasicTradesV2Response extends TradesV2PageFields, TradesV2Arbitrage {
  trades: BasicTradeV2[];
  tokens: Record<string, BasicTradeTokenV2>;
  wallets?: Record<string, WalletIdentityV2>;
}

/** A trade in a v2 room message: its details are always present. */
export interface TradeV2Live extends TradeV2 {
  from: TradeLegV2;
  to: TradeLegV2;
  fees: TradeFeesV2;
  compute: TradeComputeV2;
  route: TradeRouteV2;
}

/** A v2 room message: new trades in the format of a full page, without the cursor fields. */
export interface TradesV2Live {
  /** Newest first. */
  trades: TradeV2Live[];
  tokens: Record<string, TradeTokenV2>;
  pools: Record<string, TradePoolV2>;
  wallets: Record<string, WalletIdentityV2>;
}

// ======== WALLET V2 ========

/** Category of a DeFi position, and of a platform service. */
export type WalletV2PositionCategory = 'liquidity' | 'lending' | 'staking' | 'leverage' | 'orders' | 'rewards' | 'other';

/** A move over a period. Both are null when it is not known, never 0 for unknown. */
export interface WalletV2Change {
  usd: number | null;
  /** Percent number: 6.99 is 6.99%. */
  percent: number | null;
}

/** The pool a token's price comes from: the most liquid pool with a recent, reliable price. */
export interface WalletV2Market {
  pool: string;
  /** e.g. `raydium`, `orca`, `meteora-dlmm`, `pumpfun-amm`. */
  market: string | null;
  /** Mint the token trades against in the pool. */
  quoteToken: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  /** Buys in the pool since it was first seen. */
  buys: number | null;
  sells: number | null;
  /** Percent of the pool's LP tokens that are burned. */
  lpBurn: number | null;
  /** Unix milliseconds. */
  createdAt: number | null;
  /** Who can mint more of the token; null when nobody can. */
  mintAuthority: string | null;
  freezeAuthority: string | null;
}

/** A token held in the wallet, one row per mint. Money is USD; a value that is not known is null. */
export interface WalletV2Holding {
  mint: string;
  /** True on the wallet's SOL balance row, which has the wrapped SOL mint. Wrapped SOL in a token account is its own row. */
  native: boolean;
  /** Whole tokens, over all of the wallet's accounts for the mint. Do not divide by decimals. */
  amount: number;
  /** Null when the token has no usable price; it is then in no total and sorts last. */
  priceUsd: number | null;
  usd: number | null;
  change24h: WalletV2Change;
  /** Yearly yield in percent for yield-bearing tokens (liquid staking tokens, JLP); null for other tokens. */
  apy: number | null;
  yearlyUsd: number | null;
  priceSol: number | null;
  /** `priceUsd` times the token's supply. */
  marketCapUsd: number | null;
  /** Null when the token is priced another way (for example a liquid staking token by its exchange rate) or has no price. */
  market: WalletV2Market | null;
}

/** A row of `getWalletTokensV2`, with the token accounts that hold it. */
export interface WalletV2Token extends WalletV2Holding {
  /** The token accounts that hold it; the wallet itself on the native row. */
  accounts: string[];
}

/** A token in a position. */
export interface WalletV2Asset {
  mint: string;
  /** A borrowed asset is a debt. */
  role: 'supplied' | 'borrowed' | 'liquidity' | 'staked';
  /** Whole tokens, never negative. */
  amount: number;
  priceUsd: number | null;
  /** Negative for a borrowed asset, so the assets add up to the position's `usd`. */
  usd: number | null;
  /** Percent a year of this asset alone; a positive cost for a borrowed asset. Null when the platform gives no rate per asset. */
  apy: number | null;
  /** Negative for a borrowed asset. */
  yearlyUsd: number | null;
}

/** A token that can be claimed. */
export interface WalletV2Reward {
  mint: string;
  /** Whole tokens. */
  amount: number;
  priceUsd: number | null;
  usd: number | null;
}

/** One DeFi position. Money is USD; `apy` and `healthPercent` are percent numbers. */
export interface WalletV2Position {
  /** Stable for the life of the position: `<platform>-<service>-<address>`. */
  id: string;
  /** Platform id, as in `getPortfolioPlatformsV2`. */
  platform: string;
  /** Service id of that platform. */
  service: string;
  category: WalletV2PositionCategory;
  /** The service's name, for display: `Kamino Vault`. */
  name: string;
  /** On-chain address of the position. */
  address: string;
  /** Supplied minus borrowed. Claimable rewards are not in it. Null when an asset has no usable price. */
  usd: number | null;
  /** Yearly return in percent at today's rates, after borrowing costs. Can be very negative on leveraged positions. Null when no rate is known. */
  apy: number | null;
  yearlyUsd: number | null;
  /** USD of `claimable`. Net worth counts `usd + claimableUsd`. */
  claimableUsd: number;
  /** Loans: 100 is no debt, 0 is liquidation. Not a health factor. */
  healthPercent: number | null;
  /** Concentrated liquidity: whether the price is inside the position's range. */
  inRange: boolean | null;
  assets: WalletV2Asset[];
  /** Rewards and fees that can be claimed now. */
  claimable: WalletV2Reward[];
  /** Logo of the platform. */
  image: string | null;
}

/** When the wallet received its first incoming transfer (its first funding). */
export interface WalletV2Age {
  /** Unix seconds of the block of the first transfer. */
  unix: number;
  /** The first incoming transfer. Unknown fields are null. */
  transfer: {
    signature: string | null;
    slot: number | null;
    /** `sol` or `spl`. */
    transferType: string | null;
    direction: string | null;
    from: string | null;
    fromOwner: string | null;
    to: string | null;
    toOwner: string | null;
    /** Null for SOL. */
    mint: string | null;
    /** Raw units as an integer string. */
    amount: string | null;
    decimals: number | null;
    uiAmount: number | null;
    uiAmountString: string | null;
  };
  /** The wallet that sent the first transfer; null when not known or the wallet itself. */
  funder: { wallet: string; identity: WalletIdentityV2 | null } | null;
}

export interface WalletV2BreakdownCategory {
  /** `holdings` is the tokens in the wallet, `claimable` the rewards that can be claimed; the others are positions. */
  id: 'holdings' | WalletV2PositionCategory | 'claimable';
  usd: number;
  /** Percent of net worth. */
  percent: number;
}

export interface WalletV2BreakdownPlatform {
  /** Platform id; `wallet` is the tokens held in the wallet. */
  id: string;
  name: string;
  /** Positions plus their claimable rewards. */
  usd: number;
  percent: number;
  /** Null when nothing there has a rate. */
  yearlyUsd: number | null;
  image: string | null;
}

/** `GET /v2/wallet/{wallet}`. */
export interface WalletV2Overview {
  wallet: string;
  identity: WalletIdentityV2 | null;
  /** Null when unknown. */
  age: WalletV2Age | null;
  /** Solana slot the data was fetched at. */
  slot: number;
  /** When the data was fetched, in Unix milliseconds. */
  updatedAt: number;
  netWorth: {
    /** Total value in USD: priced tokens, DeFi positions and claimable rewards. */
    usd: number;
    /** The same net worth counted in SOL; null without a SOL price. */
    sol: number | null;
    /** Today's amounts at the prices of 24 hours ago against today's prices. */
    change24h: WalletV2Change;
  };
  /** Each list adds up to `netWorth.usd`. */
  breakdown: {
    categories: WalletV2BreakdownCategory[];
    platforms: WalletV2BreakdownPlatform[];
  };
  /** What the wallet earns in a year at today's rates: interest and rewards, minus borrowing costs. */
  yield: {
    /** Null when nothing has a rate, which is not 0. */
    yearlyUsd: number | null;
    /** Over `earningUsd`, not net worth. */
    apy: number | null;
    earningUsd: number;
  };
  claimable: { usd: number };
  /** The 10 largest priced holdings, largest first. */
  topHoldings: WalletV2Holding[];
  counts: { holdings: number; positions: number; platforms: number };
  /** Metadata of each mint in `topHoldings`. */
  tokens: Record<string, TradeTokenV2>;
}

interface WalletV2PageFields {
  wallet: string;
  slot: number;
  /** When the data was fetched, in Unix milliseconds. Fetch all pages within about 2 minutes, or rows can shift between pages. */
  updatedAt: number;
  /** Pass as `cursor` for the next page; null when there is none. */
  nextCursor: string | null;
  hasNextPage: boolean;
}

/** `GET /v2/wallet/{wallet}/tokens`. */
export interface WalletV2TokensResponse extends WalletV2PageFields {
  holdings: WalletV2Token[];
  /** Metadata of each mint on the page, once. */
  tokens: Record<string, TradeTokenV2>;
}

/** `GET /v2/wallet/{wallet}/positions`. */
export interface WalletV2PositionsResponse extends WalletV2PageFields {
  positions: WalletV2Position[];
  /** Metadata of each mint in the page's assets and rewards, once. */
  tokens: Record<string, TradeTokenV2>;
}

export interface WalletV2ChartPoint {
  /** Unix milliseconds, start of the hour or day (UTC). */
  time: number;
  usd: number;
  sol: number | null;
  /** False on older points that count tokens only, without DeFi positions: their `usd` can't be compared with full points. */
  includesPositions: boolean;
  /** Percent from the point before; null on the first point and on the step from tokens only to positions. */
  changePercent: number | null;
}

/** `GET /v2/wallet/{wallet}/chart`. */
export interface WalletV2ChartResponse {
  wallet: string;
  interval: '1h' | '1d';
  /** The last point against the points a day and 30 days before it. */
  change: { '24h': WalletV2Change; '30d': WalletV2Change };
  points: WalletV2ChartPoint[];
}

export interface PortfolioPlatformV2 {
  id: string;
  name: string;
  image: string | null;
  website: string | null;
  services: Array<{ id: string; name: string; category: WalletV2PositionCategory }>;
  /** `live`: positions are returned. `not_indexed`: listed, but positions are not returned yet. `unavailable`: temporarily not returned. */
  status: 'live' | 'not_indexed' | 'unavailable';
}

/** `GET /v2/portfolio/platforms`. */
export interface PortfolioPlatformsV2Response {
  platforms: PortfolioPlatformV2[];
}

interface WalletV2PageParams {
  /** 1 or more; the API returns at most 500. Server default 100. */
  limit?: number;
  /** `nextCursor` of the previous page, unchanged. Send the same sort, direction and filters with it. */
  cursor?: string;
  /** Default `DESC` (largest first). Rows without a value come last either way. */
  sortDirection?: 'ASC' | 'DESC';
}

/** Options for `getWalletTokensV2`. */
export interface WalletTokensV2Params extends WalletV2PageParams {
  /** Default `value` (USD). `change24h` sorts by the 24-hour price change in percent. */
  sort?: 'value' | 'amount' | 'change24h';
  /** Only tokens worth at least this many USD; leaves out tokens without a price. */
  minValue?: number;
}

/** Options for `getWalletPositionsV2`. */
export interface WalletPositionsV2Params extends WalletV2PageParams {
  /** A platform id from `getPortfolioPlatformsV2`, e.g. `kamino`. */
  platform?: string;
  category?: WalletV2PositionCategory;
}

/** Options for `getWalletChartV2`. */
export interface WalletChartV2Params {
  /** `1d` (default): up to 5 years, 365 days by default. `1h`: up to 90 days, 7 days by default. */
  interval?: '1h' | '1d';
  /** Unix seconds, inclusive. Milliseconds are rejected. Sent as `time_from`. */
  timeFrom?: number;
  /** Unix seconds, inclusive; now by default. Sent as `time_to`. */
  timeTo?: number;
  /** `true`: only points that include DeFi positions, leaving out older tokens-only points. */
  includesPositions?: boolean;
}

// ======== TRANSFERS ========

/** A USD price or value; null when none was found. */
export interface TransferUsd {
  usd: number | null;
}

/** Filters for `GET /account/{address}/transfers`. Address lists take up to 5 wallets or token accounts. */
export interface AccountTransfersParams {
  /** 1–1000; server default 100. At most 100 with `minValue` or `maxValue`. */
  limit?: number;
  /** `pagination.next` from the previous page. Send the same filters with it. */
  cursor?: string;
  /** Default `desc` (newest first). */
  sortOrder?: 'desc' | 'asc';
  /** Unix seconds, inclusive. Milliseconds are rejected. */
  start?: number;
  /** Unix seconds, inclusive. Milliseconds are rejected. */
  end?: number;
  /** Slot, inclusive. */
  startSlot?: number;
  /** Slot, inclusive. */
  endSlot?: number;
  /** Relative to the address. Default `all`. */
  direction?: 'in' | 'out' | 'all';
  /** `sol` for native SOL, `spl` for token transfers (wrapped SOL included). Default both. */
  type?: 'sol' | 'spl';
  /** Token mint. The wrapped SOL mint returns native SOL and wrapped SOL transfers. */
  mint?: string;
  /** Transaction outcome. Default `success`. */
  status?: 'success' | 'failed' | 'any';
  /**
   * Transactions with DEX activity (swaps, liquidity adds and removes, pool fee claims).
   * Default `exclude`; `include` keeps them, `only` returns just those.
   */
  dex?: 'exclude' | 'include' | 'only';
  /** Sender address(es). */
  from?: string | string[];
  /** Receiver address(es). */
  to?: string | string[];
  /** Address(es) on either side. */
  counterparty?: string | string[];
  /** Sender address(es) to leave out. */
  excludeFrom?: string | string[];
  /** Receiver address(es) to leave out. */
  excludeTo?: string | string[];
  /** Token units (`uiAmount`). */
  minAmount?: number;
  /** Token units (`uiAmount`). */
  maxAmount?: number;
  /** USD value at the time of the transfer. Turns on `historicPrices`. */
  minValue?: number;
  /** USD value at the time of the transfer. Turns on `historicPrices`. */
  maxValue?: number;
  /** Adds `price` and `value` from the last 1-minute candle at most an hour before the transfer. */
  historicPrices?: boolean;
  /** Also returns `transactions`: the page's transfers grouped by signature. */
  grouped?: boolean;
  /** Drops zero-amount transfers. */
  excludeZero?: boolean;
}

/** A platform profile on a wallet identity (Axiom, Photon, ...). */
export interface WalletPlatformProfile {
  userId?: string;
  handle?: string;
  displayName?: string;
  avatar?: string;
  twitter?: string;
  verified?: boolean;
}

/** Wallet identity on transfers. Separate from `PnlV2Identity` so that type's keys stay unchanged. */
export interface TransferIdentity extends PnlV2Identity {
  /** Trader profiles keyed by platform. A wallet known only by these has `tags: []` and `type` set to the first platform. */
  platformProfiles?: Record<string, WalletPlatformProfile>;
}

export interface AccountTransferToken {
  name: string | null;
  symbol: string | null;
  mint: string;
  image: string | null;
  decimals: number;
}

export interface AccountTransferParty {
  /** The account debited or credited: a wallet for SOL, a token account for SPL. */
  address: string;
  /** The wallet that owns `address`. */
  owner: string;
  /** Present when the wallet is known (KOL, exchange, pool, developer, SNS name). */
  identity?: TransferIdentity;
}

export interface AccountTransfer {
  /** null only if the archive returned none. */
  signature: string | null;
  status: 'success' | 'failed';
  type: 'sol' | 'spl';
  /** Relative to the requested address. */
  direction: 'in' | 'out';
  /** null for a side the transfer has no account for. */
  from: AccountTransferParty | null;
  to: AccountTransferParty | null;
  token: AccountTransferToken;
  /** Raw integer amount. */
  amount: string;
  /** Exact decimal amount. */
  uiAmount: string;
  decimals: number;
  /** With `historicPrices` or a value filter only. */
  price?: TransferUsd;
  /** With `historicPrices` or a value filter only. */
  value?: TransferUsd;
  /** Block time in Unix seconds. */
  timestamp: number | null;
  slot: number | null;
}

/** One token's total in a grouped transaction, per direction. */
export interface AccountTransferTokenTotal {
  token: AccountTransferToken;
  direction: 'in' | 'out';
  amount: string;
  uiAmount: string;
  decimals: number;
  /** With prices only. */
  price?: TransferUsd;
  /** With prices only. */
  value?: TransferUsd;
}

/**
 * One side (in or out) of a grouped transaction. A side with exactly one token
 * names it; otherwise it counts its transfers in `legs`.
 */
export type AccountTransferSideTotal =
  | {
      /** With prices only. */
      usd?: number | null;
      legs: number;
    }
  | {
      /** With prices only. */
      usd?: number | null;
      token: AccountTransferToken;
      amount: string;
      uiAmount: string;
      decimals: number;
      price?: TransferUsd;
      value?: TransferUsd;
    };

export interface AccountTransferTransaction {
  /** null only if the archive returned none. */
  signature: string | null;
  status: 'success' | 'failed';
  timestamp: number | null;
  slot: number | null;
  /** `swap` when `dex` is true. */
  type: 'swap' | 'transfer';
  /** The transaction has DEX activity. */
  dex: boolean;
  direction: 'in' | 'out' | 'both' | 'swap';
  /** Number of transfers. */
  legs: number;
  totals: {
    /** With prices only. */
    value?: TransferUsd;
    in: AccountTransferSideTotal;
    out: AccountTransferSideTotal;
    /** In minus out. With prices only. */
    net?: TransferUsd;
    tokens: AccountTransferTokenTotal[];
  };
  /** Set when the wallet sent one token and received another. */
  swap?: {
    in: AccountTransferTokenTotal;
    out: AccountTransferTokenTotal;
  };
  transfers: AccountTransfer[];
}

export interface AccountTransfersPagination {
  /** Cursor for the next page; null at the end. */
  next: string | null;
  /** A filtered page can be empty while `hasMore` is still true. Keep paging. */
  hasMore: boolean;
  /** Transfers on this page. */
  count: number;
}

export interface AccountTransfersResponse {
  account: string;
  transfers: AccountTransfer[];
  pagination: AccountTransfersPagination;
  /** Some prices are null because the lookup ran out of time. */
  enrichmentStatus?: 'partial';
}

/** Response with `grouped: true`. */
export interface GroupedAccountTransfersResponse extends Omit<AccountTransfersResponse, 'pagination'> {
  grouped: true;
  transactions: AccountTransferTransaction[];
  pagination: Omit<AccountTransfersPagination, 'count'> & {
    /** Transactions on this page. */
    count: number;
    transferCount: number;
  };
}

/** Wallet, token and token+wallet transfer rooms. */
export interface TransferStreamParty {
  /** The account debited or credited: a wallet for SOL, a token account for SPL. */
  address: string;
  /** The wallet owning `address` (`address` itself for SOL). */
  owner: string | null;
  /** Raw balance of `address` after the transaction. */
  postBalance?: string | null;
}

export interface StreamTransfer {
  /** `signature:instruction:inner`; unique per transfer. */
  id: string;
  signature: string;
  slot: number;
  /** Unix seconds. */
  timestamp: number | null;
  commitment: 'processed';
  instruction: number;
  /** -1 for an outer instruction. */
  inner: number;
  type: 'sol' | 'spl';
  program: 'system' | 'spl-token' | 'token-2022';
  /** Wrapped SOL mint for SOL. */
  mint: string;
  /** null when the transaction does not say; `uiAmount` is then null too. */
  decimals: number | null;
  /** Raw integer amount, before any Token-2022 transfer fee. */
  amount: string;
  /** Exact decimal amount; null when `decimals` is unknown. */
  uiAmount: string | null;
  /** Token-2022 transfer fee, raw. */
  fee?: string;
  from: TransferStreamParty;
  to: TransferStreamParty;
  swapTx: boolean;
  /** Relative to the room's wallet; set in wallet and token+wallet rooms. */
  direction?: 'in' | 'out';
}

export interface StreamBalanceChange {
  owner: string;
  /** Token account, or the wallet itself for SOL. */
  account: string;
  mint: string;
  program: 'system' | 'spl-token' | 'token-2022';
  decimals: number;
  /** Raw balance before the transaction. */
  pre: string;
  /** Raw balance after the transaction. */
  post: string;
  /** `post - pre`, raw; negative for outflows. */
  change: string;
  /** `swap`: the trader's traded mints; `transfer`: an account in a transfer; `other`: everything else. */
  cause: 'swap' | 'transfer' | 'other';
  /** The fee payer's SOL entry only: the transaction fee in lamports, included in `change`. */
  fee?: string;
}

/** Token metadata on `:enriched` rooms. */
export interface TransferStreamToken extends Omit<AccountTransferToken, 'decimals'> {
  /** The transfer's or balance change's own `decimals`. */
  decimals: number | null;
}

/** Fields `:enriched` rooms add to each transfer and balance change. */
export interface TransferEnrichment {
  token: TransferStreamToken;
  /** Current USD price from the token's top pool; 1 for USDC/USDT/USD1. */
  price: TransferUsd;
  /** USD value of the amount (of `change` for balances; negative for outflows). */
  value: TransferUsd;
  /** SOL: price times circulating supply. null for USDC/USDT/USD1. */
  marketCap: TransferUsd;
}

export interface EnrichedTransferStreamParty extends TransferStreamParty {
  /** The owner's identity; null for a wallet with none. */
  identity?: TransferIdentity | null;
}

export interface EnrichedStreamTransfer extends Omit<StreamTransfer, 'from' | 'to'>, TransferEnrichment {
  from: EnrichedTransferStreamParty;
  to: EnrichedTransferStreamParty;
}

export interface EnrichedStreamBalanceChange extends StreamBalanceChange, TransferEnrichment {
  /** The owner's identity; null for a wallet with none. */
  identity?: TransferIdentity | null;
}

/** One transaction on a transfer room. Provisional at processed commitment. */
export interface TransferUpdate {
  signature: string;
  slot: number;
  /** Unix seconds. */
  timestamp: number | null;
  commitment: 'processed';
  /** A swap transaction: its traded legs are in the trade rooms; what remains (fees, tips, payouts) is here. */
  swapTx: boolean;
  transfers: StreamTransfer[];
  /** The room's balance changes: the wallet's, the token's, or the wallet's of the token. */
  balances: StreamBalanceChange[];
}

/** One transaction on a transfer `:enriched` room. */
export interface EnrichedTransferUpdate extends Omit<TransferUpdate, 'transfers' | 'balances'> {
  transfers: EnrichedStreamTransfer[];
  balances: EnrichedStreamBalanceChange[];
  /** A lookup missed its deadline; missing values are null. */
  enrichmentStatus?: 'partial';
}
