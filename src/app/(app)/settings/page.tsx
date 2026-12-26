import { Suspense } from "react";
import { io } from "next/cache";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { getSettingsPageData } from "@/lib/finance/settings";

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsFallback />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  await io();
  const data = await getSettingsPageData();
  return <SettingsWorkspace initialData={data} />;
}

function SettingsFallback() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-16 w-64 animate-pulse rounded-2xl bg-surface" />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <div className="hidden h-96 animate-pulse rounded-3xl border border-border bg-surface lg:block" />
        <div className="space-y-5">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-3xl border border-border bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
