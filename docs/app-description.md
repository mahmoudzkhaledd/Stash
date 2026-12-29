# Stash -- Personal Savings Tracker

Stash is a modern, secure, offline-first personal savings tracker that
helps users organize and manage money across multiple savings goals and
currencies. Whether saving for a car, phone, laptop, or something else,
users can create dedicated wallets, track their progress, and understand
the value of their savings.

Stash is strictly a financial tracking application. It does not hold,
transfer, or process real money.

## Core Features

### Account Management

- Secure account registration and login.
- Email verification and password reset.
- Account deletion and logout.
- No currency selection during registration.
- Offline access after the initial successful login.

### Savings Wallets

- Create individual wallets for different savings goals or general
  savings.
- Customize each wallet with a name, icon, and optional color.
- Support multiple currencies within the same wallet.
- Maintain a separate balance for each currency.
- Allow users to create wallets with or without a savings target. A
  target is optional.
- When a target is set, require the user to specify both the target
  amount and its currency.
- Allow users to add, edit, or remove a wallet's target at any time.
- Track balances and transaction history independently for each
  currency.
- For wallets with a target, calculate the unified balance and
  progress in the target currency using current exchange rates.
- Edit and archive wallets. A wallet must have zero balances in all
  currencies before it can be archived.
- Support balances exceeding the original savings target.

### Dashboard

- Display total savings grouped by currency. Do not add amounts from
  different currencies together without conversion.
- Show each wallet's individual balances in all currencies.
- For wallets with a target, display the target amount and currency,
  unified converted balance, remaining amount, and progress.
- For wallets without a target, display their separate currency
  balances without target-related information.
- Clearly distinguish original currency balances from converted
  totals.
- Identify completed savings goals, including wallets that exceed
  their targets.

### Add Money

- Ask the user to select the transaction currency before entering the
  amount.
- Enter a total amount to distribute across multiple wallets.
- Display each selected wallet's existing balance in the chosen
  transaction currency.
- Dynamically add wallet allocation rows.
- Assign a specific amount to each selected wallet.
- Prevent selecting the same wallet more than once within a single
  allocation batch.
- Allow allocation rows to be edited or removed.
- Display the unallocated or over-allocated amount in real time.
- Enable saving only when every allocation is greater than zero and
  the allocation amounts add up exactly to the entered total.
- Save all allocations as one atomic batch. Either every allocation is
  saved or none is saved.
- Update only the balance associated with the selected transaction
  currency.
- Preserve the transaction's original currency and amount. Do not
  convert or rewrite transaction records when saving.

### Withdraw Money

- Ask the user to select the transaction currency.
- Display the wallet's available balance in that currency.
- Allow withdrawals of any positive amount up to the available
  balance.
- Support an optional note for each withdrawal.
- Prevent withdrawals that would result in a negative balance in the
  selected currency.
- Leave balances in other currencies unaffected.

### Transaction History

- Maintain a separate transaction history for each wallet.
- Display deposits and withdrawals with clear visual indicators.
- Show each transaction's original currency, amount, date, note, and
  synchronization status.
- Present transactions in reverse chronological order.
- Allow filtering by currency and transaction type.
- Keep the transaction ledger append-only. Correct mistakes with
  reversing transactions rather than editing or deleting existing
  ledger entries.

## Multi-Currency Balances and Wallet Targets

Each wallet can hold balances in multiple currencies simultaneously.
Every transaction is recorded in the currency selected by the user, and
the wallet maintains an independent balance for each currency.

A wallet may optionally have a savings target. When a target is
configured, the user must choose its currency. That currency becomes the
wallet's **target currency** and the reference currency used to
calculate its overall savings value and progress.

### Example

A wallet named **Wallet A** has:

- Target: 100,000 EGP
- Current balance: 50,000 EGP
- Additional balance: 1,000 USD

The wallet retains both original balances. When its details screen is
opened, Stash converts the USD balance into EGP using the latest
available exchange rate.

Assuming an illustrative rate of 1 USD = 50 EGP:

Original Currency Original Balance Value in Target Currency

---

EGP 50,000 EGP 50,000 EGP
USD 1,000 USD 50,000 EGP
**Unified balance** **100,000 EGP**

The wallet has reached **100%** of its 100,000 EGP target.

The example exchange rate is for illustration only. The app must use the
rate returned by the exchange-rate API.

### Dynamic Currency Conversion

When the user opens a wallet's details screen and the wallet has a
target:

1.  Read the wallet's target amount and target currency.
2.  Read its current balances, grouped by their original currencies.
3.  For each currency that differs from the target currency, request the
    exchange rate from that currency to the target currency.
4.  Convert each non-target currency balance into the target currency.
5.  Add the converted values to the balance already held in the target
    currency.
6.  Calculate the remaining amount and target completion percentage
    using the unified balance.
7.  Display the unified balance, target, remaining amount, and progress
    in the target currency. Also show the original balances separately
    so users can see exactly how much they hold in each currency.

**Exchange-rate API**

Use the Frankfurter API:

`https://api.frankfurter.dev/v2/rate/{currency_1}/{currency_2}`

For example, to convert USD to EGP:

`https://api.frankfurter.dev/v2/rate/USD/EGP`

### Currency Conversion Rules

- Perform conversion when the user opens the wallet details screen. Do
  not continuously fetch exchange rates in the background.
- Fetch the latest available rates when the wallet screen is opened
  again.
- Convert every non-target currency balance into the wallet's target
  currency.
- Do not convert or modify original transaction amounts.
- Do not save converted balances or fetched exchange rates as
  permanent wallet balances or transaction data in the database.
- Treat converted values as temporary calculations used to display the
  wallet's unified balance and target progress.
- Do not change the original per-currency balances as a result of
  conversion.
- Use appropriate currency precision and rounding rules for display
  and calculations.
- If the API is unavailable or a required rate cannot be retrieved,
  clearly indicate that the unified converted balance could not be
  refreshed. Do not silently present an old conversion as current or
  imply that the target progress is up to date.
- If a wallet has no target, show its individual currency balances
  without conversion or target progress.
- If the wallet has no balance in its target currency, treat that
  component as zero before adding converted balances.
- If the target currency is the same as a balance's currency, use that
  balance directly without making an API request.
- Never combine different currencies without converting them into the
  explicitly selected target currency.

## Offline-First Experience

Stash must remain useful without an internet connection.

- Use a local encrypted SQLite database as the primary source for
  application reads and writes.
- Support creating and editing wallets, adding money, withdrawing
  money, and viewing transaction history offline.
- Maintain a local synchronization queue (outbox) for pending changes.
- Write each local change and its corresponding outbox entry in the
  same local database transaction.
- Automatically synchronize when connectivity returns, when the app
  starts or resumes, and through manual refresh.
- Retry failed synchronization with exponential backoff.
- Make uploads idempotent so retries never create duplicate
  transactions.
- Synchronize each allocation batch as a whole.
- Pull remote changes reliably, including records that were committed
  late, without missing rows.
- Handle conflicts between multiple devices without silently losing
  financial records.
- If two offline devices withdraw from the same currency balance and
  their combined withdrawals exceed the available balance, the server
  must reject any entry that would make the balance negative. Mark the
  rejected entry as rejected, exclude it from the accepted balance,
  and clearly notify the user. Never discard it silently.
- Define and consistently apply conflict-resolution rules for wallet
  edits and archiving, including transactions added offline to a
  wallet archived on another device.
- Warn users about unsynchronized changes before logout, then clear
  local user data after logout.

Currency conversion requires an internet connection to obtain current
exchange rates. When the device is offline, the app must clearly
communicate that a current converted total cannot be fetched. It may
show original currency balances normally, but must not present an old
converted value as current.

## Security and Data Integrity

Security and financial consistency are fundamental to Stash.

- Use Supabase Authentication for account management.
- Enable Row Level Security (RLS) on every database table.
- Ensure users can access only their own data.
- Enforce at the database level that every transaction's wallet
  belongs to the same user.
- Do not allow clients to insert, update, or delete ledger rows
  directly. All ledger writes must go through secure PostgreSQL
  functions.
- Derive the acting user from `auth.uid()` inside database functions
  rather than trusting a user ID supplied by the client.
- Validate all transaction and batch data and apply each batch
  atomically.
- Lock the relevant wallet and currency balance records as needed to
  prevent race conditions and negative balances.
- For every `SECURITY DEFINER` function, set a safe `search_path` and
  restrict execution permissions.
- Apply database constraints for amounts, currencies, transaction
  types, and text lengths.
- Store money as integers in the currency's minor units. Never use
  floating-point values for stored monetary amounts.
- Account for currencies with different minor-unit precision.
- Generate UUIDs on the device.
- Give all transactions created by one Add Money action a shared batch
  ID.
- Keep the transaction ledger append-only. Use reversing entries to
  correct mistakes, and ensure a reversal cannot make a balance
  negative.
- Store authentication session tokens and the local database
  encryption key in secure device storage.
- Encrypt the local database using SQLCipher.
- Put only the Supabase publishable (anon) key in the app. Never
  include the secret `service_role` key in the app or repository.
- Configure email confirmation, a strong password policy, and
  authentication rate limits.
- Never log authentication tokens or sensitive financial information.

## User Interface and Experience

Stash must have a modern, clean, minimal design inspired by contemporary
finance applications. The interface should feel polished and intentional
while remaining simple and easy to use.

- Support consistent light and dark themes.
- Use a restrained green-based color palette.
- Use clean layouts, generous spacing, and a clear visual hierarchy.
- Display balances prominently using large, bold typography and
  tabular figures.
- Show currency symbols or codes clearly wherever balances appear.
- Use bottom navigation and bottom sheets for quick actions.
- Provide one clear primary action per screen.
- Use a consistent outlined icon set.
- Use only subtle, short animations.
- Support readable text sizes, strong contrast, and touch targets of
  at least 48px.
- Provide clear loading, empty, error, offline, and syncing states.
- Bundle the Inter font so typography works consistently offline.
- Centralize colors, spacing, typography, and component styles in one
  design system.

### Design System

Element Light Mode Dark Mode

---

Background `#F6F9F7` `#0B1410`
Surface `#FFFFFF` `#121E18`
Subtle Fill `#E6EFEA` `#1B2C23`
Border and Divider `#CFDDD5` `#2A4034`
Secondary Text `#4F6A5C` `#9DB8AA`
Primary `#1F6B47` `#6FCF9F`
Text on Primary `#FFFFFF` `#0B1410`
Main Text `#0F241A` `#E8F3ED`

Use this palette consistently throughout the application, including
error and warning states. Communicate states through icons, labels, and
border weight rather than introducing additional colors.

Additional design specifications:

- Card corner radius: 16px.
- Button and input corner radius: 12px.
- Use an 8px spacing grid with generous whitespace.
- Use 1px borders and dividers.
- Set all elevation to zero.
- Do not use shadows, drop shadows, or gradients anywhere in the
  interface.
- Do not use glossy or 3D effects, skeuomorphism, or dated default
  Material styling.
- Distinguish wallets through their names and icons. If users choose
  wallet colors, offer only shades from the defined green palette.
- Differentiate deposits and withdrawals with plus/minus signs and
  directional icons.
- Visually separate original currency balances from converted wallet
  totals.

## Quality Assurance

Include automated tests covering:

- Wallet creation with and without targets.
- Target amount and target currency validation.
- Multi-currency balance calculations.
- Currency conversion and target progress calculations.
- Currency-specific transaction validation.
- Monetary precision and rounding.
- Allocation validation, including exact totals and duplicate-wallet
  prevention.
- Atomic batch operations.
- Ledger balance calculations and reversal rules.
- Synchronization retries and idempotency.
- Offline conflicts across multiple devices.
- Concurrent withdrawals and negative-balance prevention.
- Wallet editing and archiving conflicts.
- Transactions added offline to wallets archived elsewhere.
- Exchange-rate API failures and unavailable network conditions.
- Authentication and user data isolation.
- Database security policies and access restrictions.

## Project Documentation

The project should include:

- Complete SQL migrations for tables, constraints, policies, and
  PostgreSQL functions.
- A clean, feature-based application structure.
- Centralized theme, typography, and design tokens.
- A README containing setup instructions, environment configuration,
  and development guidelines.
- A security checklist covering authentication, database permissions,
  encryption, and synchronization.

## Overall Goal

Build Stash as a reliable, secure, and beautifully designed personal
savings tracker that makes managing multiple savings goals and
currencies simple and transparent. Users should be able to manage their
wallets anywhere, even without an internet connection, while seeing an
up-to-date converted valuation of their savings whenever current
exchange rates are available.
