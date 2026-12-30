import { supabase } from "@/lib/supabase";
import { randomUUID } from "expo-crypto";
import { markDataChanged } from "@/features/sync/data-version";

export type WalletRecord = {
  id: string;
  name: string;
  icon: string;
  color: string | null;
  target_amount: number | null;
  target_currency: string | null;
  display_currency: string;
  archived_at: string | null;
};

export type CreateWalletInput = {
  name: string;
  icon: string;
  color: string | null;
  targetAmountMinor: number | null;
  targetCurrency: string | null;
  displayCurrency: string;
};

export async function getActiveWallets() {
  const { data, error } = await supabase
    .from("wallets")
    .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
    .is("archived_at", null)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as WalletRecord[];
}

export async function createWallet(input: CreateWalletInput) {
  const { data, error } = await supabase
    .from("wallets")
    .insert({
      id: randomUUID(),
      name: input.name,
      icon: input.icon,
      color: input.color,
      target_amount: input.targetAmountMinor,
      target_currency: input.targetCurrency,
      display_currency: input.displayCurrency,
    })
    .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
    .single();

  if (error) throw error;
  markDataChanged();
  return data as WalletRecord;
}

export async function updateWallet(walletId: string, input: CreateWalletInput) {
  const { data, error } = await supabase
    .from("wallets")
    .update({
      name: input.name,
      icon: input.icon,
      color: input.color,
      target_amount: input.targetAmountMinor,
      target_currency: input.targetCurrency,
      display_currency: input.displayCurrency,
    })
    .eq("id", walletId)
    .is("archived_at", null)
    .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
    .single();

  if (error) throw error;
  markDataChanged();
  return data as WalletRecord;
}

export async function updateWalletDisplayCurrency(
  walletId: string,
  displayCurrency: string,
) {
  const { data, error } = await supabase
    .from("wallets")
    .update({ display_currency: displayCurrency })
    .eq("id", walletId)
    .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
    .single();

  if (error) throw error;
  return data as WalletRecord;
}

export async function archiveWallet(walletId: string) {
  const { error } = await supabase.rpc("archive_wallet", {
    p_wallet_id: walletId,
  });

  if (error) throw error;
  markDataChanged();
}

export type SavingsBalance = {
  currency: string;
  amount_minor: number;
};

export async function getSavingsBalances() {
  const { data, error } = await supabase
    .from("wallet_balances")
    .select("currency,amount_minor");

  if (error) throw error;

  const grouped = new Map<string, number>();
  for (const balance of (data ?? []) as SavingsBalance[]) {
    grouped.set(
      balance.currency,
      (grouped.get(balance.currency) ?? 0) + balance.amount_minor,
    );
  }

  return Array.from(grouped.entries())
    .filter(([, amountMinor]) => amountMinor > 0)
    .map(([currency, amountMinor]) => ({
      currency,
      amountMinor,
    }));
}

export type WalletBalanceRecord = {
  currency: string;
  amount_minor: number;
};

export type WalletTransactionRecord = {
  id: string;
  type:
    | "deposit"
    | "withdrawal"
    | "reversal"
    | "transfer_in"
    | "transfer_out";
  status: "accepted" | "rejected";
  currency: string;
  amount_minor: number;
  note: string | null;
  created_at: string;
};

export type HistoryTransactionRecord = WalletTransactionRecord & {
  wallet_id: string;
  wallet_name: string | null;
  wallet_icon: string | null;
  wallet_color: string | null;
};

export async function getTransactionHistory() {
  const pageSize = 500;
  const transactions: (WalletTransactionRecord & {
    wallet_id: string;
  })[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id,wallet_id,type,status,currency,amount_minor,note,created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    const page = (data ?? []) as (WalletTransactionRecord & {
      wallet_id: string;
    })[];
    transactions.push(...page);
    if (page.length < pageSize) break;
  }

  const { data: walletData, error: walletError } = await supabase
    .from("wallets")
    .select("id,name,icon,color")
    .is("archived_at", null);

  if (walletError) throw walletError;

  const wallets = new Map(
    (
      (walletData ?? []) as {
        id: string;
        name: string;
        icon: string;
        color: string | null;
      }[]
    ).map((wallet) => [wallet.id, wallet]),
  );

  return transactions.flatMap((transaction) => {
    const wallet = wallets.get(transaction.wallet_id);
    if (!wallet) return [];
    return [
      {
        ...transaction,
        wallet_name: wallet.name,
        wallet_icon: wallet.icon,
        wallet_color: wallet.color,
      } satisfies HistoryTransactionRecord,
    ];
  });
}

export async function getWalletBalances(walletId: string) {
  const { data, error } = await supabase
    .from("wallet_balances")
    .select("currency,amount_minor")
    .eq("wallet_id", walletId);

  if (error) throw error;
  return (data ?? []) as WalletBalanceRecord[];
}

export async function getWallet(walletId: string) {
  const { data, error } = await supabase
    .from("wallets")
    .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
    .eq("id", walletId)
    .is("archived_at", null)
    .maybeSingle();

  if (error) throw error;
  return data as WalletRecord | null;
}

export async function getWalletDetails(walletId: string) {
  const [walletResult, balanceResult, transactionResult] = await Promise.all([
    supabase
      .from("wallets")
      .select("id,name,icon,color,target_amount,target_currency,display_currency,archived_at")
      .eq("id", walletId)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("wallet_balances")
      .select("currency,amount_minor")
      .eq("wallet_id", walletId),
    supabase
      .from("transactions")
      .select(
        "id,type,status,currency,amount_minor,note,created_at",
      )
      .eq("wallet_id", walletId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (walletResult.error) throw walletResult.error;
  if (balanceResult.error) throw balanceResult.error;
  if (transactionResult.error) throw transactionResult.error;

  return {
    wallet: walletResult.data as WalletRecord | null,
    balances: (balanceResult.data ?? []) as WalletBalanceRecord[],
    transactions: (transactionResult.data ??
      []) as WalletTransactionRecord[],
  };
}

