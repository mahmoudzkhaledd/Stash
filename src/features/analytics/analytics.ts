import type {
  HistoryTransactionRecord,
  WalletBalanceRecord,
  WalletWithBalances,
} from "@/features/wallets/wallet-repository";

export type ConvertMinor = (
  amountMinor: number,
  from: string,
  to: string,
) => number | null;

export type CurrencyTotal = {
  currency: string;
  amountMinor: number;
};

export type WalletAllocation = {
  wallet: WalletWithBalances;
  amountMinor: number | null;
  share: number | null;
};

export type CashFlowBucket = {
  key: string;
  label: string;
  year: number;
  inflowMinor: number;
  outflowMinor: number;
  hasConversionError: boolean;
};

export type MonthlyCashFlow = {
  buckets: CashFlowBucket[];
  totalInflowMinor: number;
  totalOutflowMinor: number;
  hasConversionError: boolean;
};

export type GoalProgress = {
  wallet: WalletWithBalances;
  savedMinor: number | null;
  targetMinor: number;
  targetCurrency: string;
  progress: number | null;
  isReached: boolean;
};

export function sumConvertedBalances(
  balances: WalletBalanceRecord[],
  targetCurrency: string,
  convert: ConvertMinor,
) {
  let totalMinor = 0;

  for (const balance of balances) {
    if (balance.amount_minor <= 0) continue;
    const convertedMinor = convert(
      balance.amount_minor,
      balance.currency,
      targetCurrency,
    );
    if (convertedMinor === null) return null;
    totalMinor += convertedMinor;
  }

  return totalMinor;
}

export function aggregateCurrencyTotals(wallets: WalletWithBalances[]) {
  const grouped = new Map<string, number>();

  for (const wallet of wallets) {
    for (const balance of wallet.balances) {
      if (balance.amount_minor <= 0) continue;
      grouped.set(
        balance.currency,
        (grouped.get(balance.currency) ?? 0) + balance.amount_minor,
      );
    }
  }

  return Array.from(grouped.entries())
    .map(([currency, amountMinor]) => ({ currency, amountMinor }))
    .sort((first, second) => second.amountMinor - first.amountMinor);
}

export function buildWalletAllocations(
  wallets: WalletWithBalances[],
  targetCurrency: string,
  convert: ConvertMinor,
) {
  const rows = wallets
    .map((wallet) => ({
      wallet,
      amountMinor: sumConvertedBalances(
        wallet.balances,
        targetCurrency,
        convert,
      ),
    }))
    .filter(
      (row) =>
        row.amountMinor === null ||
        row.amountMinor > 0 ||
        row.wallet.balances.some((balance) => balance.amount_minor > 0),
    );

  const totalMinor = rows.reduce(
    (sum, row) => sum + (row.amountMinor ?? 0),
    0,
  );

  return rows
    .map<WalletAllocation>((row) => ({
      wallet: row.wallet,
      amountMinor: row.amountMinor,
      share:
        row.amountMinor !== null && totalMinor > 0
          ? (row.amountMinor / totalMinor) * 100
          : null,
    }))
    .sort(
      (first, second) =>
        (second.amountMinor ?? -1) - (first.amountMinor ?? -1),
    );
}

export function buildMonthlyCashFlow(
  transactions: HistoryTransactionRecord[],
  months: number,
  targetCurrency: string,
  convert: ConvertMinor,
  now = new Date(),
): MonthlyCashFlow {
  const buckets: CashFlowBucket[] = [];
  const bucketByKey = new Map<string, CashFlowBucket>();
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  for (let index = months - 1; index >= 0; index -= 1) {
    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() - index,
      1,
    );
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const bucket: CashFlowBucket = {
      key,
      label: date.toLocaleDateString(undefined, { month: "short" }),
      year: date.getFullYear(),
      inflowMinor: 0,
      outflowMinor: 0,
      hasConversionError: false,
    };
    buckets.push(bucket);
    bucketByKey.set(key, bucket);
  }

  let totalInflowMinor = 0;
  let totalOutflowMinor = 0;
  let hasConversionError = false;

  for (const transaction of transactions) {
    if (transaction.status !== "accepted") continue;

    const isInflow =
      transaction.type === "deposit" || transaction.type === "reversal";
    const isOutflow = transaction.type === "withdrawal";
    if (!isInflow && !isOutflow) continue;

    const createdAt = new Date(transaction.created_at);
    if (Number.isNaN(createdAt.getTime())) continue;

    const bucket = bucketByKey.get(
      `${createdAt.getFullYear()}-${createdAt.getMonth()}`,
    );
    if (!bucket) continue;

    const convertedMinor = convert(
      transaction.amount_minor,
      transaction.currency,
      targetCurrency,
    );
    if (convertedMinor === null) {
      bucket.hasConversionError = true;
      hasConversionError = true;
      continue;
    }

    if (isInflow) {
      bucket.inflowMinor += convertedMinor;
      totalInflowMinor += convertedMinor;
    } else {
      bucket.outflowMinor += convertedMinor;
      totalOutflowMinor += convertedMinor;
    }
  }

  return {
    buckets,
    totalInflowMinor,
    totalOutflowMinor,
    hasConversionError,
  };
}

export function buildGoalProgress(
  wallets: WalletWithBalances[],
  convert: ConvertMinor,
) {
  const goals: GoalProgress[] = [];

  for (const wallet of wallets) {
    if (!wallet.target_amount || !wallet.target_currency) continue;

    const targetMinor = wallet.target_amount;
    const savedMinor = sumConvertedBalances(
      wallet.balances,
      wallet.target_currency,
      convert,
    );

    goals.push({
      wallet,
      savedMinor,
      targetMinor,
      targetCurrency: wallet.target_currency,
      progress:
        savedMinor === null
          ? null
          : Math.min(100, Math.max(0, (savedMinor / targetMinor) * 100)),
      isReached: savedMinor !== null && savedMinor >= targetMinor,
    });
  }

  return goals.sort((first, second) => {
    if (first.progress === null) return 1;
    if (second.progress === null) return -1;
    return second.progress - first.progress;
  });
}
