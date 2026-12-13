import {
  TokenDetailResponse,
  MultiTokensResponse,
  TokenHoldersResponse,
  TopHolder,
  AthPrice,
  BundlersResponse,
  InsidersResponse,
  FreshWalletsResponse,
  FreshChartResponse,
  WalletRole,
  WalletRolesParams,
  WalletRolesResponse,
  DeployerTokensResponse,
  DeployerParams,
  SearchParams,
  SearchResponse,
  SearchTokenRiskResult,
  TokenOverview,
  PriceData,
  PriceHistoryData,
  PriceTimestampData,
  PriceRangeData,
  MultiPriceResponse,
  WalletBasicResponse,
  TradesResponse,
  TradeParams,
  TradeCurrency,
  TradeHistoryResponse,
  AccountTransfersParams,
  AccountTransfersResponse,
  GroupedAccountTransfersResponse,
  TradeEvents,
  TradeEventFor,
  TradeEvent,
  EnrichedTrade,
  WalletResponse,
  ChartResponse,
  HoldersChartResponse,
  SnipersChartResponse,
  InsidersChartResponse,
  BundlersChartResponse,
  PnLResponse,
  TokenPnLResponse,
  FirstBuyerData,
  TopTradersResponse,
  TokenStats,
  WalletChartResponse,
  CreditsResponse,
  WalletTradesResponse,
  ProcessedEvent,
  SubscriptionResponse,
  ChartDataParams,
  PaginatedTokenHoldersResponse,
  TokenHoldersPageResponse,
  TokenHoldersPaginatedParams,
  HolderEnrich,
  PnlV2KOLLeaderboardParams,
  PnlV2KOLLeaderboardResponse,
  PnlV2KOLPeriodParams,
  PnlV2KOLPeriodResponse,
  PnlV2KOLCalendarParams,
  PnlV2KOLCalendarResponse,
  PnlV2KOLByDateParams,
  PnlV2KOLByDateResponse,
  PnlV2TopTradersParams,
  PnlV2TopTradersResponse,
  PnlV2TokenTradersParams,
  PnlV2TokenTradersResponse,
  PnlV2TokenFirstBuyersParams,
  PnlV2WalletHistoryParams,
  PnlV2WalletHistoryResponse,
  PnlV2WalletPerformanceParams,
  PnlV2WalletPerformanceResponse,
  PnlV2WalletTokenPositionResponse,
  PnlV2WalletHighlightsResponse,
  PnlV2WalletRiskResponse,
  PnlV2WalletPositionsParams,
  PnlV2WalletPositionsResponse,
  PnlV2WalletChartParams,
  PnlV2WalletChartResponse,
  PnlV2WalletOverviewParams,
  PnlV2WalletOverviewResponse,
  PnlV2WalletTokenPositionParams,
  PnlV2BatchWalletPositionsResponse,
  PnlV2BatchWalletSummariesResponse,
  PnlV2BatchTokenPositionsResponse,
  PnlV2BatchPositionPairsResponse,
  PnlV2BatchParams,
  PnlV2WalletQueued,
  DcaListParams,
  DcaProgramParams,
  DcaProgramsResponse,
  DcaWalletResponse,
  DcaOrdersListResponse,
  DcaOrder,
  DcaTokenFlowResponse,
  DcaTokenOrdersResponse,
  DcaTokenUsersResponse,
  DcaPairResponse,
  LighthouseResponse,
  WhaleTradesParams,
  KolTradesParams,
  KolTokenTradesParams,
  WhaleKolTradesResponse,
  WhaleMinVolume,
  TokenTradesV2Params,
  WalletTradesV2Params,
  TradesV2Response,
  BasicTradesV2Response,
  WalletV2Overview,
  WalletV2TokensResponse,
  WalletV2PositionsResponse,
  WalletV2ChartResponse,
  PortfolioPlatformsV2Response,
  WalletTokensV2Params,
  WalletPositionsV2Params,
  WalletChartV2Params,
} from './interfaces';

import { decodeBinaryEvents } from './event-processor';

export class DataApiError extends Error {
  public details?: any;

  constructor(
    message: string,
    public status?: number,
    public code?: string,
    details?: any
  ) {
    super(message);
    this.name = 'DataApiError';
    this.details = details;
  }
}

export class RateLimitError extends DataApiError {
  constructor(message: string, public retryAfter?: number, details?: any) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', details);
    this.name = 'RateLimitError';
  }
}

/** 503: briefly unavailable. Retry after `retryAfter` seconds. */
export class ServiceUnavailableError extends DataApiError {
  constructor(message: string, public retryAfter?: number, details?: any) {
    super(message, 503, 'SERVICE_UNAVAILABLE', details);
    this.name = 'ServiceUnavailableError';
  }
}

/**
 * A `Retry-After` header in seconds, from a number of seconds or an HTTP date.
 * Undefined when the header is missing or unreadable.
 * @internal
 */
export function parseRetryAfter(header: string | null): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value);
  // Every HTTP date form starts with the day name; Date.parse alone accepts values such as "-1".
  if (!/^(mon|tue|wed|thu|fri|sat|sun)/i.test(value)) return undefined;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export class ValidationError extends DataApiError {
  constructor(message: string, details?: any) {
    super(message, 400, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

/**
 * Config options for the Solana Tracker Data API
 */
export interface DataApiConfig {
  /** Your API key from solanatracker.io */
  apiKey: string;
  /** Optional base URL override */
  baseUrl?: string;
}

export interface RequestOptions {
  method: string;
  body?: any;
  /** Optional headers to include in the request */
  headers?: Record<string, string>;
  /** Disable logs for rate limit warnings */
  disableLogs?: boolean;
}

/**
 * Parameters for token overview endpoint (/tokens/multi/all)
 */
export interface TokenOverviewParams {
  /** Number of tokens per category (default: 100, max: 500) */
  limit?: number;
  /** Minimum curve percentage for graduating tokens (default: 40) */
  minCurve?: number;
  /** Minimum number of holders for graduating tokens (default: 20) */
  minHolders?: number;
  /** Maximum number of holders for graduating tokens */
  maxHolders?: number;
  /** Reduce spam by filtering out quick graduated tokens */
  reduceSpam?: boolean;
  
  // Filters from buildWhereClause
  minLiquidity?: number;
  maxLiquidity?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  markets?: string[];
  minRiskScore?: number;
  maxRiskScore?: number;
  rugged?: boolean;
}

/**
 * Parameters for graduated tokens endpoint (/tokens/multi/graduated)
 */
export interface GraduatedTokensParams {
  /** Number of tokens to return (default: 100, max: 500) */
  limit?: number;
  /** Page number for pagination (default: 1) */
  page?: number;
  /** Reduce spam by filtering out quick graduated tokens */
  reduceSpam?: boolean;
  
  // Filters from buildWhereClause
  minLiquidity?: number;
  maxLiquidity?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  markets?: string[];
  minRiskScore?: number;
  maxRiskScore?: number;
  rugged?: boolean;
}

/**
 * Parameters for graduating tokens endpoint (/tokens/multi/graduating)
 */
export interface GraduatingTokensParams {
  /** Number of tokens to return (default: 100, max: 500) */
  limit?: number;
  /** Minimum curve percentage (default: 40) */
  minCurve?: number;
  /** Maximum curve percentage (default: 100) */
  maxCurve?: number;
  /** Minimum number of holders (default: 20) */
  minHolders?: number;
  /** Maximum number of holders */
  maxHolders?: number;
  
  // Filters from buildWhereClause
  minLiquidity?: number;
  maxLiquidity?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  markets?: string[];
  minRiskScore?: number;
  maxRiskScore?: number;
  rugged?: boolean;
}

/**
 * Solana Tracker Data API client
 */
export class Client {
  private apiKey: string;
  private baseUrl: string;

  /**
   * Creates a new instance of the Solana Tracker Data API client
   * @param config Configuration options including API key
   */
  constructor(config: DataApiConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || 'https://data.solanatracker.io';
  }

  /**
   * Makes a request to the API
   * @param endpoint The API endpoint
   * @param options Additional fetch options
   * @returns The API response
   */
  private async request<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    const headers = {
      'x-api-key': this.apiKey,
      'Content-Type': 'application/json',
      ...options?.headers,
    };

    try {
      // Match PredictionMarketsClient and the declared Node 14+ support.
      const fetchImpl: typeof fetch = typeof globalThis.fetch === 'function'
        ? globalThis.fetch.bind(globalThis)
        : ((await import('node-fetch')).default as unknown as typeof fetch);
      const response = await fetchImpl(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers,
      });

      if (!response.ok) {
        // Default error message
        let errorMessage = `API request failed: ${response.status} ${response.statusText}`;
        let errorDetails: any = null;

        try {
          // Attempt to parse error response as JSON
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            errorDetails = await response.json();

            // Extract error message from various possible fields
            if (typeof errorDetails === 'string') {
              errorMessage = errorDetails;
            } else if (errorDetails && typeof errorDetails === 'object') {
              // Try different common error message fields
              if (typeof errorDetails.message === 'string') {
                errorMessage = errorDetails.message;
              } else if (typeof errorDetails.error === 'string') {
                errorMessage = errorDetails.error;
              } else if (typeof errorDetails.detail === 'string') {
                errorMessage = errorDetails.detail;
              } else if (typeof errorDetails.msg === 'string') {
                errorMessage = errorDetails.msg;
              } else if (errorDetails.error && typeof errorDetails.error === 'object') {
                // If error is an object, try to extract message from it
                if (typeof errorDetails.error.message === 'string') {
                  errorMessage = errorDetails.error.message;
                } else if (typeof errorDetails.error.detail === 'string') {
                  errorMessage = errorDetails.error.detail;
                } else {
                  // If we can't find a string message, stringify the error object
                  errorMessage = `API error: ${JSON.stringify(errorDetails.error)}`;
                }
              } else {
                // Last resort: stringify the entire error response
                errorMessage = `API error: ${JSON.stringify(errorDetails)}`;
              }
            }
          }
        } catch (parseError) {
          // If parsing fails, we'll use the default error message
          console.error('Failed to parse error response:', parseError);
        }

        // Handle specific error codes
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          if (!options?.disableLogs) {
            console.warn(`Rate limit exceeded for ${endpoint}. Retry after: ${retryAfter || '1'} seconds`);
          }
          const error = new RateLimitError(errorMessage, parseRetryAfter(retryAfter));
          // Attach error details if available
          if (errorDetails) {
            (error as any).details = errorDetails;
          }
          throw error;
        }

        if (response.status === 503) {
          throw new ServiceUnavailableError(errorMessage, parseRetryAfter(response.headers.get('Retry-After')), errorDetails ?? undefined);
        }

        // For all other errors (including 500)
        const error = new DataApiError(errorMessage, response.status);
        // Attach error details if available
        if (errorDetails) {
          (error as any).details = errorDetails;
        }
        throw error;
      }

      const data = await response.json();
      return this.normalizeLegacyRiskFields(data) as T;
    } catch (error) {
      if (error instanceof DataApiError) {
        throw error;
      }
      // For network errors or other unexpected errors
      throw new DataApiError(`An unexpected error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Preserve the 0.3.x risk response surface while using the corrected wire
   * field names. The server now returns `wallet` and may omit `bundlers`.
   */
  private normalizeLegacyRiskFields(value: unknown): unknown {
    if (Array.isArray(value)) {
      value.forEach((item) => this.normalizeLegacyRiskFields(item));
      return value;
    }
    if (!value || typeof value !== 'object') {
      return value;
    }

    const record = value as Record<string, unknown>;
    const isTokenRisk =
      Array.isArray(record.risks) &&
      record.snipers !== null &&
      typeof record.snipers === 'object' &&
      record.insiders !== null &&
      typeof record.insiders === 'object';

    if (isTokenRisk) {
      for (const categoryName of ['snipers', 'insiders'] as const) {
        const category = record[categoryName] as Record<string, unknown>;
        if (Array.isArray(category.wallets)) {
          for (const walletValue of category.wallets) {
            if (walletValue && typeof walletValue === 'object') {
              const wallet = walletValue as Record<string, unknown>;
              if (typeof wallet.wallet === 'string' && wallet.address === undefined) {
                wallet.address = wallet.wallet;
              }
            }
          }
        }
      }

      if (record.bundlers === undefined) {
        record.bundlers = {
          count: 0,
          totalBalance: 0,
          totalPercentage: 0,
          totalInitialBalance: 0,
          totalInitialPercentage: 0,
          wallets: [],
        };
      }
    }

    Object.values(record).forEach((item) => this.normalizeLegacyRiskFields(item));
    return value;
  }

  /**
   * Validates a Solana public key
   * @param address The address to validate
   * @param paramName The parameter name for error messaging
   * @throws ValidationError if the address is invalid
   */
  private validatePublicKey(address: string, paramName: string) {
    // Basic validation - a more robust implementation would use the PublicKey class from @solana/web3.js
    if (!address || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
      throw new ValidationError(`Invalid ${paramName}: ${address}`);
    }
  }

  /**
   * Builds query string from parameters object
   * @param params Parameters object
   * @returns Query string
   */
  private buildQueryString(params: Record<string, any>): string {
    const queryParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        // Handle arrays - convert to comma-separated string
        if (Array.isArray(value)) {
          queryParams.append(key, value.join(','));
        } else {
          queryParams.append(key, value.toString());
        }
      }
    }
    const query = queryParams.toString();
    return query ? `?${query}` : '';
  }

  // ======== TOKEN ENDPOINTS ========

  /**
   * Get comprehensive information about a specific token
   * @param tokenAddress The token's mint address
   * @returns Detailed token information
   */
  async getTokenInfo(tokenAddress: string): Promise<TokenDetailResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<TokenDetailResponse>(`/tokens/${tokenAddress}`);
  }

  /**
   * Get token information by searching with a pool address
   * @param poolAddress The pool address
   * @returns Detailed token information
   */
  async getTokenByPool(poolAddress: string): Promise<TokenDetailResponse> {
    this.validatePublicKey(poolAddress, 'poolAddress');
    return this.request<TokenDetailResponse>(`/tokens/by-pool/${poolAddress}`);
  }

  /**
   * Get token holders information
   * @param tokenAddress The token's mint address
   * @param enrich Adds to each holder: `identity`, `walletPnl`, `age` (when the wallet was first funded
   * and by whom), several as a list or joined by commas, or `all`
   * @returns Information about token holders
   */
  async getTokenHolders(tokenAddress: string, enrich: HolderEnrich): Promise<TokenHoldersResponse>;
  async getTokenHolders(tokenAddress: string, enrich?: 'identity' | 'walletPnl' | 'identity,walletPnl' | 'all' | '*'): Promise<TokenHoldersResponse>;
  async getTokenHolders(tokenAddress: string, enrich?: HolderEnrich): Promise<TokenHoldersResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    const modules = this.holderEnrich(enrich);
    const qs = modules ? this.buildQueryString({ enrich: modules }) : '';
    return this.request<TokenHoldersResponse>(`/tokens/${tokenAddress}/holders${qs}`);
  }

  /**
   * `enrich` of the holder routes as its query value. A string is sent as it is, as before; the API
   * reads it without regard to case and skips a module it does not know. A list is checked and joined.
   */
  private holderEnrich(enrich?: HolderEnrich): string | undefined {
    if (!Array.isArray(enrich)) return enrich || undefined;
    const known = ['identity', 'walletPnl', 'age'];
    if (enrich.some(module => !known.includes(module))) {
      throw new ValidationError('An enrich list holds identity, walletPnl or age');
    }
    return enrich.join(',') || undefined;
  }

  /**
   * Get token holders with pagination support
   * @param tokenAddress The token's mint address
   * @param params `limit` (1 to 5000, default 1000), `cursor` of the previous page and `enrich`:
   * `identity`, `walletPnl`, `age`, several, or `all`. An enriched page holds at most 1000 holders;
   * the response's `limit` is the size used.
   * @returns Paginated token holders information
   */
  async getTokenHoldersPaginated(tokenAddress: string, params: TokenHoldersPaginatedParams): Promise<TokenHoldersPageResponse>;
  /**
   * Get token holders with pagination support
   * @param tokenAddress The token's mint address
   * @param limit Number of holders to return per page (default: 1000, max: 5000)
   * @param cursor Pagination cursor from previous response
   * @returns Paginated token holders information
   */
  async getTokenHoldersPaginated(tokenAddress: string, limit?: number, cursor?: string): Promise<PaginatedTokenHoldersResponse>;
  async getTokenHoldersPaginated(
    tokenAddress: string,
    limitOrParams?: number | TokenHoldersPaginatedParams,
    pageCursor?: string
  ): Promise<PaginatedTokenHoldersResponse | TokenHoldersPageResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    const options = typeof limitOrParams === 'object' && limitOrParams !== null ? limitOrParams : undefined;
    const limit = options ? options.limit : (limitOrParams as number | undefined);
    const cursor = options ? options.cursor : pageCursor;

    const params = new URLSearchParams();
    if (limit) {
      if (limit > 5000) {
        throw new ValidationError('Maximum limit is 5000');
      }
      params.append('limit', limit.toString());
    }
    if (cursor) params.append('cursor', cursor);
    const modules = this.holderEnrich(options?.enrich);
    if (modules) params.append('enrich', modules);

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<PaginatedTokenHoldersResponse | TokenHoldersPageResponse>(
      `/tokens/${tokenAddress}/holders/paginated${query}`
    );
  }


  /**
   * Get top 20 token holders
   * @param tokenAddress The token's mint address
   * @returns Top holders information
   */
  async getTopHolders(tokenAddress: string): Promise<TopHolder[]> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<TopHolder[]>(`/tokens/${tokenAddress}/holders/top`);
  }

  /**
   * Get the all-time high price and market cap for a token
   * @param tokenAddress The token's mint address
   * @returns All-time high price and market cap data
   */
  async getAthPrice(tokenAddress: string): Promise<AthPrice> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<AthPrice>(`/tokens/${tokenAddress}/ath`);
  }

  /**
   * Get bundler information for a token
   * @param tokenAddress The token's mint address
   * @returns Bundler wallet stats including top 500 bundler wallets
   */
  async getTokenBundlers(tokenAddress: string): Promise<BundlersResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<BundlersResponse>(`/tokens/${tokenAddress}/bundlers`);
  }

  /**
   * Get every insider of a token, largest holders first: wallets linked to its creator by
   * funding, transfers or fee payments. A token with no insiders returns an empty list.
   * @param tokenAddress The token's mint address
   */
  async getTokenInsiders(tokenAddress: string): Promise<InsidersResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<InsidersResponse>(`/tokens/${tokenAddress}/insiders`);
  }

  /**
   * Get up to 500 fresh wallets of a token, largest holders first: wallets that first got the
   * token within 24 hours of their first funding. `total` and the initial totals count all of
   * them. A token with no fresh wallets returns an empty list.
   * @param tokenAddress The token's mint address
   */
  async getTokenFreshWallets(tokenAddress: string): Promise<FreshWalletsResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<FreshWalletsResponse>(`/tokens/${tokenAddress}/fresh`);
  }


  /**
   * Get tokens created by a specific wallet with pagination
   * @param wallet The deployer wallet address
   * @param pageOrParams Page number (legacy) or DeployerParams object
   * @param limit Number of items per page when using legacy positional args
   * @returns List of tokens created by the deployer (TokenDetailResponse items when format=full)
   */
  async getTokensByDeployer(
    wallet: string,
    params: DeployerParams & { format: 'full' }
  ): Promise<DeployerTokensResponse<TokenDetailResponse>>;
  async getTokensByDeployer(
    wallet: string,
    pageOrParams?: number | DeployerParams,
    limit?: number
  ): Promise<DeployerTokensResponse>;
  async getTokensByDeployer(
    wallet: string,
    pageOrParams?: number | DeployerParams,
    limit?: number
  ): Promise<DeployerTokensResponse | DeployerTokensResponse<TokenDetailResponse>> {
    this.validatePublicKey(wallet, 'wallet');

    let deployerParams: Record<string, any> = {};
    if (typeof pageOrParams === 'number') {
      if (pageOrParams) deployerParams.page = pageOrParams;
      if (limit) deployerParams.limit = limit;
    } else if (pageOrParams) {
      deployerParams = { ...pageOrParams };
    }

    const query = this.buildQueryString(deployerParams);
    return this.request(`/deployer/${wallet}${query}`);
  }

  /**
   * Search for tokens with flexible filtering options
   * @param params Search parameters and filters
   * @returns Search results (TokenDetailResponse items when format=full)
   */
  async searchTokens(params: SearchParams & { format: 'full' }): Promise<SearchResponse<TokenDetailResponse>>;
  async searchTokens(params: SearchParams): Promise<SearchResponse<SearchTokenRiskResult>>;
  async searchTokens(
    params: SearchParams
  ): Promise<SearchResponse<SearchTokenRiskResult> | SearchResponse<TokenDetailResponse>> {
    return this.request<SearchResponse<SearchTokenRiskResult>>(`/search${this.buildQueryString(params)}`);
  }

  /**
   * Get the latest tokens
   * @param page Page number (1-10)
   * @returns List of latest tokens
   */
  async getLatestTokens(page: number = 1): Promise<TokenDetailResponse[]> {
    if (page < 1 || page > 10) {
      throw new ValidationError('Page must be between 1 and 10');
    }
    return this.request<TokenDetailResponse[]>(`/tokens/latest?page=${page}`);
  }

  /**
   * Get information about multiple tokens
   * @param tokenAddresses Array of token addresses
   * @returns Information about multiple tokens
   */
  async getMultipleTokens(tokenAddresses: string[]): Promise<MultiTokensResponse> {
    if (tokenAddresses.length > 20) {
      throw new ValidationError('Maximum of 20 tokens per request');
    }
    tokenAddresses.forEach((addr) => this.validatePublicKey(addr, 'tokenAddress'));
    return this.request<MultiTokensResponse>('/tokens/multi', {
      method: 'POST',
      body: JSON.stringify({ tokens: tokenAddresses }),
    });
  }

  /**
   * Get trending tokens
   * @param timeframe Optional timeframe for trending calculation
   * @returns List of trending tokens
   */
  async getTrendingTokens(timeframe?: string): Promise<TokenDetailResponse[]> {
    const validTimeframes = ['5m', '15m', '30m', '1h', '2h', '3h', '4h', '5h', '6h', '12h', '24h'];
    if (timeframe && !validTimeframes.includes(timeframe)) {
      throw new ValidationError(`Invalid timeframe. Must be one of: ${validTimeframes.join(', ')}`);
    }
    const endpoint = timeframe ? `/tokens/trending/${timeframe}` : '/tokens/trending';
    return this.request<TokenDetailResponse[]>(endpoint);
  }

  /**
   * Get top performing tokens by price change percentage
   * @param timeframe Timeframe for performance calculation (5m, 15m, 30m, 1h, 6h, 12h, 24h)
   * @returns List of top performing tokens
   */
  async getTopPerformers(timeframe: string): Promise<TokenDetailResponse[]> {
    const validTimeframes = ['5m', '15m', '30m', '1h', '6h', '12h', '24h'];
    if (!validTimeframes.includes(timeframe)) {
      throw new ValidationError(`Invalid timeframe. Must be one of: ${validTimeframes.join(', ')}`);
    }
    return this.request<TokenDetailResponse[]>(`/top-performers/${timeframe}`);
  }

  /**
   * Get tokens sorted by volume
   * @param timeframe Optional timeframe for volume calculation
   * @returns List of tokens sorted by volume
   */
  async getTokensByVolume(timeframe?: string): Promise<TokenDetailResponse[]> {
    const validTimeframes = ['5m', '15m', '30m', '1h', '6h', '12h', '24h'];
    if (timeframe && !validTimeframes.includes(timeframe)) {
      throw new ValidationError(`Invalid timeframe. Must be one of: ${validTimeframes.join(', ')}`);
    }
    const endpoint = timeframe ? `/tokens/volume/${timeframe}` : '/tokens/volume';
    return this.request<TokenDetailResponse[]>(endpoint);
  }

  /**
   * Get an overview of latest, graduating, and graduated tokens
   * @param limit Number of tokens per category (or params object)
   * @returns Token overview (Memescope / Pumpvision style)
   */
  async getTokenOverview(limit?: number): Promise<TokenOverview>;
  async getTokenOverview(params?: TokenOverviewParams): Promise<TokenOverview>;
  async getTokenOverview(limitOrParams?: number | TokenOverviewParams): Promise<TokenOverview> {
    let params: TokenOverviewParams | undefined;
    
    if (typeof limitOrParams === 'number') {
      params = { limit: limitOrParams };
    } else {
      params = limitOrParams;
    }

    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit <= 0)) {
      throw new ValidationError('Limit must be a positive integer');
    }

    if (params?.limit !== undefined && params.limit > 500) {
      throw new ValidationError('Maximum limit is 500');
    }

    const query = params ? this.buildQueryString(params) : '';
    return this.request<TokenOverview>(`/tokens/multi/all${query}`);
  }

  /**
   * Get graduated tokens
   * @param params Optional parameters including limit, page, and filters
   * @returns List of graduated tokens
   */
  async getGraduatedTokens(): Promise<TokenDetailResponse[]>;
  async getGraduatedTokens(params?: GraduatedTokensParams): Promise<TokenDetailResponse[]>;
  async getGraduatedTokens(params?: GraduatedTokensParams): Promise<TokenDetailResponse[]> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit <= 0)) {
      throw new ValidationError('Limit must be a positive integer');
    }

    if (params?.limit !== undefined && params.limit > 500) {
      throw new ValidationError('Maximum limit is 500');
    }

    if (params?.page !== undefined && (!Number.isInteger(params.page) || params.page < 1)) {
      throw new ValidationError('Page must be a positive integer');
    }

    const query = params ? this.buildQueryString(params) : '';
    return this.request<TokenDetailResponse[]>(`/tokens/multi/graduated${query}`);
  }

  /**
   * Get graduating tokens
   * @param params Optional parameters including limit, curve percentages, holders, and filters
   * @returns List of graduating tokens
   */
  async getGraduatingTokens(): Promise<TokenDetailResponse[]>;
  async getGraduatingTokens(params?: GraduatingTokensParams): Promise<TokenDetailResponse[]>;
  async getGraduatingTokens(params?: GraduatingTokensParams): Promise<TokenDetailResponse[]> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit <= 0)) {
      throw new ValidationError('Limit must be a positive integer');
    }

    if (params?.limit !== undefined && params.limit > 500) {
      throw new ValidationError('Maximum limit is 500');
    }

    if (params?.minCurve !== undefined && (params.minCurve < 0 || params.minCurve > 100)) {
      throw new ValidationError('minCurve must be between 0 and 100');
    }

    if (params?.maxCurve !== undefined && (params.maxCurve < 0 || params.maxCurve > 100)) {
      throw new ValidationError('maxCurve must be between 0 and 100');
    }

    if (params?.minCurve !== undefined && params?.maxCurve !== undefined && params.minCurve > params.maxCurve) {
      throw new ValidationError('minCurve must be less than or equal to maxCurve');
    }

    const query = params ? this.buildQueryString(params) : '';
    return this.request<TokenDetailResponse[]>(`/tokens/multi/graduating${query}`);
  }

  // ======== PRICE ENDPOINTS ========

  /**
   * Get price information for a token
   * @param tokenAddress The token's mint address
   * @param priceChanges Include price change percentages
   * @returns Price data
   */
  async getPrice(tokenAddress: string, priceChanges?: boolean): Promise<PriceData> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    const query = priceChanges ? '&priceChanges=true' : '';
    return this.request<PriceData>(`/price?token=${tokenAddress}${query}`);
  }

  /**
   * Get historic price information for a token
   * @param tokenAddress The token's mint address
   * @returns Historic price data
   */
  async getPriceHistory(tokenAddress: string): Promise<PriceHistoryData> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<PriceHistoryData>(`/price/history?token=${tokenAddress}`);
  }

  /**
   * Get price at a specific timestamp
   * @param tokenAddress The token's mint address
   * @param timestamp Unix timestamp
   * @returns Price at the specified timestamp
   */
  async getPriceAtTimestamp(tokenAddress: string, timestamp: number): Promise<PriceTimestampData> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<PriceTimestampData>(`/price/history/timestamp?token=${tokenAddress}&timestamp=${timestamp}`);
  }

  /**
   * Get lowest and highest price in a time range
   * @param tokenAddress The token's mint address
   * @param timeFrom Start time (unix timestamp)
   * @param timeTo End time (unix timestamp)
   * @returns Price range data
   */
  async getPriceRange(tokenAddress: string, timeFrom: number, timeTo: number): Promise<PriceRangeData> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<PriceRangeData>(`/price/history/range?token=${tokenAddress}&time_from=${timeFrom}&time_to=${timeTo}`);
  }

  /**
   * Get price information for a token (POST method)
   * @param tokenAddress The token's mint address
   * @param priceChanges Include price change percentages
   * @returns Price data
   */
  async postPrice(tokenAddress: string, priceChanges?: boolean): Promise<PriceData> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<PriceData>('/price', {
      method: 'POST',
      body: JSON.stringify({
        token: tokenAddress,
        priceChanges: priceChanges || false
      })
    });
  }

  /**
   * Get price information for multiple tokens
   * @param tokenAddresses Array of token addresses
   * @param priceChanges Include price change percentages
   * @returns Price data for multiple tokens
   */
  async getMultiplePrices(tokenAddresses: string[], priceChanges?: boolean): Promise<MultiPriceResponse> {
    if (tokenAddresses.length > 100) {
      throw new ValidationError('Maximum of 100 tokens per request');
    }
    tokenAddresses.forEach((addr) => this.validatePublicKey(addr, 'tokenAddress'));

    const query = priceChanges ? '&priceChanges=true' : '';
    return this.request<MultiPriceResponse>(`/price/multi?tokens=${tokenAddresses.join(',')}${query}`);
  }

  /**
   * Get price information for multiple tokens (POST method)
   * @param tokenAddresses Array of token addresses
   * @param priceChanges Include price change percentages
   * @returns Price data for multiple tokens
   */
  async postMultiplePrices(tokenAddresses: string[], priceChanges?: boolean): Promise<MultiPriceResponse> {
    if (tokenAddresses.length > 100) {
      throw new ValidationError('Maximum of 100 tokens per request');
    }
    tokenAddresses.forEach((addr) => this.validatePublicKey(addr, 'tokenAddress'));

    return this.request<MultiPriceResponse>('/price/multi', {
      method: 'POST',
      body: JSON.stringify({
        tokens: tokenAddresses,
        priceChanges: priceChanges || false
      })
    });
  }

  // ======== WALLET ENDPOINTS ========

  /**
   * Get basic wallet information
   * @param owner Wallet address
   * @returns Basic wallet data
   */
  async getWalletBasic(owner: string): Promise<WalletBasicResponse> {
    this.validatePublicKey(owner, 'owner');
    return this.request<WalletBasicResponse>(`/wallet/${owner}/basic`);
  }


  /**
   * Get all tokens in a wallet
   * @param owner Wallet address
   * @returns Detailed wallet data
   */
  async getWallet(owner: string): Promise<WalletResponse> {
    this.validatePublicKey(owner, 'owner');
    return this.request<WalletResponse>(`/wallet/${owner}`);
  }

  /**
   * Get wallet tokens with pagination
   * @param owner Wallet address
   * @param page Page number
   * @returns Paginated wallet data
   */
  async getWalletPage(owner: string, page: number): Promise<WalletResponse> {
    this.validatePublicKey(owner, 'owner');
    return this.request<WalletResponse>(`/wallet/${owner}/page/${page}`);
  }

  /**
 * Get wallet portfolio chart data with PnL information
 * @param wallet Wallet address
 * @returns Wallet chart data with historical values and PnL
 * @throws DataApiError if no data found for the wallet
 */
  async getWalletChart(wallet: string): Promise<WalletChartResponse> {
    this.validatePublicKey(wallet, 'wallet');
    return this.request<WalletChartResponse>(`/wallet/${wallet}/chart`);
  }

  /**
   * Get the tokens where a wallet is a fresh wallet or an insider, newest first. To search
   * only those tokens, use `searchTokens({ freshWallet })` or `searchTokens({ insiderWallet })`.
   * @param owner Wallet address
   * @param params `role`: `'fresh'`, `'insider'` or both (the default); `limit`: 1 to 1000 tokens across both lists (default 1000)
   * @throws ValidationError for an invalid wallet, role or limit, before any request
   */
  async getWalletRoles(owner: string, params: WalletRolesParams = {}): Promise<WalletRolesResponse> {
    this.validatePublicKey(owner, 'owner');

    const query: Record<string, string | number> = {};
    if (params.role !== undefined) {
      const roles = Array.isArray(params.role) ? params.role : [params.role];
      const valid: WalletRole[] = ['fresh', 'insider'];
      if (roles.length === 0 || roles.some((role) => !valid.includes(role))) {
        throw new ValidationError(`Invalid role: ${roles.join(',') || '(empty)'}. Use 'fresh', 'insider' or both`);
      }
      query.role = Array.from(new Set(roles)).join(',');
    }
    if (params.limit !== undefined) {
      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 1000) {
        throw new ValidationError(`Invalid limit: ${params.limit}. Use an integer from 1 to 1000`);
      }
      query.limit = params.limit;
    }

    return this.request<WalletRolesResponse>(`/wallet/${owner}/roles${this.buildQueryString(query)}`);
  }

  /**
   * Get wallet trades
   * @param owner Wallet address
   * @param cursor `nextCursor` of the previous page, unchanged. The API sends an opaque string there now;
   * it is typed as a number for compatibility and is sent as is.
   * @param showMeta Include token metadata
   * @param parseJupiter Parse Jupiter swaps
   * @param hideArb Hide arbitrage transactions
   * @returns Wallet trades data
   */
  async getWalletTrades(
    owner: string,
    cursor?: number,
    showMeta?: boolean,
    parseJupiter?: boolean,
    hideArb?: boolean
  ): Promise<WalletTradesResponse> {
    this.validatePublicKey(owner, 'owner');

    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor.toString());
    if (showMeta) params.append('showMeta', 'true');
    if (parseJupiter) params.append('parseJupiter', 'true');
    if (hideArb) params.append('hideArb', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<WalletTradesResponse>(`/wallet/${owner}/trades${query}`);
  }

  /** Validate filters for the opt-in activity history methods. */
  private buildTradeQuery(params: TradeParams = {}): string {
    if (params.limit !== undefined &&
        (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 500)) {
      throw new ValidationError('limit must be an integer between 1 and 500');
    }
    if (params.events !== undefined && !['trades', 'all', 'liquidity'].includes(params.events)) {
      throw new ValidationError('events must be trades, all, or liquidity');
    }
    if (params.sortDirection !== undefined && !['ASC', 'DESC'].includes(params.sortDirection)) {
      throw new ValidationError('sortDirection must be ASC or DESC');
    }
    const currencies: TradeCurrency[] = ['usd', 'eur', 'sol'];
    // The API reads currency case-insensitively.
    // null is left out, as before.
    const currency = params.currency == null ? undefined : String(params.currency).toLowerCase();
    if (currency !== undefined && !currencies.includes(currency as TradeCurrency)) {
      throw new ValidationError(`currency must be one of: ${currencies.join(', ')}`);
    }
    if (params.marketCap != null && typeof params.marketCap !== 'boolean') {
      throw new ValidationError('marketCap must be true or false');
    }
    return this.buildQueryString({ ...params, currency });
  }

  // ======== TRADE ENDPOINTS ========

  /**
   * Get trades for a token
   * @param tokenAddress Token address
   * @param cursor Pagination cursor
   * @param showMeta Include token metadata
   * @param parseJupiter Parse Jupiter swaps
   * @param hideArb Hide arbitrage transactions
   * @returns Token trades data
   */
  async getTokenTrades(
    tokenAddress: string,
    cursor?: number,
    showMeta?: boolean,
    parseJupiter?: boolean,
    hideArb?: boolean
  ): Promise<TradesResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor.toString());
    if (showMeta) params.append('showMeta', 'true');
    if (parseJupiter) params.append('parseJupiter', 'true');
    if (hideArb) params.append('hideArb', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<TradesResponse>(`/trades/${tokenAddress}${query}`);
  }

  /**
   * Get trades for a specific token and pool
   * @param tokenAddress Token address
   * @param poolAddress Pool address
   * @param cursor Pagination cursor
   * @param showMeta Include token metadata
   * @param parseJupiter Parse Jupiter swaps
   * @param hideArb Hide arbitrage transactions
   * @returns Pool-specific token trades data
   */
  async getPoolTrades(
    tokenAddress: string,
    poolAddress: string,
    cursor?: number,
    showMeta?: boolean,
    parseJupiter?: boolean,
    hideArb?: boolean
  ): Promise<TradesResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');

    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor.toString());
    if (showMeta) params.append('showMeta', 'true');
    if (parseJupiter) params.append('parseJupiter', 'true');
    if (hideArb) params.append('hideArb', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<TradesResponse>(`/trades/${tokenAddress}/${poolAddress}${query}`);
  }

  /**
   * Get trades for a specific token, pool, and wallet
   * @param tokenAddress Token address
   * @param poolAddress Pool address
   * @param owner Wallet address
   * @param cursor Pagination cursor
   * @param showMeta Include token metadata
   * @param parseJupiter Parse Jupiter swaps
   * @param hideArb Hide arbitrage transactions
   * @returns User-specific pool trades data
   */
  async getUserPoolTrades(
    tokenAddress: string,
    poolAddress: string,
    owner: string,
    cursor?: number,
    showMeta?: boolean,
    parseJupiter?: boolean,
    hideArb?: boolean
  ): Promise<TradesResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');
    this.validatePublicKey(owner, 'owner');

    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor.toString());
    if (showMeta) params.append('showMeta', 'true');
    if (parseJupiter) params.append('parseJupiter', 'true');
    if (hideArb) params.append('hideArb', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<TradesResponse>(`/trades/${tokenAddress}/${poolAddress}/${owner}${query}`);
  }

  /**
   * Get trades for a specific token and wallet
   * @param tokenAddress Token address
   * @param owner Wallet address
   * @param cursor Pagination cursor
   * @param showMeta Include token metadata
   * @param parseJupiter Parse Jupiter swaps
   * @param hideArb Hide arbitrage transactions
   * @returns User-specific token trades data
   */
  async getUserTokenTrades(
    tokenAddress: string,
    owner: string,
    cursor?: number,
    showMeta?: boolean,
    parseJupiter?: boolean,
    hideArb?: boolean
  ): Promise<TradesResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(owner, 'owner');

    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor.toString());
    if (showMeta) params.append('showMeta', 'true');
    if (parseJupiter) params.append('parseJupiter', 'true');
    if (hideArb) params.append('hideArb', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<TradesResponse>(`/trades/${tokenAddress}/by-wallet/${owner}${query}`);
  }

  /** Opt-in trade/LP history with exact cursors, identity and filtering. */
  async getTokenTradeHistory<E extends TradeEvents = 'trades'>(
    tokenAddress: string,
    params: TradeParams<E>
  ): Promise<TradeHistoryResponse<TradeEventFor<E>>>;
  async getTokenTradeHistory(
    tokenAddress: string,
    params?: undefined
  ): Promise<TradeHistoryResponse<EnrichedTrade>>;
  async getTokenTradeHistory(
    tokenAddress: string,
    params: TradeParams | undefined
  ): Promise<TradeHistoryResponse<TradeEvent>>;
  async getTokenTradeHistory(
    tokenAddress: string,
    params?: TradeParams
  ): Promise<TradeHistoryResponse<TradeEvent>> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    const query = this.buildTradeQuery(params);
    return this.request<TradeHistoryResponse<TradeEvent>>(`/trades/${tokenAddress}${query}`);
  }

  /** Opt-in trade/LP history with exact cursors, identity and filtering. */
  async getPoolTradeHistory<E extends TradeEvents = 'trades'>(
    tokenAddress: string,
    poolAddress: string,
    params: TradeParams<E>
  ): Promise<TradeHistoryResponse<TradeEventFor<E>>>;
  async getPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    params?: undefined
  ): Promise<TradeHistoryResponse<EnrichedTrade>>;
  async getPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    params: TradeParams | undefined
  ): Promise<TradeHistoryResponse<TradeEvent>>;
  async getPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    params?: TradeParams
  ): Promise<TradeHistoryResponse<TradeEvent>> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');
    const query = this.buildTradeQuery(params);
    return this.request<TradeHistoryResponse<TradeEvent>>(`/trades/${tokenAddress}/${poolAddress}${query}`);
  }

  /** Opt-in trade/LP history with exact cursors, identity and filtering. */
  async getUserPoolTradeHistory<E extends TradeEvents = 'trades'>(
    tokenAddress: string,
    poolAddress: string,
    owner: string,
    params: TradeParams<E>
  ): Promise<TradeHistoryResponse<TradeEventFor<E>>>;
  async getUserPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    owner: string,
    params?: undefined
  ): Promise<TradeHistoryResponse<EnrichedTrade>>;
  async getUserPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    owner: string,
    params: TradeParams | undefined
  ): Promise<TradeHistoryResponse<TradeEvent>>;
  async getUserPoolTradeHistory(
    tokenAddress: string,
    poolAddress: string,
    owner: string,
    params?: TradeParams
  ): Promise<TradeHistoryResponse<TradeEvent>> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');
    this.validatePublicKey(owner, 'owner');
    const query = this.buildTradeQuery(params);
    return this.request<TradeHistoryResponse<TradeEvent>>(`/trades/${tokenAddress}/${poolAddress}/${owner}${query}`);
  }

  /** Opt-in trade/LP history with exact cursors, identity and filtering. */
  async getUserTokenTradeHistory<E extends TradeEvents = 'trades'>(
    tokenAddress: string,
    owner: string,
    params: TradeParams<E>
  ): Promise<TradeHistoryResponse<TradeEventFor<E>>>;
  async getUserTokenTradeHistory(
    tokenAddress: string,
    owner: string,
    params?: undefined
  ): Promise<TradeHistoryResponse<EnrichedTrade>>;
  async getUserTokenTradeHistory(
    tokenAddress: string,
    owner: string,
    params: TradeParams | undefined
  ): Promise<TradeHistoryResponse<TradeEvent>>;
  async getUserTokenTradeHistory(
    tokenAddress: string,
    owner: string,
    params?: TradeParams
  ): Promise<TradeHistoryResponse<TradeEvent>> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(owner, 'owner');
    const query = this.buildTradeQuery(params);
    return this.request<TradeHistoryResponse<TradeEvent>>(`/trades/${tokenAddress}/by-wallet/${owner}${query}`);
  }

  // ======== TRADES V2 ENDPOINTS ========

  /** Validate `/v2` trade options with the server's rules, so a bad request fails before it is sent. */
  private buildTradesV2Query(input: TokenTradesV2Params & WalletTradesV2Params, scope: 'token' | 'wallet'): string {
    // Like the API, null and '' mean not set.
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (value !== null && value !== undefined && value !== '') params[key] = value;
    }
    const query: Record<string, string> = {};
    const { limit, cursor, sortDirection, timeFrom, timeTo, fields, enrich, arbitrage, token } = params;
    if (limit !== undefined) {
      if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 500) {
        throw new ValidationError('limit must be an integer from 1 to 500');
      }
      query.limit = String(limit);
    }
    if (cursor !== undefined) {
      if (typeof cursor !== 'string') throw new ValidationError('cursor must be a string');
      query.cursor = cursor;
    }
    if (sortDirection !== undefined) {
      // The API reads sortDirection and fields case-insensitively.
      const sort = typeof sortDirection === 'string' ? sortDirection.toUpperCase() : sortDirection;
      if (sort !== 'ASC' && sort !== 'DESC') throw new ValidationError('sortDirection must be ASC or DESC');
      query.sortDirection = sort;
    }
    // Seconds only: millisecond timestamps are rejected.
    const seconds = (name: string, value: unknown) => {
      if (value === undefined) return undefined;
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 4294967295) {
        throw new ValidationError(`${name} must be a Unix timestamp in seconds (milliseconds are rejected)`);
      }
      return value;
    };
    const from = seconds('timeFrom', timeFrom);
    const to = seconds('timeTo', timeTo);
    if (from !== undefined && to !== undefined && from > to) {
      throw new ValidationError('timeFrom must be less than or equal to timeTo');
    }
    if (from !== undefined) query.time_from = String(from);
    if (to !== undefined) query.time_to = String(to);
    if (fields !== undefined) {
      const choice = typeof fields === 'string' ? fields.toLowerCase() : fields;
      if (choice !== 'full' && choice !== 'basic') throw new ValidationError('fields must be full or basic');
      query.fields = choice;
    }
    if (enrich !== undefined) {
      if (enrich !== 'identity') throw new ValidationError('enrich must be identity');
      query.enrich = enrich;
    }
    if (arbitrage !== undefined) {
      if (scope !== 'token') throw new ValidationError('arbitrage is only available on the token trade routes');
      if (typeof arbitrage !== 'boolean') throw new ValidationError('arbitrage must be true or false');
      query.arbitrage = String(arbitrage);
    }
    if (token !== undefined) {
      if (scope !== 'wallet') throw new ValidationError('token is a filter of getWalletTradesV2 only');
      this.validatePublicKey(token as string, 'token');
      query.token = token as string;
    }
    return this.buildQueryString(query);
  }

  /**
   * Follow `nextCursor` while `hasNextPage` is true, through empty pages, refusing a repeated cursor.
   * A page that gives back the cursor it was sent has reached the newest trades (`ASC`): stop there.
   * A 503 is retried up to 3 times, so a busy moment does not end a long walk.
   */
  private async *paginateTradesV2<T extends { nextCursor: string | null; hasNextPage: boolean }>(
    start: string | undefined,
    load: (cursor: string | undefined) => Promise<T>,
    what = 'Trade'
  ): AsyncGenerator<T, void, undefined> {
    let cursor = start || undefined;
    const seen = new Set<string>(cursor ? [cursor] : []);
    while (true) {
      const page = await this.retryUnavailable(() => load(cursor));
      yield page;
      const next = page.nextCursor;
      if (!page.hasNextPage || !next || next === cursor) return;
      if (seen.has(next)) {
        throw new DataApiError(`${what} pagination returned a cursor it already returned`);
      }
      seen.add(next);
      cursor = next;
    }
  }

  /** Run `load`, retrying a 503 up to 3 times after `retryAfter` seconds (1 when not sent, at most 30). */
  private async retryUnavailable<T>(load: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await load();
      } catch (error) {
        if (!(error instanceof ServiceUnavailableError) || attempt > 3) throw error;
        const seconds = Math.min(error.retryAfter ?? 1, 30);
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      }
    }
  }

  /**
   * Trades of a token across all its pools, newest first by default. Each trade has its
   * signature, exact position on chain, USD and SOL prices, market cap and trader; full pages
   * (the default) add both legs with raw amounts, fees, compute and route, plus `pools` and
   * `wallets` maps. A page can be short or empty with `hasNextPage: true`: use
   * `iterateTokenTradesV2` or keep following `nextCursor`.
   * A 503 is a `ServiceUnavailableError` with `retryAfter`.
   * @param token Token mint
   * @param params Paging, time range, `fields`, `enrich` and `arbitrage`
   */
  async getTokenTradesV2(token: string, params: TokenTradesV2Params & { fields: 'basic' }): Promise<BasicTradesV2Response>;
  async getTokenTradesV2(token: string, params?: TokenTradesV2Params & { fields?: 'full' }): Promise<TradesV2Response>;
  async getTokenTradesV2(token: string, params?: TokenTradesV2Params): Promise<TradesV2Response | BasicTradesV2Response>;
  async getTokenTradesV2(token: string, params: TokenTradesV2Params = {}): Promise<TradesV2Response | BasicTradesV2Response> {
    this.validatePublicKey(token, 'token');
    const query = this.buildTradesV2Query(params, 'token');
    return this.request<TradesV2Response | BasicTradesV2Response>(`/v2/trades/${token}${query}`);
  }

  /**
   * Trades of a token in one pool. Same format and options as `getTokenTradesV2`.
   * @param token Token mint
   * @param pool Pool address
   */
  async getPoolTradesV2(token: string, pool: string, params: TokenTradesV2Params & { fields: 'basic' }): Promise<BasicTradesV2Response>;
  async getPoolTradesV2(token: string, pool: string, params?: TokenTradesV2Params & { fields?: 'full' }): Promise<TradesV2Response>;
  async getPoolTradesV2(token: string, pool: string, params?: TokenTradesV2Params): Promise<TradesV2Response | BasicTradesV2Response>;
  async getPoolTradesV2(token: string, pool: string, params: TokenTradesV2Params = {}): Promise<TradesV2Response | BasicTradesV2Response> {
    this.validatePublicKey(token, 'token');
    this.validatePublicKey(pool, 'pool');
    const query = this.buildTradesV2Query(params, 'token');
    return this.request<TradesV2Response | BasicTradesV2Response>(`/v2/trades/${token}/${pool}${query}`);
  }

  /**
   * A wallet's trades of a token, across all pools: the trades it owns and the ones it paid
   * the fee for (compare `owner` and `feePayer`). Same format and options as `getTokenTradesV2`.
   * @param token Token mint
   * @param wallet Wallet address
   */
  async getWalletTokenTradesV2(token: string, wallet: string, params: TokenTradesV2Params & { fields: 'basic' }): Promise<BasicTradesV2Response>;
  async getWalletTokenTradesV2(token: string, wallet: string, params?: TokenTradesV2Params & { fields?: 'full' }): Promise<TradesV2Response>;
  async getWalletTokenTradesV2(token: string, wallet: string, params?: TokenTradesV2Params): Promise<TradesV2Response | BasicTradesV2Response>;
  async getWalletTokenTradesV2(token: string, wallet: string, params: TokenTradesV2Params = {}): Promise<TradesV2Response | BasicTradesV2Response> {
    this.validatePublicKey(token, 'token');
    this.validatePublicKey(wallet, 'wallet');
    const query = this.buildTradesV2Query(params, 'token');
    return this.request<TradesV2Response | BasicTradesV2Response>(`/v2/trades/${token}/by-wallet/${wallet}${query}`);
  }

  /**
   * A wallet's trades of a token in one pool. Same format and options as `getTokenTradesV2`.
   * @param token Token mint
   * @param pool Pool address
   * @param wallet Wallet address
   */
  async getWalletPoolTradesV2(token: string, pool: string, wallet: string, params: TokenTradesV2Params & { fields: 'basic' }): Promise<BasicTradesV2Response>;
  async getWalletPoolTradesV2(token: string, pool: string, wallet: string, params?: TokenTradesV2Params & { fields?: 'full' }): Promise<TradesV2Response>;
  async getWalletPoolTradesV2(token: string, pool: string, wallet: string, params?: TokenTradesV2Params): Promise<TradesV2Response | BasicTradesV2Response>;
  async getWalletPoolTradesV2(token: string, pool: string, wallet: string, params: TokenTradesV2Params = {}): Promise<TradesV2Response | BasicTradesV2Response> {
    this.validatePublicKey(token, 'token');
    this.validatePublicKey(pool, 'pool');
    this.validatePublicKey(wallet, 'wallet');
    const query = this.buildTradesV2Query(params, 'token');
    return this.request<TradesV2Response | BasicTradesV2Response>(`/v2/trades/${token}/${pool}/${wallet}${query}`);
  }

  /**
   * A wallet's trades across every token, or one token with `params.token`: the trades it
   * owns and the ones it paid the fee for. Same format as `getTokenTradesV2`, without arbitrage.
   * @param wallet Wallet address
   * @param params Paging, time range, `fields`, `enrich` and a `token` filter
   */
  async getWalletTradesV2(wallet: string, params: WalletTradesV2Params & { fields: 'basic' }): Promise<BasicTradesV2Response>;
  async getWalletTradesV2(wallet: string, params?: WalletTradesV2Params & { fields?: 'full' }): Promise<TradesV2Response>;
  async getWalletTradesV2(wallet: string, params?: WalletTradesV2Params): Promise<TradesV2Response | BasicTradesV2Response>;
  async getWalletTradesV2(wallet: string, params: WalletTradesV2Params = {}): Promise<TradesV2Response | BasicTradesV2Response> {
    this.validatePublicKey(wallet, 'wallet');
    const query = this.buildTradesV2Query(params, 'wallet');
    return this.request<TradesV2Response | BasicTradesV2Response>(`/v2/wallet/${wallet}/trades${query}`);
  }

  /**
   * Page through a token's trades with the same options, one page per iteration, until the
   * last page. Pages can be empty while more remain. Starts from `params.cursor` when given.
   * A 503 is retried up to 3 times after `retryAfter` seconds. An `ASC` walk stops at the newest
   * trades: to pick up later ones, start again from the last non-null `nextCursor` and skip
   * trades you already have, as the last page can come back.
   */
  iterateTokenTradesV2(token: string, params: TokenTradesV2Params & { fields: 'basic' }): AsyncGenerator<BasicTradesV2Response, void, undefined>;
  iterateTokenTradesV2(token: string, params?: TokenTradesV2Params & { fields?: 'full' }): AsyncGenerator<TradesV2Response, void, undefined>;
  iterateTokenTradesV2(token: string, params?: TokenTradesV2Params): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined>;
  async *iterateTokenTradesV2(token: string, params: TokenTradesV2Params = {}): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getTokenTradesV2(token, { ...params, cursor }));
  }

  /** Page through a token's trades in one pool. See `iterateTokenTradesV2`. */
  iteratePoolTradesV2(token: string, pool: string, params: TokenTradesV2Params & { fields: 'basic' }): AsyncGenerator<BasicTradesV2Response, void, undefined>;
  iteratePoolTradesV2(token: string, pool: string, params?: TokenTradesV2Params & { fields?: 'full' }): AsyncGenerator<TradesV2Response, void, undefined>;
  iteratePoolTradesV2(token: string, pool: string, params?: TokenTradesV2Params): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined>;
  async *iteratePoolTradesV2(token: string, pool: string, params: TokenTradesV2Params = {}): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getPoolTradesV2(token, pool, { ...params, cursor }));
  }

  /** Page through a wallet's trades of a token. See `iterateTokenTradesV2`. */
  iterateWalletTokenTradesV2(token: string, wallet: string, params: TokenTradesV2Params & { fields: 'basic' }): AsyncGenerator<BasicTradesV2Response, void, undefined>;
  iterateWalletTokenTradesV2(token: string, wallet: string, params?: TokenTradesV2Params & { fields?: 'full' }): AsyncGenerator<TradesV2Response, void, undefined>;
  iterateWalletTokenTradesV2(token: string, wallet: string, params?: TokenTradesV2Params): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined>;
  async *iterateWalletTokenTradesV2(token: string, wallet: string, params: TokenTradesV2Params = {}): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getWalletTokenTradesV2(token, wallet, { ...params, cursor }));
  }

  /** Page through a wallet's trades of a token in one pool. See `iterateTokenTradesV2`. */
  iterateWalletPoolTradesV2(token: string, pool: string, wallet: string, params: TokenTradesV2Params & { fields: 'basic' }): AsyncGenerator<BasicTradesV2Response, void, undefined>;
  iterateWalletPoolTradesV2(token: string, pool: string, wallet: string, params?: TokenTradesV2Params & { fields?: 'full' }): AsyncGenerator<TradesV2Response, void, undefined>;
  iterateWalletPoolTradesV2(token: string, pool: string, wallet: string, params?: TokenTradesV2Params): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined>;
  async *iterateWalletPoolTradesV2(token: string, pool: string, wallet: string, params: TokenTradesV2Params = {}): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getWalletPoolTradesV2(token, pool, wallet, { ...params, cursor }));
  }

  /** Page through a wallet's trades across every token (or `params.token`). See `iterateTokenTradesV2`. */
  iterateWalletTradesV2(wallet: string, params: WalletTradesV2Params & { fields: 'basic' }): AsyncGenerator<BasicTradesV2Response, void, undefined>;
  iterateWalletTradesV2(wallet: string, params?: WalletTradesV2Params & { fields?: 'full' }): AsyncGenerator<TradesV2Response, void, undefined>;
  iterateWalletTradesV2(wallet: string, params?: WalletTradesV2Params): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined>;
  async *iterateWalletTradesV2(wallet: string, params: WalletTradesV2Params = {}): AsyncGenerator<TradesV2Response | BasicTradesV2Response, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getWalletTradesV2(wallet, { ...params, cursor }));
  }

  // ======== WALLET V2 ENDPOINTS ========

  /** Validate the paging options of the wallet v2 list routes with the server's rules. */
  private walletV2Paging(params: Record<string, unknown>, query: Record<string, string>): void {
    const { limit, cursor, sortDirection } = params;
    if (limit !== undefined) {
      // The API returns at most 500 rows for any larger limit.
      if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1) {
        throw new ValidationError('limit must be a positive integer');
      }
      query.limit = String(limit);
    }
    if (cursor !== undefined) {
      if (typeof cursor !== 'string') throw new ValidationError('cursor must be a string');
      query.cursor = cursor;
    }
    if (sortDirection !== undefined) {
      const sort = typeof sortDirection === 'string' ? sortDirection.toUpperCase() : sortDirection;
      if (sort !== 'ASC' && sort !== 'DESC') throw new ValidationError('sortDirection must be ASC or DESC');
      query.sortDirection = sort;
    }
  }

  /** Like the API, null and '' mean not set. */
  private setOptions(input: object): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (value !== null && value !== undefined && value !== '') params[key] = value;
    }
    return params;
  }

  /**
   * A wallet's net worth across its tokens and DeFi positions: the 24-hour change, the split by
   * category and by platform, yield at today's rates, claimable rewards, the 10 largest holdings,
   * its identity and when it was first funded. If a platform can't be loaded at the moment, it is
   * left out of the totals and the request still succeeds. A 503 is a `ServiceUnavailableError` with `retryAfter`.
   * @param wallet Wallet address
   */
  async getWalletOverviewV2(wallet: string): Promise<WalletV2Overview> {
    this.validatePublicKey(wallet, 'wallet');
    return this.request<WalletV2Overview>(`/v2/wallet/${wallet}`);
  }

  /**
   * Every token the wallet holds, one row per mint, largest value first by default, with price,
   * 24-hour change, market cap, yield for yield-bearing tokens and the pool its price comes from.
   * Receipt tokens of a position (LP tokens, vault shares) are in `getWalletPositionsV2` instead.
   * @param wallet Wallet address
   * @param params Paging, `sort` and `minValue`
   */
  async getWalletTokensV2(wallet: string, params: WalletTokensV2Params = {}): Promise<WalletV2TokensResponse> {
    this.validatePublicKey(wallet, 'wallet');
    const options = this.setOptions(params);
    const query: Record<string, string> = {};
    this.walletV2Paging(options, query);
    const { sort, minValue } = options;
    if (sort !== undefined) {
      if (sort !== 'value' && sort !== 'amount' && sort !== 'change24h') {
        throw new ValidationError('sort must be value, amount or change24h');
      }
      query.sort = sort;
    }
    if (minValue !== undefined) {
      if (typeof minValue !== 'number' || !Number.isFinite(minValue) || minValue < 0) {
        throw new ValidationError('minValue must be a number of USD, 0 or more');
      }
      query.minValue = String(minValue);
    }
    return this.request<WalletV2TokensResponse>(`/v2/wallet/${wallet}/tokens${this.buildQueryString(query)}`);
  }

  /**
   * The wallet's DeFi positions (lending, liquidity, farming, staking, leverage, open orders), largest
   * first by default. Each has its tokens, `apy`, `yearlyUsd`,
   * `healthPercent` for loans, `inRange` for concentrated liquidity and claimable rewards.
   * @param wallet Wallet address
   * @param params Paging, `platform` and `category`
   */
  async getWalletPositionsV2(wallet: string, params: WalletPositionsV2Params = {}): Promise<WalletV2PositionsResponse> {
    this.validatePublicKey(wallet, 'wallet');
    const options = this.setOptions(params);
    const query: Record<string, string> = {};
    this.walletV2Paging(options, query);
    const { platform, category } = options;
    if (platform !== undefined) {
      if (typeof platform !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(platform)) {
        throw new ValidationError('platform must be an id from getPortfolioPlatformsV2');
      }
      query.platform = platform;
    }
    if (category !== undefined) {
      const categories = ['liquidity', 'lending', 'staking', 'leverage', 'orders', 'rewards', 'other'];
      if (typeof category !== 'string' || !categories.includes(category)) {
        throw new ValidationError(`category must be one of ${categories.join(', ')}`);
      }
      query.category = category;
    }
    return this.request<WalletV2PositionsResponse>(`/v2/wallet/${wallet}/positions${this.buildQueryString(query)}`);
  }

  /**
   * The wallet's net worth over time, one point per day (default) or hour in UTC, with the change
   * over 24 hours and 30 days. Older points count tokens only (`includesPositions: false`);
   * `includesPositions: true` leaves them out.
   * @param wallet Wallet address
   * @param params `interval`, `timeFrom`/`timeTo` in seconds and `includesPositions`
   */
  async getWalletChartV2(wallet: string, params: WalletChartV2Params = {}): Promise<WalletV2ChartResponse> {
    this.validatePublicKey(wallet, 'wallet');
    const { interval, timeFrom, timeTo, includesPositions } = this.setOptions(params);
    const query: Record<string, string> = {};
    // The longest range per request, in seconds.
    const longest: Record<string, number> = { '1h': 90 * 86400, '1d': 5 * 365 * 86400 };
    if (interval !== undefined) {
      if (interval !== '1h' && interval !== '1d') throw new ValidationError('interval must be 1h or 1d');
      query.interval = interval;
    }
    const seconds = (name: string, value: unknown) => {
      if (value === undefined) return undefined;
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 4294967295) {
        throw new ValidationError(`${name} must be a Unix timestamp in seconds (milliseconds are rejected)`);
      }
      return value;
    };
    const from = seconds('timeFrom', timeFrom);
    const to = seconds('timeTo', timeTo);
    if (from !== undefined) {
      const end = to ?? Math.floor(Date.now() / 1000);
      if (from > end) throw new ValidationError('timeFrom must be less than or equal to timeTo');
      const max = longest[(interval as string | undefined) ?? '1d'];
      if (end - from > max) {
        throw new ValidationError(`The range is too long for interval ${interval ?? '1d'}: up to ${max / 86400} days`);
      }
      query.time_from = String(from);
    }
    if (to !== undefined) query.time_to = String(to);
    if (includesPositions !== undefined) {
      if (typeof includesPositions !== 'boolean') throw new ValidationError('includesPositions must be true or false');
      query.includesPositions = String(includesPositions);
    }
    return this.request<WalletV2ChartResponse>(`/v2/wallet/${wallet}/chart${this.buildQueryString(query)}`);
  }

  /** Every DeFi platform wallet v2 supports, with its services, logo, website and status. */
  async getPortfolioPlatformsV2(): Promise<PortfolioPlatformsV2Response> {
    return this.request<PortfolioPlatformsV2Response>('/v2/portfolio/platforms');
  }

  /**
   * Page through a wallet's tokens with the same options until the last page. Starts from
   * `params.cursor` when given. A 503 is retried up to 3 times after `retryAfter` seconds.
   */
  async *iterateWalletTokensV2(wallet: string, params: WalletTokensV2Params = {}): AsyncGenerator<WalletV2TokensResponse, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getWalletTokensV2(wallet, { ...params, cursor }), 'Wallet token');
  }

  /** Page through a wallet's DeFi positions. See `iterateWalletTokensV2`. */
  async *iterateWalletPositionsV2(wallet: string, params: WalletPositionsV2Params = {}): AsyncGenerator<WalletV2PositionsResponse, void, undefined> {
    yield* this.paginateTradesV2(params.cursor, (cursor) => this.getWalletPositionsV2(wallet, { ...params, cursor }), 'Wallet position');
  }

  // ======== TRANSFER ENDPOINTS ========

  /** Validate transfer filters with the server's rules, so a bad request fails before it is sent. */
  private buildTransfersQuery(input: AccountTransfersParams): string {
    const query: Record<string, string> = {};
    // Like the API, null and '' mean not set.
    const params: AccountTransfersParams = {};
    for (const [key, value] of Object.entries(input) as [keyof AccountTransfersParams, unknown][]) {
      if (value !== null && value !== undefined && value !== '') (params as Record<string, unknown>)[key] = value;
    }
    const choice = (name: keyof AccountTransfersParams, choices: string[]) => {
      const value = params[name];
      if (value === undefined) return;
      // The API reads these case-insensitively.
      const choice = typeof value === 'string' ? value.toLowerCase() : value;
      if (typeof choice !== 'string' || !choices.includes(choice)) {
        throw new ValidationError(`${name} must be one of: ${choices.join(', ')}`);
      }
      query[name] = choice;
    };
    const integer = (name: keyof AccountTransfersParams, min: number, max: number, message: string) => {
      const value = params[name];
      if (value === undefined) return undefined;
      if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
        throw new ValidationError(`${name} ${message}`);
      }
      query[name] = String(value);
      return value;
    };
    const amount = (name: keyof AccountTransfersParams) => {
      const value = params[name];
      if (value === undefined) return undefined;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new ValidationError(`${name} must be a non-negative number`);
      }
      query[name] = String(value);
      return value;
    };
    const flag = (name: keyof AccountTransfersParams) => {
      const value = params[name];
      if (value === undefined) return;
      if (typeof value !== 'boolean') throw new ValidationError(`${name} must be true or false`);
      query[name] = String(value);
    };
    const addresses = (name: keyof AccountTransfersParams) => {
      const value = params[name];
      if (value === undefined) return;
      const list = (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [value])
        .map((item) => (typeof item === 'string' ? item.trim() : item))
        .filter((item) => item !== '');
      if (list.length > 5) throw new ValidationError(`${name} accepts at most 5 addresses`);
      for (const item of list) this.validatePublicKey(item as string, name);
      if (list.length) query[name] = list.join(',');
    };
    const ordered = (low: number | undefined, high: number | undefined, lowName: string, highName: string) => {
      if (low !== undefined && high !== undefined && low > high) {
        throw new ValidationError(`${lowName} must be less than or equal to ${highName}`);
      }
    };

    const valueFilter = params.minValue !== undefined || params.maxValue !== undefined;
    const limit = integer('limit', 1, 1000, 'must be an integer from 1 to 1000');
    if (valueFilter && limit !== undefined && limit > 100) {
      throw new ValidationError('limit must be at most 100 with minValue or maxValue');
    }
    if (params.cursor !== undefined) {
      if (typeof params.cursor !== 'string' || params.cursor.trim() === '') {
        throw new ValidationError('cursor must be a non-empty string');
      }
      query.cursor = params.cursor;
    }
    choice('sortOrder', ['desc', 'asc']);
    // Seconds only: a value past 1e11 is a millisecond timestamp, which the API rejects.
    const timeMessage = 'must be a Unix timestamp in seconds (milliseconds are rejected)';
    ordered(integer('start', 0, 1e11, timeMessage), integer('end', 0, 1e11, timeMessage), 'start', 'end');
    const slotMessage = 'must be a non-negative integer';
    ordered(
      integer('startSlot', 0, Number.MAX_SAFE_INTEGER, slotMessage),
      integer('endSlot', 0, Number.MAX_SAFE_INTEGER, slotMessage),
      'startSlot', 'endSlot'
    );
    choice('direction', ['in', 'out', 'all']);
    choice('type', ['sol', 'spl']);
    if (params.mint !== undefined) {
      this.validatePublicKey(params.mint, 'mint');
      query.mint = params.mint;
    }
    choice('status', ['success', 'failed', 'any']);
    choice('dex', ['exclude', 'include', 'only']);
    addresses('from');
    addresses('to');
    addresses('counterparty');
    addresses('excludeFrom');
    addresses('excludeTo');
    ordered(amount('minAmount'), amount('maxAmount'), 'minAmount', 'maxAmount');
    ordered(amount('minValue'), amount('maxValue'), 'minValue', 'maxValue');
    flag('historicPrices');
    flag('grouped');
    flag('excludeZero');
    return this.buildQueryString(query);
  }

  /**
   * Get the SOL and SPL transfers to and from a wallet, newest first.
   * Transactions with DEX activity (swaps, liquidity adds and removes, pool fee
   * claims) are left out unless `dex` is `include` or `only`.
   * Pass `pagination.next` back as `cursor` with the same filters until
   * `hasMore` is false; a filtered page can be empty while more remain.
   * @param address Wallet address
   * @param params Filters and pagination
   * @returns Transfers, plus `transactions` when `grouped` is true
   */
  async getAccountTransfers(
    address: string,
    params: AccountTransfersParams & { grouped: true }
  ): Promise<GroupedAccountTransfersResponse>;
  async getAccountTransfers(
    address: string,
    params?: AccountTransfersParams & { grouped?: false }
  ): Promise<AccountTransfersResponse>;
  async getAccountTransfers(
    address: string,
    params?: AccountTransfersParams
  ): Promise<AccountTransfersResponse | GroupedAccountTransfersResponse>;
  async getAccountTransfers(
    address: string,
    params: AccountTransfersParams = {}
  ): Promise<AccountTransfersResponse | GroupedAccountTransfersResponse> {
    this.validatePublicKey(address, 'address');
    const query = this.buildTransfersQuery(params);
    return this.request<AccountTransfersResponse | GroupedAccountTransfersResponse>(
      `/account/${address}/transfers${query}`
    );
  }

  /**
   * Page through a wallet's transfers with the same filters, one page per
   * iteration, until the last page. Pages can be empty while more remain.
   * Starts from `params.cursor` when given.
   * @param address Wallet address
   * @param params Filters; `cursor` is managed for you after the first page
   */
  iterateAccountTransfers(
    address: string,
    params: AccountTransfersParams & { grouped: true }
  ): AsyncGenerator<GroupedAccountTransfersResponse, void, undefined>;
  iterateAccountTransfers(
    address: string,
    params?: AccountTransfersParams & { grouped?: false }
  ): AsyncGenerator<AccountTransfersResponse, void, undefined>;
  iterateAccountTransfers(
    address: string,
    params?: AccountTransfersParams
  ): AsyncGenerator<AccountTransfersResponse | GroupedAccountTransfersResponse, void, undefined>;
  async *iterateAccountTransfers(
    address: string,
    params: AccountTransfersParams = {}
  ): AsyncGenerator<AccountTransfersResponse | GroupedAccountTransfersResponse, void, undefined> {
    let cursor = params.cursor;
    const seen = new Set<string>(cursor ? [cursor] : []);
    while (true) {
      const page = await this.getAccountTransfers(address, { ...params, cursor });
      yield page;
      const next = page.pagination?.next;
      if (!page.pagination?.hasMore || !next) return;
      if (seen.has(next)) {
        throw new DataApiError('Transfer pagination returned a cursor it already returned');
      }
      seen.add(next);
      cursor = next;
    }
  }

  // ======== CHART DATA ENDPOINTS ========

  /**
  * Get OHLCV data for a token. Hour and longer candles are cut at UTC midnight, or at the
  * midnight of `timezone` when set; candle times are UTC either way.
  * @param params Chart parameters as an object or individual parameters
  * @returns OHLCV chart data
  */
  async getChartData(params: ChartDataParams): Promise<ChartResponse>;
  async getChartData(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number,
    marketCap?: boolean,
    removeOutliers?: boolean,
    dynamicPools?: boolean,
    timezone?: string | 'current',
    fastCache?: boolean,
    currency?: 'usd' | 'eur' | 'sol'
  ): Promise<ChartResponse>;
  async getChartData(
    tokenAddressOrParams: string | ChartDataParams,
    type?: string,
    timeFrom?: number,
    timeTo?: number,
    marketCap?: boolean,
    removeOutliers?: boolean,
    dynamicPools?: boolean,
    timezone?: string | 'current',
    fastCache?: boolean,
    currency?: 'usd' | 'eur' | 'sol'
  ): Promise<ChartResponse> {
    // Handle object parameter
    let tokenAddress: string;
    if (typeof tokenAddressOrParams === 'object') {
      const params = tokenAddressOrParams;
      tokenAddress = params.tokenAddress;
      type = params.type ?? type;
      timeFrom = params.timeFrom ?? timeFrom;
      timeTo = params.timeTo ?? timeTo;
      marketCap = params.marketCap ?? marketCap;
      removeOutliers = params.removeOutliers ?? removeOutliers;
      dynamicPools = params.dynamicPools ?? dynamicPools;
      timezone = params.timezone ?? timezone;
      fastCache = params.fastCache ?? fastCache;
      currency = params.currency ?? currency;
    } else {
      tokenAddress = tokenAddressOrParams;
    }

    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());
    if (marketCap) params.append('marketCap', 'true');
    if (removeOutliers === false) params.append('removeOutliers', 'false');
    if (dynamicPools === false) params.append('dynamicPools', 'false');
    if (timezone) {
      if (timezone === 'current') {
        // Get the current IANA timezone
        const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        params.append('timezone', currentTimezone);
      } else {
        params.append('timezone', timezone);
      }
    }
    if (fastCache) params.append('fastCache', 'true');
    if (currency && currency !== 'usd') params.append('currency', currency);

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<ChartResponse>(`/chart/${tokenAddress}${query}`);
  }

  /**
   * Get OHLCV data for a specific token and pool. Candles are cut as in `getChartData`.
   * @param params Chart parameters as an object or individual parameters
   * @returns OHLCV chart data for a specific pool
   */
  async getPoolChartData(params: ChartDataParams): Promise<ChartResponse>;
  async getPoolChartData(
    tokenAddress: string,
    poolAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number,
    marketCap?: boolean,
    removeOutliers?: boolean,
    timezone?: string | 'current',
    fastCache?: boolean,
    currency?: 'usd' | 'eur' | 'sol'
  ): Promise<ChartResponse>;
  async getPoolChartData(
    tokenAddressOrParams: string | ChartDataParams,
    poolAddress?: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number,
    marketCap?: boolean,
    removeOutliers?: boolean,
    timezone?: string | 'current',
    fastCache?: boolean,
    currency?: 'usd' | 'eur' | 'sol'
  ): Promise<ChartResponse> {
    // Handle object parameter
    let tokenAddress: string;
    let actualPoolAddress: string;

    if (typeof tokenAddressOrParams === 'object') {
      const params = tokenAddressOrParams;
      tokenAddress = params.tokenAddress;
      actualPoolAddress = params.poolAddress!;
      type = params.type ?? type;
      timeFrom = params.timeFrom ?? timeFrom;
      timeTo = params.timeTo ?? timeTo;
      marketCap = params.marketCap ?? marketCap;
      removeOutliers = params.removeOutliers ?? removeOutliers;
      timezone = params.timezone ?? timezone;
      fastCache = params.fastCache ?? fastCache;
      currency = params.currency ?? currency;
    } else {
      tokenAddress = tokenAddressOrParams;
      actualPoolAddress = poolAddress!;
    }

    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(actualPoolAddress, 'poolAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());
    if (marketCap) params.append('marketCap', 'true');
    if (removeOutliers === false) params.append('removeOutliers', 'false');
    if (timezone) {
      if (timezone === 'current') {
        // Get the current IANA timezone
        const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        params.append('timezone', currentTimezone);
      } else {
        params.append('timezone', timezone);
      }
    }
    if (fastCache) params.append('fastCache', 'true');
    if (currency && currency !== 'usd') params.append('currency', currency);

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<ChartResponse>(`/chart/${tokenAddress}/${actualPoolAddress}${query}`);
  }

  /**
   * Get holder count chart data
   * @param tokenAddress Token address
   * @param type Time interval (e.g., "1s", "1m", "1h", "1d")
   * @param timeFrom Start time (Unix timestamp in seconds)
   * @param timeTo End time (Unix timestamp in seconds)
   * @returns Holder count chart data
   */
  async getHoldersChart(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number
  ): Promise<HoldersChartResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<HoldersChartResponse>(`/holders/chart/${tokenAddress}${query}`);
  }

  /**
   * Get snipers percentage chart data
   * @param tokenAddress Token address
   * @param type Time interval (e.g., "1s", "1m", "1h", "1d")
   * @param timeFrom Start time (Unix timestamp in seconds)
   * @param timeTo End time (Unix timestamp in seconds)
   * @returns Snipers percentage chart data
   */
  async getSnipersChart(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number
  ): Promise<SnipersChartResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<SnipersChartResponse>(`/snipers/chart/${tokenAddress}${query}`);
  }

  /**
   * Get insiders percentage chart data
   * @param tokenAddress Token address
   * @param type Time interval (e.g., "1s", "1m", "1h", "1d")
   * @param timeFrom Start time (Unix timestamp in seconds)
   * @param timeTo End time (Unix timestamp in seconds)
   * @returns Insiders percentage chart data
   */
  async getInsidersChart(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number
  ): Promise<InsidersChartResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<InsidersChartResponse>(`/insiders/chart/${tokenAddress}${query}`);
  }

  /**
   * Get bundlers percentage chart data
   * @param tokenAddress Token address
   * @param type Time interval (e.g., "1s", "1m", "1h", "1d")
   * @param timeFrom Start time (Unix timestamp in seconds)
   * @param timeTo End time (Unix timestamp in seconds)
   * @returns Bundlers percentage chart data
   */
  async getBundlersChart(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number
  ): Promise<BundlersChartResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<BundlersChartResponse>(`/bundlers/chart/${tokenAddress}${query}`);
  }

  /**
   * Get the percentage of the supply fresh wallets held over time, up to the 1000 most
   * recent points. History starts on December 11, 2026; a token without any throws a
   * `DataApiError` with status 404.
   * @param tokenAddress Token address
   * @param type Time interval (e.g., "1s", "1m", "1h", "1d")
   * @param timeFrom Start time (Unix timestamp in seconds)
   * @param timeTo End time (Unix timestamp in seconds)
   */
  async getFreshWalletsChart(
    tokenAddress: string,
    type?: string,
    timeFrom?: number,
    timeTo?: number
  ): Promise<FreshChartResponse> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (timeFrom) params.append('time_from', timeFrom.toString());
    if (timeTo) params.append('time_to', timeTo.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<FreshChartResponse>(`/fresh/chart/${tokenAddress}${query}`);
  }

  // ======== PNL DATA ENDPOINTS ========

  /**
   * Get PnL data for all positions of a wallet
   * @param wallet Wallet address
   * @param showHistoricPnL Add PnL data for 1d, 7d and 30d intervals (BETA)
   * @param holdingCheck Additional check for current holding value
   * @param hideDetails Return only summary without data for each token
   * @returns Wallet PnL data
   */
  async getWalletPnL(
    wallet: string,
    showHistoricPnL?: boolean,
    holdingCheck?: boolean,
    hideDetails?: boolean
  ): Promise<PnLResponse> {
    this.validatePublicKey(wallet, 'wallet');

    const params = new URLSearchParams();
    if (showHistoricPnL) params.append('showHistoricPnL', 'true');
    if (holdingCheck) params.append('holdingCheck', 'true');
    if (hideDetails) params.append('hideDetails', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<PnLResponse>(`/pnl/${wallet}${query}`);
  }

  /**
   * Get the first 100 buyers of a token with PnL data
   * @param tokenAddress Token address
   * @returns First buyers data with PnL
   */
  async getFirstBuyers(tokenAddress: string): Promise<FirstBuyerData[]> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<FirstBuyerData[]>(`/first-buyers/${tokenAddress}`);
  }

  /**
 * Get PnL data for a specific token in a wallet
 * @param wallet Wallet address
 * @param tokenAddress Token address
 * @param holdingCheck Additional check for current holding value in wallet
 * @returns Token-specific PnL data
 */
  async getTokenPnL(wallet: string, tokenAddress: string, holdingCheck?: boolean): Promise<TokenPnLResponse> {
    this.validatePublicKey(wallet, 'wallet');
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    const params = new URLSearchParams();
    if (holdingCheck) params.append('holdingCheck', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<TokenPnLResponse>(`/pnl/${wallet}/${tokenAddress}${query}`);
  }

  // ======== TOP TRADERS ENDPOINTS ========

  /**
   * Get the most profitable traders across all tokens
   * @param page Page number (optional)
   * @param expandPnL Include detailed PnL data for each token
   * @param sortBy Sort results by metric ("total" or "winPercentage")
   * @returns Top traders data
   */
  async getTopTraders(
    page?: number,
    expandPnL?: boolean,
    sortBy?: 'total' | 'winPercentage'
  ): Promise<TopTradersResponse> {
    const params = new URLSearchParams();
    if (expandPnL) params.append('expandPnl', 'true');
    if (sortBy) params.append('sortBy', sortBy);

    const query = params.toString() ? `?${params.toString()}` : '';
    const endpoint = page ? `/top-traders/all/${page}${query}` : `/top-traders/all${query}`;

    return this.request<TopTradersResponse>(endpoint);
  }

  /**
   * Get top 100 traders by PnL for a token
   * @param tokenAddress Token address
   * @returns Top traders for a specific token
   */
  async getTokenTopTraders(tokenAddress: string): Promise<FirstBuyerData[]> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<FirstBuyerData[]>(`/top-traders/${tokenAddress}`);
  }

  // ======== ADDITIONAL ENDPOINTS ========

  /**
   * Get detailed stats for a token over various time intervals
   * @param tokenAddress Token address
   * @returns Detailed token stats
   */
  async getTokenStats(tokenAddress: string): Promise<TokenStats> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    return this.request<TokenStats>(`/stats/${tokenAddress}`);
  }

  /**
   * Get detailed stats for a specific token and pool
   * @param tokenAddress Token address
   * @param poolAddress Pool address
   * @returns Detailed token-pool stats
   */
  async getPoolStats(tokenAddress: string, poolAddress: string): Promise<TokenStats> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');
    return this.request<TokenStats>(`/stats/${tokenAddress}/${poolAddress}`);
  }

  /**
 * Get current subscription information including credits, plan, and billing details
 * @returns Subscription information
 */
  async getSubscription(): Promise<SubscriptionResponse> {
    return this.request<SubscriptionResponse>('/subscription');
  }

  /**
 * Get remaining API credits for the current API key
 * @returns Credits information
 */
  async getCredits(): Promise<CreditsResponse> {
    return this.request<CreditsResponse>('/credits');
  }

  /**
   * Get events data for a token (all pools)
   * NOTE: For non-live statistics, use getTokenStats() instead which is more efficient
   * @param tokenAddress The token's mint address
   * @returns Decoded events array
   */
  async getEvents(tokenAddress: string): Promise<ProcessedEvent[]> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');

    // Make a custom request for binary data
    const response = await fetch(`${this.baseUrl}/events/${tokenAddress}`, {
      headers: {
        'x-api-key': this.apiKey,
        'Accept': 'application/octet-stream'
      }
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new RateLimitError('Rate limit exceeded', parseRetryAfter(response.headers.get('Retry-After')));
      }
      if (response.status === 503) {
        throw new ServiceUnavailableError(
          `API request failed: ${response.status} ${response.statusText}`,
          parseRetryAfter(response.headers.get('Retry-After'))
        );
      }
      throw new DataApiError(
        `API request failed: ${response.status} ${response.statusText}`,
        response.status
      );
    }

    const binaryData = await response.arrayBuffer();
    const events = decodeBinaryEvents(binaryData);

    return events;
  }

  /**
   * Get events data for a specific token and pool
   * NOTE: For non-live statistics, use getPoolStats() instead which is more efficient
   * @param tokenAddress The token's mint address
   * @param poolAddress The pool's address
   * @returns Decoded events array
   */
  async getPoolEvents(tokenAddress: string, poolAddress: string): Promise<ProcessedEvent[]> {
    this.validatePublicKey(tokenAddress, 'tokenAddress');
    this.validatePublicKey(poolAddress, 'poolAddress');

    // Make a custom request for binary data
    const response = await fetch(`${this.baseUrl}/events/${tokenAddress}/${poolAddress}`, {
      headers: {
        'x-api-key': this.apiKey,
        'Accept': 'application/octet-stream'
      }
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new RateLimitError('Rate limit exceeded', parseRetryAfter(response.headers.get('Retry-After')));
      }
      if (response.status === 503) {
        throw new ServiceUnavailableError(
          `API request failed: ${response.status} ${response.statusText}`,
          parseRetryAfter(response.headers.get('Retry-After'))
        );
      }
      throw new DataApiError(
        `API request failed: ${response.status} ${response.statusText}`,
        response.status
      );
    }

    const binaryData = await response.arrayBuffer();
    const events = decodeBinaryEvents(binaryData);

    return events;
  }

  // ======== PNL V2 ENDPOINTS ========

  // -- Leaderboard --

  async getPnlV2KOLLeaderboard(params?: PnlV2KOLLeaderboardParams): Promise<PnlV2KOLLeaderboardResponse> {
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2KOLLeaderboardResponse>(`/v2/pnl/leaderboard/kols${qs}`);
  }

  async getPnlV2KOLPeriodLeaderboard(params?: PnlV2KOLPeriodParams): Promise<PnlV2KOLPeriodResponse> {
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2KOLPeriodResponse>(`/v2/pnl/leaderboard/kols/period${qs}`);
  }

  async getPnlV2KOLCalendar(params?: PnlV2KOLCalendarParams): Promise<PnlV2KOLCalendarResponse> {
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2KOLCalendarResponse>(`/v2/pnl/leaderboard/kols/calendar${qs}`);
  }

  async getPnlV2KOLByDate(params?: PnlV2KOLByDateParams): Promise<PnlV2KOLByDateResponse> {
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2KOLByDateResponse>(`/v2/pnl/leaderboard/kols/date${qs}`);
  }

  // -- Top Traders --

  async getPnlV2TopTraders(params?: PnlV2TopTradersParams): Promise<PnlV2TopTradersResponse> {
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2TopTradersResponse>(`/v2/pnl/leaderboard/top${qs}`);
  }

  // -- Token --

  async getPnlV2TokenTraders(token: string, params?: PnlV2TokenTradersParams): Promise<PnlV2TokenTradersResponse> {
    this.validatePublicKey(token, 'token');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2TokenTradersResponse>(`/v2/pnl/tokens/${token}/traders${qs}`);
  }

  async getPnlV2TokenFirstBuyers(token: string, params?: PnlV2TokenFirstBuyersParams): Promise<PnlV2TokenTradersResponse> {
    this.validatePublicKey(token, 'token');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2TokenTradersResponse>(`/v2/pnl/tokens/${token}/first-buyers${qs}`);
  }

  // -- Wallet --

  async getPnlV2WalletOverview(wallet: string, params?: PnlV2WalletOverviewParams): Promise<PnlV2WalletOverviewResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletOverviewResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}${qs}`);
  }

  async getPnlV2WalletHistory(wallet: string, params?: PnlV2WalletHistoryParams): Promise<PnlV2WalletHistoryResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletHistoryResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/history${qs}`);
  }

  async getPnlV2WalletPerformance(wallet: string, params?: PnlV2WalletPerformanceParams): Promise<PnlV2WalletPerformanceResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletPerformanceResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/performance${qs}`);
  }

  async getPnlV2WalletTokenPosition(wallet: string, token: string, params?: PnlV2WalletTokenPositionParams): Promise<PnlV2WalletTokenPositionResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    this.validatePublicKey(token, 'token');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletTokenPositionResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/tokens/${token}${qs}`);
  }

  async getPnlV2WalletHighlights(wallet: string): Promise<PnlV2WalletHighlightsResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    return this.request<PnlV2WalletHighlightsResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/highlights`);
  }

  async getPnlV2WalletRisk(wallet: string): Promise<PnlV2WalletRiskResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    return this.request<PnlV2WalletRiskResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/risk`);
  }

  async getPnlV2WalletPositions(wallet: string, params?: PnlV2WalletPositionsParams): Promise<PnlV2WalletPositionsResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletPositionsResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/positions${qs}`);
  }

  async getPnlV2WalletChart(wallet: string, params?: PnlV2WalletChartParams): Promise<PnlV2WalletChartResponse | PnlV2WalletQueued> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2WalletChartResponse | PnlV2WalletQueued>(`/v2/pnl/wallets/${wallet}/chart${qs}`);
  }

  // -- Batch --

  /**
   * Batch fetch lifetime PnL summaries for up to 100 wallets in one request.
   * Duplicates are deduped server-side; if more than 100 unique wallets are sent,
   * the server truncates and returns `truncated: true` in the response.
   */
  async batchPnlV2WalletSummaries(wallets: string[]): Promise<PnlV2BatchWalletSummariesResponse> {
    if (wallets.length === 0) {
      throw new ValidationError('At least one wallet is required');
    }
    if (wallets.length > 100) {
      throw new ValidationError('Maximum 100 wallets per batch request');
    }
    return this.request<PnlV2BatchWalletSummariesResponse>('/v2/pnl/wallets/batch', {
      method: 'POST',
      body: JSON.stringify({ wallets }),
    });
  }

  async batchPnlV2WalletTokenPositions(wallet: string, tokens: string[], params?: PnlV2BatchParams): Promise<PnlV2BatchWalletPositionsResponse> {
    this.validatePublicKey(wallet, 'wallet');
    if (tokens.length > 100) {
      throw new ValidationError('Maximum 100 tokens per batch request');
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2BatchWalletPositionsResponse>(`/v2/pnl/wallets/${wallet}/positions/batch${qs}`, {
      method: 'POST',
      body: JSON.stringify({ tokens }),
    });
  }

  async batchPnlV2TokenWalletPositions(token: string, wallets: string[], params?: PnlV2BatchParams): Promise<PnlV2BatchTokenPositionsResponse> {
    this.validatePublicKey(token, 'token');
    if (wallets.length > 200) {
      throw new ValidationError('Maximum 200 wallets per batch request');
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2BatchTokenPositionsResponse>(`/v2/pnl/tokens/${token}/positions/batch${qs}`, {
      method: 'POST',
      body: JSON.stringify({ wallets }),
    });
  }

  async batchPnlV2PositionPairs(pairs: Array<{ wallet: string; token: string }>, params?: PnlV2BatchParams): Promise<PnlV2BatchPositionPairsResponse> {
    if (pairs.length > 200) {
      throw new ValidationError('Maximum 200 pairs per batch request');
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<PnlV2BatchPositionPairsResponse>(`/v2/pnl/positions/batch${qs}`, {
      method: 'POST',
      body: JSON.stringify({ pairs }),
    });
  }

  // ==========================================================================
  // Jupiter DCA (Recurring Orders)
  // ==========================================================================

  /** List supported DCA programs (currently `jupiter`). */
  async getDcaPrograms(): Promise<DcaProgramsResponse> {
    return this.request<DcaProgramsResponse>('/dca/programs');
  }

  /**
   * Get a wallet's DCA orders with status counts and pagination.
   * @param wallet Wallet pubkey
   * @param params Optional `program`, `limit`, `cursor`, `sort`, `status`
   */
  async getDcaWallet(wallet: string, params?: DcaListParams): Promise<DcaWalletResponse> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaWalletResponse>(`/dca/wallet/${wallet}${qs}`);
  }

  /** Paginated DCA orders for a wallet (no status summary). */
  async getDcaWalletOrders(wallet: string, params?: DcaListParams): Promise<DcaOrdersListResponse> {
    this.validatePublicKey(wallet, 'wallet');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaOrdersListResponse>(`/dca/wallet/${wallet}/orders${qs}`);
  }

  /** Fetch a single DCA order by its account pubkey. */
  async getDcaOrder(address: string, params?: DcaProgramParams): Promise<DcaOrder> {
    this.validatePublicKey(address, 'address');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaOrder>(`/dca/order/${address}${qs}`);
  }

  /** Aggregate buyer/seller flow on a token across DCA orders. */
  async getDcaTokenFlow(mint: string, params?: DcaListParams): Promise<DcaTokenFlowResponse> {
    this.validatePublicKey(mint, 'mint');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaTokenFlowResponse>(`/dca/token/${mint}${qs}`);
  }

  /** DCA orders buying this token (token is the output mint). */
  async getDcaTokenBuyers(mint: string, params?: DcaListParams): Promise<DcaTokenOrdersResponse> {
    this.validatePublicKey(mint, 'mint');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaTokenOrdersResponse>(`/dca/token/${mint}/buyers${qs}`);
  }

  /** DCA orders selling this token (token is the input mint). */
  async getDcaTokenSellers(mint: string, params?: DcaListParams): Promise<DcaTokenOrdersResponse> {
    this.validatePublicKey(mint, 'mint');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaTokenOrdersResponse>(`/dca/token/${mint}/sellers${qs}`);
  }

  /** Top wallets by DCA activity on a token. */
  async getDcaTokenUsers(
    mint: string,
    params?: { program?: string; limit?: number },
  ): Promise<DcaTokenUsersResponse> {
    this.validatePublicKey(mint, 'mint');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaTokenUsersResponse>(`/dca/token/${mint}/users${qs}`);
  }

  /** DCA orders for a specific input → output trading pair. */
  async getDcaPair(
    inputMint: string,
    outputMint: string,
    params?: DcaListParams,
  ): Promise<DcaPairResponse> {
    this.validatePublicKey(inputMint, 'inputMint');
    this.validatePublicKey(outputMint, 'outputMint');
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<DcaPairResponse>(`/dca/pair/${inputMint}/${outputMint}${qs}`);
  }

  // ==========================================================================
  // Lighthouse (memecoin market activity)
  // ==========================================================================

  /**
   * Live activity overview across Solana launchpads and DEXs.
   * Returns buys, sells, traders, volume, new token launches, and migrations
   * over `5m`, `1h`, `6h`, and `24h` windows with period-over-period change.
   * @returns Array of market rows (DEX, launchpad, and aggregate)
   */
  async getLighthouse(): Promise<LighthouseResponse> {
    return this.request<LighthouseResponse>('/lighthouse');
  }

  // ==========================================================================
  // Whale & KOL Trades
  // ==========================================================================

  /**
   * Latest high-volume (whale) spot trades.
   * @param params Optional `minVolume` (1000|2500|5000|10000), `cursor`, `limit`, `showMeta`, `hideArb`
   */
  async getWhaleTrades(params?: WhaleTradesParams): Promise<WhaleKolTradesResponse> {
    if (params?.limit !== undefined) {
      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 500) {
        throw new ValidationError('limit must be an integer between 1 and 500');
      }
    }
    if (params?.minVolume !== undefined) {
      const allowed: WhaleMinVolume[] = [1000, 2500, 5000, 10000];
      if (!allowed.includes(params.minVolume)) {
        throw new ValidationError(`minVolume must be one of: ${allowed.join(', ')}`);
      }
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<WhaleKolTradesResponse>(`/trades/whales${qs}`);
  }

  /**
   * Latest trades from the tracked KOL wallet roster.
   * @param params Optional `minVolume` (0|1000|2500|5000|10000; default 0), `cursor`, `limit`, `showMeta`
   */
  async getKolTrades(params?: KolTradesParams): Promise<WhaleKolTradesResponse> {
    if (params?.limit !== undefined) {
      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 500) {
        throw new ValidationError('limit must be an integer between 1 and 500');
      }
    }
    if (params?.minVolume !== undefined) {
      const allowed = [0, 1000, 2500, 5000, 10000];
      if (!allowed.includes(params.minVolume)) {
        throw new ValidationError(`minVolume must be one of: ${allowed.join(', ')}`);
      }
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<WhaleKolTradesResponse>(`/trades/kols${qs}`);
  }

  /**
   * KOL trades for a specific token mint.
   * @param tokenMint Token mint address
   * @param params Optional filters including `hideArb` to keep rows matching the path token
   */
  async getKolTradesByToken(
    tokenMint: string,
    params?: KolTokenTradesParams,
  ): Promise<WhaleKolTradesResponse> {
    this.validatePublicKey(tokenMint, 'tokenMint');
    if (params?.limit !== undefined) {
      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 500) {
        throw new ValidationError('limit must be an integer between 1 and 500');
      }
    }
    if (params?.minVolume !== undefined) {
      const allowed = [0, 1000, 2500, 5000, 10000];
      if (!allowed.includes(params.minVolume)) {
        throw new ValidationError(`minVolume must be one of: ${allowed.join(', ')}`);
      }
    }
    const qs = params ? this.buildQueryString(params) : '';
    return this.request<WhaleKolTradesResponse>(`/trades/kols/${tokenMint}${qs}`);
  }
}
