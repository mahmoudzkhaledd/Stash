export type WalletDraft = {
  name: string;
  icon: string;
  targetAmount: string;
  targetCurrency: string | null;
};

export type WalletValidationResult =
  | { success: true; data: { name: string; targetAmountMinor: number | null; targetCurrency: string | null } }
  | { success: false; errors: { name?: string; targetAmount?: string; targetCurrency?: string } };

export function validateWalletDraft(draft: WalletDraft): WalletValidationResult {
  const name = draft.name.trim();
  const validationErrors: { name?: string; targetAmount?: string; targetCurrency?: string } = {};

  if (!name) validationErrors.name = "Enter a wallet name";
  if (name.length > 100) validationErrors.name = "Wallet name is too long";

  if (!draft.targetAmount && draft.targetCurrency) {
    validationErrors.targetAmount = "Enter a target amount";
  }

  if (draft.targetAmount) {
    if (!draft.targetCurrency) {
      validationErrors.targetCurrency = "Choose a target currency";
    }

    if (!/^\d+(?:\.\d{1,2})?$/.test(draft.targetAmount)) {
      validationErrors.targetAmount = "Use at most 2 decimal places";
    } else {
      const amount = Number(draft.targetAmount);
      if (!Number.isSafeInteger(Math.round(amount * 100)) || amount <= 0) {
        validationErrors.targetAmount = "Enter a valid target amount";
      }
    }
  }

  if (Object.keys(validationErrors).length) {
    return { success: false, errors: validationErrors };
  }

  return {
    success: true,
    data: {
      name,
      targetAmountMinor: draft.targetAmount
        ? Math.round(Number(draft.targetAmount) * 100)
        : null,
      targetCurrency: draft.targetAmount ? draft.targetCurrency : null,
    },
  };
}
