/** Historical and live trades in the v2 format. Set SOLANA_TRACKER_API_KEY and SOLANA_TRACKER_WS_URL to run. */
import { requireEnv } from './config';
import { Client, Datastream, ServiceUnavailableError } from '@solana-tracker/data-api';

const client = new Client({ apiKey: requireEnv('SOLANA_TRACKER_API_KEY') });
const token = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';
const pool = '9d9mb8kooFfaD3SctgZtkxQypkshx6ezhbKio89ixyy2';
const wallet = 'F7R61te4Ac8xZ4pfkJUdF6iaaHy9tnM8nVRUPv8H8EMi';

async function main() {
  // Full pages: both legs with exact raw amounts, fees, compute and route, plus token, pool and wallet maps.
  const page = await client.getTokenTradesV2(token, { limit: 100, arbitrage: true });
  for (const trade of page.trades) {
    const symbol = page.tokens[trade.token]?.symbol;
    const trader = page.wallets[trade.wallet]?.name ?? trade.wallet;
    // Order by slot, txIndex and swapIndex: many trades share a time.
    console.log(trade.slot, trade.txIndex, trade.swapIndex, trade.type, trade.amount, symbol, trade.volumeUsd,
      trader, trade.from?.walletChangeRaw, trade.fees?.tipService);
  }
  for (const arb of page.arbitrage ?? []) console.log('arbitrage', arb.tx, arb.netProfitUsd, arb.legs.length);

  // A wallet's trades in one token over the last day, oldest first, as lighter basic pages.
  // Pages can be empty while more remain; the iterator keeps going.
  let pages = 0;
  for await (const result of client.iterateWalletTradesV2(wallet, {
    token, fields: 'basic', enrich: 'identity', sortDirection: 'ASC',
    timeFrom: Math.floor(Date.now() / 1000) - 86400,
  })) {
    for (const trade of result.trades) console.log(trade.tx, trade.type, trade.priceUsd, trade.owner === trade.feePayer);
    if (++pages === 3) break;
  }

  try {
    await client.getPoolTradesV2(token, pool, { limit: 500 });
  } catch (error) {
    // A 503 means retry after `retryAfter` seconds.
    if (error instanceof ServiceUnavailableError) console.log(`Retry in ${error.retryAfter ?? 1}s`);
    else throw error;
  }

  const ds = new Datastream({ wsUrl: requireEnv('SOLANA_TRACKER_WS_URL') });
  ds.on('error', console.error);
  await ds.connect();
  // Each message is a page of new trades, newest first, with its own tokens, pools and wallets maps.
  ds.subscribe.tradesV2.token(token).on(update => {
    for (const trade of update.trades) {
      console.log(trade.type, trade.amount, update.tokens[trade.token]?.symbol, trade.volumeUsd, trade.platform);
    }
  });
  ds.subscribe.tradesV2.whale(10000).on(update => console.log('whale', update.trades.map(trade => trade.volumeUsd)));
  ds.subscribe.tradesV2.kol().on(update => {
    for (const trade of update.trades) console.log('KOL', update.wallets[trade.wallet]?.name, trade.type, trade.volumeUsd);
  });
  process.once('SIGINT', () => { ds.disconnect(); process.exit(0); });
}

main().catch(console.error);
