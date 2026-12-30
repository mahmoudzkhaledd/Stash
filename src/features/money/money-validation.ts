export type AllocationDraft = {
  id: string;
  walletId: string;
  amount: string;
};

export type MoneyValidationResult =
  | {
      success: true;
      totalMinor: number;
      allocations: { walletId: string; amountMinor: number }[];
      note: string | null;
    }
  | {
      success: false;
      errors: {
        currency?: string;
        total?: string;
        allocations?: string;
        note?: string;
      };
    };

export function parseMinorAmount(value: string, minorUnits = 2) {
  const normalized = value.trim();
  if (!normalized) return null;

  const pattern =
    minorUnits === 0
      ? /^\d+$/
      : new RegExp(`^\\d+(?:\\.\\d{1,${minorUnits}})?$`);

  if (!pattern.test(normalized)) return null;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const minor = Math.round(amount * 10 ** minorUnits);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function validateMoneyBatch(
  currency: string | null,
  total: string,
  allocations: AllocationDraft[],
  note = "",
) {
  const errors: {
    currency?: string;
    total?: string;
    allocations?: string;
    note?: string;
  } = {};

  if (!currency) errors.currency = "Choose a transaction currency";

  const totalMinor = parseMinorAmount(total);
  if (!totalMinor) errors.total = "Enter a valid positive total";

  const trimmedNote = note.trim();
  if (trimmedNote.length > 500) {
    errors.note = "Note must be 500 characters or fewer";
  }

  if (!allocations.length) {
    errors.allocations = "Add at least one wallet";
  }

  const walletIds = allocations
    .map((allocation) => allocation.walletId)
    .filter(Boolean);
  if (new Set(walletIds).size !== walletIds.length) {
    errors.allocations = "Each wallet can be selected only once";
  }

  const validatedAllocations: {
    walletId: string;
    amountMinor: number;
  }[] = [];

  for (const allocation of allocations) {
    if (!allocation.walletId) {
      errors.allocations = "Choose a wallet for every row";
      continue;
    }
    const amountMinor = parseMinorAmount(allocation.amount);
    if (!amountMinor) {
      errors.allocations = "Every allocation must be greater than zero";
      continue;
    }
    validatedAllocations.push({
      walletId: allocation.walletId,
      amountMinor,
    });
  }

  if (
    totalMinor &&
    validatedAllocations.length === allocations.length &&
    validatedAllocations.reduce((sum, item) => sum + item.amountMinor, 0) !==
      totalMinor
  ) {
    errors.allocations = "Allocated amounts must add up exactly";
  }

  if (Object.keys(errors).length) {
    return { success: false, errors } as const;
  }

  return {
    success: true,
    totalMinor: totalMinor!,
    allocations: validatedAllocations,
    note: trimmedNote || null,
  } as const;
}

export type WithdrawalValidationResult =
  | {
      success: true;
      currency: string;
      amountMinor: number;
      note: string | null;
    }
  | {
      success: false;
      errors: {
        currency?: string;
        amount?: string;
        note?: string;
      };
    };

export type TransferValidationResult =
  | {
      success: true;
      fromWalletId: string;
      toWalletId: string;
      currency: string;
      amountMinor: number;
      note: string | null;
    }
  | {
      success: false;
      errors: {
        fromWallet?: string;
        toWallet?: string;
        currency?: string;
        amount?: string;
        note?: string;
      };
    };

export function validateTransfer(input: {
  fromWalletId: string | null;
  toWalletId: string | null;
  currency: string | null;
  amount: string;
  availableMinor: number | null;
  note?: string;
}): TransferValidationResult {
  const errors: {
    fromWallet?: string;
    toWallet?: string;
    currency?: string;
    amount?: string;
    note?: string;
  } = {};

  if (!input.fromWalletId) errors.fromWallet = "Choose a source wallet";
  if (!input.toWalletId) {
    errors.toWallet = "Choose a destination wallet";
  } else if (input.fromWalletId === input.toWalletId) {
    errors.toWallet = "Choose a different destination wallet";
  }

  if (!input.currency) errors.currency = "Choose a transaction currency";

  const note = input.note?.trim() ?? "";
  if (note.length > 500) {
    errors.note = "Note must be 500 characters or fewer";
  }

  const amountMinor = parseMinorAmount(input.amount);
  if (!amountMinor) {
    errors.amount = "Enter a valid positive amount";
  } else if (input.availableMinor === null) {
    errors.amount = "Available balance is unavailable";
  } else if (input.availableMinor <= 0) {
    errors.amount = "No available balance in this currency";
  } else if (amountMinor > input.availableMinor) {
    errors.amount = "Amount exceeds available balance";
  }

  if (Object.keys(errors).length) {
    return { success: false, errors } as const;
  }

  return {
    success: true,
    fromWalletId: input.fromWalletId!,
    toWalletId: input.toWalletId!,
    currency: input.currency!,
    amountMinor: amountMinor!,
    note: note || null,
  } as const;
}

export function validateWithdrawal(input: {
  currency: string | null;
  amount: string;
  availableMinor: number | null;
  note?: string;
}): WithdrawalValidationResult {
  const errors: { currency?: string; amount?: string; note?: string } = {};

  if (!input.currency) errors.currency = "Choose a transaction currency";

  const note = input.note?.trim() ?? "";
  if (note.length > 500) {
    errors.note = "Note must be 500 characters or fewer";
  }

  const amountMinor = parseMinorAmount(input.amount);
  if (!amountMinor) {
    errors.amount = "Enter a valid positive amount";
  } else if (input.availableMinor === null) {
    errors.amount = "Available balance is unavailable";
  } else if (input.availableMinor <= 0) {
    errors.amount = "No available balance in this currency";
  } else if (amountMinor > input.availableMinor) {
    errors.amount = "Amount exceeds available balance";
  }

  if (Object.keys(errors).length) {
    return { success: false, errors } as const;
  }

  return {
    success: true,
    currency: input.currency!,
    amountMinor: amountMinor!,
    note: note || null,
  } as const;
}
