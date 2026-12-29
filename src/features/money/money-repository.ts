import { supabase } from "@/lib/supabase";
import { randomUUID } from "expo-crypto";
import { markDataChanged } from "@/features/sync/data-version";

export type MoneyAllocation = {
  wallet_id: string;
  amount_minor: number;
  transaction_id: string;
};

export async function addMoneyBatch(input: {
  currency: string;
  totalMinor: number;
  allocations: { walletId: string; amountMinor: number }[];
  note?: string | null;
}) {
  const batchId = randomUUID();
  const note = input.note?.trim() || null;
  const allocations: MoneyAllocation[] = input.allocations.map(
    (allocation) => ({
      wallet_id: allocation.walletId,
      amount_minor: allocation.amountMinor,
      transaction_id: randomUUID(),
    }),
  );

  const { error } = await supabase.rpc("add_money_batch", {
    p_batch_id: batchId,
    p_currency: input.currency,
    p_total_minor: input.totalMinor,
    p_allocations: allocations.map((allocation) => ({
      wallet_id: allocation.wallet_id,
      amount_minor: allocation.amount_minor,
      transaction_id: allocation.transaction_id,
    })),
    p_note: note,
  });

  if (error) throw error;
  markDataChanged();
  return batchId;
}

export async function withdrawMoney(input: {
  walletId: string;
  currency: string;
  amountMinor: number;
  note?: string | null;
}) {
  const transactionId = randomUUID();
  const note = input.note?.trim() || null;

  const { error } = await supabase.rpc("withdraw_money", {
    p_transaction_id: transactionId,
    p_wallet_id: input.walletId,
    p_currency: input.currency,
    p_amount_minor: input.amountMinor,
    p_note: note,
  });

  if (error) throw error;
  markDataChanged();
  return transactionId;
}
