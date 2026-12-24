"use client";

import type { AnalyticsReport } from "@/lib/finance/reports";
import { formatRupees } from "@/lib/finance/format";

export async function exportReportToXlsx(report: AnalyticsReport) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();

  const summaryRows = [
    ["Paisa Personal Finance Report", report.period.label],
    ["Period Range", `${report.period.startDate} to ${report.period.endDateInclusive}`],
    [],
    ["Metric", "Value"],
    ["Total Income", report.summary.totalIncome],
    ["Total Expenses", report.summary.totalExpenses],
    ["Net Savings", report.summary.netSavings],
    ["Savings Rate (%)", `${report.summary.savingsRate}%`],
    ["Total Debt Borrowed", report.summary.totalDebt],
    ["Outstanding Debt", report.summary.outstandingDebt],
    ["Total Receivables", report.summary.totalReceivables],
    ["Total Assets", report.netWorth.totalAssets],
    ["Total Liabilities", report.netWorth.totalLiabilities],
    ["Net Worth", report.summary.netWorth],
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(summaryRows),
    "Summary"
  );

  const txRows = [
    ["Date", "Type", "Category", "Description", "Mode", "Amount (INR)"],
    ...report.exportTransactions.map((tx) => [
      tx.date,
      tx.type,
      tx.category,
      tx.description,
      tx.mode,
      tx.amount,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(txRows),
    "Transactions"
  );

  const loanRows = [
    [
      "Lender",
      "Type",
      "Principal",
      "Principal Paid",
      "Interest Paid",
      "Outstanding",
      "Monthly EMI",
      "Remaining Months",
      "Status",
    ],
    ...report.loans.items.map((l) => [
      l.lenderName,
      l.loanType,
      l.principalAmount,
      l.principalPaid,
      l.interestPaid,
      l.outstandingBalance,
      l.emiAmount,
      l.remainingMonths,
      l.status,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(loanRows),
    "Loans"
  );

  const portfolioRows = [
    ["Savings Accounts"],
    ["Account", "Bank", "Type", "Balance", "Status"],
    ...report.savingsAndChitty.accounts.map((a) => [
      a.accountName,
      a.bankName ?? "—",
      a.accountType,
      a.currentBalance,
      a.status,
    ]),
    [],
    ["Money Lent Receivables"],
    ["Person", "Total Lent", "Received", "Outstanding"],
    ...report.lending.personWise.map((p) => [
      p.personName,
      p.totalLent,
      p.totalReceived,
      p.outstanding,
    ]),
    [],
    ["Insurance Policies"],
    ["Policy", "Company", "Type", "Coverage", "Annual Premium", "Renewal Date", "Status"],
    ...report.insurance.policies.map((pol) => [
      pol.policyName,
      pol.companyName,
      pol.policyType,
      pol.coverageAmount ?? "—",
      pol.annualEquivalent,
      pol.renewalDate ?? "—",
      pol.status,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(portfolioRows),
    "Assets & Protection"
  );

  const slug = report.period.startDate;
  XLSX.writeFile(workbook, `paisa-report-${slug}.xlsx`);
}

export async function exportReportToPdf(report: AnalyticsReport) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const olive: [number, number, number] = [102, 114, 54];

  doc.setFontSize(18);
  doc.setTextColor(...olive);
  doc.text("Paisa Personal Finance Report", 40, 46);

  doc.setFontSize(10);
  doc.setTextColor(90, 95, 85);
  doc.text(
    `Period: ${report.period.label} (${report.period.startDate} to ${report.period.endDateInclusive})`,
    40,
    64
  );

  autoTable(doc, {
    startY: 82,
    head: [["Financial Summary", "Amount", "Balance Sheet & Debt", "Amount"]],
    body: [
      [
        "Total Income",
        formatRupees(report.summary.totalIncome),
        "Total Assets",
        formatRupees(report.netWorth.totalAssets),
      ],
      [
        "Total Expenses",
        formatRupees(report.summary.totalExpenses),
        "Outstanding Debt",
        formatRupees(report.summary.outstandingDebt),
      ],
      [
        "Net Savings",
        formatRupees(report.summary.netSavings),
        "Receivables",
        formatRupees(report.summary.totalReceivables),
      ],
      [
        "Savings Rate",
        `${report.summary.savingsRate}%`,
        "Net Worth",
        formatRupees(report.summary.netWorth),
      ],
    ],
    headStyles: { fillColor: olive },
    styles: { fontSize: 9 },
  });

  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 200;

  if (report.incomeAndExpense.expenseCategories.length > 0) {
    autoTable(doc, {
      startY: afterSummaryY + 18,
      head: [["Expense Category", "Amount"]],
      body: report.incomeAndExpense.expenseCategories.map((c) => [
        c.name,
        formatRupees(c.amount),
      ]),
      headStyles: { fillColor: olive },
      styles: { fontSize: 9 },
    });
  }

  const afterCatY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? afterSummaryY + 18;

  if (report.exportTransactions.length > 0) {
    autoTable(doc, {
      startY: afterCatY + 18,
      head: [["Date", "Type", "Category", "Description", "Mode", "Amount"]],
      body: report.exportTransactions.slice(0, 80).map((tx) => [
        tx.date,
        tx.type,
        tx.category,
        tx.description,
        tx.mode,
        formatRupees(tx.amount),
      ]),
      headStyles: { fillColor: olive },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`paisa-report-${report.period.startDate}.pdf`);
}
