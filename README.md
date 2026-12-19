# Paiસ

Paiસ is a personal finance management app in development, built with Next.js, React, TypeScript, Tailwind CSS, and Lucide icons.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

Useful checks:

```bash
npm run lint
npm run build
```

## Supabase local configuration

Copy `.env.example` to `.env.local` and provide your Supabase project URL and publishable key. `.env.local` is ignored by Git. Set `NEXT_PUBLIC_SITE_URL` to your deployed app origin in production.

Only use a publishable key in `NEXT_PUBLIC_*` variables. Never put a Supabase secret or service-role key in client-side code or a `NEXT_PUBLIC_*` variable.

For email confirmation, add `http://localhost:3000/auth/callback` to the Supabase project's allowed redirect URLs. Add the deployed `/auth/callback` URL before enabling sign-ups in production.

On sign-in, “Remember me” keeps the session cookie for 30 days; otherwise it lasts for the browser session.

## Database migration

The initial PostgreSQL schema and per-user RLS policies are in `supabase/migrations/20261219130100_initial_schema.sql`. The migration creates profile, category, transaction, savings, loan, chitty, lending, insurance, and recurring-transaction tables, plus derived balance views. It does not seed financial records. The migration was validated in an isolated PostgreSQL-compatible engine, including profile creation, balance calculations, RLS isolation, and cross-user foreign-key checks.

The initial migration has been applied to the configured Supabase project and verified with read-only checks: all 16 tables have RLS and owner policies, all three balance views exist, the signup profile trigger is installed, existing Auth users have profiles, and authenticated users cannot hard-delete records. Do not run this initial migration again. Apply the additive `supabase/migrations/20261219142200_loan_mutation_idempotency.sql` and `supabase/migrations/20261219150000_transaction_payment_accounts.sql` migrations once each in the Supabase SQL editor before using loan entry or the SIB/KOTAK/CANARA transaction account options.

## Project structure

```text
src/
  app/
    (app)/      Protected application pages and shell
      loans/    User-owned loans, EMI entries, and payment history
    (auth)/     Sign-in, sign-up, and password recovery pages
    (setup)/    Protected first-time profile setup
    actions/    Authentication, profile, transaction, loan, and EMI Server Actions
    auth/       Email confirmation callback
  components/
    brand/      Paiસ identity
    layout/     Responsive application shell and navigation
    theme/      Light/dark theme provider and toggle
    transactions/ Income and expense form/history components
    loans/      Loan and EMI payment forms
  lib/
    auth/       Authentication state and safe redirect helpers
    finance/    Category definitions, money/EMI calculations, and finance queries
    supabase/   Browser/server clients and session refresh helper
               Shared application utilities and navigation config
  proxy.ts      Refreshes Supabase auth cookies for Next.js requests
supabase/
  migrations/   Versioned PostgreSQL schema and RLS migrations
```

## Current scope

Email/password sign-up, sign-in, Remember Me, email confirmation, password recovery, sign-out, and protected app routes are configured. The database schema and RLS are applied to the configured Supabase project. Profile setup saves the user's name and optional contact number. Users can add income and expense entries with built-in or custom categories, and view their own recent transaction history. Loan/EMI tracking supports user-entered loan details, flat/reducing-balance EMI estimates (with an optional lender-provided EMI override), linked payment records, and principal-based outstanding balances. Apply the additive loan idempotency migration before using loan entry in Supabase. Savings, chitty, money-lent, insurance, and the remaining setup steps are not implemented yet. No sample account or transaction data is displayed.
