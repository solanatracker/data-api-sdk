/**
 * Keeps the 0.3.x risk surface, in place, on a parsed API response or a `risk:{token}`
 * message, while the server uses the corrected field names: risk wallets also get the legacy
 * `address` alias of `wallet`, and an omitted `bundlers` becomes an empty category. Nested
 * objects and arrays are walked, so every `risk` inside a response is covered.
 */
export function normalizeLegacyRiskFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    value.forEach((item) => normalizeLegacyRiskFields(item));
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

  Object.values(record).forEach((item) => normalizeLegacyRiskFields(item));
  return value;
}
