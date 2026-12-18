import { requireEnv } from './config';
import { Client, Datastream, type TokenRiskWithFresh } from '@solana-tracker/data-api';
import { handleError } from './utils';

const client = new Client({
  apiKey: requireEnv('SOLANA_TRACKER_API_KEY'),
});

const mint = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';

function show(risk: TokenRiskWithFresh) {
  console.log(`Risk score ${risk.score}/10, top 10 hold ${risk.top10}%`);
  for (const factor of risk.risks) console.log(`  [${factor.level}] ${factor.name}: ${factor.description}`);
  if (risk.creator) console.log(`  Creator launched ${risk.creator.tokens24h} tokens in 24h`);
  if (risk.token2022) console.log('  Token-2022 extensions:', risk.token2022);
}

/**
 * A token's risk, kept current from the `risk:{token}` room. Each message is the whole
 * `risk` of `getTokenInfo()`, sent when it changes: start from the REST value and let the
 * room's messages replace it.
 */
export async function watchRisk(tokenAddress = mint) {
  const stream = new Datastream({ wsUrl: requireEnv('SOLANA_TRACKER_WS_URL') });
  stream.on('error', () => console.error('Datastream connection error'));

  let streamed = false;
  const listener = stream.subscribe.risk(tokenAddress).on((risk) => {
    streamed = true;
    show(risk);
  });
  const stop = () => {
    listener.unsubscribe();
    stream.disconnect();
  };

  try {
    const { risk } = await client.getTokenInfo(tokenAddress);
    if (!streamed) show(risk);
    return stop;
  } catch (error) {
    stop();
    handleError(error);
  }
}
