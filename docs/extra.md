# Extra Implemented Features

This document lists features that are implemented in Stash but are not described in `docs/app-description.md`.

## Money Movement

- **Transfers between wallets**
  - Move money atomically from one active wallet to another in the same currency.
  - Source and destination wallets must be different and both active.
  - The source currency balance cannot go negative; other currencies are unaffected.
  - Supports an optional note of up to 500 characters.
  - Creates paired `transfer_out` and `transfer_in` ledger entries sharing one batch ID.
  - Available from the Home screen and from each wallet's details screen.
  - Includes quick amount buttons: 25%, 50%, 75%, and Max.
  - Shows the remaining balance or how much the amount exceeds the balance in real time.
  - Shows a dedicated empty state when only one wallet exists.

- **Per-transaction withdrawal shortcut**
  - Accepted incoming transactions (`deposit`, `transfer_in`, `reversal`) show an inline **Withdraw** button.
  - Tapping it opens the withdrawal screen with the wallet, transaction currency, and transaction amount prefilled.

- **Wallet deletion action**
  - Wallet details includes a **Delete wallet** action with confirmation.
  - Deletion clears the wallet's balances and archives it through the `archive_wallet` RPC.
  - Archived wallets are excluded from Home, history, wallet pickers, and balance totals.

- **Withdrawal and transfer conveniences**
  - Wallet selector with active wallets only.
  - Currency cards show only currencies with a positive balance.
  - Quick amount buttons: 25%, 50%, 75%, and Max.
  - Live "Remaining after withdrawal/transfer" or "Exceeds balance by" indicator.
  - Optional notes up to 500 characters.

## Wallet Management

- **Display currency**
  - Each wallet stores a separate `display_currency` used for its unified balance total.
  - Defaults to the wallet's target currency (or `EGP` when no target is set).
  - Can be changed directly from the wallet details screen and from the create/edit wallet forms.
  - Target progress still converts into the wallet's target currency.

- **Create wallet enhancements**
  - Collapsible quick suggestions for common wallets: Emergency fund, New car, New phone, Laptop, Dream home, Vacation.
  - Each suggestion fills both the wallet name and matching icon.
  - Live wallet preview with selected icon and color.
  - Built-in icon set: Emergency, Car, Phone, Laptop, Home, Travel, Education, Health, Shopping, Gift, Business, Gaming.
  - Optional gold/yellow wallet colors with automatically chosen contrast-safe foreground icons.
  - Light/dark responsive layout with keyboard avoidance.
  - Target amount/currency preview before saving.

- **Edit wallet enhancements**
  - Edit name, icon, color, display currency, and savings target (including adding or removing the target).
  - Dedicated loading, not-found, and retry/error states.
  - Archive/delete access from the wallet details header and bottom action.

- **Wallet details layout**
  - Shows only currency balances greater than zero.
  - Horizontally scrollable original-currency balance pills.
  - Unified balance hero with inline display-currency selector.
  - Target progress section with progress bar, saved amount, remaining amount, percentage badge, and "Goal reached" state.
  - Transaction list limited to the latest 50 entries for the wallet.
  - Header edit icon opens the edit-wallet screen.

## History

- **All-wallet transaction history screen**
  - Shows transactions across all active wallets in one feed.
  - Archived wallets and their transactions are excluded.
  - Wallet filter pills ("All wallets" plus one per wallet) and a summary showing wallet and transaction counts.
  - Each transaction shows its wallet icon/color, wallet name, type, date and time, note, rejected badge when applicable, and signed amount.
  - Tapping a transaction opens that wallet.
  - Pull-to-refresh, skeleton loading, error/retry, and empty states.
  - Paginated fetch in 500-row pages so full history is loaded.

## Dashboard and Home

- **Home summary**
  - Greets the user by display name (from registration metadata, falling back to email prefix).
  - Sign-out button with confirmation dialog (browser confirm on web).
  - Total savings hero converts all positive wallet balances into one selected currency using cached exchange rates.
  - Horizontally scrollable currency pills cover all supported currencies; selecting a pill shows the combined total in that currency with a check indicator.
  - Empty-state guidance when there are no balances yet.
  - Quick actions for Add money, Withdraw, and Transfer between wallets.
  - Wallet count badge, History shortcut, and create-wallet shortcut.
  - Wallet cards show icon, color, name, converted total balance in the wallet's display currency, target summary or "No target", and chevron.
  - Pull-to-refresh, skeleton loading, and empty state.

## Currency Conversion Caching

- **Local exchange-rate cache**
  - Fetches USD-based rates from Frankfurter for all supported currencies and derives every conversion pair locally (30 non-identity pairs).
  - Persists the complete rate matrix and last successful sync timestamp in AsyncStorage.
  - Automatically syncs on app launch when the cache is missing or older than 24 hours.
  - All app currency conversions use cached rates instead of per-screen API requests; the last successful timestamp is only updated after a successful sync.
- **Home sync control**
  - Sync icon button beside Sign out opens the Exchange rates screen.
  - The icon rotates while a sync is in progress.
- **Exchange rates screen**
  - Displays the last successful sync date/time, cache status, and a manual re-sync button.
  - Lists all cached conversion rates grouped by base currency.
- **Home wallet totals**
  - Each wallet tile displays the wallet's total balance converted into its Display currency setting.

## Add Money

- Optional note for the entire deposit batch, saved on every allocation transaction.
- Wallet preselection and display-currency preselection when opened from a wallet screen.
- Allocation rows show their share percentage and can be added or removed.
- Wallet options already used in another allocation row are disabled in the picker.
- Real-time unallocated / over-allocated / fully-allocated status strip.
- Validation, error clearing, loading/error/empty wallet states, and toast feedback.

## Authentication and Account Flow

- Dedicated onboarding screen with product highlights and create-account / sign-in actions.
- Registration collects a display name stored in user metadata.
- Password rules: minimum 8 characters, at least one lowercase letter, one uppercase letter, and one number, plus confirmation matching.
- Email verification screen with:
  - "I've verified my email" re-check,
  - "Resend email",
  - sign-out action,
  - masked/unavailable email handling.
- Auth guard redirects unverified users to email verification and signed-out users to onboarding.
- Deep-link handling for auth callbacks (`access_token`/`refresh_token` fragments and PKCE `code` exchange).
- Session tokens stored in `expo-secure-store` on native and `localStorage` on web.
- Auth token auto-refresh started/stopped based on app foreground state.
- Friendly mapped auth error messages for common Supabase error codes.

## UI, Theme, and Platform

- Yellow/gold and graphite design palette with matching light and dark tokens instead of the baseline green palette.
- Light/dark navigation theme integration to prevent transition color flashes.
- Subtle light gradient backgrounds on auth/onboarding and Home hero areas.
- Card-free open-form layouts with hairline dividers and icon-badge section headers on Add Money, Withdraw, Transfer, Create/Edit Wallet, Wallet details, and History.
- White/dark surface headers with theme-colored titles and back arrows.
- Contrast-safe wallet color helper that picks accessible foreground colors.
- Global toast provider for success and error feedback.
- Reusable UI primitives: dropdown bottom sheet, skeleton loaders, empty/not-found states, buttons, text, text inputs.
- Client-side data version signal so screens refresh after mutations.
- Fixed supported currency list: EGP, USD, EUR, GBP, AED, SAR.
- Pull-to-refresh across Home, Wallet details, and History.
- Web-compatible confirmation dialogs and storage.

## Database and Security Additions

- `transfer_between_wallets` security-definer RPC with row locking, owner checks, active-wallet checks, same-currency movement, paired ledger entries, and note validation.
- `archive_wallet` security-definer RPC that clears balances and archives the wallet atomically.
- `wallets.display_currency` column with currency foreign key and default.
- `add_money_batch` note support with server-side trimming/length validation.
- `transfer_in` and `transfer_out` transaction types.
- Transaction status support for `rejected` entries.
- Hardened RLS policies restricted to `authenticated`.
- Least-privilege table grants (no `TRUNCATE`/other privileges for API roles; `anon` has no table privileges).
- Trigger restoring the zero-balance invariant for direct wallet archive updates while the archive RPC clears balances first.
- Seeded currency precision table for supported currencies.
- Append-only transaction ledger triggers blocking updates and deletes.

## Build and Branding

- New app icon set (app icon, adaptive icon foreground/background/monochrome, favicon, splash icon).
- Splash and adaptive icon background color `#145C42`; splash image width `200`.
- EAS `preview` and `production` Android builds configured as arm64-only release APKs via `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a`.
- EAS project linking and remote app version source configured in `eas.json`.
