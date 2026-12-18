# Solana Tracker Data API SDK

JavaScript and TypeScript clients for Solana token data, prices, wallets, trades, liquidity, and real-time activity. Includes PnL analytics, Jupiter DCA data, and a separate read-only client for Kalshi and Polymarket.

[API documentation](https://docs.solanatracker.io/) · [Get an API key](https://www.solanatracker.io/account/data-api) · [Examples](./examples/) · [Report an issue](https://github.com/solanatracker/data-api-sdk/issues)

Version **1.0.0** adds live token risk: `subscribe.risk()` streams a token's whole risk each time it changes, with the creator, Token-2022 and creator sell fields typed. Version 0.9.0 added fresh wallets, insiders, wallet roles and live OHLCV candles. See the [release notes](./CHANGELOG.md).

## Contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [Wallet v2](#wallet-v2)
- [Trades v2](#trades-v2)
- [Fresh wallets and insiders](#fresh-wallets-and-insiders)
- [Trades and liquidity](#trades-and-liquidity)
- [Transfers](#transfers)
- [Real-time streams](#real-time-streams)
- [API and examples](#api-and-examples)
- [Prediction markets](#prediction-markets)
- [Errors](#errors)
- [Compatibility](#compatibility)
- [Development](#development)

## Installation

```sh
npm install @solana-tracker/data-api
```

The package includes TypeScript declarations, ES modules, and CommonJS exports. Use a supported Node.js LTS release. If you omit optional dependencies and your runtime has no native `WebSocket`, install `ws` to use Datastream.

```js
// CommonJS
const { Client, Datastream } = require('@solana-tracker/data-api');
```

Create an API key in your [dashboard](https://www.solanatracker.io/account/data-api). For streaming, use the full WebSocket URL provided there. Endpoint and Datastream access depend on your subscription; check the dashboard for current plans and limits.

Keep `SOLANA_TRACKER_API_KEY` and `SOLANA_TRACKER_WS_URL` in your server's environment or secret manager. The WebSocket URL contains a credential. Never commit either value or include it in browser bundles, screenshots, or logs. [`.env.example`](./.env.example) lists the variables; the SDK does not load environment files automatically.

## Quick start

This Node.js example reads a token and its current price:

```typescript
import { Client } from '@solana-tracker/data-api';

const apiKey = process.env.SOLANA_TRACKER_API_KEY;
if (!apiKey) throw new Error('Set SOLANA_TRACKER_API_KEY');

const client = new Client({ apiKey });
const mint = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';

async function main() {
  const [token, price] = await Promise.all([
    client.getTokenInfo(mint),
    client.getPrice(mint),
  ]);

  console.log(token.token.name, price.price);
}

main().catch(() => {
  console.error('Unable to load token data');
  process.exitCode = 1;
});
```

`Client` defaults to `https://data.solanatracker.io`. Set `baseUrl` in the constructor when using another authorized Data API host. The client sends the API key to that host in the `x-api-key` header.

The following REST snippets reuse `client` and `mint` from this setup inside an async function.

## Wallet v2

What a wallet holds and earns: its tokens and its DeFi positions (lending, liquidity, staking, leverage, orders, rewards), valued in USD and SOL, with yield, claimable rewards and net worth history.

```typescript
const overview = await client.getWalletOverviewV2(wallet);
console.log(overview.netWorth.usd, overview.netWorth.change24h.percent, overview.yield.apy);
for (const row of overview.breakdown.platforms) console.log(row.name, row.usd, row.percent);

for await (const page of client.iterateWalletPositionsV2(wallet, { category: 'lending' })) {
  for (const position of page.positions) {
    console.log(position.name, position.usd, position.apy, position.healthPercent, position.claimableUsd);
  }
}
```

- `getWalletOverviewV2(wallet)`: net worth with the 24-hour change, the split by category and by platform, yield, claimable rewards, the 10 largest holdings, identity and when the wallet was first funded.
- `getWalletTokensV2(wallet, options)`: every token, one row per mint, with price, value, 24-hour change, market cap and the pool it is priced from. Options: `sort` (`value`, `amount` or `change24h`), `minValue` in USD, `limit`, `cursor`, `sortDirection`.
- `getWalletPositionsV2(wallet, options)`: DeFi positions with their assets, `apy`, `yearlyUsd`, `healthPercent`, `inRange` and claimable rewards. Options: `platform`, `category`, `limit`, `cursor`, `sortDirection`.
- `getWalletChartV2(wallet, options)`: net worth per day (`interval: '1d'`, up to 5 years) or hour (`'1h'`, up to 90 days), with the 24-hour and 30-day change. `timeFrom`/`timeTo` are Unix seconds; `includesPositions: true` leaves out older points that count tokens only.
- `getPortfolioPlatformsV2()`: the supported platforms, with their services, logo, website and status.
- `iterateWalletTokensV2` and `iterateWalletPositionsV2` follow `nextCursor` and retry a `503` up to 3 times after `retryAfter`. A cursor continues only the sort, direction and filters it came from.

Percentages are plain numbers (`6.99` means 6.99%). If a platform can't be loaded at the moment, it is left out of the totals and the request still succeeds. Options are checked before the request is sent. See the [wallet v2 example](./examples/wallet-v2.ts).

## Trades v2

The `/v2` trade routes return every swap with its signature, exact position on chain (`slot`, `txIndex`, `swapIndex`), USD and SOL prices, market cap and trader. Full pages, the default, add both legs with exact raw amounts and the owner's balance change, fees and tips, compute and route, and list each token, pool and known wallet once in `tokens`, `pools` and `wallets`.

```typescript
const page = await client.getTokenTradesV2(mint, { limit: 100 });

for (const trade of page.trades) {
  console.log(trade.type, trade.amount, page.tokens[trade.token]?.symbol, trade.volumeUsd,
    page.wallets[trade.wallet]?.name ?? trade.wallet, trade.from?.walletChangeRaw);
}

// The last hour, oldest first. A page can be empty while more remain.
const timeFrom = Math.floor(Date.now() / 1000) - 3600;
for await (const next of client.iterateTokenTradesV2(mint, { fields: 'basic', sortDirection: 'ASC', timeFrom })) {
  console.log(next.trades.length, next.hasNextPage);
}
```

- `getTokenTradesV2(mint, options)`: across a token's pools. `getPoolTradesV2(mint, pool, options)`: one pool.
- `getWalletTokenTradesV2(mint, wallet, options)` and `getWalletPoolTradesV2(mint, pool, wallet, options)`: one wallet's trades of a token.
- `getWalletTradesV2(wallet, options)`: one wallet across every token; `token` narrows it to one mint.
- Each has an `iterate…` twin that follows `nextCursor` until `hasNextPage` is false and retries a `503` up to 3 times after `retryAfter`.
- An `ASC` walk stops at the newest trades. To pick up later trades, start again from the last `nextCursor` that was not null and skip trades you already have, as the last page can come back. `slot`, `txIndex`, `swapIndex` and `type` identify a trade.

Options: `limit` (1–500, default 100), `cursor`, `sortDirection` (`DESC` by default), `timeFrom`/`timeTo` (Unix seconds, sent as `time_from`/`time_to`; milliseconds are rejected), `fields` (`full` or `basic`), `enrich: 'identity'` (the `wallets` map on basic pages) and, on the four token routes, `arbitrage: true`. The SDK checks them and throws a `ValidationError` before sending an invalid request.

- `fields: 'basic'` leaves out `from`, `to`, `fees`, `compute`, `route` and `pools`, and returns the `BasicTradesV2Response` type.
- A wallet matches the trades it owns and the ones it paid the fee for: compare `owner` and `feePayer`. `wallet` is the trader.
- Raw amounts (`amountRaw`, `walletChangeRaw`, `platformFeeRaw`) are strings. Detail objects are `null` when a trade has none.
- `arbitrage: true` adds `arbitrage`, `arbitrageComplete`, `arbitrageFromSlot` and `arbitrageToSlot`: arbitrage through the token in the slots the page's trades span. Arbitrage is never in `trades` or volume.
- Cursors from the `/trades` routes do not work on the `/v2` routes.

### Live trades v2

With a `Datastream` (see [Real-time streams](#real-time-streams)):

```typescript
stream.subscribe.tradesV2.token(mint).on((update) => {
  for (const trade of update.trades) console.log(trade.type, trade.volumeUsd, update.tokens[trade.token]?.symbol);
});
```

`tradesV2.token(mint)`, `.pool(mint, pool)`, `.poolWallet(mint, pool, wallet)`, `.wallet(wallet)`, `.whale(minVolume?)` and `.kol(minVolume?)` join the `v2:` rooms. Each message is a full page of new trades, newest first, with its own `tokens`, `pools` and `wallets` maps and no cursor. The minimum is `1000`, `2500`, `5000` or `10000` USD: `1000` by default on `.whale()`, and on `.kol()` all KOL trades when left out. See the [trades v2 example](./examples/trades-v2.ts).

## Fresh wallets and insiders

A **fresh wallet** first got the token, by a buy or a transfer, within 24 hours of its first funding. An **insider** is a wallet linked to the token's creator by funding, transfers or fee payments; `link` says how and `via` through which wallet.

```typescript
const insiders = await client.getTokenInsiders(mint);
for (const wallet of insiders.wallets) console.log(wallet.wallet, wallet.percentage, wallet.link, wallet.via);

const fresh = await client.getTokenFreshWallets(mint);
console.log(fresh.total, fresh.initialPercentage, fresh.percentage);

// The tokens where a wallet is a fresh wallet or an insider, newest first
const roles = await client.getWalletRoles(wallet, { role: 'insider', limit: 100 });
```

- `getTokenInsiders(mint)`: every insider, the ones holding the most first. `linked` is `false` for a list from before December 11, 2026, whose wallets carry no `link` or `via`.
- `getTokenFreshWallets(mint)`: up to 500 fresh wallets, with what each got first and holds now, `createdAt` (first funding) and `buyTime` (first got the token), both in milliseconds. `total` and the initial totals count all of them.
- `getFreshWalletsChart(mint, type?, timeFrom?, timeTo?)`: the share fresh wallets held over time, from December 11, 2026 on.
- `getWalletRoles(wallet, { role, limit })`: `role` is `'fresh'`, `'insider'` or both (the default), `limit` 1 to 1000; anything else throws a `ValidationError` before the request.
- Token responses carry `risk.fresh` and `link`/`via` on `risk.insiders.wallets`; both list at most 30 wallets.
- `searchTokens` takes `minFresh`, `minFreshPercentage`, `minFreshBalance`, `minInsiderCount` and `minInsiderBalance` with their `max` pairs, and `freshWallet` or `insiderWallet` to search only a wallet's tokens. Results carry `insiderCount`, `insiderBalance` and `fresh`.

Live: `stream.subscribe.insiders(mint)` sends newly found insiders with `link` and `via`, then their balance changes; `stream.subscribe.freshWallets(mint)` sends fresh wallet balance changes with `totalFreshPercentage`. See the [fresh wallets and insiders example](./examples/fresh-insiders.ts).

## Trades and liquidity

Use the history methods to retrieve swaps, liquidity additions and removals, or both in one ordered feed:

```typescript
const filters = {
  events: 'all',
  enrich: 'identity',
  limit: 100,
  sortDirection: 'DESC',
} as const;

const page = await client.getTokenTradeHistory(mint, filters);

for (const event of page.trades) {
  switch (event.type) {
    case 'buy':
    case 'sell':
      console.log(event.type, event.amount, event.priceUsd);
      break;
    case 'add_liquidity':
    case 'remove_liquidity':
      console.log(event.type, event.pool, event.tokens);
      break;
  }
}

if (page.hasNextPage && page.nextCursor != null) {
  const nextPage = await client.getTokenTradeHistory(mint, {
    ...filters,
    cursor: page.nextCursor,
  });
  console.log(nextPage.trades.length);
}
```

### Scope and filters

All four methods accept the same options:

- `getTokenTradeHistory(mint, options)` — activity across a token's pools.
- `getPoolTradeHistory(mint, pool, options)` — activity in one pool.
- `getUserTokenTradeHistory(mint, wallet, options)` — one wallet's token activity.
- `getUserPoolTradeHistory(mint, pool, wallet, options)` — one wallet in one pool.

Set `events` to `'trades'` (the default), `'liquidity'`, or `'all'`. The result always uses a `trades` array, with TypeScript inferring the row type from the selected mode. `limit` accepts 1–500 rows and defaults to 250; `sortDirection` accepts `'ASC'` or `'DESC'` and defaults to descending.

`currency` (`'usd'`, `'eur'` or `'sol'`) adds a `price` to each swap at the time of the trade, and `marketCap: true` adds `marketCap` (that price times the token's current supply). The response then carries `currency`. Swaps against SOL are priced from their own amounts; a `price` is `null` when no rate was found. Liquidity rows get neither field.

`enrich: 'identity'` adds current wallet labels, such as KOL profiles, developer labels, pool identities, platforms, and SNS names. Unknown identities are `null`. The aliases `'all'`, `'*'`, `'pool'`, and `'developer'` also enable identity enrichment. `showMeta` adds swap metadata; `hideArb` filters swap legs while retaining LP activity. These options apply to the four history methods, not wallet-wide or whale/KOL REST feeds.

### Cursors and exact amounts

Mixed and liquidity feeds use opaque string cursors; swaps use numeric cursors. Pass `nextCursor` back unchanged and keep the same scope, event mode, and sort direction. A final cursor can be `null`.

Liquidity rows contain `pool`, `program`, `programId`, `instruction`, `slot`, `time` in milliseconds, `amountBasis`, and `tokens[]`. Each token's `amount` and `amountRaw` are **strings**: preserve them to avoid precision loss. Optional `feeAmountRaw` and `transferredAmountRaw` preserve transfer details. `amountBasis: 'transfer'` describes gross transfers before Token-2022 withholding; `'principal'` separates principal from fees or internal reallocations. LP rows have no swap price, volume, or PnL fields.

See the [liquidity example](./examples/liquidity.ts) and [API liquidity guide](https://docs.solanatracker.io/guides/liquidity) for the complete workflow.

## Transfers

`getAccountTransfers(wallet, filters)` returns a wallet's SOL and SPL transfers, newest first. Transactions with DEX activity (swaps, liquidity adds and removes, pool fee claims) are left out unless you set `dex: 'include'` or `dex: 'only'`.

```typescript
const wallet = 'GachaNgyXTU3zFogQ8Z5jR2BLXs8215X2AtEH18VxJq3';
const sender = 'BfG7WYmravgBhNdWpGoiFmF8L1duw2vdqdDHiZid2hoJ';

const page = await client.getAccountTransfers(wallet, {
  direction: 'in',
  mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  minValue: 10, // USD at the time; turns on historicPrices
  start: Math.floor(Date.now() / 1000) - 7 * 86400, // Unix seconds
});

for (const transfer of page.transfers) {
  console.log(transfer.uiAmount, transfer.token.symbol, transfer.value?.usd, transfer.from?.identity?.name);
}

// Every page with the same filters. A filtered page can be empty while more remain.
for await (const next of client.iterateAccountTransfers(wallet, { from: sender })) {
  console.log(next.transfers.length, next.pagination.hasMore);
}
```

Filters: `limit` (1–1000, default 100; at most 100 with a value filter), `cursor`, `sortOrder`, `start`/`end` (Unix seconds; milliseconds are rejected), `startSlot`/`endSlot`, `direction`, `type` (`sol` or `spl`), `mint`, `status` (`success` by default, `failed` or `any`), `dex`, `from`, `to`, `counterparty`, `excludeFrom` and `excludeTo` (up to 5 addresses each, as an array or comma-separated), `minAmount`/`maxAmount` (token units), `minValue`/`maxValue` (USD), `historicPrices`, `grouped` and `excludeZero`. The SDK checks them with the API's rules and throws a `ValidationError` before sending a request the API would refuse.

- `amount` and `uiAmount` are exact strings. `from` or `to` can be `null`, and `identity` is only set for known wallets.
- `price` and `value` appear with `historicPrices: true` or a value filter. `enrichmentStatus: 'partial'` means some prices timed out and are `null`.
- `grouped: true` also returns `transactions`: one entry per signature with `type` (`transfer` or `swap`), `direction` (`in`, `out`, `both` or `swap`), `totals` (in, out, net and per token) and, for a one-token-in/one-token-out transaction, `swap`. `pagination.count` then counts transactions and `pagination.transferCount` counts transfers. TypeScript infers the grouped type from `{ grouped: true }`.
- `iterateAccountTransfers` throws a `DataApiError` if the API hands back a cursor it already returned, instead of looping.

### Live transfers

With a `Datastream` (see [Real-time streams](#real-time-streams)):

```typescript
stream.subscribe.transfers.wallet(wallet, { enriched: true }).on((update) => {
  for (const transfer of update.transfers) {
    console.log(transfer.direction, transfer.uiAmount, transfer.token.symbol, transfer.value.usd, transfer.to.identity?.name);
  }
});
```

- `transfers.wallet(wallet)`: room `transfer:wallet:{wallet}`, every token.
- `transfers.token(mint)`: room `transfer:{mint}`, between any wallets. Not available for SOL: the SDK throws for the wrapped SOL mint.
- `transfers.tokenWallet(mint, wallet)`: room `transfer:{mint}:{wallet}`. Works for SOL with the wrapped SOL mint.

Each message is one transaction: its `transfers` (with `direction` in wallet rooms), the room's `balances` changes, and `swapTx`. Transfers that are legs of a swap stay in the trade rooms. `{ enriched: true }` adds `token`, `price`, `value` and `marketCap` to each transfer and balance change, and the `identity` of each wallet (`null` when it has none). Messages are sent at processed commitment, so reconcile with `getAccountTransfers` after reconnecting. See the [transfers example](./examples/transfers.ts) and the [API transfers guide](https://docs.solanatracker.io/guides/transfers).

## Real-time streams

`Datastream` provides typed subscriptions, JSON heartbeat replies, and automatic reconnection. Subscribing starts the connection; you can also call `connect()` explicitly.

```typescript
import { Datastream } from '@solana-tracker/data-api';

const wsUrl = process.env.SOLANA_TRACKER_WS_URL;
if (!wsUrl) throw new Error('Set SOLANA_TRACKER_WS_URL');

const stream = new Datastream({ wsUrl, autoReconnect: false });
const mint = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';

// Avoid logging connection errors verbatim: they can contain a private URL.
stream.on('error', () => console.error('Datastream connection error'));

const swaps = stream.subscribe.tx.token(mint, { enriched: true });
const liquidity = stream.subscribe.liquidity.token(mint, { enriched: true });

const swapListener = swaps.on((event) => {
  console.log(event.type, event.amount, event.identity);
});
const liquidityListener = liquidity.on((event) => {
  console.log(event.type, event.tokens, event.identity);
});

process.once('SIGINT', () => {
  swapListener.unsubscribe();
  liquidityListener.unsubscribe();
  stream.disconnect();
});
```

The example disables automatic reconnection for a bounded connection lifecycle. By default, `autoReconnect` is `true`; its delay settings are `reconnectDelay` (2,500 ms), `reconnectDelayMax` (4,500 ms), and `randomizationFactor` (0.5). Browser worker support is available through `useWorker` and an optional `workerUrl`. See [`DatastreamConfig`](./src/datastream.ts) for the complete configuration.

Calling the listener's `unsubscribe()` removes that callback and leaves the server room once no other callback listens to it; a new `on()` or `stream.on(room)` listener joins it again. Calling `stream.unsubscribe(room)` leaves the room at once, and `disconnect()` closes the connection and clears subscriptions.

`subscribe.token(address)` and `subscribe.tx.wallet(address)` join their own room as soon as they are called. If you only listen to a chained room such as `.primary()`, leave the base room with `stream.unsubscribe(room)`.

### Liquidity and identity subscriptions

The five LP scopes are:

- `stream.subscribe.liquidity.token(mint, options)`
- `stream.subscribe.liquidity.tokenPool(mint, pool, options)`
- `stream.subscribe.liquidity.tokenPoolWallet(mint, pool, wallet, options)`
- `stream.subscribe.liquidity.pool(pool, options)`
- `stream.subscribe.liquidity.wallet(wallet, options)`

`options` is optional. Set `{ enriched: true }` to receive wallet identity. The same option works on `subscribe.tx.token`, `.pool`, `.poolWallet`, `.wallet`, `.whale`, and `.kol`. For all enriched KOL trades, use `stream.subscribe.tx.kol(undefined, { enriched: true })`.

Live LP events are provisional at processed commitment. Reconcile with REST history after reconnecting: timestamps can differ, and no rollback notifications are sent. Multiple LP actions can share a transaction signature, pool, and wallet; **do not deduplicate LP events by signature**. Overlapping subscriptions can each deliver the same activity.

Enriched notifications can arrive later or out of order. `identityStatus: 'partial'` means the lookup was incomplete; no later identity correction is sent for that notification. Swap subscriptions continue to carry swaps only, so a combined live feed needs both swap and liquidity subscriptions.

### Live candles

`subscribe.candles` streams OHLCV candles in 14 intervals, `1s` to `1d`. Load history with `getChartData()`, then let each message replace its bucket:

```typescript
const candles = new Map<number, CandleUpdate>();
stream.subscribe.candles.token(mint, '1m').on((candle) => candles.set(candle.time, candle));
```

- `candles.token(mint, interval)` is built like the token chart; `candles.pool(mint, pool, interval)` uses one pool's own trades.
- Live candles (`settled: false`) update the open bucket. A final (`settled: true`) arrives about 3s after the bucket closes (5s for `1s`, 13s for `5s`) and is never revised.
- `candles.tokenFinal()` and `candles.poolFinal()` send finals only, one per closed bucket, in order.
- Prices and volume are in USD and `time` is the bucket start in Unix seconds. An unknown interval throws.

See the [candles example](./examples/candles.ts).

### Live token risk

`subscribe.risk(mint)` joins `risk:{token}`. Each message is the whole `risk` of `getTokenInfo()`, never a diff, sent each time it changes:

```typescript
stream.subscribe.risk(mint).on((risk) => console.log(risk.score, risk.risks.map((factor) => factor.name)));
const { risk } = await client.getTokenInfo(mint); // the value to start from
```

- Start from `getTokenInfo()`, then let each message replace the risk you have.
- SOL and the stablecoins (USDC, USDT, USD1, CASH) have no risk and get no messages.
- As in REST responses, risk wallets also carry `address` and a missing `bundlers` arrives as an empty category. `risk.creator`, `risk.token2022`, the creator's sells on `risk.dev` and `buyTime` on sniper wallets are typed (`RiskCreator`, `RiskToken2022`, `RiskDevHolding`, `SniperRiskCategory`) here and on REST responses.

See the [token risk example](./examples/risk.ts).

### Other streams

Use `subscribe.price.aggregated(mint)` for aggregate prices, `subscribe.price.pool(pool)` for a specific pool, and `subscribe.wallet(wallet).balance()` for wallet balances. The SDK also exposes token lifecycle, metadata, holders, pool updates, stats, volume, snipers, insiders, fresh wallets, token risk, bundlers, fees, PnL, DCA, and prediction-market subscriptions.

Explore the [Datastream examples](./examples/datastream.ts), [PnL streams](./examples/pnl-v2-datastream.ts), and [DCA streams](./examples/dca-datastream.ts).

## API and examples

Choose an example by the data you need. The [HTTP documentation](https://docs.solanatracker.io/) describes endpoint limits and response semantics; exported TypeScript types provide the SDK's method signatures and options.

For the complete method list, see [`Client`](./src/data-api.ts), [`PredictionMarketsClient`](./src/prediction-markets.ts), and [`Datastream`](./src/datastream.ts).

- **Tokens and discovery:** token details, holders, deployers, search, trending, and launch stages. [Token examples](./examples/tokens.ts) · [Bundlers](./examples/bundlers.ts) · [Fresh wallets and insiders](./examples/fresh-insiders.ts) · [Token risk](./examples/risk.ts)
- **Prices and charts:** current and historical prices, batch prices, OHLCV, and holder charts. [Prices](./examples/prices.ts) · [Charts](./examples/charts.ts) · [Live candles](./examples/candles.ts)
- **Wallets and trades:** balances, portfolio data, transfers, swaps, and scoped activity history. [Wallets](./examples/wallets.ts) · [Wallet v2](./examples/wallet-v2.ts) · [Transfers](./examples/transfers.ts) · [Trades v2](./examples/trades-v2.ts) · [Trades](./examples/trades.ts) · [Liquidity](./examples/liquidity.ts)
- **PnL v2:** KOL leaderboards, token traders, wallet analytics, positions, and batch lookups. [REST](./examples/pnl-v2.ts) · [Streams](./examples/pnl-v2-datastream.ts)
- **Jupiter DCA:** programs, orders, token flows, buyers, sellers, users, and pairs. [REST](./examples/dca.ts) · [Streams](./examples/dca-datastream.ts)
- **Market activity:** token/pool stats, Lighthouse market summaries, whale trades, and KOL trades. [Stats](./examples/stats.ts) · [Lighthouse](./examples/lighthouse.ts) · [Whale/KOL feeds](./examples/whale-kol.ts)
- **Prediction markets:** markets, events, prices, orderbooks, traders, accounts, and live updates. [Prediction-market examples](./examples/prediction-markets.ts)
- **Legacy PnL:** existing wallet/token PnL and top-trader integrations. [Legacy examples](./examples/profit-loss.ts)

Some examples export functions instead of running automatically. Review the file, provide configuration through your environment, and call the function you need. Example addresses are public identifiers, not credentials.

### Search and holder enrichment

```typescript
const results = await client.searchTokens({
  query: 'SOL',
  market: ['raydium', 'orca'],
  minLiquidity: 10_000,
  limit: 10,
  format: 'full',
});
console.log(results.data);

const holders = await client.getTokenHolders(mint, 'all');
console.log(holders.accounts);

// Every holder, 1,000 a page, with the date each wallet was first funded and by whom.
const page = await client.getTokenHoldersPaginated(mint, { limit: 1000, enrich: 'age' });
for (const holder of page.accounts) console.log(holder.wallet, holder.age?.unix, holder.age?.funder?.wallet);
```

Search supports market and launchpad arrays, distribution and risk filters, social filters, and cursor pagination. `quoteToken` takes mints or symbols (`['SOL', 'USDC']`); `minTokenCreatedAt`/`maxTokenCreatedAt` filter on the token's creation rather than the pool's; `minBundlerBalance`/`maxBundlerBalance` filter on tokens held by bundlers; and `minMigrationSeconds` (exclusive) / `maxMigrationSeconds` (inclusive) filter on the seconds from creation to migration, which results return as `migrationSeconds` next to `graduatedAt` (milliseconds). `maxMigrationSeconds: 0` finds same-block migrations. `format: 'full'` returns full token objects on search and deployer queries. Holder enrichment accepts `'identity'`, `'walletPnl'`, `'age'`, several as a list (`['identity', 'age']`) or joined by commas, `'all'`, or `'*'`, on `getTokenHolders` and on `getTokenHoldersPaginated(mint, { limit, cursor, enrich })`. `age` is the holder's first incoming transfer and its funder, null when unknown; an enriched page holds at most 1,000 holders. Exchange wallets carry their logo in `identity.exchange.image`. See [`SearchParams` and response types](./src/interfaces.ts).

### PnL v2 behavior

PnL v2 covers meme and tradable SPL positions, not native or wrapped SOL. Wallet queries can return `PnlV2WalletQueued` while indexing; check `queued === true` before reading analytics. Supported endpoints accept `pnlMode: 'strict'` (default), `'adjusted'`, or `'raw'` to control how flagged positions contribute to PnL. Token-scoped responses distinguish `pnl.token` from `pnl.wallet`; identity is included on enriched rows. The [PnL example](./examples/pnl-v2.ts) demonstrates queue handling and all method families.

## Prediction markets

Use `PredictionMarketsClient` for the separate Kalshi and Polymarket API. It shares your Data API key and defaults to `https://prediction-market-api.solanatracker.io`.

```typescript
import { PredictionMarketsClient } from '@solana-tracker/data-api';

const apiKey = process.env.SOLANA_TRACKER_API_KEY;
if (!apiKey) throw new Error('Set SOLANA_TRACKER_API_KEY');
const markets = new PredictionMarketsClient({ apiKey });

async function main() {
  const page = await markets.getMarkets({
    exchange: 'polymarket',
    status: 'active',
    limit: 10,
  });
  console.log(page.data);
}

main().catch(() => {
  console.error('Unable to load prediction markets');
  process.exitCode = 1;
});
```

`getMarketTradersByExchange(ticker, { exchange })` returns a trader page for `'polymarket'` / `'poly'` and aggregate trade statistics for `'kalshi'`. When the exchange is not known at compile time, narrow the union with `'data' in result`. Live subscriptions use `stream.subscribe.pm.*`. This API is in beta; see the [examples](./examples/prediction-markets.ts) and [exported types](./src/prediction-markets-interfaces.ts).

## Errors

REST methods reject with typed errors. Check subclasses before `DataApiError`:

```typescript
import {
  DataApiError,
  RateLimitError,
  ServiceUnavailableError,
  ValidationError,
} from '@solana-tracker/data-api';

try {
  await client.getTokenInfo(mint);
} catch (error) {
  if (error instanceof RateLimitError) {
    console.error('Rate limited; retry after', error.retryAfter, 'seconds');
  } else if (error instanceof ServiceUnavailableError) {
    console.error('Unavailable; retry after', error.retryAfter, 'seconds');
  } else if (error instanceof ValidationError) {
    console.error('Invalid request parameters');
  } else if (error instanceof DataApiError) {
    console.error('Data API request failed with status', error.status);
  } else {
    throw error;
  }
}
```

`DataApiError` exposes `message`, optional `status`, `code`, and `details`. On `Client`, a `503` is a `ServiceUnavailableError` (status 503, code `SERVICE_UNAVAILABLE`); `PredictionMarketsClient` keeps a `DataApiError` with code `SERVICE_BUSY`. `retryAfter` is in seconds and is undefined when the API does not send it. The REST client does not retry requests, except that the trades v2 and wallet v2 iterators retry a `503` up to 3 times; apply your own bounded retry policy elsewhere. Stream failures use the `error` event.

## Compatibility

The new activity API is opt-in. Existing `getTokenTrades`, `getPoolTrades`, `getUserTokenTrades`, and `getUserPoolTrades` retain their positional signatures, request serialization, and swaps-only behavior. `TradesResponse` keeps its legacy numeric cursor type; new history methods use `TradeHistoryResponse` with numeric, string, or null cursors. `getWalletTrades` and `WalletTradesResponse` also keep a numeric cursor type, but the API now sends an opaque string there: pass `nextCursor` back unchanged, or use `getWalletTradesV2`.

Compatibility checks pass against the published 0.3.1, 0.3.2, and 0.4.0 packages. Earlier releases had migration changes before this update, including the removal of 0.3.0's PnL wallet status/refresh methods; see the [release notes](./CHANGELOG.md#compatibility).

For existing integrations:

- Existing transaction rooms remain swaps-only. Identity enrichment uses separate `:enriched` rooms.
- `getMarketTraders()` retains its existing signature; use `getMarketTradersByExchange()` for exchange-specific return types.
- Prefer `subscribe.wallet(wallet).balance()` and `.tokenBalance(mint)` over the deprecated helpers under `subscribe.tx.wallet(wallet)`.
- Prefer `subscribe.price.aggregated(mint)` over deprecated `subscribe.price.token(mint)`; pool-specific prices remain available.
- Risk entries use `wallet`; the deprecated `address` alias remains normalized for 0.3 consumers, and omitted bundler categories are normalized to empty categories.
- Existing types keep their keys: `risk.fresh` is on `TokenRiskWithFresh` (the type of every returned `risk`) and the search totals are on `SearchTokenRiskResult` (the type of `searchTokens` results). `subscribe.insiders()` returns `InsiderUpdate`, a `SniperInsiderUpdate` with optional `link` and `via`, and always delivers `amount` as a string.

## Development

From a local checkout:

```sh
npm install
npm run build
npm run typecheck
npm run typecheck:examples
npm test -- --runInBand
npm run test:compatibility
npm run test:compatibility:legacy
npm run test:package
```

The build writes CommonJS, ESM, and declarations to `dist/`. To use a local build in another project, run `npm pack` here and install the resulting tarball in that project.

`test:compatibility` compares public types, method signatures, REST behavior, and stream helpers with revision `4acef8e` (0.4.0). `test:compatibility:legacy` checks 0.3.1 and revision `42f931d` (0.3.2); keep those references available in your clone. You can also pass an extracted npm package directory to `node tests/compatibility.cjs` to check a published artifact. `test:package` checks the packed package's imports and TypeScript consumers. These checks run locally and do not require service credentials.

### Optional live checks

Live scripts require Node.js 18+ and authorized service access. They make read-only requests and are separate from the default test suite.

```sh
# Keyless REST host that you are authorized to access.
npm run test:live -- https://your-authorized-host.example /tmp/sdk-live-results.json

# Set SOLANA_TRACKER_WS_URL securely in your environment first.
npm run test:live:stream -- /tmp/sdk-live-stream-results.json
```

REST checks cover history filters, pagination, liquidity, legacy trades, and representative endpoint families. They send no key and refuse redirects to other hosts. The 90-second stream check validates received LP/enriched rows and heartbeat replies, reporting quiet rooms separately. It exercises the Node socket path; worker behavior has local test coverage. Prediction Markets requires separate live verification. Reports exclude the connection token; keep credentials out of committed test fixtures.

## License

MIT, as declared in [`package.json`](./package.json).
