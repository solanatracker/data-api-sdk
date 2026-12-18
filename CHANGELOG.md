# Changelog

## Unreleased

### Added

- `subscribe.risk()` for the `risk:{token}` room: a token's whole `risk`, the same object as `getTokenInfo()` returns, sent each time it changes (`TokenRiskWithFresh`). Risk wallets get the `address` alias and a missing `bundlers` becomes an empty category, as in REST responses. An invalid address throws before the room is joined.
- `risk.creator` (`RiskCreator`), `risk.token2022` (`RiskToken2022`), the creator's sells on `risk.dev` (`RiskDevHolding`: `soldPercentage`, `soldEarlyPercentage`, `soldUsd`, `firstSellTime`) and `buyTime` on `risk.snipers.wallets` (`SniperRiskCategory`) on `TokenRiskWithFresh`, for REST responses and the room. `TokenRisk`, `RiskCategory` and `DevHolding` keep their keys.
- Token risk example.

## 0.9.0

### Added

- Insiders: `getTokenInsiders()` for `/tokens/{token}/insiders`, every wallet linked to the creator by funding, transfers or fee payments, with `link` (`InsiderLink`) and `via`. `linked` is `false` for lists from before December 11, 2026.
- Fresh wallets: `getTokenFreshWallets()` for `/tokens/{token}/fresh`, wallets that first got the token within 24 hours of their first funding, and `getFreshWalletsChart()` for `/fresh/chart/{token}`.
- `getWalletRoles(wallet, { role, limit })` for `/wallet/{owner}/roles`: the tokens where a wallet is a fresh wallet or an insider. `role` and `limit` are checked before the request is sent.
- `risk.fresh` (`FreshCategory`) on `TokenRiskWithFresh`, now the type of every returned `risk`, and `link`/`via` on `risk.insiders.wallets` (`InsiderRiskCategory`). `TokenRisk` keeps its keys.
- Search filters `minFresh`/`maxFresh`, `minFreshPercentage`/`maxFreshPercentage`, `minFreshBalance`/`maxFreshBalance`, `minInsiderCount`/`maxInsiderCount`, `minInsiderBalance`/`maxInsiderBalance`, `freshWallet` and `insiderWallet`, and `insiderCount`, `insiderBalance` and `fresh` on `SearchTokenRiskResult`, now the type of `searchTokens` results.
- `subscribe.freshWallets()` for the `fresh:{token}` room (`FreshWalletUpdate`).
- `subscribe.candles.token()`, `.tokenFinal()`, `.pool()` and `.poolFinal()` for the live and final OHLCV candle rooms (`CandleUpdate`, `CandleInterval`, `CANDLE_INTERVALS`). Unknown intervals and invalid addresses throw before the room is joined.
- `InsidersResponse`, `InsiderWallet`, `FreshWalletsResponse`, `FreshWallet`, `FreshChartResponse`, `WalletRolesResponse`, `WalletRolesParams` and `InsiderUpdate`. `SniperInsiderUpdate` is now exported.
- Fresh wallets and insiders example and candles example.

### Changed

- `subscribe.insiders()` returns `InsiderUpdate`: newly found insiders carry `link` and `via`. The room sends `amount` as a number for new insiders; the SDK delivers it as a string, as on balance changes.

## 0.8.0

### Added

- Wallet v2: `getWalletOverviewV2()`, `getWalletTokensV2()`, `getWalletPositionsV2()`, `getWalletChartV2()` and `getPortfolioPlatformsV2()` for `/v2/wallet/{wallet}`, its `/tokens`, `/positions` and `/chart`, and `/v2/portfolio/platforms`.
- `iterateWalletTokensV2()` and `iterateWalletPositionsV2()`, which follow cursors to the last page and retry a 503 up to 3 times after `retryAfter` seconds, like the trades v2 iterators.
- Options `limit`, `cursor`, `sortDirection`, `sort` and `minValue` on tokens, `platform` and `category` on positions, and `interval`, `timeFrom`/`timeTo` in seconds and `includesPositions` on the chart, checked before the request is sent (including the longest chart range per interval).
- `WalletV2Overview`, `WalletV2TokensResponse`, `WalletV2PositionsResponse`, `WalletV2ChartResponse`, `PortfolioPlatformsV2Response`, `WalletV2Token`, `WalletV2Position`, `WalletV2Asset`, `WalletV2Reward`, `WalletV2Market` and the parameter types.
- Wallet v2 example, tests built from the published examples, and live checks.
- Holder wallet age: `getTokenHolders(mint, 'age')` adds `age` to each holder, the wallet's first incoming transfer and its funder (`WalletV2Age`, null when unknown). `enrich` also takes a list, such as `['identity', 'age']`.
- `getTokenHoldersPaginated(mint, { limit, cursor, enrich })`: the same `identity`, `walletPnl` and `age` enrichment on every page of holders. An enriched page holds at most 1,000 holders; the response's `limit` is the size used.
- `identity.exchange.image`: the logo of a known exchange, wherever an identity is returned.
- `HolderEnrich`, `HolderEnrichModule`, `HolderEnrichment`, `TokenHoldersPaginatedParams`, `TokenHoldersPageResponse` and `IdentityExchange`.

### Fixed

- `getTopTraders(page, true)` sends `expandPnl`, the name the API reads. It sent `expandPnL`, which the API ignored.
- `getTokenHoldersPaginated()` documents the API's page size: 1,000 by default, 5,000 at most.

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
