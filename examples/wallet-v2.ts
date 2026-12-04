/** A wallet's net worth, tokens, DeFi positions and net worth history. Set SOLANA_TRACKER_API_KEY to run. */
import { requireEnv } from './config';
import { Client, ServiceUnavailableError } from '@solana-tracker/data-api';

const client = new Client({ apiKey: requireEnv('SOLANA_TRACKER_API_KEY') });
// Tokens and DeFi positions on several platforms.
const wallet = 'CN8w8cuh87gZYjhpaPxbD78GTrBmUKmVysqgsC9uYu9i';

async function main() {
  const overview = await client.getWalletOverviewV2(wallet);
  console.log('net worth', overview.netWorth.usd, 'SOL', overview.netWorth.sol, '24h', overview.netWorth.change24h.percent, '%');
  console.log('yield', overview.yield.yearlyUsd, 'a year at', overview.yield.apy, '% on', overview.yield.earningUsd);
  for (const row of overview.breakdown.platforms) console.log(row.name, row.usd, `${row.percent}%`);
  if (overview.age) console.log('first funded', new Date(overview.age.unix * 1000), 'by', overview.age.funder?.identity?.name ?? overview.age.funder?.wallet);

  // Tokens worth at least $1, largest first, across every page.
  for await (const page of client.iterateWalletTokensV2(wallet, { minValue: 1 })) {
    for (const row of page.holdings) {
      console.log(page.tokens[row.mint]?.symbol, row.amount, row.usd, row.change24h.percent, row.market?.market);
    }
  }

  // Lending positions: value net of debt, yield, health and what can be claimed now.
  for await (const page of client.iterateWalletPositionsV2(wallet, { category: 'lending' })) {
    for (const position of page.positions) {
      const assets = position.assets.map(asset => `${asset.role} ${asset.amount} ${page.tokens[asset.mint]?.symbol}`);
      console.log(position.name, position.usd, position.apy, position.healthPercent, position.claimableUsd, assets.join(', '));
    }
  }

  // Net worth a day for the last 90 days, only the points that count DeFi positions.
  const chart = await client.getWalletChartV2(wallet, {
    interval: '1d',
    timeFrom: Math.floor(Date.now() / 1000) - 90 * 86400,
    includesPositions: true,
  });
  console.log('24h', chart.change['24h'].percent, '30d', chart.change['30d'].percent);
  for (const point of chart.points) console.log(new Date(point.time).toISOString().slice(0, 10), point.usd);

  const { platforms } = await client.getPortfolioPlatformsV2();
  console.log(platforms.filter(platform => platform.status === 'live').length, 'platforms supported');

  try {
    await client.getWalletPositionsV2(wallet, { platform: 'kamino' });
  } catch (error) {
    // A 503 means retry after `retryAfter` seconds.
    if (error instanceof ServiceUnavailableError) console.log(`Retry in ${error.retryAfter ?? 1}s`);
    else throw error;
  }
}

main().catch(console.error);
