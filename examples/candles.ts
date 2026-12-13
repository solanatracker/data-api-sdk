import { requireEnv } from './config';
import { Client, Datastream, type CandleInterval, type CandleUpdate, type OHLCVData } from '@solana-tracker/data-api';
import { handleError } from './utils';

const client = new Client({
  apiKey: requireEnv('SOLANA_TRACKER_API_KEY'),
});

const mint = '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN';

/**
 * A live chart: load the last hour of candles over REST, then keep it current from the
 * candle room for the same token and interval. Each message replaces its bucket: live
 * updates while it trades, then the final (`settled: true`) once it closes.
 */
export async function liveChart(tokenAddress = mint, interval: CandleInterval = '1m') {
  try {
    const now = Math.floor(Date.now() / 1000);
    const history = await client.getChartData({ tokenAddress, type: interval, timeFrom: now - 3600, timeTo: now });

    const candles = new Map<number, OHLCVData | CandleUpdate>();
    for (const candle of history.oclhv) candles.set(candle.time, candle);

    const stream = new Datastream({ wsUrl: requireEnv('SOLANA_TRACKER_WS_URL') });
    stream.on('error', () => console.error('Datastream connection error'));

    const listener = stream.subscribe.candles.token(tokenAddress, interval).on((candle) => {
      candles.set(candle.time, candle);
      const sorted = [...candles.values()].sort((a, b) => a.time - b.time);
      console.log(`${sorted.length} candles, last close ${candle.close} (${candle.settled ? 'final' : 'live'})`);
    });

    return () => {
      listener.unsubscribe();
      stream.disconnect();
    };
  } catch (error) {
    handleError(error);
  }
}

/**
 * Closed candles only, from one pool: one final per bucket, in order, never revised.
 */
export function storeFinalPoolCandles(pool: string, tokenAddress = mint, interval: CandleInterval = '5m') {
  const stream = new Datastream({ wsUrl: requireEnv('SOLANA_TRACKER_WS_URL') });
  stream.on('error', () => console.error('Datastream connection error'));

  const listener = stream.subscribe.candles.poolFinal(tokenAddress, pool, interval).on((candle) => {
    console.log(candle.time, candle.open, candle.high, candle.low, candle.close, candle.volume, candle.txns);
  });

  return () => {
    listener.unsubscribe();
    stream.disconnect();
  };
}
