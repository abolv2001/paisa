export type ReportPeriodMode = "monthly" | "quarterly" | "yearly" | "custom";

export type ReportPeriod = {
  mode: ReportPeriodMode;
  year: number;
  month: number;
  quarter: number;
  startDate: string;
  endDateInclusive: string;
  label: string;
  previousStartDate: string;
  previousEndDateInclusive: string;
  previousLabel: string;
  isInvalid: boolean;
};

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getCurrentIstYearMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value ?? "2026");
  const month = Number(parts.find((part) => part.type === "month")?.value ?? "1");
  return { year, month };
}

export function formatMonthLabel(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  if (!year || !month) {
    return yearMonth;
  }
  return `${MONTH_NAMES_SHORT[month - 1]} ${year}`;
}

export function listMonthsBetween(startDate: string, endDateInclusive: string) {
  const [startYear, startMonth] = startDate.split("-").map(Number);
  const [endYear, endMonth] = endDateInclusive.split("-").map(Number);
  const months: string[] = [];

  let year = startYear;
  let month = startMonth;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${pad2(month)}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (months.length >= 60) {
      break;
    }
  }

  return months;
}

export function getTrailingMonths(endDateInclusive: string, count: number) {
  const [endYear, endMonth] = endDateInclusive.split("-").map(Number);
  const months: string[] = [];

  let year = endYear;
  let month = endMonth;
  for (let index = 0; index < count; index += 1) {
    months.unshift(`${year}-${pad2(month)}`);
    month -= 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
  }

  return months;
}

export function resolveReportPeriod(rawParams: {
  period?: string | string[];
  month?: string | string[];
  year?: string | string[];
  quarter?: string | string[];
  from?: string | string[];
  to?: string | string[];
}): ReportPeriod {
  const current = getCurrentIstYearMonth();
  const single = (value: string | string[] | undefined) =>
    Array.isArray(value) ? undefined : value;

  const rawPeriod = single(rawParams.period);
  const rawMonthParam = single(rawParams.month);
  const rawYearParam = single(rawParams.year);
  const rawQuarterParam = single(rawParams.quarter);
  const rawFrom = single(rawParams.from);
  const rawTo = single(rawParams.to);

  let mode: ReportPeriodMode = "monthly";
  let isInvalid = false;

  if (
    rawPeriod === "monthly" ||
    rawPeriod === "quarterly" ||
    rawPeriod === "yearly" ||
    rawPeriod === "custom"
  ) {
    mode = rawPeriod;
  } else if (rawPeriod !== undefined) {
    isInvalid = true;
  }

  if (mode === "monthly") {
    let year = current.year;
    let month = current.month;

    if (rawMonthParam !== undefined) {
      const match = /^(\d{4})-(\d{2})$/.exec(rawMonthParam);
      if (match) {
        const parsedYear = Number(match[1]);
        const parsedMonth = Number(match[2]);
        if (
          parsedYear >= 1900 &&
          parsedYear <= 9998 &&
          parsedMonth >= 1 &&
          parsedMonth <= 12
        ) {
          year = parsedYear;
          month = parsedMonth;
        } else {
          isInvalid = true;
        }
      } else {
        isInvalid = true;
      }
    } else if (rawYearParam !== undefined) {
      const parsedYear = Number(rawYearParam);
      if (Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 9998) {
        year = parsedYear;
      } else {
        isInvalid = true;
      }
    }

    const startDate = `${year}-${pad2(month)}-01`;
    const endDateInclusive = `${year}-${pad2(month)}-${pad2(
      lastDayOfMonth(year, month)
    )}`;
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const previousStartDate = `${prevYear}-${pad2(prevMonth)}-01`;
    const previousEndDateInclusive = `${prevYear}-${pad2(prevMonth)}-${pad2(
      lastDayOfMonth(prevYear, prevMonth)
    )}`;

    const label = new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${startDate}T00:00:00.000Z`));

    const previousLabel = new Intl.DateTimeFormat("en-IN", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${previousStartDate}T00:00:00.000Z`));

    return {
      mode,
      year,
      month,
      quarter: Math.ceil(month / 3),
      startDate,
      endDateInclusive,
      label,
      previousStartDate,
      previousEndDateInclusive,
      previousLabel,
      isInvalid,
    };
  }

  if (mode === "quarterly") {
    const parsedYear = Number(rawYearParam ?? current.year);
    const year =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 9998
        ? parsedYear
        : current.year;
    if (rawYearParam !== undefined && year !== parsedYear) {
      isInvalid = true;
    }

    const defaultQuarter = Math.ceil(current.month / 3);
    const parsedQuarter = Number(rawQuarterParam ?? defaultQuarter);
    const quarter =
      Number.isInteger(parsedQuarter) && parsedQuarter >= 1 && parsedQuarter <= 4
        ? parsedQuarter
        : defaultQuarter;
    if (rawQuarterParam !== undefined && quarter !== parsedQuarter) {
      isInvalid = true;
    }

    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = quarter * 3;
    const startDate = `${year}-${pad2(startMonth)}-01`;
    const endDateInclusive = `${year}-${pad2(endMonth)}-${pad2(
      lastDayOfMonth(year, endMonth)
    )}`;

    const prevQuarter = quarter === 1 ? 4 : quarter - 1;
    const prevYear = quarter === 1 ? year - 1 : year;
    const prevStartMonth = (prevQuarter - 1) * 3 + 1;
    const prevEndMonth = prevQuarter * 3;
    const previousStartDate = `${prevYear}-${pad2(prevStartMonth)}-01`;
    const previousEndDateInclusive = `${prevYear}-${pad2(prevEndMonth)}-${pad2(
      lastDayOfMonth(prevYear, prevEndMonth)
    )}`;

    return {
      mode,
      year,
      month: startMonth,
      quarter,
      startDate,
      endDateInclusive,
      label: `Q${quarter} ${year} (${MONTH_NAMES_SHORT[startMonth - 1]}–${MONTH_NAMES_SHORT[endMonth - 1]})`,
      previousStartDate,
      previousEndDateInclusive,
      previousLabel: `Q${prevQuarter} ${prevYear}`,
      isInvalid,
    };
  }

  if (mode === "yearly") {
    const parsedYear = Number(rawYearParam ?? current.year);
    const year =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 9998
        ? parsedYear
        : current.year;
    if (rawYearParam !== undefined && year !== parsedYear) {
      isInvalid = true;
    }

    return {
      mode,
      year,
      month: 1,
      quarter: 1,
      startDate: `${year}-01-01`,
      endDateInclusive: `${year}-12-31`,
      label: `Year ${year}`,
      previousStartDate: `${year - 1}-01-01`,
      previousEndDateInclusive: `${year - 1}-12-31`,
      previousLabel: `Year ${year - 1}`,
      isInvalid,
    };
  }

  // Custom date range
  const defaultStart = `${current.year}-${pad2(current.month)}-01`;
  const defaultEnd = `${current.year}-${pad2(current.month)}-${pad2(
    lastDayOfMonth(current.year, current.month)
  )}`;

  let startDate = rawFrom && isValidIsoDate(rawFrom) ? rawFrom : defaultStart;
  let endDateInclusive = rawTo && isValidIsoDate(rawTo) ? rawTo : defaultEnd;

  if ((rawFrom && !isValidIsoDate(rawFrom)) || (rawTo && !isValidIsoDate(rawTo))) {
    isInvalid = true;
  }
  if (startDate > endDateInclusive) {
    isInvalid = true;
    startDate = defaultStart;
    endDateInclusive = defaultEnd;
  }

  const startMs = new Date(`${startDate}T00:00:00.000Z`).getTime();
  const endMs = new Date(`${endDateInclusive}T00:00:00.000Z`).getTime();
  const spanDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
  const prevEndDate = new Date(startMs - 86_400_000);
  const prevStartDate = new Date(prevEndDate.getTime() - (spanDays - 1) * 86_400_000);

  const fmt = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return {
    mode: "custom",
    year: Number(endDateInclusive.slice(0, 4)),
    month: Number(endDateInclusive.slice(5, 7)),
    quarter: Math.ceil(Number(endDateInclusive.slice(5, 7)) / 3),
    startDate,
    endDateInclusive,
    label: `${fmt.format(new Date(`${startDate}T00:00:00.000Z`))} – ${fmt.format(
      new Date(`${endDateInclusive}T00:00:00.000Z`)
    )}`,
    previousStartDate: prevStartDate.toISOString().slice(0, 10),
    previousEndDateInclusive: prevEndDate.toISOString().slice(0, 10),
    previousLabel: "Previous period",
    isInvalid,
  };
}
