import { EventEmitter } from 'events';
import { ensureWebSocket } from './websocket-polyfill';
import { normalizeLegacyRiskFields } from './risk-fields';
import {
  TokenInfo,
  PoolInfo,
  TokenEvents,
  TokenRiskWithFresh,
  InsiderLinkFields,
  WalletBalanceUpdate,
  TokenStats,
  TokenStatsTotal,
  DcaStreamEvent,
  DcaOpenedEvent,
  DcaFilledEvent,
  DcaClosedEvent,
  DcaDepositEvent,
  DcaWithdrawEvent,
  DcaCollectedFeeEvent,
  DcaPositionEvent,
  PnlV2Identity,
  TradeIdentity,
  LiquidityUpdate,
  EnrichedStreamOptions,
  TransferUpdate,
  EnrichedTransferUpdate,
  WhaleMinVolume,
  TradesV2Live,
} from './interfaces';
import {
  type PmExchange,
  type PmStreamUpdate,
  type PmTradeUpdate,
  type PmPriceUpdate,
  type PmQuoteUpdate,
  type PmOrderbookUpdate,
  type PmVolumeUpdate,
  type PmCryptoPriceUpdate,
  type PmMarketLifecycleUpdate,
  type PmResolutionUpdate,
  pmRoomSegment,
} from './prediction-markets-stream';

/**
 * Room types for the WebSocket data stream
 */
export enum DatastreamRoom {
  // Token/pool updates
  LATEST = 'latest',
  // Price updates
  PRICE_BY_TOKEN = 'price-by-token',
  PRICE_BY_POOL = 'price',
  // Transactions
  TOKEN_TRANSACTIONS = 'transaction',
  // Wallet transactions
  WALLET_TRANSACTIONS = 'wallet',
  // Pump.fun stages
  GRADUATING = 'graduating',
  GRADUATED = 'graduated',
  CURVE_PERCENTAGE = 'curve',
  // Metadata and holders
  METADATA = 'metadata',
  HOLDERS = 'holders',
  // Token changes
  TOKEN_CHANGES = 'token',
  POOL_CHANGES = 'pool',
  // Snipers and insiders
  SNIPERS = 'sniper',
  INSIDERS = 'insider',
  // Bundlers
  BUNDLERS = 'bundlers',
  // Volume
  VOLUME_POOL = 'volume:pool',
  VOLUME_TOKEN = 'volume:token',
  // PnL
  PNL_WALLET = 'pnl',
  PNL_WALLET_SUMMARY = 'pnl:summary',
  // Jupiter DCA
  DCA_JUPITER = 'dca:jupiter',
  DCA_JUPITER_OPENED = 'dca:jupiter:opened',
  DCA_JUPITER_FILLED = 'dca:jupiter:filled',
  DCA_JUPITER_CLOSED = 'dca:jupiter:closed',
  DCA_JUPITER_DEPOSIT = 'dca:jupiter:deposit',
  DCA_JUPITER_WITHDRAW = 'dca:jupiter:withdraw',
  DCA_JUPITER_COLLECTED_FEE = 'dca:jupiter:collected_fee',
  DCA_JUPITER_POSITION = 'dca:jupiter:position',
}

/**
 * Configuration for the Datastream client
 */
export interface DatastreamConfig {
  /**
   * WebSocket URL for the data stream found on your Dashboard.
   */
  wsUrl: string;
  /**
   * Whether to automatically reconnect on disconnect
   * @default true
   */
  autoReconnect?: boolean;
  /**
   * Initial reconnect delay in milliseconds
   * @default 2500
   */
  reconnectDelay?: number;
  /**
   * Maximum reconnect delay in milliseconds
   * @default 4500
   */
  reconnectDelayMax?: number;
  /**
   * Randomization factor for reconnect delay
   * @default 0.5
   */
  randomizationFactor?: number;
  /**
   * Whether to run WebSocket connections in a Web Worker
   * @default false
   */
  useWorker?: boolean;
  /**
   * Custom worker script URL (optional)
   * If not provided, will use inline worker
   */
  workerUrl?: string;
}

interface SubscribeResponse<T = any> {
  room: string;
  /**
   * Register a listener for this subscription
   * @param callback Function to handle incoming data
   * @returns Object with unsubscribe method, which removes the callback and leaves the room
   * when no other callback is listening to it
   */
  on(callback: (data: T) => void): {
    unsubscribe: () => void;
  };
}

/**
 * Message types for worker communication
 */
interface WorkerMessage {
  type: 'connect' | 'disconnect' | 'subscribe' | 'unsubscribe' | 'send';
  data?: any;
}

interface WorkerResponse {
  type: 'connected' | 'disconnected' | 'message' | 'error' | 'reconnecting';
  data?: any;
  socketType?: string;
}

/**
 * Token subscription methods interface
 */
export interface TokenSubscriptionMethods {
  /**
   * Subscribe to all pool updates for this token (default)
   */
  on(callback: (data: PoolUpdate) => void): {
    unsubscribe: () => void;
  };
  room: string;
  /**
   * Subscribe to all pool updates for this token
   */
  all(): SubscribeResponse<PoolUpdate>;
  /**
   * Subscribe to primary pool updates for this token
   */
  primary(): SubscribeResponse<PoolUpdate>;
  /**
  * Subscribe to dev/creator related events for this token
  */
  dev: DevSubscriptionMethods;
  /**
  * Subscribe to top 10 holders updates for this token
  */
  top10(): SubscribeResponse<Top10HoldersUpdate>;
  /**
  * Subscribe to platform and network fees for this token
  */
  fees(): SubscribeResponse<FeesUpdate>;
}

/**
 * Wallet balance subscription methods interface
 */
export interface WalletBalanceSubscriptionMethods {
  /**
   * Subscribe to all balance updates for the wallet
   */
  balance(): SubscribeResponse<WalletBalanceUpdate>;
  /**
   * Subscribe to specific token balance updates for the wallet
   */
  tokenBalance(tokenAddress: string): SubscribeResponse<WalletBalanceUpdate>;
}

/**
 * Dev-related subscription methods interface
 */
export interface DevSubscriptionMethods {
  /**
   * Subscribe to developer/creator holding updates for the token
   */
  holding(): SubscribeResponse<DevHoldingUpdate>;
}


/**
 * Subscription methods for the Datastream client
 */
class SubscriptionMethods {
  private ds: Datastream;
  public price: PriceSubscriptions;
  public tx: TransactionSubscriptions;
  public liquidity: LiquiditySubscriptions;
  public transfers: TransferSubscriptions;
  /** Live trades in the `/v2` format. */
  public tradesV2: TradesV2Subscriptions;
  public stats: StatsSubscriptions;
  public volume: VolumeSubscriptions;
  public pnl: PnlSubscriptions;
  public dca: DcaSubscriptions;
  public pm: PredictionMarketsSubscriptions;
  /** Live and final OHLCV candles per token or pool. */
  public candles: CandleSubscriptions;

  constructor(datastream: Datastream) {
    this.ds = datastream;
    this.price = new PriceSubscriptions(datastream);
    this.tx = new TransactionSubscriptions(datastream);
    this.liquidity = new LiquiditySubscriptions(datastream);
    this.transfers = new TransferSubscriptions(datastream);
    this.tradesV2 = new TradesV2Subscriptions(datastream);
    this.stats = new StatsSubscriptions(datastream);
    this.volume = new VolumeSubscriptions(datastream);
    this.pnl = new PnlSubscriptions(datastream);
    this.dca = new DcaSubscriptions(datastream);
    this.pm = new PredictionMarketsSubscriptions(datastream);
    this.candles = new CandleSubscriptions(datastream);
  }

  /**
   * Subscribe to latest tokens and pools
   */
  latest(): SubscribeResponse<TokenDetailWebsocket> {
    return this.ds._subscribe<TokenDetailWebsocket>('latest');
  }

  /**
   * Subscribe to graduating tokens
   * @param marketCapThresholdSOL Optional market cap threshold in SOL
   */
  graduating(
    marketCapThresholdSOL?: number
  ): SubscribeResponse<TokenDetailWebsocket> {
    const room = marketCapThresholdSOL
      ? `graduating:sol:${marketCapThresholdSOL}`
      : 'graduating';
    return this.ds._subscribe<TokenDetailWebsocket>(room);
  }

  /**
   * Subscribe to tokens reaching a specific curve percentage for a market
   * @param market The market type: 'launchpad', 'pumpfun', 'boop', or 'meteora-curve'
   * @param percentage The curve percentage threshold (e.g., 30, 50, 75)
   * @returns Subscription response with curve percentage updates
   */
  curvePercentage(
    market: 'launchpad' | 'pumpfun' | 'boop' | 'meteora-curve',
    percentage: number
  ): SubscribeResponse<CurvePercentageUpdate> {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Percentage must be between 0 and 100');
    }

    const room = `${market}:curve:${percentage}`;
    return this.ds._subscribe<CurvePercentageUpdate>(room);
  }

  /**
   * Subscribe to graduated tokens
   */
  graduated(): SubscribeResponse<TokenDetailWebsocket> {
    return this.ds._subscribe<TokenDetailWebsocket>('graduated');
  }

  /**
   * Subscribe to token metadata updates
   * @param tokenAddress The token address
   */
  metadata(tokenAddress: string): SubscribeResponse<TokenMetadata> {
    return this.ds._subscribe<TokenMetadata>(`metadata:${tokenAddress}`);
  }

  /**
   * Subscribe to holder count updates for a token
   * @param tokenAddress The token address
   */
  holders(tokenAddress: string): SubscribeResponse<HolderUpdate> {
    return this.ds._subscribe<HolderUpdate>(`holders:${tokenAddress}`);
  }

  /**
   * Subscribe to token-related events (all pools, primary pool, dev events, or top holders)
   *
   * @example
   * // For all pool updates:
   * datastream.subscribe.token('address').all().on(callback)
   * // Or using shorthand:
   * datastream.subscribe.token('address').on(callback)
   *
   * // For primary pool updates only:
   * datastream.subscribe.token('address').primary().on(callback)
   * 
   * // For dev holding updates:
   * datastream.subscribe.token('address').dev.holding().on(callback)
   * 
   * // For top 10 holders updates:
   * datastream.subscribe.token('address').top10().on(callback)
   *
   * @param tokenAddress The token address
   */
  token(tokenAddress: string): TokenSubscriptionMethods {
    const ds = this.ds;

    // Create the dev subscriptions object
    const devSubscriptions: DevSubscriptionMethods = {
      holding: () => {
        return ds._subscribe<DevHoldingUpdate>(`dev_holding:${tokenAddress}`);
      },
    };

    // Create the base subscription for backward compatibility
    const baseSubscription = ds._subscribe<PoolUpdate>(`token:${tokenAddress}`);

    // Add the new methods to the subscription object
    const enhancedSubscription = {
      ...baseSubscription,

      // Keep the original on method for convenience
      on: (callback: (data: PoolUpdate) => void) => {
        return baseSubscription.on(callback);
      },

      // New methods
      all: () => {
        return ds._subscribe<PoolUpdate>(`token:${tokenAddress}`);
      },

      primary: () => {
        return ds._subscribe<PoolUpdate>(`token:${tokenAddress}:primary`);
      },
      dev: devSubscriptions,
      top10: () => {
        return ds._subscribe<Top10HoldersUpdate>(`top10:${tokenAddress}`);
      },
      fees: () => {
        return ds._subscribe<FeesUpdate>(`fees:${tokenAddress}`);
      },
    };

    return enhancedSubscription;
  }

  /**
   * Subscribe to pool changes
   * @param poolId The pool address
   */
  pool(poolId: string): SubscribeResponse<PoolUpdate> {
    return this.ds._subscribe<PoolUpdate>(`pool:${poolId}`);
  }

  /**
   * Subscribe to sniper updates for a token
   * @param tokenAddress The token address
   */
  snipers(tokenAddress: string): SubscribeResponse<SniperInsiderUpdate> {
    return this.ds._subscribe<SniperInsiderUpdate>(`sniper:${tokenAddress}`);
  }

  /**
   * Subscribe to a token's insiders. Room: `insider:{token}`.
   *
   * A newly found insider comes with `previousAmount` 0, `link` and `via`; later balance
   * changes don't repeat `link` and `via`. New insiders are found at launch and 1, 5 and
   * 30 minutes later, up to 300 each time. `amount` is always a string.
   * @param tokenAddress The token address
   */
  insiders(tokenAddress: string): SubscribeResponse<InsiderUpdate> {
    const subscription = this.ds._subscribe<InsiderUpdate>(`insider:${tokenAddress}`);
    return {
      room: subscription.room,
      on: (callback: (data: InsiderUpdate) => void) =>
        subscription.on((update) => {
          if (update && typeof update.amount !== 'string') {
            update.amount = rawAmountString(update.amount as unknown as number);
          }
          callback(update);
        }),
    };
  }

  /**
   * Subscribe to balance changes of a token's fresh wallets: wallets that first got the token
   * within 24 hours of their first funding. Room: `fresh:{token}`.
   *
   * New fresh wallets are not announced here: load the list with
   * `client.getTokenFreshWallets()` and apply these updates.
   * @param tokenAddress The token address
   */
  freshWallets(tokenAddress: string): SubscribeResponse<FreshWalletUpdate> {
    requireAddress(tokenAddress, 'tokenAddress');
    return this.ds._subscribe<FreshWalletUpdate>(`fresh:${tokenAddress}`);
  }

  /**
   * Subscribe to a token's risk. Room: `risk:{token}`.
   *
   * Each message is the whole `risk` object of `client.getTokenInfo()`, never a diff, sent
   * each time it changes. Load the risk to start from with `client.getTokenInfo()`, then let
   * each message replace it. SOL and the stablecoins (USDC, USDT, USD1, CASH) have no risk:
   * their rooms get no messages. As in REST responses, risk wallets also carry `address`, and
   * a missing `bundlers` is delivered as an empty category.
   * @param tokenAddress The token address
   */
  risk(tokenAddress: string): SubscribeResponse<TokenRiskWithFresh> {
    requireAddress(tokenAddress, 'tokenAddress');
    const subscription = this.ds._subscribe<TokenRiskWithFresh>(`risk:${tokenAddress}`);
    return {
      room: subscription.room,
      on: (callback: (data: TokenRiskWithFresh) => void) =>
        subscription.on((risk) => callback(normalizeLegacyRiskFields(risk) as TokenRiskWithFresh)),
    };
  }

  /**
   * Subscribe to bundler updates for a token
   * @param tokenAddress The token address
   */
  bundlers(tokenAddress: string): SubscribeResponse<BundlerUpdate> {
    return this.ds._subscribe<BundlerUpdate>(`bundlers:${tokenAddress}`);
  }

  /**
   * Subscribe to wallet balance updates
   * 
   * @example
   * // For all balance updates:
   * datastream.subscribe.wallet('address').balance().on(callback)
   * 
   * // For specific token balance:
   * datastream.subscribe.wallet('address').tokenBalance('token').on(callback)
   * 
   * @param walletAddress The wallet address
   */
  wallet(walletAddress: string): WalletBalanceSubscriptionMethods {
    const ds = this.ds;

    return {
      balance: () => {
        return ds._subscribe<WalletBalanceUpdate>(
          `wallet:${walletAddress}:balance`
        );
      },

      tokenBalance: (tokenAddress: string) => {
        return ds._subscribe<WalletBalanceUpdate>(
          `wallet:${walletAddress}:${tokenAddress}:balance`
        );
      },
    };
  }
}

/**
 * Stats-related subscription methods
 */
class StatsSubscriptions {
  private ds: Datastream;
  public total: StatsTotalSubscriptions;

  constructor(datastream: Datastream) {
    this.ds = datastream;
    this.total = new StatsTotalSubscriptions(datastream);
  }

  /**
   * Subscribe to live stats updates for a token across all timeframes
   * @param tokenAddress The token address
   * @returns Subscription response with stats updates
   */
  token(tokenAddress: string): SubscribeResponse<TokenStats> {
    return this.ds._subscribe<TokenStats>(`stats:token:${tokenAddress}`);
  }

  /**
   * Subscribe to live stats updates for a specific pool across all timeframes
   * @param poolId The pool address
   * @returns Subscription response with stats updates
   */
  pool(poolId: string): SubscribeResponse<TokenStats> {
    return this.ds._subscribe<TokenStats>(`stats:pool:${poolId}`);
  }
}

/**
 * Total stats room subscription methods
 */
class StatsTotalSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /**
   * Subscribe to total stats updates for a token
   * Room: stats:token:{tokenAddress}:total
   *
   * Note: this room emits the stats object directly.
   */
  token(tokenAddress: string): SubscribeResponse<TokenStatsTotal> {
    return this.ds._subscribe<TokenStatsTotal>(`stats:token:${tokenAddress}:total`);
  }

  /**
   * Subscribe to total stats updates for a pool
   * Room: stats:pool:{poolId}:total
   *
   * Note: this room emits the stats object directly.
   */
  pool(poolId: string): SubscribeResponse<TokenStatsTotal> {
    return this.ds._subscribe<TokenStatsTotal>(`stats:pool:${poolId}:total`);
  }
}

/**
 * Volume-related subscription methods
 */
class VolumeSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /**
   * Subscribe to USD volume aggregated per pool (flushed every ~50ms)
   * Room: volume:pool:{poolAddress}
   */
  pool(poolAddress: string): SubscribeResponse<VolumePoolUpdate> {
    return this.ds._subscribe<VolumePoolUpdate>(`volume:pool:${poolAddress}`);
  }

  /**
   * Subscribe to USD volume aggregated per token (cross-pool deduplicated, flushed every ~50ms)
   * Room: volume:token:{tokenAddress}
   */
  token(tokenAddress: string): SubscribeResponse<VolumeTokenUpdate> {
    return this.ds._subscribe<VolumeTokenUpdate>(`volume:token:${tokenAddress}`);
  }
}

/**
 * PnL-related subscription methods
 */
class PnlSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /**
   * Subscribe to trade and balance updates for a specific wallet+token position
   * Room: pnl:{walletAddress}:{tokenAddress}
   */
  position(walletAddress: string, tokenAddress: string): SubscribeResponse<PnlPositionUpdate> {
    return this.ds._subscribe<PnlPositionUpdate>(`pnl:${walletAddress}:${tokenAddress}`);
  }

  /**
   * Subscribe to trade and balance updates for all token positions in a wallet
   * Room: pnl:{walletAddress}
   */
  wallet(walletAddress: string): SubscribeResponse<PnlPositionUpdate> {
    return this.ds._subscribe<PnlPositionUpdate>(`pnl:${walletAddress}`);
  }

  /**
   * Subscribe to aggregated wallet summary updates
   * Room: pnl:{walletAddress}:summary
   */
  summary(walletAddress: string): SubscribeResponse<PnlWalletUpdate> {
    return this.ds._subscribe<PnlWalletUpdate>(`pnl:${walletAddress}:summary`);
  }
}

/**
 * Jupiter DCA (recurring orders) subscription methods.
 *
 * Each DCA event is delivered to the global room (`dca:jupiter`), the matching
 * event-type room (e.g. `dca:jupiter:filled`), and any scoped rooms that apply
 * (token buyers/sellers, wallet, or specific DCA address).
 */
class DcaSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /** All Jupiter DCA events (transactions and position snapshots). */
  all(): SubscribeResponse<DcaStreamEvent> {
    return this.ds._subscribe<DcaStreamEvent>('dca:jupiter');
  }

  /** New DCA opened events. */
  opened(): SubscribeResponse<DcaOpenedEvent> {
    return this.ds._subscribe<DcaOpenedEvent>('dca:jupiter:opened');
  }

  /** Cycle fill events. */
  filled(): SubscribeResponse<DcaFilledEvent> {
    return this.ds._subscribe<DcaFilledEvent>('dca:jupiter:filled');
  }

  /** DCA closed events. */
  closed(): SubscribeResponse<DcaClosedEvent> {
    return this.ds._subscribe<DcaClosedEvent>('dca:jupiter:closed');
  }

  /** Deposit events. */
  deposit(): SubscribeResponse<DcaDepositEvent> {
    return this.ds._subscribe<DcaDepositEvent>('dca:jupiter:deposit');
  }

  /** Withdraw events. */
  withdraw(): SubscribeResponse<DcaWithdrawEvent> {
    return this.ds._subscribe<DcaWithdrawEvent>('dca:jupiter:withdraw');
  }

  /** Fee collection events. */
  collectedFee(): SubscribeResponse<DcaCollectedFeeEvent> {
    return this.ds._subscribe<DcaCollectedFeeEvent>('dca:jupiter:collected_fee');
  }

  /** Live DCA account snapshots (no transaction signature). */
  position(): SubscribeResponse<DcaPositionEvent> {
    return this.ds._subscribe<DcaPositionEvent>('dca:jupiter:position');
  }

  /**
   * All DCA events for a given token (input or output).
   * Returns helpers `.buyers()` and `.sellers()` to scope to direction.
   */
  token(mint: string): {
    buyers(): SubscribeResponse<DcaStreamEvent>;
    sellers(): SubscribeResponse<DcaStreamEvent>;
  } {
    const ds = this.ds;
    return {
      buyers: () => ds._subscribe<DcaStreamEvent>(`dca:jupiter:${mint}:buyers`),
      sellers: () => ds._subscribe<DcaStreamEvent>(`dca:jupiter:${mint}:sellers`),
    };
  }

  /** All DCA events for a wallet owner. */
  wallet(walletAddress: string): SubscribeResponse<DcaStreamEvent> {
    return this.ds._subscribe<DcaStreamEvent>(`dca:jupiter:wallet:${walletAddress}`);
  }

  /** All DCA events for a specific DCA account address. */
  order(dcaAddress: string): SubscribeResponse<DcaStreamEvent> {
    return this.ds._subscribe<DcaStreamEvent>(`dca:jupiter:${dcaAddress}`);
  }
}

/**
 * Prediction Markets (`pm:*`) subscription helpers.
 *
 * Room segments are lowercased. Polymarket market rooms require decimal CLOB token IDs.
 * Delivery is at-least-once — deduplicate with `sourceId` or `tradeId`.
 */
class PredictionMarketsSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /** Every non-market-state realtime event (`pm:all`). */
  all(): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>('pm:all');
  }

  /** Full trade tape across Kalshi and Polymarket (`pm:trades`). */
  trades(): SubscribeResponse<PmTradeUpdate> {
    return this.ds._subscribe<PmTradeUpdate>('pm:trades');
  }

  /** Trades with notionalUsd ≥ $25 (`pm:trades:significant`). */
  significantTrades(): SubscribeResponse<PmTradeUpdate> {
    return this.ds._subscribe<PmTradeUpdate>('pm:trades:significant');
  }

  /** Global market lifecycle events (`pm:market_lifecycle`). */
  marketLifecycle(): SubscribeResponse<PmMarketLifecycleUpdate> {
    return this.ds._subscribe<PmMarketLifecycleUpdate>('pm:market_lifecycle');
  }

  /** Global resolution events (`pm:resolution`). */
  resolution(): SubscribeResponse<PmResolutionUpdate> {
    return this.ds._subscribe<PmResolutionUpdate>('pm:resolution');
  }

  /** Exchange-scoped non-state feed (`pm:{exchange}`). */
  exchange(exchange: PmExchange): {
    /** `pm:{exchange}` */
    all(): SubscribeResponse<PmStreamUpdate>;
    /** `pm:{exchange}:trades` */
    trades(): SubscribeResponse<PmTradeUpdate>;
    /** `pm:{exchange}:market_lifecycle` */
    marketLifecycle(): SubscribeResponse<PmMarketLifecycleUpdate>;
    /** `pm:{exchange}:resolution` */
    resolution(): SubscribeResponse<PmResolutionUpdate>;
    /** `pm:{exchange}:type:{eventType}` */
    type(eventType: string): SubscribeResponse<PmStreamUpdate>;
  } {
    const ds = this.ds;
    const ex = pmRoomSegment(exchange);
    return {
      all: () => ds._subscribe<PmStreamUpdate>(`pm:${ex}`),
      trades: () => ds._subscribe<PmTradeUpdate>(`pm:${ex}:trades`),
      marketLifecycle: () =>
        ds._subscribe<PmMarketLifecycleUpdate>(`pm:${ex}:market_lifecycle`),
      resolution: () => ds._subscribe<PmResolutionUpdate>(`pm:${ex}:resolution`),
      type: (eventType: string) =>
        ds._subscribe<PmStreamUpdate>(`pm:${ex}:type:${pmRoomSegment(eventType)}`),
    };
  }

  /** Market-scoped rooms (`pm:market:{exchange}:{marketId}[:channel]`). */
  market(exchange: PmExchange, marketId: string): {
    all(): SubscribeResponse<PmStreamUpdate>;
    trades(): SubscribeResponse<PmTradeUpdate>;
    prices(): SubscribeResponse<PmPriceUpdate>;
    quotes(): SubscribeResponse<PmQuoteUpdate>;
    orderbook(): SubscribeResponse<PmOrderbookUpdate>;
    volume(): SubscribeResponse<PmVolumeUpdate>;
    marketLifecycle(): SubscribeResponse<PmMarketLifecycleUpdate>;
    resolution(): SubscribeResponse<PmResolutionUpdate>;
  } {
    const ds = this.ds;
    const base = `pm:market:${pmRoomSegment(exchange)}:${pmRoomSegment(marketId)}`;
    return {
      all: () => ds._subscribe<PmStreamUpdate>(base),
      trades: () => ds._subscribe<PmTradeUpdate>(`${base}:trades`),
      prices: () => ds._subscribe<PmPriceUpdate>(`${base}:prices`),
      quotes: () => ds._subscribe<PmQuoteUpdate>(`${base}:quotes`),
      orderbook: () => ds._subscribe<PmOrderbookUpdate>(`${base}:orderbook`),
      volume: () => ds._subscribe<PmVolumeUpdate>(`${base}:volume`),
      marketLifecycle: () =>
        ds._subscribe<PmMarketLifecycleUpdate>(`${base}:market_lifecycle`),
      resolution: () => ds._subscribe<PmResolutionUpdate>(`${base}:resolution`),
    };
  }

  /** Event-scoped rooms (`pm:event:{exchange}:{eventId}[:trades|:volume]`). */
  event(exchange: PmExchange, eventId: string): {
    all(): SubscribeResponse<PmStreamUpdate>;
    trades(): SubscribeResponse<PmTradeUpdate>;
    volume(): SubscribeResponse<PmVolumeUpdate>;
  } {
    const ds = this.ds;
    const base = `pm:event:${pmRoomSegment(exchange)}:${pmRoomSegment(eventId)}`;
    return {
      all: () => ds._subscribe<PmStreamUpdate>(base),
      trades: () => ds._subscribe<PmTradeUpdate>(`${base}:trades`),
      volume: () => ds._subscribe<PmVolumeUpdate>(`${base}:volume`),
    };
  }

  /** Events of one type across exchanges (`pm:type:{eventType}`). */
  type(eventType: string): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>(`pm:type:${pmRoomSegment(eventType)}`);
  }

  /** Category-scoped feed (`pm:category:{category}`). */
  category(category: string): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>(`pm:category:${pmRoomSegment(category)}`);
  }

  /** Series-scoped feed (`pm:series:{exchange}:{seriesId}`). */
  series(exchange: PmExchange, seriesId: string): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>(
      `pm:series:${pmRoomSegment(exchange)}:${pmRoomSegment(seriesId)}`
    );
  }

  /** Status-scoped lifecycle feed (`pm:status:{status}`). */
  status(status: string): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>(`pm:status:${pmRoomSegment(status)}`);
  }

  /** Sport-scoped feed (`pm:sport:{sport}`). */
  sport(sport: string): SubscribeResponse<PmStreamUpdate> {
    return this.ds._subscribe<PmStreamUpdate>(`pm:sport:${pmRoomSegment(sport)}`);
  }

  /** Crypto underlying rooms (`pm:crypto:{asset}` / `:prices`). */
  crypto(asset: string): {
    all(): SubscribeResponse<PmCryptoPriceUpdate>;
    prices(): SubscribeResponse<PmCryptoPriceUpdate>;
  } {
    const ds = this.ds;
    const a = pmRoomSegment(asset);
    return {
      all: () => ds._subscribe<PmCryptoPriceUpdate>(`pm:crypto:${a}`),
      prices: () => ds._subscribe<PmCryptoPriceUpdate>(`pm:crypto:${a}:prices`),
    };
  }
}

class PriceSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /**
   * Subscribe to aggregated price updates for a token across all pools
   * Provides median, average, min, max prices and top pools by liquidity
   * @param tokenAddress The token address
   */
  aggregated(tokenAddress: string): SubscribeResponse<AggregatedPriceUpdate> {
    return this.ds._subscribe<AggregatedPriceUpdate>(`price:aggregated:${tokenAddress}`);
  }

  /**
   * @deprecated Use aggregated() instead for better price data across all pools
   * Subscribe to price updates for a token's primary/largest pool
   * @param tokenAddress The token address
   */
  token(tokenAddress: string): SubscribeResponse<PriceUpdate> {
    console.warn(
      'datastream.subscribe.price.token() is deprecated. ' +
      'Please use datastream.subscribe.price.aggregated() instead for more accurate price data. ' +
      'This method will be removed in a future version.'
    );
    return this.ds._subscribe<PriceUpdate>(`price-by-token:${tokenAddress}`);
  }

  /**
   * Subscribe to all price updates for a token across all pools
   * @param tokenAddress The token address
   */
  allPoolsForToken(tokenAddress: string): SubscribeResponse<PriceUpdate> {
    return this.ds._subscribe<PriceUpdate>(`price:${tokenAddress}`);
  }

  /**
   * Subscribe to price updates for a specific pool
   * @param poolId The pool address
   */
  pool(poolId: string): SubscribeResponse<PriceUpdate> {
    return this.ds._subscribe<PriceUpdate>(`price:${poolId}`);
  }
}

/**
 * Wallet transaction subscription methods interface (under .tx namespace)
 */
interface WalletTransactionSubscriptionMethods<T extends WalletTransaction = WalletTransaction> {
  /**
   * Subscribe to wallet transactions (default)
   */
  on(callback: (data: T) => void): {
    unsubscribe: () => void;
  };
  room: string;
  /**
   * Explicitly subscribe to wallet transactions
   */
  transactions(): SubscribeResponse<T>;
  /**
   * @deprecated Use datastream.subscribe.wallet('address').balance() instead
   * This method will be removed in a future version
   */
  balance(): SubscribeResponse<WalletBalanceUpdate>;
  /**
   * @deprecated Use datastream.subscribe.wallet('address').tokenBalance('token') instead
   * This method will be removed in a future version
   */
  tokenBalance(tokenAddress: string): SubscribeResponse<WalletBalanceUpdate>;
}

/** Append the opt-in identity suffix without changing existing room names. */
function enrichedRoom(room: string, options?: EnrichedStreamOptions): string {
  return options?.enriched ? `${room}:enriched` : room;
}

/** Live LP events. Multiple actions may share a signature, pool and wallet. */
class LiquiditySubscriptions {
  constructor(private ds: Datastream) {}

  token(mint: string, options?: EnrichedStreamOptions): SubscribeResponse<LiquidityUpdate> {
    return this.ds._subscribe<LiquidityUpdate>(enrichedRoom(`liquidity:${mint}`, options));
  }

  tokenPool(mint: string, pool: string, options?: EnrichedStreamOptions): SubscribeResponse<LiquidityUpdate> {
    return this.ds._subscribe<LiquidityUpdate>(enrichedRoom(`liquidity:${mint}:${pool}`, options));
  }

  tokenPoolWallet(mint: string, pool: string, wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<LiquidityUpdate> {
    return this.ds._subscribe<LiquidityUpdate>(enrichedRoom(`liquidity:${mint}:${pool}:${wallet}`, options));
  }

  pool(pool: string, options?: EnrichedStreamOptions): SubscribeResponse<LiquidityUpdate> {
    return this.ds._subscribe<LiquidityUpdate>(enrichedRoom(`liquidity:pool:${pool}`, options));
  }

  wallet(wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<LiquidityUpdate> {
    return this.ds._subscribe<LiquidityUpdate>(enrichedRoom(`liquidity:wallet:${wallet}`, options));
  }
}

const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';
// Other spellings of SOL. Transfer rooms name SOL by the wrapped SOL mint only.
const NATIVE_SOL_ALIASES = new Set(['11111111111111111111111111111111', 'So11111111111111111111111111111111111111111']);

/** Room segments are Solana addresses; anything else would name a room nobody publishes to. */
function requireAddress(value: string, name: string): void {
  if (typeof value !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) {
    throw new Error(`Invalid ${name}: ${value}`);
  }
}

/**
 * Live SOL and SPL transfers. Each message is one transaction with its
 * transfers and the room's balance changes, at processed commitment (a
 * transaction can be dropped on a fork; reconcile with REST transfers).
 * Transfers that are legs of a swap stay in the trade rooms. Pass
 * `{ enriched: true }` for token metadata, USD values and wallet identities.
 */
class TransferSubscriptions {
  constructor(private ds: Datastream) {}

  /**
   * Transfers to or from a wallet, across every token, with `direction`.
   * Room: `transfer:wallet:{wallet}`
   */
  wallet(wallet: string, options: EnrichedStreamOptions & { enriched: true }): SubscribeResponse<EnrichedTransferUpdate>;
  wallet(wallet: string, options?: EnrichedStreamOptions & { enriched?: false }): SubscribeResponse<TransferUpdate>;
  wallet(wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate>;
  wallet(wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate> {
    requireAddress(wallet, 'wallet');
    return this.ds._subscribe(enrichedRoom(`transfer:wallet:${wallet}`, options));
  }

  /**
   * Every transfer of a token, between any wallets. Not available for SOL:
   * use `wallet()` or `tokenWallet()` with the wrapped SOL mint.
   * Room: `transfer:{mint}`
   */
  token(mint: string, options: EnrichedStreamOptions & { enriched: true }): SubscribeResponse<EnrichedTransferUpdate>;
  token(mint: string, options?: EnrichedStreamOptions & { enriched?: false }): SubscribeResponse<TransferUpdate>;
  token(mint: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate>;
  token(mint: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate> {
    requireAddress(mint, 'mint');
    if (mint === WRAPPED_SOL_MINT || NATIVE_SOL_ALIASES.has(mint)) {
      throw new Error('transfer:{mint} is not available for SOL; use transfers.wallet() or transfers.tokenWallet()');
    }
    return this.ds._subscribe(enrichedRoom(`transfer:${mint}`, options));
  }

  /**
   * Transfers of one token to or from one wallet, with `direction`. Works for
   * SOL with the wrapped SOL mint (other SOL mint spellings are mapped to it).
   * Room: `transfer:{mint}:{wallet}`
   */
  tokenWallet(mint: string, wallet: string, options: EnrichedStreamOptions & { enriched: true }): SubscribeResponse<EnrichedTransferUpdate>;
  tokenWallet(mint: string, wallet: string, options?: EnrichedStreamOptions & { enriched?: false }): SubscribeResponse<TransferUpdate>;
  tokenWallet(mint: string, wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate>;
  tokenWallet(mint: string, wallet: string, options?: EnrichedStreamOptions): SubscribeResponse<TransferUpdate | EnrichedTransferUpdate> {
    requireAddress(mint, 'mint');
    requireAddress(wallet, 'wallet');
    const roomMint = NATIVE_SOL_ALIASES.has(mint) ? WRAPPED_SOL_MINT : mint;
    return this.ds._subscribe(enrichedRoom(`transfer:${roomMint}:${wallet}`, options));
  }
}

const WHALE_TIERS: WhaleMinVolume[] = [1000, 2500, 5000, 10000];

function requireWhaleTier(minVolume: WhaleMinVolume): void {
  if (!WHALE_TIERS.includes(minVolume)) {
    throw new Error(`minVolume must be one of: ${WHALE_TIERS.join(', ')}`);
  }
}

/** OHLCV candle intervals. Room names are case-sensitive. */
export const CANDLE_INTERVALS = [
  '1s',
  '5s',
  '15s',
  '30s',
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '2h',
  '4h',
  '6h',
  '12h',
  '1d',
] as const;

export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** A room with an unknown interval is joined but never sends anything. */
function requireCandleInterval(interval: CandleInterval): void {
  if (!CANDLE_INTERVALS.includes(interval)) {
    throw new Error(`interval must be one of: ${CANDLE_INTERVALS.join(', ')}`);
  }
}

/**
 * Live and final OHLCV candles. Live candles (`settled: false`) update the open bucket; a
 * final candle (`settled: true`) arrives about 3s after the bucket closes (5s for `1s`,
 * 13s for `5s`) and is never revised. Key candles by `time`: each message replaces its bucket.
 */
class CandleSubscriptions {
  constructor(private ds: Datastream) {}

  /**
   * Live and final candles for a token, built like `client.getChartData()`.
   * Room: `candles:token:{mint}:{interval}`
   */
  token(mint: string, interval: CandleInterval): SubscribeResponse<CandleUpdate> {
    requireAddress(mint, 'mint');
    requireCandleInterval(interval);
    return this.ds._subscribe<CandleUpdate>(`candles:token:${mint}:${interval}`);
  }

  /**
   * Final candles only for a token: one per closed bucket, in order, never revised.
   * Room: `candles:token:{mint}:{interval}:final`
   */
  tokenFinal(mint: string, interval: CandleInterval): SubscribeResponse<CandleUpdate> {
    requireAddress(mint, 'mint');
    requireCandleInterval(interval);
    return this.ds._subscribe<CandleUpdate>(`candles:token:${mint}:${interval}:final`);
  }

  /**
   * Live and final candles from one pool's own trades.
   * Room: `candles:pool:{mint}:{pool}:{interval}`
   */
  pool(mint: string, pool: string, interval: CandleInterval): SubscribeResponse<CandleUpdate> {
    requireAddress(mint, 'mint');
    requireAddress(pool, 'pool');
    requireCandleInterval(interval);
    return this.ds._subscribe<CandleUpdate>(`candles:pool:${mint}:${pool}:${interval}`);
  }

  /**
   * Final candles only for one pool: one per closed bucket, in order, never revised.
   * Room: `candles:pool:{mint}:{pool}:{interval}:final`
   */
  poolFinal(mint: string, pool: string, interval: CandleInterval): SubscribeResponse<CandleUpdate> {
    requireAddress(mint, 'mint');
    requireAddress(pool, 'pool');
    requireCandleInterval(interval);
    return this.ds._subscribe<CandleUpdate>(`candles:pool:${mint}:${pool}:${interval}:final`);
  }
}

/** A raw token amount as a string, without exponent notation. */
function rawAmountString(value: number): string {
  return Math.abs(value) < 1e21 ? String(value) : value.toLocaleString('en-US', { useGrouping: false });
}

/**
 * Live trades in the `/v2` format. Each message holds the room's new trades, newest first,
 * with the `tokens`, `pools` and `wallets` maps of a full `/v2` page.
 */
class TradesV2Subscriptions {
  constructor(private ds: Datastream) {}

  /**
   * Trades of a token across all its pools.
   * Room: `v2:transaction:{mint}`
   */
  token(mint: string): SubscribeResponse<TradesV2Live> {
    requireAddress(mint, 'mint');
    return this.ds._subscribe<TradesV2Live>(`v2:transaction:${mint}`);
  }

  /**
   * Trades of a token in one pool.
   * Room: `v2:transaction:{mint}:{pool}`
   */
  pool(mint: string, pool: string): SubscribeResponse<TradesV2Live> {
    requireAddress(mint, 'mint');
    requireAddress(pool, 'pool');
    return this.ds._subscribe<TradesV2Live>(`v2:transaction:${mint}:${pool}`);
  }

  /**
   * A wallet's trades of a token in one pool, owned or paid for.
   * Room: `v2:transaction:{mint}:{pool}:{wallet}`
   */
  poolWallet(mint: string, pool: string, wallet: string): SubscribeResponse<TradesV2Live> {
    requireAddress(mint, 'mint');
    requireAddress(pool, 'pool');
    requireAddress(wallet, 'wallet');
    return this.ds._subscribe<TradesV2Live>(`v2:transaction:${mint}:${pool}:${wallet}`);
  }

  /**
   * A wallet's trades across every token, owned or paid for.
   * Room: `v2:wallet:{wallet}`
   */
  wallet(wallet: string): SubscribeResponse<TradesV2Live> {
    requireAddress(wallet, 'wallet');
    return this.ds._subscribe<TradesV2Live>(`v2:wallet:${wallet}`);
  }

  /**
   * Trades of at least `minVolume` USD, each swap once. A trade is sent to every tier it meets.
   * Room: `v2:transaction:whale:{minVolume}`
   * @param minVolume `1000` | `2500` | `5000` | `10000`
   */
  whale(minVolume: WhaleMinVolume = 1000): SubscribeResponse<TradesV2Live> {
    requireWhaleTier(minVolume);
    return this.ds._subscribe<TradesV2Live>(`v2:transaction:whale:${minVolume}`);
  }

  /**
   * Trades of the tracked KOL wallets, each swap once; with `minVolume`, only those of at
   * least that many USD. Room: `v2:transaction:kol` or `v2:transaction:kol:{minVolume}`
   */
  kol(minVolume?: WhaleMinVolume): SubscribeResponse<TradesV2Live> {
    if (minVolume === undefined) return this.ds._subscribe<TradesV2Live>('v2:transaction:kol');
    requireWhaleTier(minVolume);
    return this.ds._subscribe<TradesV2Live>(`v2:transaction:kol:${minVolume}`);
  }
}

/**
 * Transaction-related subscription methods
 */
class TransactionSubscriptions {
  private ds: Datastream;

  constructor(datastream: Datastream) {
    this.ds = datastream;
  }

  /**
   * Subscribe to transactions for a token across all pools
   * @param tokenAddress The token address
   */
  token(tokenAddress: string, options: EnrichedStreamOptions | undefined): SubscribeResponse<EnrichedTokenTransaction>;
  token(tokenAddress: string): SubscribeResponse<TokenTransaction>;
  token(tokenAddress: string, options?: EnrichedStreamOptions): SubscribeResponse<EnrichedTokenTransaction> {
    return this.ds._subscribe<EnrichedTokenTransaction>(enrichedRoom(`transaction:${tokenAddress}`, options));
  }

  /**
   * Subscribe to transactions for a specific token and pool
   * @param tokenAddress The token address
   * @param poolId The pool address
   */
  pool(tokenAddress: string, poolId: string, options: EnrichedStreamOptions | undefined): SubscribeResponse<EnrichedTokenTransaction>;
  pool(tokenAddress: string, poolId: string): SubscribeResponse<TokenTransaction>;
  pool(
    tokenAddress: string,
    poolId: string,
    options?: EnrichedStreamOptions
  ): SubscribeResponse<EnrichedTokenTransaction> {
    return this.ds._subscribe<EnrichedTokenTransaction>(
      enrichedRoom(`transaction:${tokenAddress}:${poolId}`, options)
    );
  }

  /**
   * Subscribe to transactions for a specific token, pool, and wallet
   * Room: `transaction:{tokenAddress}:{poolId}:{walletAddress}`
   */
  poolWallet(tokenAddress: string, poolId: string, walletAddress: string, options: EnrichedStreamOptions | undefined): SubscribeResponse<EnrichedTokenTransaction>;
  poolWallet(tokenAddress: string, poolId: string, walletAddress: string): SubscribeResponse<TokenTransaction>;
  poolWallet(
    tokenAddress: string,
    poolId: string,
    walletAddress: string,
    options?: EnrichedStreamOptions
  ): SubscribeResponse<EnrichedTokenTransaction> {
    return this.ds._subscribe<EnrichedTokenTransaction>(
      enrichedRoom(`transaction:${tokenAddress}:${poolId}:${walletAddress}`, options)
    );
  }

  /**
   * Subscribe to cumulative high-volume (whale) trades.
   * A trade is published to every room whose tier it meets.
   * @param minVolume USD threshold: `1000` | `2500` | `5000` | `10000`
   */
  whale(minVolume: WhaleMinVolume | undefined, options: EnrichedStreamOptions): SubscribeResponse<EnrichedWhaleKolTransaction>;
  whale(minVolume?: WhaleMinVolume): SubscribeResponse<WhaleKolTransaction>;
  whale(minVolume: WhaleMinVolume = 1000, options?: EnrichedStreamOptions): SubscribeResponse<EnrichedWhaleKolTransaction> {
    const allowed: WhaleMinVolume[] = [1000, 2500, 5000, 10000];
    if (!allowed.includes(minVolume)) {
      throw new Error(`minVolume must be one of: ${allowed.join(', ')}`);
    }
    return this.ds._subscribe<WhaleKolTransaction>(enrichedRoom(`transaction:whale:${minVolume}`, options));
  }

  /**
   * Subscribe to all KOL roster trades (no $1k floor).
   * Optional volume tier rooms use the same cumulative thresholds as whale rooms.
   */
  kol(minVolume: WhaleMinVolume | undefined, options: EnrichedStreamOptions): SubscribeResponse<EnrichedWhaleKolTransaction>;
  kol(minVolume?: WhaleMinVolume): SubscribeResponse<WhaleKolTransaction>;
  kol(minVolume?: WhaleMinVolume, options?: EnrichedStreamOptions): SubscribeResponse<EnrichedWhaleKolTransaction> {
    if (minVolume === undefined) {
      return this.ds._subscribe<WhaleKolTransaction>(enrichedRoom('transaction:kol', options));
    }
    const allowed: WhaleMinVolume[] = [1000, 2500, 5000, 10000];
    if (!allowed.includes(minVolume)) {
      throw new Error(`minVolume must be one of: ${allowed.join(', ')}`);
    }
    return this.ds._subscribe<WhaleKolTransaction>(enrichedRoom(`transaction:kol:${minVolume}`, options));
  }

  /**
   * Subscribe to wallet transactions
   * 
   * @example
   * // Subscribe to wallet transactions (default):
   * datastream.subscribe.tx.wallet('address').on(callback)
   * 
   * // Subscribe to wallet transactions (explicit):
   * datastream.subscribe.tx.wallet('address').transactions().on(callback)
   * 
   * @param walletAddress The wallet address
   */
  wallet(walletAddress: string, options: EnrichedStreamOptions | undefined): WalletTransactionSubscriptionMethods<EnrichedWalletTransaction>;
  wallet(walletAddress: string): WalletTransactionSubscriptionMethods;
  wallet(walletAddress: string, options?: EnrichedStreamOptions): WalletTransactionSubscriptionMethods<EnrichedWalletTransaction> {
    const ds = this.ds;

    // Create the base subscription for transactions
    const baseSubscription = ds._subscribe<EnrichedWalletTransaction>(enrichedRoom(`wallet:${walletAddress}`, options));

    return {
      ...baseSubscription,

      // Default on method for transactions
      on: (callback: (data: EnrichedWalletTransaction) => void) => {
        return baseSubscription.on(callback);
      },

      // Explicit transactions method (not deprecated)
      transactions: () => {
        return ds._subscribe<EnrichedWalletTransaction>(enrichedRoom(`wallet:${walletAddress}`, options));
      },

      // Deprecated balance methods
      balance: () => {
        console.warn(
          'datastream.subscribe.tx.wallet().balance() is deprecated. ' +
          'Please use datastream.subscribe.wallet().balance() instead. ' +
          'This method will be removed in a future version.'
        );
        return ds._subscribe<WalletBalanceUpdate>(
          `wallet:${walletAddress}:balance`
        );
      },

      tokenBalance: (tokenAddress: string) => {
        console.warn(
          'datastream.subscribe.tx.wallet().tokenBalance() is deprecated. ' +
          'Please use datastream.subscribe.wallet().tokenBalance() instead. ' +
          'This method will be removed in a future version.'
        );
        return ds._subscribe<WalletBalanceUpdate>(
          `wallet:${walletAddress}:${tokenAddress}:balance`
        );
      },
    };
  }
}

/**
 * WebSocket service for real-time data streaming from Solana Tracker
 */
export class Datastream extends EventEmitter {
  public subscribe: SubscriptionMethods;

  private wsUrl: string;
  private socket: WebSocket | null = null;
  private transactionSocket: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectDelay: number;
  private reconnectDelayMax: number;
  private randomizationFactor: number;
  private subscribedRooms = new Set<string>();
  // Rooms left when their last listener unsubscribed; listening again joins them.
  private leftRooms = new Set<string>();
  private transactions = new Set<string>();
  private autoReconnect: boolean;
  private isConnecting = false;
  private useWorker: boolean;
  private worker: Worker | null = null;
  private workerUrl?: string;

  /**
   * Creates a new Datastream client for real-time Solana Tracker data
   * @param config Configuration options
   */
  constructor(config: DatastreamConfig) {
    super();
    this.wsUrl = config.wsUrl || '';
    this.autoReconnect = config.autoReconnect !== false;
    this.reconnectDelay = config.reconnectDelay || 2500;
    this.reconnectDelayMax = config.reconnectDelayMax || 4500;
    this.randomizationFactor = config.randomizationFactor || 0.5;
    this.useWorker = config.useWorker || false;
    this.workerUrl = config.workerUrl;
    this.subscribe = new SubscriptionMethods(this);
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this.disconnect.bind(this));
    }
  }

  /**
   * Connects to the WebSocket server
   * @returns Promise that resolves when connected
   */
  async connect(): Promise<void> {
    if (this.useWorker) {
      return this.connectWithWorker();
    }

    if (this.socket && this.transactionSocket) {
      return;
    }

    if (this.isConnecting) {
      return;
    }

    this.isConnecting = true;

    try {
      await ensureWebSocket();
      await Promise.all([
        this.createSocket('main'),
        this.createSocket('transaction'),
      ]);

      this.isConnecting = false;
      this.emit('connected');
    } catch (e) {
      this.isConnecting = false;
      this.emit('error', e);

      if (this.autoReconnect) {
        this.reconnect();
      }
    }
  }

  /**
   * Connects using Web Worker
   * @returns Promise that resolves when connected
   */
  private async connectWithWorker(): Promise<void> {
    if (this.worker) {
      return;
    }

    if (this.isConnecting) {
      return;
    }

    this.isConnecting = true;

    try {
      if (this.workerUrl) {
        this.worker = new Worker(this.workerUrl);
      } else {
        // Create inline worker
        const workerCode = this.getWorkerCode();
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        const workerUrl = URL.createObjectURL(blob);
        this.worker = new Worker(workerUrl);
      }

      this.setupWorkerListeners();

      // Send connect message to worker
      this.worker.postMessage({
        type: 'connect',
        data: {
          wsUrl: this.wsUrl,
          autoReconnect: this.autoReconnect,
          reconnectDelay: this.reconnectDelay,
          reconnectDelayMax: this.reconnectDelayMax,
          randomizationFactor: this.randomizationFactor,
        },
      });

      // The subscription that triggered connect() was queued before the worker
      // existed. Forward it (and any other queued rooms) to the new worker.
      for (const room of this.subscribedRooms) {
        this.worker.postMessage({ type: 'subscribe', data: { room } });
      }

      // Wait for connection
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Worker connection timeout'));
        }, 10000);

        const handler = (e: MessageEvent<WorkerResponse>) => {
          if (e.data.type === 'connected') {
            clearTimeout(timeout);
            this.worker?.removeEventListener('message', handler);
            resolve();
          } else if (e.data.type === 'error') {
            clearTimeout(timeout);
            this.worker?.removeEventListener('message', handler);
            reject(new Error(e.data.data));
          }
        };

        this.worker!.addEventListener('message', handler);
      });

      this.isConnecting = false;
      this.emit('connected');
    } catch (e) {
      this.isConnecting = false;
      this.emit('error', e);

      if (this.autoReconnect) {
        this.reconnect();
      }
    }
  }

  /**
   * Sets up worker event listeners
   */
  private setupWorkerListeners(): void {
    if (!this.worker) return;

    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const { type, data, socketType } = event.data;

      switch (type) {
        case 'message':
          this.handleWorkerMessage(data);
          break;
        case 'disconnected':
          this.emit('disconnected', socketType || 'all');
          if (socketType === 'all') {
            this.worker = null;
          }
          break;
        case 'error':
          this.emit('error', new Error(data));
          break;
        case 'reconnecting':
          this.emit('reconnecting', data);
          break;
      }
    };

    this.worker.onerror = (error) => {
      this.emit('error', error);
    };
  }

  /**
   * Deduplicate transaction payloads (object or single-item / multi-item arrays).
   * Returns `undefined` when every item was already seen.
   */
  private dedupeTransactionPayload(room: string, data: any): any | undefined {
    // LP actions have no public event ID; one signature can contain several
    // additions/removals. Enriched rooms must also remain independent of the
    // original notification, including delayed/out-of-order identity lookups.
    // v2 rooms send each trade once already, in pages with no top-level signature.
    if (room.startsWith('liquidity:') || room.endsWith(':enriched') || room.startsWith('v2:')) {
      return data;
    }
    const isWhaleKolRoom =
      room.startsWith('transaction:whale:') ||
      room === 'transaction:kol' ||
      room.startsWith('transaction:kol:');

    if (Array.isArray(data)) {
      // 0.3.x forwarded transaction arrays unchanged. New cumulative whale/KOL
      // rooms need per-room dedupe so each subscribed threshold still fires.
      if (!isWhaleKolRoom) {
        return data;
      }
      const filtered = data.filter((item) => {
        const tx = item?.tx;
        if (typeof tx !== 'string') {
          return true;
        }
        const key = `${room}\0${tx}`;
        if (this.transactions.has(key)) {
          return false;
        }
        this.transactions.add(key);
        return true;
      });
      return filtered.length === 0 ? undefined : filtered;
    }

    const tx = data?.tx;
    if (typeof tx === 'string') {
      // Preserve 0.3.x global dedupe for legacy rooms while keeping cumulative
      // whale/KOL thresholds independent.
      const key = isWhaleKolRoom ? `${room}\0${tx}` : tx;
      if (this.transactions.has(key)) {
        return undefined;
      }
      this.transactions.add(key);
    }
    return data;
  }

  /**
   * Handles messages from worker
   */
  private handleWorkerMessage(data: any): void {
    const { room, message } = data;

    const emitPayload = this.dedupeTransactionPayload(room, message);
    if (emitPayload === undefined) {
      return;
    }

    this.emit(room, emitPayload);
  }

 private getWorkerCode(): string {
  return `
    let mainSocket = null;
    let transactionSocket = null;
    let config = {};
    let reconnectAttempts = 0;
    let subscribedRooms = new Set();

    self.addEventListener('message', (event) => {
      const { type, data } = event.data;

      switch (type) {
        case 'connect':
          config = data;
          connect();
          break;
        case 'disconnect':
          disconnect();
          break;
        case 'subscribe':
          subscribe(data.room);
          break;
        case 'unsubscribe':
          unsubscribe(data.room);
          break;
        case 'send':
          send(data.socket, data.message);
          break;
      }
    });

    async function connect() {
      try {
        await Promise.all([
          createSocket('main'),
          createSocket('transaction')
        ]);
        self.postMessage({ type: 'connected' });
        resubscribeToRooms();
      } catch (e) {
        self.postMessage({ type: 'error', data: e.message });
        if (config.autoReconnect) {
          reconnect();
        }
      }
    }

    function createSocket(type) {
      return new Promise((resolve, reject) => {
        try {
          const socket = new WebSocket(config.wsUrl);

          socket.onopen = () => {
            if (type === 'main') {
              mainSocket = socket;
            } else {
              transactionSocket = socket;
            }
            reconnectAttempts = 0;
            setupSocketListeners(socket, type);
            resolve();
          };

          socket.onerror = (error) => {
            reject(error);
          };
        } catch (e) {
          reject(e);
        }
      });
    }

    function setupSocketListeners(socket, type) {
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'ping') {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'pong' }));
            }
            return;
          }
          if (message.type === 'message') {
            // Handle primary pool routing
            
            // Send the original message
            self.postMessage({
              type: 'message',
              data: {
                room: message.room,
                message: message.data
              }
            });
          }
        } catch (error) {
          self.postMessage({ type: 'error', data: error.message });
        }
      };

      socket.onclose = () => {
        if (type === 'main') {
          mainSocket = null;
        } else if (type === 'transaction') {
          transactionSocket = null;
        }

        self.postMessage({ type: 'disconnected', socketType: type });

        if (config.autoReconnect) {
          reconnect();
        }
      };
    }

    function disconnect() {
      if (mainSocket) {
        mainSocket.close();
        mainSocket = null;
      }
      if (transactionSocket) {
        transactionSocket.close();
        transactionSocket = null;
      }
      subscribedRooms.clear();
      self.postMessage({ type: 'disconnected', socketType: 'all' });
    }

    function reconnect() {
      self.postMessage({ type: 'reconnecting', data: reconnectAttempts });

      const delay = Math.min(
        config.reconnectDelay * Math.pow(2, reconnectAttempts),
        config.reconnectDelayMax
      );

      const jitter = delay * config.randomizationFactor;
      const reconnectDelay = delay + Math.random() * jitter;

      setTimeout(() => {
        reconnectAttempts++;
        connect();
      }, reconnectDelay);
    }

    function subscribe(room) {
      subscribedRooms.add(room);
      const socket = room.indexOf('transaction') !== -1 ? transactionSocket : mainSocket;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'join', room: room }));
      }
    }

    function unsubscribe(room) {
      subscribedRooms.delete(room);
      const socket = room.indexOf('transaction') !== -1 ? transactionSocket : mainSocket;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'leave', room: room }));
      }
    }

    function send(socketType, message) {
      const socket = socketType === 'transaction' ? transactionSocket : mainSocket;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(message);
      }
    }

    function resubscribeToRooms() {
      if (mainSocket && mainSocket.readyState === WebSocket.OPEN &&
          transactionSocket && transactionSocket.readyState === WebSocket.OPEN) {
        var rooms = Array.from(subscribedRooms);
        for (var i = 0; i < rooms.length; i++) {
          var room = rooms[i];
          var socket = room.indexOf('transaction') !== -1 ? transactionSocket : mainSocket;
          socket.send(JSON.stringify({ type: 'join', room: room }));
        }
      }
    }
  `;
}

  /**
   * Creates a WebSocket connection
   * @param type Socket type ('main' or 'transaction')
   * @returns Promise that resolves when connected
   */
  private createSocket(type: 'main' | 'transaction'): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const socket = new WebSocket(this.wsUrl);

        socket.onopen = () => {
          if (type === 'main') {
            this.socket = socket;
          } else {
            this.transactionSocket = socket;
          }

          this.reconnectAttempts = 0;
          this.setupSocketListeners(socket, type);
          this.resubscribeToRooms();
          resolve();
        };

        socket.onerror = (error) => {
          reject(error);
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  /**
   * Sets up WebSocket event listeners
   * @param socket The WebSocket connection
   * @param type Socket type ('main' or 'transaction')
   */
  private setupSocketListeners(
    socket: WebSocket,
    type: 'main' | 'transaction'
  ): void {
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'ping') {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'pong' }));
          }
          return;
        }
        if (message.type === 'message') {
          const emitPayload = this.dedupeTransactionPayload(message.room, message.data);
          if (emitPayload === undefined) {
            return;
          }
          this.emit(message.room, emitPayload);
        }
      } catch (error) {
        this.emit('error', new Error(`Error processing message: ${error}`));
      }
    };

    socket.onclose = () => {
      this.emit('disconnected', type);

      if (type === 'main') {
        this.socket = null;
      } else if (type === 'transaction') {
        this.transactionSocket = null;
      }

      if (this.autoReconnect) {
        this.reconnect();
      }
    };
  }

  /**
   * Disconnects from the WebSocket server
   */
  disconnect(): void {
    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: 'disconnect' });
      this.worker.terminate();
      this.worker = null;
    } else {
      if (this.socket) {
        this.socket.close();
        this.socket = null;
      }

      if (this.transactionSocket) {
        this.transactionSocket.close();
        this.transactionSocket = null;
      }
    }

    this.subscribedRooms.clear();
    this.leftRooms.clear();
    this.transactions.clear();
    this.emit('disconnected', 'all');
  }

  /**
   * Handles reconnection to the WebSocket server
   */
  private reconnect(): void {
    if (!this.autoReconnect) return;

    this.emit('reconnecting', this.reconnectAttempts);

    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts),
      this.reconnectDelayMax
    );

    const jitter = delay * this.randomizationFactor;
    const reconnectDelay = delay + Math.random() * jitter;

    setTimeout(() => {
      this.reconnectAttempts++;
      this.connect();
    }, reconnectDelay);
  }

  /**
   * Subscribes to a data room
   * @param room The room name to join
   * @returns Response with room name and on() method for listening
   * @internal Used by SubscriptionMethods
   */
  _subscribe<T = any>(room: string): SubscribeResponse<T> {
    this.joinRoom(room);

    return {
      room,
      on: (callback: (data: T) => void) => {
        // Create a wrapper that handles arrays automatically
        const wrappedCallback = (data: T | T[]) => {
          if (Array.isArray(data)) {
            // If data is an array, call the callback for each item
            data.forEach((item) => callback(item));
          } else {
            // If data is a single item, call the callback directly
            callback(data);
          }
        };

        this.on(room, wrappedCallback as any);

        let active = true;
        return {
          unsubscribe: () => {
            if (!active) return;
            active = false;
            this.removeListener(room, wrappedCallback as any);
            // Leave once nothing listens, so the server stops sending the room.
            if (this.listenerCount(room) === 0) {
              this.unsubscribe(room);
              this.leftRooms.add(room);
            }
          },
        };
      },
    };
  }

  /**
   * Joins a room now, or when the connection is established
   */
  private joinRoom(room: string): void {
    this.subscribedRooms.add(room);
    this.leftRooms.delete(room);

    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: 'subscribe', data: { room } });
    } else {
      const socket = room.includes('transaction')
        ? this.transactionSocket
        : this.socket;

      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'join', room }));
      } else {
        // If not connected, we'll subscribe when connection is established
        this.connect();
      }
    }
  }

  public on(event: string | symbol, listener: (...args: any[]) => void): this {
    this.rejoinLeftRoom(event);
    return super.on(event, listener);
  }

  public once(
    event: string | symbol,
    listener: (...args: any[]) => void
  ): this {
    this.rejoinLeftRoom(event);
    return super.once(event, listener);
  }

  private rejoinLeftRoom(event: string | symbol): void {
    if (typeof event === 'string' && this.leftRooms.has(event)) {
      this.joinRoom(event);
    }
  }

  public off(event: string | symbol, listener: (...args: any[]) => void): this {
    return super.off(event, listener);
  }

  public removeListener(
    event: string | symbol,
    listener: (...args: any[]) => void
  ): this {
    return super.removeListener(event, listener);
  }

  public removeAllListeners(event?: string | symbol): this {
    return super.removeAllListeners(event);
  }

  public listeners(event: string | symbol): Function[] {
    return super.listeners(event);
  }

  /**
   * Unsubscribes from a data room
   * @param room The room name to leave
   * @returns Reference to this instance for chaining
   */
  unsubscribe(room: string): Datastream {
    this.subscribedRooms.delete(room);

    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: 'unsubscribe', data: { room } });
    } else {
      const socket = room.includes('transaction')
        ? this.transactionSocket
        : this.socket;

      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'leave', room }));
      }
    }

    return this;
  }

  /**
   * Resubscribes to all previously subscribed rooms after reconnection
   */
  private resubscribeToRooms(): void {
    if (
      this.socket &&
      this.socket.readyState === WebSocket.OPEN &&
      this.transactionSocket &&
      this.transactionSocket.readyState === WebSocket.OPEN
    ) {
      for (const room of this.subscribedRooms) {
        const socket = room.includes('transaction')
          ? this.transactionSocket
          : this.socket;

        socket.send(JSON.stringify({ type: 'join', room }));
      }
    }
  }

  /**
   * Get the current connection status
   * @returns True if connected, false otherwise
   */
  isConnected(): boolean {
    if (this.useWorker) {
      return !!this.worker;
    }

    return (
      !!this.socket &&
      this.socket.readyState === WebSocket.OPEN &&
      !!this.transactionSocket &&
      this.transactionSocket.readyState === WebSocket.OPEN
    );
  }
}

export interface TokenDetailWebsocket {
  token: TokenInfo;
  pools: PoolInfo[];
  events: TokenEvents;
  risk: TokenRiskWithFresh;
}

export interface CurvePercentageUpdate {
  token: TokenInfo;
  pools: PoolInfo[];
  events: TokenEvents;
  risk: TokenRiskWithFresh;
}

// Export types for specific data structures
export interface TokenTransaction {
  tx: string;
  amount: number;
  priceUsd: number;
  volume: number;
  solVolume: number;
  type: 'buy' | 'sell';
  wallet: string;
  time: number;
  program: string;
  token: {
    from: {
      name: string;
      symbol: string;
      image?: string;
      decimals: number;
      amount: number;
      address: string;
      price?: { usd: number };
      marketCap?: { usd: number };
      [key: string]: any;
    };
    to: {
      name: string;
      symbol: string;
      image?: string;
      decimals: number;
      amount: number;
      address: string;
      price?: { usd: number };
      marketCap?: { usd: number };
      [key: string]: any;
    };
  };
}

/** Opt-in identity payload, preserving the legacy TokenTransaction key set. */
export interface EnrichedTokenTransaction extends TokenTransaction {
  identity?: PnlV2Identity | null;
  identityStatus?: 'partial';
}

/** Token side on whale/KOL rooms, where metadata can be absent or null. */
export interface WhaleKolTransactionTokenSide {
  name?: string | null;
  symbol?: string | null;
  image?: string | null;
  decimals?: number;
  amount: number;
  address: string;
  price?: { usd: number | null };
  marketCap?: { usd: number | null };
  [key: string]: any;
}

/**
 * Exact whale/KOL Datastream payload. Kept separate so the legacy
 * `TokenTransaction` contract remains source-compatible with 0.3.x.
 */
export interface WhaleKolTransaction
  extends Omit<TokenTransaction, 'priceUsd' | 'token'> {
  priceUsd: number | null;
  identity?: TradeIdentity;
  token: {
    from: WhaleKolTransactionTokenSide;
    to: WhaleKolTransactionTokenSide;
  };
}

/** The opt-in :enriched whale/KOL payload can have a null or richer identity. */
export interface EnrichedWhaleKolTransaction extends Omit<WhaleKolTransaction, 'identity'> {
  identity?: PnlV2Identity | null;
  identityStatus?: 'partial';
}

export interface PriceUpdate {
  price: number;
  price_quote: number;
  pool: string;
  token: string;
  time: number;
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
  base?: number; // For baseLiquidity
  quote?: number; // For quoteLiquidity
  usd: number;
}

export interface MeteoraCurve {
  baseLiquidity: MeteoraCurveLiquidity;
  quoteLiquidity: MeteoraCurveLiquidity;
  fee: number;
  name?: string; // Optional
  url?: string; // Optional
  logo?: string; // Optional
}

export interface PoolUpdate {
  liquidity: {
    quote: number;
    usd: number;
  };
  price: {
    quote: number;
    usd: number;
  };
  tokenSupply: number;
  lpBurn: number;
  tokenAddress: string;
  marketCap: {
    quote: number;
    usd: number;
  };
  decimals: number;
  security: {
    freezeAuthority: string | null;
    mintAuthority: string | null;
  };
  quoteToken: string;
  market: string;
  deployer?: string;
  lastUpdated: number;
  createdAt?: number;
  poolId: string;
  curvePercentage?: number;
  curve?: string;
  txns?: {
    buys: number;
    total: number;
    volume: number;
    sells: number;
    volume24h: number; // Added the new field
  };
  bundleId?: string;

  // New fields for different market types
  launchpad?: Launchpad; // For raydium-launchpad market
  meteoraCurve?: MeteoraCurve; // For meteora-curve market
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
}

export interface HolderUpdate {
  total: number;
}


/** Opt-in identity payload, preserving the legacy WalletTransaction key set. */
export interface EnrichedWalletTransaction extends WalletTransaction {
  identity?: PnlV2Identity | null;
  identityStatus?: 'partial';
}

export interface WalletTransaction {
  tx: string;
  type: 'buy' | 'sell';
  wallet: string;
  time: number;
  price: {
    quote: number;
    usd: number;
  };
  volume: {
    usd: number;
    sol: number;
  };
  program: string;
  pools: string[];
  from: {
    address: string;
    amount: number;
    token: {
      name: string;
      symbol: string;
      image?: string;
      decimals: number;
      amount: number;
      address: string;
      price?: { usd: number };
      marketCap?: { usd: number };
      [key: string]: any;
    };
  };
  to: {
    address: string;
    amount: number;
    token: {
      name: string;
      symbol: string;
      image?: string;
      decimals: number;
      amount: number;
      address: string;
      price?: { usd: number };
      marketCap?: { usd: number };
      [key: string]: any;
    };
  };
}

export interface TokenMetadata {
  name: string;
  symbol: string;
  mint: string;
  uri?: string;
  decimals: number;
  hasFileMetaData?: boolean;
  createdOn?: string;
  description?: string;
  image?: string;
  showName?: boolean;
  twitter?: string;
  telegram?: string;
  website?: string;
  strictSocials?: {
    twitter?: string;
    telegram?: string;
    website?: string;
  };
}

export interface SniperInsiderUpdate {
  wallet: string;
  /** Amount held now, in raw units */
  amount: string;
  /** Amount held now, in token units */
  tokenAmount: number;
  /** Percent of the supply this wallet holds now */
  percentage: number;
  /** Amount held before, in token units (0 for a newly found insider) */
  previousAmount: number;
  /** Percent of the supply held before */
  previousPercentage: number;
  /** Percent of the supply all snipers hold */
  totalSniperPercentage: number;
  /** Percent of the supply all insiders hold */
  totalInsiderPercentage: number;
}

/**
 * An `insider:{token}` message: a newly found insider (`previousAmount` 0, with `link` and
 * `via`) or a balance change of a known insider (without them).
 */
export interface InsiderUpdate extends SniperInsiderUpdate, InsiderLinkFields {}

/** A `fresh:{token}` message: one fresh wallet's balance change. */
export interface FreshWalletUpdate {
  /** Fresh wallet address */
  wallet: string;
  /** Amount held now, in raw units */
  amount: string;
  /** Amount held now, in token units */
  tokenAmount: number;
  /** Percent of the supply this wallet holds now */
  percentage: number;
  /** Tokens the wallet got first, by a buy or a transfer, in token units */
  boughtAmount: number;
  /** That first amount as a percent of the supply */
  boughtPercentage: number;
  /** Amount held before this change, in token units */
  previousAmount: number;
  /** Percent of the supply held before this change */
  previousPercentage: number;
  /** Percent of the supply all fresh wallets of the token hold now */
  totalFreshPercentage: number;
}

/** An OHLCV candle from a `candles:` room. Prices and volume are in USD. */
export interface CandleUpdate {
  /** Token mint */
  token: string;
  /** Pool rooms: the pool. Token rooms: the pool the price came from, or null when it came from the token's price across its pools */
  pool: string | null;
  interval: CandleInterval;
  /** Bucket start, Unix seconds, aligned to UTC */
  time: number;
  /** Open price; a new bucket opens at the previous close */
  open: number;
  high: number;
  low: number;
  close: number;
  /** Traded volume in USD */
  volume: number;
  /** Trades in the bucket; 0 when the bucket has a price but no trade */
  txns: number;
  /** false for a live update of the open bucket, true for the final candle */
  settled: boolean;
}

export interface DevHoldingUpdate {
  token: string;
  creator: string;
  amount: string;
  percentage: number;
  previousPercentage: number;
  timestamp: number;
}

/**
 * Individual holder information in top 10
 */
export interface TopHolder {
  address: string;
  amount: string;
  percentage: number;
}

/**
 * Top 10 holders update data
 */
export interface Top10HoldersUpdate {
  token: string;
  holders: TopHolder[];
  totalPercentage: number;
  previousPercentage: number | null;
  timestamp: number;
}

export interface Fees {
  photon?: number;
  bloom?: number;
  bullx?: number;
  axiom?: number;
  vector?: number;
  jito?: number;
  '0slot'?: number;
  'helius-sender'?: number;
  nextblock?: number;
  trojan?: number;
  soltradingbot?: number;
  maestro?: number;
  padre?: number;
  network?: number;

  totalTrading: number;
  totalTips: number;
  total: number;
  [key: string]: number | undefined;
}

export interface TransactionFees {
  photon?: number;
  bloom?: number;
  bullx?: number;
  axiom?: number;
  vector?: number;
  jito?: number;
  '0slot'?: number;
  'helius-sender'?: number;
  nextblock?: number;
  trojan?: number;
  soltradingbot?: number;
  maestro?: number;
  padre?: number;
  network?: number;
  [key: string]: number | undefined;
}

export interface FeesUpdate {
  total: Fees;
  fees: TransactionFees;
  tx: string;
  time: number;
}

export interface AggregatedPriceUpdate {
  token: string;
  timestamp: number;
  price: number;
  pool: string;
  aggregated: {
    median: number;
    average: number;
    min: number;
    max: number;
    poolCount: number;
  };
  topPools: Array<{
    poolId: string;
    price: number;
    liquidity: number;
    market: string;
  }>;
}

export interface VolumePoolUpdate {
  pool: string;
  token: string;
  volume: number;
  txCount: number;
  timestamp: number;
}

export interface VolumeTokenUpdate {
  token: string;
  volume: number;
  txCount: number;
  timestamp: number;
}

/**
 * Real-time bundler wallet update data
 */
export interface BundlerUpdate {
  /** Bundler wallet address */
  wallet: string;
  /** Raw token amount as string */
  amount: string;
  /** Current token amount held */
  tokenAmount: number;
  /** Previous token amount held */
  previousAmount: number;
  /** Amount bought by this bundler */
  boughtAmount: number;
  /** Percentage of supply bought by this bundler */
  boughtPercentage: number;
  /** Current percentage of total supply */
  percentage: number;
  /** Previous percentage of total supply */
  previousPercentage: number;
  /** Total percentage held by all bundlers for this token */
  totalBundlerPercentage: number;
}

// ======== PNL DATASTREAM TYPES ========

export interface PnlTradeUpdate {
  type: 'tradeUpdate';
  wallet: string;
  token: string;
  averageBuyAmountUsd: number | null;
  averageSellAmountUsd: number | null;
  avgCostPerToken: number | null;
  buyCount: number;
  currentBalance: number | null;
  currentPrice: number | null;
  currentValue: number | null;
  firstBuyTime: number | null;
  firstTradeTime: number | null;
  holdingCostBasis: number | null;
  lastBuyTime: number | null;
  lastTradeTime: number | null;
  proceeds: number | null;
  realizedPnl: number | null;
  sellCount: number;
  soldCostBasis: number | null;
  totalBought: number | null;
  totalBuyUsd: number | null;
  totalSellUsd: number | null;
  totalSold: number | null;
  totalTransactions: number;
  unrealizedPnl: number | null;
}

export interface PnlBalanceUpdate {
  type: 'balanceUpdate';
  wallet: string;
  token: string;
  avgCostPerToken: number | null;
  currentBalance: number | null;
  currentPrice: number | null;
  currentValue: number | null;
  holdingCostBasis: number | null;
  unrealizedPnl: number | null;
}

export interface PnlPriceUpdate {
  type: 'priceUpdate';
  wallet: string;
  token: string;
  currentBalance: number | null;
  currentPrice: number | null;
  currentValue: number | null;
  holdingCostBasis: number | null;
  unrealizedPnl: number | null;
}

export type PnlPositionUpdate = PnlTradeUpdate | PnlBalanceUpdate | PnlPriceUpdate;

export interface PnlWalletPosition {
  token: string;
  avgCostPerToken: number | null;
  currentBalance: number | null;
  currentPrice: number | null;
  currentValue: number | null;
  holdingCostBasis: number | null;
  unrealizedPnl: number | null;
}

export interface PnlWalletUpdate {
  averages: {
    buy: number | null;
    sell: number | null;
  };
  counts: {
    buys: number;
    sells: number;
    tokensHeldEver: number;
    tokensTraded: number;
    trades: number;
  };
  invested: number | null;
  openPositions: {
    cost: number | null;
    value: number | null;
  };
  pnl: {
    realized: number | null;
    total: number | null;
    unrealized: number | null;
  };
  proceeds: number | null;
  roi: number | null;
  timing: {
    firstTrade: number | null;
    lastTrade: number | null;
  };
}
