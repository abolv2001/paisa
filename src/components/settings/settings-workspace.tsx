"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  FolderKanban,
  HelpCircle,
  Info,
  Laptop,
  LayoutDashboard,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  addCategoryAction,
  changePasswordAction,
  deleteAccountDataAction,
  deleteUnusedCategoryAction,
  fetchAllExportDataAction,
  permanentlyDeleteTrashedRecordAction,
  renameCategoryAction,
  restoreTrashedRecordAction,
  saveUserPreferencesAction,
  signOutOtherSessionsAction,
  toggleCategoryDisabledAction,
  updateProfileInfoAction,
  updateThemePreferenceAction,
} from "@/app/actions/settings";
import { Logo } from "@/components/brand/logo";
import { DashboardCustomizationSection } from "@/components/settings/dashboard-customization-section";
import { formatTransactionDate } from "@/lib/finance/format";
import type {
  CategoryItem,
  SettingsPageData,
  TrashedRecordItem,
  UserPreferences,
} from "@/lib/finance/settings-types";
import { DEFAULT_REPORT_CUSTOMIZATION } from "@/lib/finance/settings-types";
import { normalizePaymentAccountId } from "@/lib/finance/accounts";

const SECTIONS = [
  { id: "account", label: "Account & Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "general", label: "General Preferences", icon: Sliders },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "categories", label: "Categories", icon: FolderKanban },
  { id: "data", label: "Data Management", icon: Database },
  { id: "security", label: "Security & Privacy", icon: Shield },
  { id: "dashboard-customization", label: "Dashboard Layout", icon: LayoutDashboard },
  { id: "reports-customization", label: "Reports Visibility", icon: Sliders },
  { id: "payment", label: "Payment Defaults", icon: CreditCard },
  { id: "about", label: "About Paiസ", icon: Info },
] as const;

export function SettingsWorkspace({
  initialData,
}: {
  initialData: SettingsPageData;
}) {
  const { theme, setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; message: string } | null>(null);

  // 1. Account & Profile
  const [fullName, setFullName] = useState(initialData.profile.fullName);
  const [phone, setPhone] = useState(initialData.profile.phone);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialData.profile.avatarUrl
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  // 2–4, 8–9. Preferences
  const [prefs, setPrefs] = useState<UserPreferences>(initialData.preferences);

  // 4. Browser Notification permission
  const [notifOverride, setNotifOverride] = useState<string | null>(null);
  const browserNotifPermission = useSyncExternalStore(
    () => () => {},
    () => ("Notification" in window ? Notification.permission : "unsupported"),
    () => "default"
  );
  const notifPermission = notifOverride ?? browserNotifPermission;

  // 5. Category Management
  const [catTab, setCatTab] = useState<"income" | "expense" | "loan" | "savings">(
    "expense"
  );
  const [newCatName, setNewCatName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  // 6. Data Management
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exporting, setExporting] = useState<"excel" | "pdf" | null>(null);
  const isOnline = useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true
  );
  const pendingOfflineCount = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    },
    () => {
      try {
        const queued = window.localStorage.getItem("paisa_pending_offline_tx");
        return queued ? (JSON.parse(queued) as unknown[]).length : 0;
      } catch {
        return 0;
      }
    },
    () => 0
  );
  const [confirmPermanentDelete, setConfirmPermanentDelete] =
    useState<TrashedRecordItem | null>(null);

  // 10. About modals
  const [legalModal, setLegalModal] = useState<"privacy" | "terms" | null>(null);
  const [newAccountName, setNewAccountName] = useState("");

  function notify(ok: boolean, message: string) {
    setToast({ ok, message });
  }

  function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 250_000) {
      notify(false, "Please choose an image smaller than 250 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function savePreferences(nextPrefs: UserPreferences) {
    setPrefs(nextPrefs);
    startTransition(async () => {
      const res = await saveUserPreferencesAction(nextPrefs);
      notify(res.ok, res.message);
    });
  }

  async function handleExportAllExcel(useCustomRange: boolean) {
    setExporting("excel");
    try {
      const payload = await fetchAllExportDataAction(
        useCustomRange ? { from: exportFrom || undefined, to: exportTo || undefined } : undefined
      );
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(payload.transactions),
        "Transactions"
      );
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.loans), "Loans");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.savings), "Savings");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.chitties), "Chitties");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.lending), "Money Lent");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.insurance), "Insurance");
      XLSX.writeFile(wb, `paisa-data-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
      notify(true, "Excel export downloaded.");
    } catch {
      notify(false, "Failed to export data to Excel.");
    } finally {
      setExporting(null);
    }
  }

  async function handleExportPdf(useCustomRange: boolean) {
    setExporting("pdf");
    try {
      const payload = await fetchAllExportDataAction(
        useCustomRange ? { from: exportFrom || undefined, to: exportTo || undefined } : undefined
      );
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const olive: [number, number, number] = [102, 114, 54];

      doc.setFontSize(18);
      doc.setTextColor(...olive);
      doc.text("Paisa Data Export", 40, 44);
      doc.setFontSize(10);
      doc.setTextColor(90, 95, 85);
      doc.text(
        useCustomRange && (exportFrom || exportTo)
          ? `Range: ${exportFrom || "Start"} to ${exportTo || "Today"}`
          : `Generated on ${new Date().toISOString().slice(0, 10)}`,
        40,
        62
      );

      autoTable(doc, {
        startY: 80,
        head: [["Date", "Type", "Description", "Mode", "Amount"]],
        body: payload.transactions.slice(0, 100).map((t) => [
          t.transaction_date,
          t.transaction_type,
          t.description,
          t.payment_mode ?? "—",
          String(t.amount),
        ]),
        headStyles: { fillColor: olive },
        styles: { fontSize: 8 },
      });

      doc.save(`paisa-report-export-${new Date().toISOString().slice(0, 10)}.pdf`);
      notify(true, "PDF export downloaded.");
    } catch {
      notify(false, "Failed to export PDF.");
    } finally {
      setExporting(null);
    }
  }

  async function requestBrowserNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      notify(false, "Browser notifications are not supported in this browser.");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifOverride(perm);
    notify(
      perm === "granted",
      perm === "granted"
        ? "Browser notifications enabled."
        : "Browser notification permission was not granted."
    );
  }

  const filteredCategories: CategoryItem[] = initialData.categories.filter(
    (c) => c.categoryType === catTab
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Workspace Preferences
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Manage your profile, appearance, categories, data exports, and dashboard layout.
          </p>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            toast.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {toast.message}
          </span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setToast(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Mobile horizontal section nav */}
      <nav
        aria-label="Settings sections"
        className="flex gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium transition hover:bg-primary-soft hover:text-primary"
          >
            <Icon size={14} />
            {label}
          </a>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        {/* Desktop sticky section nav */}
        <aside className="hidden lg:block">
          <nav
            aria-label="Settings sections"
            className="sticky top-6 space-y-1 rounded-3xl border border-border bg-surface p-3 shadow-xs"
          >
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted transition hover:bg-primary-soft hover:text-primary"
              >
                <Icon size={16} />
                {label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="space-y-6">
          {/* 1. Account & Profile */}
          <section
            id="account"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Account"
              title="Account & Profile"
              subtitle="Personal details, profile photo, and account lifecycle"
            />

            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    className="h-16 w-16 rounded-2xl border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-xl font-bold text-primary">
                    {(fullName || initialData.user.email || "P")[0].toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold transition hover:bg-primary-soft">
                    <Upload size={13} />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl(null)}
                      className="ml-2 text-xs text-muted underline hover:text-foreground"
                    >
                      Remove
                    </button>
                  )}
                  <p className="text-[11px] text-muted">PNG/JPG under 250 KB</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="text-xs font-medium text-muted">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm outline-none focus-visible:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-email" className="text-xs font-medium text-muted">
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  value={initialData.user.email}
                  className="min-h-10 w-full rounded-xl border border-border bg-background/60 px-3.5 text-sm text-muted outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-phone" className="text-xs font-medium text-muted">
                  Phone Number
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional"
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm outline-none focus-visible:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted">
                  Account Created Date
                </span>
                <p className="flex min-h-10 items-center rounded-xl border border-border bg-background/60 px-3.5 text-sm text-muted">
                  {formatTransactionDate(initialData.user.createdAt.slice(0, 10))}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex flex-wrap gap-2">
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-primary-soft"
                  >
                    <LogOut size={15} />
                    Logout
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm font-medium text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <Trash2 size={15} />
                  Delete Account
                </button>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await updateProfileInfoAction({
                      fullName,
                      phone,
                      avatarUrl,
                    });
                    notify(res.ok, res.message);
                  })
                }
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                Save Profile
              </button>
            </div>
          </section>

          {/* 2. Appearance */}
          <section
            id="appearance"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Theme & Density"
              title="Appearance"
              subtitle="Choose light, dark, or system theme and workspace spacing"
            />

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["light", "Light Mode", Sun],
                  ["dark", "Dark Mode", Moon],
                  ["system", "System Theme", Monitor],
                ] as const
              ).map(([value, label, Icon]) => {
                const active = (theme ?? initialData.profile.theme) === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setTheme(value);
                      startTransition(async () => {
                        const res = await updateThemePreferenceAction(value);
                        notify(res.ok, res.message);
                      });
                    }}
                    className={`flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                      active
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-background hover:bg-primary-soft/50"
                    }`}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4">
              <div>
                <p className="text-sm font-semibold">Layout Density</p>
                <p className="text-xs text-muted">
                  Choose between Comfortable spacing or Compact tables &amp; cards.
                </p>
              </div>
              <div className="flex gap-1.5 rounded-xl bg-surface p-1">
                {(["comfortable", "compact"] as const).map((density) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() =>
                      savePreferences({ ...prefs, layoutDensity: density })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      prefs.layoutDensity === density
                        ? "bg-primary text-primary-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {density}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3. General Preferences */}
          <section
            id="general"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Formatting & Defaults"
              title="General Preferences"
              subtitle="Currency, number formatting, date format, and default periods"
            />

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted">Currency</span>
                <p className="flex min-h-10 items-center rounded-xl border border-border bg-background/60 px-3.5 text-sm font-medium">
                  INR (₹) — Indian Rupee
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted">Language</span>
                <p className="flex min-h-10 items-center rounded-xl border border-border bg-background/60 px-3.5 text-sm font-medium">
                  English
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="date-format" className="text-xs font-medium text-muted">
                  Date Format
                </label>
                <select
                  id="date-format"
                  value={prefs.dateFormat}
                  onChange={(e) =>
                    savePreferences({
                      ...prefs,
                      dateFormat: e.target.value as UserPreferences["dateFormat"],
                    })
                  }
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
                >
                  <option value="DD MMM YYYY">24 Dec 2026 (DD MMM YYYY)</option>
                  <option value="DD/MM/YYYY">24/12/2026 (DD/MM/YYYY)</option>
                  <option value="YYYY-MM-DD">2026-12-24 (YYYY-MM-DD)</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-medium">Indian Number Format</p>
                  <p className="text-xs text-muted">Format as ₹1,00,000</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.indianNumberFormat}
                  onChange={(e) =>
                    savePreferences({
                      ...prefs,
                      indianNumberFormat: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="default-reports-period" className="text-xs font-medium text-muted">
                  Default Reports Period
                </label>
                <select
                  id="default-reports-period"
                  value={prefs.defaultReportsPeriod}
                  onChange={(e) =>
                    savePreferences({
                      ...prefs,
                      defaultReportsPeriod: e.target.value as UserPreferences["defaultReportsPeriod"],
                    })
                  }
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="default-dashboard-period" className="text-xs font-medium text-muted">
                  Default Dashboard Period
                </label>
                <select
                  id="default-dashboard-period"
                  value={prefs.defaultDashboardPeriod}
                  onChange={(e) =>
                    savePreferences({
                      ...prefs,
                      defaultDashboardPeriod: e.target.value as UserPreferences["defaultDashboardPeriod"],
                    })
                  }
                  className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>
          </section>

          {/* 4. Notifications */}
          <section
            id="notifications"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Reminders"
              title="Notifications"
              subtitle="Configure EMI & insurance reminder alerts and browser permissions"
            />

            <div className="mt-5 space-y-3">
              {(
                [
                  ["emiReminders", "EMI Reminders", "Notify before upcoming loan EMIs"],
                  ["insuranceReminders", "Insurance Reminders", "Notify before policy renewal dates"],
                  ["threeDaysBefore", "3 Days Before", "Send reminder 3 days prior"],
                  ["oneDayBefore", "1 Day Before", "Send reminder 1 day prior"],
                  ["dueDate", "Due Date", "Send reminder on the due date"],
                  ["overdue", "Overdue Alerts", "Highlight missed or overdue payments"],
                ] as const
              ).map(([key, label, desc]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-background px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted">{desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.notifications[key]}
                    onChange={(e) =>
                      savePreferences({
                        ...prefs,
                        notifications: {
                          ...prefs.notifications,
                          [key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </label>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Browser Notification Permission</p>
                  <p className="text-xs text-muted capitalize">
                    Current status: <span className="font-semibold text-foreground">{notifPermission}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestBrowserNotifications}
                  className="inline-flex min-h-9 items-center rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold transition hover:bg-primary-soft"
                >
                  {notifPermission === "granted" ? "Permission Granted" : "Enable Browser Alerts"}
                </button>
              </div>
            </div>
          </section>

          {/* 5. Category Management */}
          <section
            id="categories"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Taxonomy"
              title="Category Management"
              subtitle="Add, rename, or disable categories. Categories used in transactions are protected from deletion."
            />

            <div className="mt-5 flex flex-wrap gap-1.5 rounded-2xl bg-background p-1">
              {(
                [
                  ["expense", "Expense Categories"],
                  ["income", "Income Categories"],
                  ["loan", "Loan Categories"],
                  ["savings", "Savings Categories"],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCatTab(tab)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    catTab === tab
                      ? "bg-primary text-primary-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(catTab === "income" || catTab === "expense") ? (
              <div className="mt-4 space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startTransition(async () => {
                      const res = await addCategoryAction({
                        name: newCatName,
                        categoryType: catTab,
                      });
                      if (res.ok) setNewCatName("");
                      notify(res.ok, res.message);
                    });
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder={`Add new ${catTab} category…`}
                    className="min-h-10 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm outline-none focus-visible:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={isPending || !newCatName.trim()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Plus size={15} />
                    Add Category
                  </button>
                </form>

                {filteredCategories.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted">
                    No custom {catTab} categories saved yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-2xl border border-border bg-background">
                    {filteredCategories.map((cat) => (
                      <li
                        key={cat.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          {editingCatId === cat.id ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={editingCatName}
                                onChange={(e) => setEditingCatName(e.target.value)}
                                className="min-h-9 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus-visible:border-primary"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () => {
                                    const res = await renameCategoryAction({
                                      categoryId: cat.id,
                                      name: editingCatName,
                                    });
                                    if (res.ok) setEditingCatId(null);
                                    notify(res.ok, res.message);
                                  })
                                }
                                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCatId(null)}
                                className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-medium ${
                                  cat.isDisabled ? "line-through text-muted" : ""
                                }`}
                              >
                                {cat.name}
                              </span>
                              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted">
                                {cat.usageCount} tx
                              </span>
                              {cat.isDisabled && (
                                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                  Disabled
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            title="Edit category"
                            className="rounded-lg border border-border bg-surface p-1.5 text-muted hover:text-primary"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                const res = await toggleCategoryDisabledAction({
                                  categoryId: cat.id,
                                  isDisabled: !cat.isDisabled,
                                });
                                notify(res.ok, res.message);
                              })
                            }
                            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-primary-soft"
                          >
                            {cat.isDisabled ? "Enable" : "Disable"}
                          </button>
                          <button
                            type="button"
                            disabled={cat.usageCount > 0}
                            title={
                              cat.usageCount > 0
                                ? "Used in transactions — disable instead"
                                : "Delete unused category"
                            }
                            onClick={() =>
                              startTransition(async () => {
                                const res = await deleteUnusedCategoryAction(cat.id);
                                notify(res.ok, res.message);
                              })
                            }
                            className="rounded-lg border border-border bg-surface p-1.5 text-rose-600 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-border bg-background p-4">
                <p className="mb-3 text-xs text-muted">
                  System-supported {catTab} categories used across Paiസ ledgers:
                </p>
                <div className="flex flex-wrap gap-2">
                  {(catTab === "loan" ? initialData.loanTypes : initialData.savingsTypes).map(
                    (item) => (
                      <span
                        key={item}
                        className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium"
                      >
                        {item}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 6. Data Management */}
          <section
            id="data"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Exports, Sync & Trash"
              title="Data Management"
              subtitle="Manual exports, recycle bin recovery, and live Supabase sync status"
            />

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-background p-4">
                <p className="text-sm font-semibold">Full Data Export</p>
                <p className="mt-1 text-xs text-muted">
                  Download all your records or a PDF summary.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportAllExcel(false)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <FileSpreadsheet size={14} />
                    Export All to Excel
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportPdf(false)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold hover:bg-primary-soft disabled:opacity-50"
                  >
                    <Download size={14} />
                    Export Reports to PDF
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-background p-4">
                <p className="text-sm font-semibold">Custom Date Range Export</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    aria-label="Export from date"
                    value={exportFrom}
                    onChange={(e) => setExportFrom(e.target.value)}
                    className="min-h-9 rounded-xl border border-border bg-surface px-2.5 text-xs"
                  />
                  <input
                    type="date"
                    aria-label="Export to date"
                    value={exportTo}
                    onChange={(e) => setExportTo(e.target.value)}
                    className="min-h-9 rounded-xl border border-border bg-surface px-2.5 text-xs"
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportAllExcel(true)}
                    className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-primary-soft"
                  >
                    Range Excel
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportPdf(true)}
                    className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-primary-soft"
                  >
                    Range PDF
                  </button>
                </div>
              </div>
            </div>

            {/* Sync & Offline Status */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <RefreshCw size={15} className="text-primary" />
                  Data Sync Status
                </span>
                <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {isOnline ? "Synced with Supabase" : "Offline"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3 text-sm">
                <span className="font-medium">Pending Offline Transactions</span>
                <span className="font-semibold text-muted">{pendingOfflineCount} pending</span>
              </div>
            </div>

            {/* Trash / Recycle Bin */}
            <div className="mt-5 space-y-3">
              <h3 className="text-sm font-semibold">
                Trash / Recycle Bin ({initialData.trashedRecords.length})
              </h3>
              {initialData.trashedRecords.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted">
                  Recycle bin is empty. Deleted records appear here for recovery.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-2xl border border-border bg-background">
                  {initialData.trashedRecords.map((item) => (
                    <li
                      key={`${item.table}-${item.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          <span className="mr-2 rounded-md bg-surface px-2 py-0.5 text-[11px] text-muted">
                            {item.moduleLabel}
                          </span>
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">{item.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await restoreTrashedRecordAction({
                                table: item.table,
                                recordId: item.id,
                              });
                              notify(res.ok, res.message);
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold hover:bg-primary-soft"
                        >
                          <RotateCcw size={13} />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPermanentDelete(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300"
                        >
                          <Trash2 size={13} />
                          Delete Forever
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* 7. Security & Privacy */}
          <section
            id="security"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Protection"
              title="Security & Privacy"
              subtitle="Password management, active sessions, and Row-Level Security"
            />

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await changePasswordAction({
                      newPassword,
                      confirmPassword,
                    });
                    if (res.ok) {
                      setNewPassword("");
                      setConfirmPassword("");
                    }
                    notify(res.ok, res.message);
                  });
                }}
                className="space-y-3 rounded-2xl border border-border bg-background p-4"
              >
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Lock size={15} className="text-primary" />
                  Change Password
                </p>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm outline-none focus-visible:border-primary"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm outline-none focus-visible:border-primary"
                />
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex min-h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"
                >
                  Update Password
                </button>
              </form>

              <div className="space-y-3 rounded-2xl border border-border bg-background p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Laptop size={15} className="text-primary" />
                  Active Sessions
                </p>
                <p className="text-xs text-muted">
                  Current session authenticated for{" "}
                  <span className="font-semibold text-foreground">
                    {initialData.user.email}
                  </span>
                  {initialData.user.lastSignInAt &&
                    ` · Last sign-in ${formatTransactionDate(
                      initialData.user.lastSignInAt.slice(0, 10)
                    )}`}
                  .
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await signOutOtherSessionsAction();
                      notify(res.ok, res.message);
                    })
                  }
                  className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold hover:bg-primary-soft"
                >
                  Logout From Other Devices
                </button>
                <div className="border-t border-border pt-3 text-xs text-muted">
                  All records are isolated per account using Supabase Row-Level Security (RLS).
                </div>
              </div>
            </div>
          </section>

          {/* 8. Dashboard Customization */}
          <DashboardCustomizationSection
            savedValue={prefs.dashboard}
            previewStats={initialData.dashboardPreviewStats}
            isSaving={isPending}
            onSave={async (nextDashboard) => {
              const nextPrefs = { ...prefs, dashboard: nextDashboard };
              setPrefs(nextPrefs);
              const res = await saveUserPreferencesAction(nextPrefs);
              notify(res.ok, res.message);
            }}
          />

          {/* 8b. Reports Page Visibility */}
          <section
            id="reports-customization"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle
                eyebrow="Reports Page"
                title="Reports Section Visibility"
                subtitle="Choose which sections appear on your Reports page"
              />
              <button
                type="button"
                onClick={() =>
                  savePreferences({
                    ...prefs,
                    reports: DEFAULT_REPORT_CUSTOMIZATION,
                  })
                }
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold hover:bg-primary-soft"
              >
                <RotateCcw size={13} />
                Show All
              </button>
            </div>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {prefs.reports.sections.map((section) => (
                <label
                  key={section.id}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-sm"
                >
                  <span className="font-medium">{section.label}</span>
                  <input
                    type="checkbox"
                    checked={section.visible}
                    onChange={(e) =>
                      savePreferences({
                        ...prefs,
                        reports: {
                          sections: prefs.reports.sections.map((item) =>
                            item.id === section.id
                              ? { ...item, visible: e.target.checked }
                              : item
                          ),
                        },
                      })
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* 9. Default Payment Preferences & Custom Accounts */}
          <section
            id="payment"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <SectionTitle
              eyebrow="Accounts & Quick Entry"
              title="My Bank & Cash Accounts"
              subtitle="Add or remove your own bank/cash accounts (e.g. HDFC, SBI, SIB, CASH) shown across Transactions, Loans, Credit, and Reports"
            />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const label = newAccountName.trim();
                const id = normalizePaymentAccountId(label);
                if (!label || !id) {
                  notify(false, "Enter a valid account name (letters or numbers).");
                  return;
                }
                if (prefs.paymentAccounts.some((a) => a.id === id)) {
                  notify(false, "That account already exists.");
                  return;
                }
                setNewAccountName("");
                savePreferences({
                  ...prefs,
                  paymentAccounts: [...prefs.paymentAccounts, { id, label }],
                });
              }}
              className="mt-5 flex flex-wrap gap-2"
            >
              <input
                type="text"
                maxLength={36}
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="Add account (e.g. HDFC, SBI, GPAY)"
                className="min-h-10 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm outline-none focus-visible:border-primary"
              />
              <button
                type="submit"
                disabled={isPending || !newAccountName.trim()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Plus size={15} />
                Add Account
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {prefs.paymentAccounts.map((account) => (
                <div
                  key={account.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 text-sm font-semibold"
                >
                  <span>{account.label}</span>
                  {prefs.paymentAccounts.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove ${account.label}`}
                      onClick={() =>
                        savePreferences({
                          ...prefs,
                          paymentAccounts: prefs.paymentAccounts.filter(
                            (a) => a.id !== account.id
                          ),
                        })
                      }
                      className="rounded-md p-0.5 text-muted hover:text-rose-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <p className="text-sm font-semibold">Default Payment Mode</p>
              <p className="mt-0.5 text-xs text-muted">
                Pre-selected payment mode preference
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ["cash", "Cash"],
                    ["upi", "UPI"],
                    ["bank_transfer", "Bank Transfer"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      savePreferences({ ...prefs, defaultPaymentMode: mode })
                    }
                    className={`rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                      prefs.defaultPaymentMode === mode
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-background hover:bg-primary-soft/50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 10. About Paiസ */}
          <section
            id="about"
            className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-7"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Logo />
                <div>
                  <p className="text-sm font-semibold">Paiസ Personal Finance</p>
                  <p className="text-xs text-muted">Version 0.1.0</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="mailto:support@paisa.app?subject=Paisa%20Support"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold hover:bg-primary-soft"
                >
                  <HelpCircle size={14} />
                  Help &amp; Support
                </a>
                <button
                  type="button"
                  onClick={() => setLegalModal("privacy")}
                  className="inline-flex min-h-9 items-center rounded-xl border border-border bg-background px-3.5 text-xs font-semibold hover:bg-primary-soft"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal("terms")}
                  className="inline-flex min-h-9 items-center rounded-xl border border-border bg-background px-3.5 text-xs font-semibold hover:bg-primary-soft"
                >
                  Terms &amp; Conditions
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Confirmation: Delete Account */}
      {confirmDeleteAccount && (
        <ConfirmDialog
          title="Delete Account & Financial Data?"
          description="This will soft-delete your transactions, loans, savings, chitties, lending, and insurance records and sign you out immediately. This action should only be taken if you no longer wish to use this workspace."
          confirmLabel="Yes, Delete My Data"
          onCancel={() => setConfirmDeleteAccount(false)}
          onConfirm={() => {
            setConfirmDeleteAccount(false);
            startTransition(async () => {
              await deleteAccountDataAction();
            });
          }}
        />
      )}

      {/* Confirmation: Permanently Delete Trashed Record */}
      {confirmPermanentDelete && (
        <ConfirmDialog
          title={`Permanently delete "${confirmPermanentDelete.title}"?`}
          description="This record will be permanently removed from Supabase and cannot be restored."
          confirmLabel="Delete Forever"
          onCancel={() => setConfirmPermanentDelete(null)}
          onConfirm={() => {
            const target = confirmPermanentDelete;
            setConfirmPermanentDelete(null);
            startTransition(async () => {
              const res = await permanentlyDeleteTrashedRecordAction({
                table: target.table,
                recordId: target.id,
              });
              notify(res.ok, res.message);
            });
          }}
        />
      )}

      {/* Legal Info Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-semibold">
                {legalModal === "privacy" ? "Privacy Policy" : "Terms & Conditions"}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1.5 text-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-muted">
              {legalModal === "privacy" ? (
                <p>
                  Your financial records are stored exclusively in your authenticated Supabase account protected by Row-Level Security (RLS). Paiസ does not sell, share, or monetize your personal financial data.
                </p>
              ) : (
                <p>
                  Paiസ is provided as a personal finance tracking tool. You retain full ownership of all financial entries you record and may export or delete your records at any time.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionTitle({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-lg font-semibold">{title}</h2>
      <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
    </div>
  );
}

function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
            <AlertTriangle size={20} />
          </span>
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            <p className="mt-1.5 text-xs leading-5 text-muted">{description}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 rounded-xl border border-border px-4 text-sm font-medium hover:bg-primary-soft"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-10 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
