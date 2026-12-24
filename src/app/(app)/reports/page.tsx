import { Suspense } from "react";
import { io } from "next/cache";
import { resolveReportPeriod } from "@/lib/finance/report-period";
import { getAnalyticsReport } from "@/lib/finance/reports";
import { ReportsDashboard } from "@/components/reports/reports-dashboard";

type ReportsPageProps = {
  searchParams: Promise<{
    period?: string | string[];
    month?: string | string[];
    year?: string | string[];
    quarter?: string | string[];
    from?: string | string[];
    to?: string | string[];
  }>;
};

export default function ReportsPage({ searchParams }: ReportsPageProps) {
  return (
    <Suspense fallback={<ReportsFallback />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsContent({ searchParams }: ReportsPageProps) {
  const params = await searchParams;
  await io();

  const period = resolveReportPeriod(params);
  const report = await getAnalyticsReport(period);

  return <ReportsDashboard report={report} />;
}

function ReportsFallback() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-16 w-64 animate-pulse rounded-2xl bg-surface" />
      <div className="h-16 animate-pulse rounded-3xl border border-border bg-surface" />
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-3xl border border-border bg-surface" />
    </div>
  );
}
