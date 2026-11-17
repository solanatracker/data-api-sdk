# Changelog

## 0.7.0

### Added

- Trades v2: `getTokenTradesV2()`, `getPoolTradesV2()`, `getWalletTokenTradesV2()`, `getWalletPoolTradesV2()` and `getWalletTradesV2()` for the five `/v2` trade routes.
- An `iterate…V2()` twin for each, which follows cursors through empty pages and retries a 503 up to 3 times after `retryAfter` seconds (1 when not sent, at most 30). An `ASC` walk stops at the newest trades.
- Options `limit`, `cursor`, `sortDirection`, `timeFrom`/`timeTo` in seconds, `fields`, `enrich`, `arbitrage` on the token routes and `token` on the wallet route, checked before the request is sent. `{ fields: 'basic' }` returns the basic page type.
- `TradeV2`, `BasicTradeV2`, `TradeLegV2`, `TradeFeesV2`, `TradeComputeV2`, `TradeRouteV2`, `TradeTokenV2`, `TradePoolV2`, `WalletIdentityV2`, `ArbitrageV2`, `TradesV2Response`, `BasicTradesV2Response` and the parameter types. Raw amounts are strings.
- `subscribe.tradesV2.token()`, `.pool()`, `.poolWallet()`, `.wallet()`, `.whale()` and `.kol()` for the `v2:` Datastream rooms, typed as `TradesV2Live` (a full page without cursor fields).
- `ServiceUnavailableError` (a `DataApiError` with status 503 and `retryAfter`).
- Trades v2 example.

### Changed

- A listener's `unsubscribe()` now leaves the Datastream room when no other callback listens to it, so the server stops sending it and it is not joined again after a reconnect. A new listener, from `on()` or `stream.on(room)`, joins it again.
- A 503 from any `Client` method, `getEvents()` and `getPoolEvents()` included, is now a `ServiceUnavailableError`, with `name` `ServiceUnavailableError` and code `SERVICE_UNAVAILABLE`. It is still a `DataApiError` with status 503. `PredictionMarketsClient` is unchanged.

### Fixed

- `retryAfter` is undefined instead of `NaN` when `Retry-After` is not a number of seconds or an HTTP date, and an HTTP date is converted to seconds.
- Chart docs: hour and longer candles are cut at UTC midnight by default, `timezone` now moves where they start (candle times stay UTC), and `3d` is an interval.
- `getWalletTrades` documents that the API now sends `nextCursor` as an opaque string. The numeric type is kept for compatibility; pass the value back unchanged.

## 0.6.0

### Added

- `getAccountTransfers()` and `iterateAccountTransfers()` for `GET /account/{address}/transfers`: SOL and SPL transfers with every filter the API takes (time and slot ranges, direction, type, mint, status, DEX activity, address lists, amount and USD value ranges), historic prices, and grouping by transaction with in/out/net totals and swap detection. Filters are checked with the API's rules before the request is sent, and `{ grouped: true }` returns the grouped type. The iterator follows cursors through empty filtered pages and stops on a repeated cursor.
- `subscribe.transfers.wallet()`, `.token()` and `.tokenWallet()` for the `transfer:` Datastream rooms, with `{ enriched: true }` for token metadata, USD price, value, market cap and wallet identities. `token()` refuses SOL, which has no token room; `tokenWallet()` maps other SOL mint spellings to the wrapped SOL mint the rooms use.
- `TransferIdentity` (a `PnlV2Identity` with `platformProfiles`) on transfer parties and balance changes.
- `currency` (`usd`, `eur`, `sol`) and `marketCap` options on the four trade-history methods, with `price`, `marketCap` and the response `currency` in the types.
- Search filters `minTokenCreatedAt`/`maxTokenCreatedAt`, `minBundlerBalance`/`maxBundlerBalance`, `quoteToken`, and `minMigrationSeconds`/`maxMigrationSeconds`. `searchTokens()` results are typed as `SearchTokenResult`, which adds `migrationSeconds`; `SearchResult` keeps its keys.
- `quoteMint` and `quoteDepth` on Pump.fun pool details, and documentation of `5h` chart candles.
- Transfers example, tests built from the published examples and live messages, and package checks for the new methods.

## 0.5.0

### Added

- Four opt-in trade-history methods with swap, liquidity, and mixed event modes; identity enrichment; page limits; sorting; and exact numeric/string/null cursors.
- Five live liquidity scopes and enriched swap, wallet, whale, and KOL subscriptions. LP amounts remain exact strings, and distinct actions sharing a transaction signature are preserved.
- `PredictionMarketsClient.getMarketTradersByExchange()` with exchange-specific return types.
- Public overview parameter exports, liquidity examples, compatibility checks, package checks, and opt-in live tests.
- Separate `EnrichedTrade`, `EnrichedTokenTransaction`, and `EnrichedWalletTransaction` types so existing type property keys and `DatastreamRoom` members remain unchanged from 0.4.0.

### Fixed

- Subscriptions queued before a Datastream worker exists are forwarded after worker creation.
- The core JSON client uses the existing `node-fetch` dependency when native fetch is unavailable.
- Example type errors and credential configuration. Examples now read credentials from environment variables.
- Reorganized documentation around setup, workflows, and API examples.
