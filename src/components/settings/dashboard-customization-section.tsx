"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { formatRupees } from "@/lib/finance/format";
import {
  DEFAULT_DASHBOARD_CUSTOMIZATION,
  type DashboardCardId,
  type DashboardCustomization,
  type SettingsPageData,
} from "@/lib/finance/settings-types";

export function DashboardCustomizationSection({
  savedValue,
  previewStats,
  onSave,
  isSaving,
}: {
  savedValue: DashboardCustomization;
  previewStats: SettingsPageData["dashboardPreviewStats"];
  onSave: (next: DashboardCustomization) => Promise<void>;
  isSaving: boolean;
}) {
  const [draft, setDraft] = useState<DashboardCustomization>(savedValue);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedValue);

  function moveItem<T>(list: T[], from: number, to: number) {
    if (to < 0 || to >= list.length || from === to) return list;
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    return copy;
  }

  function toggleCard(id: string) {
    setDraft((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === id ? { ...c, visible: !c.visible } : c
      ),
    }));
  }

  function toggleChart(id: string) {
    setDraft((prev) => ({
      ...prev,
      charts: prev.charts.map((c) =>
        c.id === id ? { ...c, visible: !c.visible } : c
      ),
    }));
  }

  function toggleSection(id: string) {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === id ? { ...s, visible: !s.visible } : s
      ),
    }));
  }

  function getPreviewCardValue(id: DashboardCardId): string {
    switch (id) {
      case "total_outstanding_debt":
        return formatRupees(previewStats.outstandingDebt);
      case "monthly_emi":
        return formatRupees(previewStats.monthlyEmi);
      case "total_savings":
        return formatRupees(previewStats.totalSavings);
      case "total_receivables":
        return formatRupees(previewStats.totalReceivables);
      case "total_income":
        return formatRupees(previewStats.totalIncome);
      case "total_expenses":
        return formatRupees(previewStats.totalExpenses);
      case "net_worth":
        return formatRupees(previewStats.netWorth);
      case "total_insurance_premium":
        return "Policy schedule";
      case "upcoming_payments":
        return "Due schedule";
      case "overdue_payments":
        return "Overdue check";
    }
  }

  return (
    <section
      id="dashboard-customization"
      className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Layout &amp; Visibility
          </p>
          <h2 className="mt-1 text-xl font-semibold">Dashboard Customization</h2>
          <p className="mt-1 text-xs text-muted">
            Controls dashboard visibility and card order only. Financial records and calculations are never altered.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPreview(true)}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold transition hover:bg-primary-soft"
        >
          <Eye aria-hidden="true" size={16} />
          Preview Dashboard
        </button>
      </div>

      <div className="mt-6 space-y-7">
        {/* Summary Cards (Drag & Drop + Toggle) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <LayoutGrid size={16} className="text-primary" />
              Summary Cards (Drag to reorder)
            </h3>
            <span className="text-xs text-muted">
              {draft.cards.filter((c) => c.visible).length} of {draft.cards.length} visible
            </span>
          </div>

          <ul className="grid gap-2.5 sm:grid-cols-2">
            {draft.cards.map((card, index) => (
              <li
                key={card.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) {
                    setDraft((prev) => ({
                      ...prev,
                      cards: moveItem(prev.cards, dragIndex, index),
                    }));
                    setDragIndex(null);
                  }
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-sm transition ${
                  card.visible
                    ? "border-border bg-background"
                    : "border-dashed border-border bg-background/40 opacity-65"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <GripVertical
                    aria-hidden="true"
                    size={16}
                    className="shrink-0 cursor-grab text-muted"
                  />
                  <span className="truncate font-medium">{card.label}</span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${card.label} up`}
                    disabled={index === 0}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        cards: moveItem(prev.cards, index, index - 1),
                      }))
                    }
                    className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary disabled:opacity-30"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${card.label} down`}
                    disabled={index === draft.cards.length - 1}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        cards: moveItem(prev.cards, index, index + 1),
                      }))
                    }
                    className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary disabled:opacity-30"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCard(card.id)}
                    aria-pressed={card.visible}
                    className={`ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      card.visible
                        ? "bg-primary-soft text-primary"
                        : "bg-surface text-muted border border-border"
                    }`}
                  >
                    {card.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                    {card.visible ? "Shown" : "Hidden"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Charts Visibility */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <BarChart3 size={16} className="text-primary" />
              Analytics Charts
            </h3>
            <span className="text-xs text-muted">
              {draft.charts.filter((c) => c.visible).length} of {draft.charts.length} visible
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {draft.charts.map((chart) => (
              <label
                key={chart.id}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background px-3.5 py-3 text-sm"
              >
                <span className="font-medium">{chart.label}</span>
                <input
                  type="checkbox"
                  checked={chart.visible}
                  onChange={() => toggleChart(chart.id)}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Dashboard Sections Order & Visibility */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Dashboard Sections Order</h3>
          <ul className="space-y-2">
            {draft.sections.map((section, index) => (
              <li
                key={section.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-2.5 text-sm"
              >
                <span className="font-medium">
                  {index + 1}. {section.label}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Move ${section.label} up`}
                    disabled={index === 0}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        sections: moveItem(prev.sections, index, index - 1),
                      }))
                    }
                    className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary disabled:opacity-30"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.label} down`}
                    disabled={index === draft.sections.length - 1}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        sections: moveItem(prev.sections, index, index + 1),
                      }))
                    }
                    className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary disabled:opacity-30"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className={`ml-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      section.visible
                        ? "bg-primary-soft text-primary"
                        : "border border-border bg-surface text-muted"
                    }`}
                  >
                    {section.visible ? "Visible" : "Hidden"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_DASHBOARD_CUSTOMIZATION)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-primary-soft"
          >
            <RotateCcw size={15} />
            Reset to Default
          </button>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!isDirty || isSaving}
              onClick={() => setDraft(savedValue)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-primary-soft disabled:opacity-45"
            >
              Cancel Changes
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onSave(draft)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              <Save size={15} />
              {isSaving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      {/* Preview Dashboard Modal */}
      {showPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard layout preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 className="text-lg font-semibold">Dashboard Layout Preview</h3>
                <p className="text-xs text-muted">
                  Live preview of your selected sections, card order, and visible charts.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setShowPreview(false)}
                className="rounded-xl border border-border bg-surface p-2 text-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              {draft.sections
                .filter((s) => s.visible)
                .map((section) => (
                  <div key={section.id} className="space-y-3">
                    <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                      {section.label}
                    </p>

                    {section.id === "summary_cards" && (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {draft.cards
                          .filter((c) => c.visible)
                          .map((c) => (
                            <div
                              key={c.id}
                              className="rounded-2xl border border-border bg-surface p-4"
                            >
                              <p className="text-xs text-muted">{c.label}</p>
                              <p className="mt-1.5 text-lg font-semibold">
                                {getPreviewCardValue(c.id)}
                              </p>
                            </div>
                          ))}
                      </div>
                    )}

                    {section.id === "charts" && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {draft.charts
                          .filter((ch) => ch.visible)
                          .map((ch) => (
                            <div
                              key={ch.id}
                              className="flex h-24 items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-4 text-sm font-medium text-muted"
                            >
                              {ch.label}
                            </div>
                          ))}
                      </div>
                    )}

                    {(section.id === "quick_actions" ||
                      section.id === "recent_activity") && (
                      <div className="rounded-2xl border border-border bg-surface p-4 text-xs text-muted">
                        {section.label} section will appear in this position.
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
