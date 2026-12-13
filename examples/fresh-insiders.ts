import { requireEnv } from './config';
import { Client, Datastream } from '@solana-tracker/data-api';
import { handleError } from './utils';

const client = new Client({
  apiKey: requireEnv('SOLANA_TRACKER_API_KEY'),
});

const mint = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';

/**
 * Insiders: wallets linked to the token's creator by funding, transfers or fee payments.
 */
export async function showInsiders(tokenAddress = mint) {
  try {
    const insiders = await client.getTokenInsiders(tokenAddress);
    console.log(`${insiders.total} insiders hold ${insiders.percentage.toFixed(2)}% of the supply`);
    if (!insiders.linked) console.log('This list predates funding links: wallets carry no link or via.');

    for (const wallet of insiders.wallets.slice(0, 10)) {
      console.log(
        `  ${wallet.wallet} ${wallet.percentage.toFixed(3)}%`,
        wallet.link ? `${wallet.link} via ${wallet.via}` : ''
      );
    }
    return insiders;
  } catch (error) {
    handleError(error);
  }
}

/**
 * Fresh wallets: wallets that first got the token within 24 hours of their first funding.
 */
export async function showFreshWallets(tokenAddress = mint) {
  try {
    const fresh = await client.getTokenFreshWallets(tokenAddress);
    console.log(
      `${fresh.total} fresh wallets got ${fresh.initialPercentage.toFixed(2)}% and hold ${fresh.percentage.toFixed(2)}% now`
    );

    for (const wallet of fresh.wallets.slice(0, 10)) {
      const ageAtBuy =
        wallet.createdAt === null
          ? 'unknown age'
          : `${((wallet.buyTime - wallet.createdAt) / 3_600_000).toFixed(1)}h old`;
      console.log(`  ${wallet.wallet} ${wallet.percentage.toFixed(3)}% (${ageAtBuy} at its first buy)`);
    }

    // The share fresh wallets held over the last day, hourly
    const now = Math.floor(Date.now() / 1000);
    const chart = await client.getFreshWalletsChart(tokenAddress, '1h', now - 86_400, now);
    console.log(`${chart.fresh.length} chart points`);
    return fresh;
  } catch (error) {
    handleError(error);
  }
}

/**
 * The tokens where a wallet is a fresh wallet or an insider, then a search of the tokens
 * where it is an insider.
 */
export async function showWalletRoles(wallet: string) {
  try {
    const roles = await client.getWalletRoles(wallet, { limit: 100 });
    console.log(`Fresh wallet of ${roles.fresh.length} tokens, insider of ${roles.insider.length}`);
    for (const role of roles.insider.slice(0, 5)) console.log(`  ${role.token} (${role.link ?? 'no link'})`);

    const search = await client.searchTokens({ insiderWallet: wallet, minLiquidity: 10_000, sortBy: 'createdAt' });
    for (const token of search.data) {
      console.log(
        `  ${token.symbol}: ${token.insiderCount ?? 0} insiders, ${token.fresh?.percentage ?? 0}% held by fresh wallets`
      );
    }
    return roles;
  } catch (error) {
    handleError(error);
  }
}

/**
 * Live: new insiders with how they're linked, and fresh wallet balance changes.
 */
export function watchInsidersAndFresh(tokenAddress = mint) {
  const stream = new Datastream({ wsUrl: requireEnv('SOLANA_TRACKER_WS_URL') });
  stream.on('error', () => console.error('Datastream connection error'));

  const insiders = stream.subscribe.insiders(tokenAddress).on((update) => {
    if (update.link) {
      console.log(`New insider ${update.wallet}: ${update.link} via ${update.via}, ${update.percentage}%`);
    } else {
      console.log(`Insider ${update.wallet}: ${update.previousPercentage}% -> ${update.percentage}%`);
    }
  });

  const fresh = stream.subscribe.freshWallets(tokenAddress).on((update) => {
    console.log(
      `Fresh ${update.wallet}: ${update.percentage}% (got ${update.boughtPercentage}% first), all fresh ${update.totalFreshPercentage}%`
    );
  });

  return () => {
    insiders.unsubscribe();
    fresh.unsubscribe();
    stream.disconnect();
  };
}
