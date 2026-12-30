import { Suspense } from "react";
import { io } from "next/cache";
import { UpcomingPaymentsManager } from "@/components/upcoming/upcoming-payments-manager";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import {
  getDefaultUpcomingMonth,
  getUpcomingPaymentsForMonth,
} from "@/lib/finance/upcoming";

type UpcomingPageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

export default function UpcomingPage({ searchParams }: UpcomingPageProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-64 animate-pulse rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading upcoming payments…
        </div>
      }
    >
      <UpcomingContent searchParams={searchParams} />
    </Suspense>
  );
}

async function UpcomingContent({ searchParams }: UpcomingPageProps) {
  const params = await searchParams;
  await io();

  const rawMonth = Array.isArray(params.month) ? undefined : params.month;
  const targetMonth =
    rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)
      ? rawMonth
      : getDefaultUpcomingMonth();

  const [data, accounts] = await Promise.all([
    getUpcomingPaymentsForMonth(targetMonth),
    getUserPaymentAccounts(),
  ]);
  return <UpcomingPaymentsManager data={data} accounts={accounts} />;
}
