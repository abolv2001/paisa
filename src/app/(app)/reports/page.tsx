import { Suspense } from "react";
import { io } from "next/cache";
import { resolveReportPeriod } from "@/lib/finance/report-period";
import { getAnalyticsReport } from "@/lib/finance/reports";
import {
  DEFAULT_REPORT_CUSTOMIZATION,
  mergeUserPreferences,
  type ReportSectionId,
} from "@/lib/finance/settings-types";
import {
  getDefaultUpcomingMonth,
  getUpcomingPaymentsForMonth,
} from "@/lib/finance/upcoming";
import { createClient } from "@/lib/supabase/server";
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
  const targetUpcomingMonth =
    period.mode === "monthly"
      ? `${period.year}-${String(period.month).padStart(2, "0")}`
      : getDefaultUpcomingMonth();

  const supabase = await createClient();
  const [
    report,
    upcomingPayments,
    {
      data: { user },
    },
  ] = await Promise.all([
    getAnalyticsReport(period),
    getUpcomingPaymentsForMonth(targetUpcomingMonth),
    supabase.auth.getUser(),
  ]);

  let visibleSectionIds: ReportSectionId[] =
    DEFAULT_REPORT_CUSTOMIZATION.sections.map((s) => s.id);

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("preferences")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.preferences) {
      const merged = mergeUserPreferences(
        profile.preferences as Parameters<typeof mergeUserPreferences>[0]
      );
      visibleSectionIds = merged.reports.sections
        .filter((s) => s.visible)
        .map((s) => s.id);
    }
  }

  return (
    <ReportsDashboard
      report={report}
      upcomingPayments={upcomingPayments}
      visibleSectionIds={visibleSectionIds}
    />
  );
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
