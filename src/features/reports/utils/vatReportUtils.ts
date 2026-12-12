import { DateRangeBounds } from "@/features/certificates/utils/dateRangeUtils";
import { formatReportDate, parseReportDate } from "./reportDateUtils";

export type VatReportDateBasis = "invoice_date" | "payment_date";

export interface PaidVatInput {
  vatAmount?: number | string | null;
  totalAmount?: number | string | null;
  paidAmount?: number | string | null;
}

export interface PaidVatBreakdown {
  paidTaxable: number;
  paidVat: number;
  paidTotal: number;
  isFullyPaid: boolean;
}

export interface VatReportRow {
  [key: string]: string | number;
}

export interface VatMonthlySummaryRow {
  monthKey: string;
  monthLabel: string;
  recordCount: number;
  invoiceAmount: number;
  invoiceVat: number;
  paidAmount: number;
  paidVat: number;
  balance: number;
}

export interface VatDatasetSummary {
  includedCount: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  excludedUnpaidCount: number;
  totalTaxablePaid: number;
  totalVatPaid: number;
  totalCollected: number;
  totalInvoiceValue: number;
  totalInvoicedVat: number;
  totalBalance: number;
}

export interface VatReportDataset {
  rows: VatReportRow[];
  monthlySummary: VatMonthlySummaryRow[];
  summary: VatDatasetSummary;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the exact UAE VAT (5%) and Taxable portion attributable to the
 * amount actually paid on an invoice or vendor bill.
 *
 * - Fully paid (within 0.01 AED tolerance): preserves the exact billed VAT and
 *   derives Taxable = paidTotal - paidVat so Taxable + VAT === Paid.
 * - Partially paid: prorates VAT proportionally (vat * paid / total) and
 *   derives Taxable = paidTotal - paidVat (e.g. 231 paid on 315 with 15 VAT ->
 *   220.00 Taxable + 11.00 VAT = 231.00).
 */
export function calculatePaidVatBreakdown({
  vatAmount,
  totalAmount,
  paidAmount,
}: PaidVatInput): PaidVatBreakdown {
  const vat = Number(vatAmount || 0);
  const total = Number(totalAmount || 0);
  const paid = round2(Number(paidAmount || 0));

  if (paid <= 0 || total <= 0) {
    return {
      paidTaxable: 0,
      paidVat: 0,
      paidTotal: 0,
      isFullyPaid: false,
    };
  }

  const isFullyPaid = paid >= total - 0.01;
  if (isFullyPaid) {
    const paidVat = round2(vat);
    const paidTaxable = round2(paid - paidVat);
    return {
      paidTaxable,
      paidVat,
      paidTotal: paid,
      isFullyPaid: true,
    };
  }

  const paidVat = vat > 0 ? round2((vat * paid) / total) : 0;
  const paidTaxable = round2(paid - paidVat);

  return {
    paidTaxable,
    paidVat,
    paidTotal: paid,
    isFullyPaid: false,
  };
}

function isWithinBounds(date: Date | null, bounds: DateRangeBounds): boolean {
  if (!bounds.startDate && !bounds.endDate) return true;
  if (!date) return false;

  if (bounds.startDate) {
    const start = new Date(bounds.startDate);
    start.setHours(0, 0, 0, 0);
    if (date < start) return false;
  }

  if (bounds.endDate) {
    const end = new Date(bounds.endDate);
    end.setHours(23, 59, 59, 999);
    if (date > end) return false;
  }

  return true;
}

function getMonthInfo(date: Date | null): { monthKey: string; monthLabel: string } {
  if (!date || isNaN(date.getTime())) {
    return { monthKey: "unknown", monthLabel: "Unknown Month" };
  }
  const year = date.getFullYear();
  const monthIdx = date.getMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
  const monthLabel = date.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
  return { monthKey, monthLabel };
}

function formatPaymentDatesLabel(dates: Date[]): string {
  if (dates.length === 0) return "—";
  const uniqueFormatted: string[] = [];
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  for (const d of sorted) {
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = formatReportDate(ymd);
    if (label && label !== "N/A" && !uniqueFormatted.includes(label)) {
      uniqueFormatted.push(label);
    }
  }
  return uniqueFormatted.length > 0 ? uniqueFormatted.join(", ") : "—";
}

interface NormalizedVatSource {
  docNumber: string;
  status: string;
  balance: number;
  totalAmount: number;
  vatAmount: number;
  paidAmount: number;
  recordDate: Date | null;
  settlements: { date: Date | null; amount: number }[];
  buildRow: (
    breakdown: PaidVatBreakdown,
    paymentDateLabel: string,
    statusLabel: string,
    balance: number
  ) => VatReportRow;
}

function buildVatDatasetCore<T>(
  items: T[],
  dateBounds: DateRangeBounds,
  dateBasis: VatReportDateBasis,
  statusFilter: string,
  matchesFilters: (item: T) => boolean,
  adapt: (item: T) => NormalizedVatSource | null,
  includeUnpaidInvoiced = false
): VatReportDataset {
  const datedRows: { sortTime: number; docNumber: string; row: VatReportRow }[] = [];
  const buckets = new Map<string, VatMonthlySummaryRow>();

  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;
  let excludedUnpaidCount = 0;
  let totalTaxablePaid = 0;
  let totalVatPaid = 0;
  let totalCollected = 0;
  let totalInvoiceValue = 0;
  let totalInvoicedVat = 0;
  let totalBalance = 0;

  const normalizedStatusFilter = statusFilter.toLowerCase();

  for (const item of items) {
    if (!matchesFilters(item)) continue;
    const src = adapt(item);
    if (!src) continue;

    const statusLower = src.status.toLowerCase();
    if (statusLower === "cancelled" || statusLower === "draft") continue;
    if (normalizedStatusFilter === "paid" && statusLower !== "paid" && src.balance > 0) {
      continue;
    }
    if (normalizedStatusFilter === "partially_paid" && statusLower !== "partially_paid") {
      continue;
    }
    if (normalizedStatusFilter === "issued" && statusLower !== "issued") {
      continue;
    }

    const totalPaid = round2(src.paidAmount);
    const allDates = src.settlements
      .map((s) => s.date)
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => a.getTime() - b.getTime());

    let effectivePaid = 0;
    let effectiveDates: Date[] = [];
    let summaryDate: Date | null = src.recordDate;

    if (dateBasis === "invoice_date") {
      if (!isWithinBounds(src.recordDate, dateBounds)) continue;
      if (totalPaid <= 0 && !includeUnpaidInvoiced) {
        excludedUnpaidCount += 1;
        continue;
      }
      effectivePaid = totalPaid;
      effectiveDates = allDates;
    } else {
      const matching = src.settlements.filter((s) => isWithinBounds(s.date, dateBounds));
      if (matching.length === 0) {
        if (isWithinBounds(src.recordDate, dateBounds) && totalPaid <= 0) {
          excludedUnpaidCount += 1;
        }
        continue;
      }
      const sum = round2(matching.reduce((acc, s) => acc + s.amount, 0));
      effectivePaid = totalPaid > 0 ? Math.min(sum, totalPaid) : sum;
      if (effectivePaid <= 0) continue;
      effectiveDates = matching
        .map((s) => s.date)
        .filter((d): d is Date => Boolean(d))
        .sort((a, b) => a.getTime() - b.getTime());
      summaryDate = effectiveDates[0] || src.recordDate;
    }

    const rowOrderDate =
      dateBasis === "invoice_date" && includeUnpaidInvoiced
        ? src.recordDate
        : effectiveDates[0] || src.recordDate;

    const breakdown = calculatePaidVatBreakdown({
      vatAmount: src.vatAmount,
      totalAmount: src.totalAmount,
      paidAmount: effectivePaid,
    });
    if (breakdown.paidTotal <= 0 && !includeUnpaidInvoiced) continue;

    const isRecordFullyPaid = statusLower === "paid" || src.balance <= 0.01;
    if (breakdown.isFullyPaid && isRecordFullyPaid) {
      paidCount += 1;
    } else if (breakdown.paidTotal > 0) {
      partialCount += 1;
    } else {
      unpaidCount += 1;
    }

    const bal = round2(Math.max(0, src.balance));
    const vat = round2(src.vatAmount);
    const invTotal = round2(src.totalAmount);
    const statusLabel = isRecordFullyPaid
      ? "PAID"
      : breakdown.paidTotal > 0
      ? "PARTIAL"
      : "UNPAID";

    datedRows.push({
      sortTime: rowOrderDate ? rowOrderDate.getTime() : 0,
      docNumber: src.docNumber,
      row: src.buildRow(
        breakdown,
        formatPaymentDatesLabel(effectiveDates),
        statusLabel,
        bal
      ),
    });

    totalTaxablePaid += breakdown.paidTaxable;
    totalVatPaid += breakdown.paidVat;
    totalCollected += breakdown.paidTotal;
    totalInvoiceValue += invTotal;
    totalInvoicedVat += vat;
    totalBalance += bal;

    const { monthKey, monthLabel } = getMonthInfo(summaryDate);
    const bucket = buckets.get(monthKey) || {
      monthKey,
      monthLabel,
      recordCount: 0,
      invoiceAmount: 0,
      invoiceVat: 0,
      paidAmount: 0,
      paidVat: 0,
      balance: 0,
    };
    bucket.recordCount += 1;
    bucket.invoiceAmount += invTotal;
    bucket.invoiceVat += vat;
    bucket.paidAmount += breakdown.paidTotal;
    bucket.paidVat += breakdown.paidVat;
    bucket.balance += bal;
    buckets.set(monthKey, bucket);
  }

  const rows = datedRows
    .sort(
      (a, b) =>
        a.sortTime - b.sortTime ||
        a.docNumber.localeCompare(b.docNumber, undefined, { numeric: true })
    )
    .map((entry) => entry.row);

  const monthlySummary = Array.from(buckets.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      invoiceAmount: round2(m.invoiceAmount),
      invoiceVat: round2(m.invoiceVat),
      paidAmount: round2(m.paidAmount),
      paidVat: round2(m.paidVat),
      balance: round2(m.balance),
    }));

  return {
    rows,
    monthlySummary,
    summary: {
      includedCount: rows.length,
      paidCount,
      partialCount,
      unpaidCount,
      excludedUnpaidCount,
      totalTaxablePaid: round2(totalTaxablePaid),
      totalVatPaid: round2(totalVatPaid),
      totalCollected: round2(totalCollected),
      totalInvoiceValue: round2(totalInvoiceValue),
      totalInvoicedVat: round2(totalInvoicedVat),
      totalBalance: round2(totalBalance),
    },
  };
}

export const CLIENT_VAT_COLUMNS = [
  "INVOICE NO",
  "PAID DATE",
  "INVOICE DATE",
  "CLIENT",
  "INVOICE AMOUNT",
  "INVOICE VAT",
  "PAID AMOUNT",
  "PAID VAT",
  "BALANCE",
  "STATUS",
];

export function getDefaultClientVatColumns(
  dateBasis: VatReportDateBasis,
  includeUnpaidInvoiced = false
): string[] {
  if (dateBasis === "payment_date") {
    return [
      "INVOICE NO",
      "PAID DATE",
      "CLIENT",
      "INVOICE AMOUNT",
      "INVOICE VAT",
      "PAID AMOUNT",
      "PAID VAT",
      "BALANCE",
      "STATUS",
    ];
  }
  return includeUnpaidInvoiced
    ? [
        "INVOICE NO",
        "INVOICE DATE",
        "CLIENT",
        "INVOICE AMOUNT",
        "INVOICE VAT",
        "PAID AMOUNT",
        "BALANCE",
        "STATUS",
      ]
    : [
        "INVOICE NO",
        "INVOICE DATE",
        "CLIENT",
        "INVOICE AMOUNT",
        "INVOICE VAT",
        "PAID AMOUNT",
        "PAID VAT",
        "BALANCE",
        "STATUS",
      ];
}

export const DEFAULT_CLIENT_VAT_COLUMNS = getDefaultClientVatColumns("invoice_date", true);

export function buildClientVatReportDataset(params: {
  allInvoices: any[];
  dateBounds: DateRangeBounds;
  dateBasis: VatReportDateBasis;
  clientId: string;
  statusFilter: string;
  search: string;
  includeUnpaidInvoiced?: boolean;
}): VatReportDataset {
  const {
    allInvoices,
    dateBounds,
    dateBasis,
    clientId,
    statusFilter,
    search,
    includeUnpaidInvoiced = dateBasis === "invoice_date",
  } = params;
  const query = search.trim().toLowerCase();

  return buildVatDatasetCore(
    allInvoices,
    dateBounds,
    dateBasis,
    statusFilter,
    (inv) => {
      if (
        clientId !== "all" &&
        inv.clientId !== clientId &&
        inv.client?.id !== clientId &&
        inv.clientName?.toLowerCase() !== clientId.toLowerCase()
      ) {
        return false;
      }
      if (query) {
        const num = (inv.invoiceNumber || "").toLowerCase();
        const client = (inv.clientName || inv.client?.companyName || "").toLowerCase();
        if (!num.includes(query) && !client.includes(query)) return false;
      }
      return true;
    },
    (inv) => {
      const totalAmount = Number(inv.totalAmount || 0);
      const vatAmount = Number(inv.vatAmount || 0);
      const settlements = (inv.pendingReceipts || [])
        .filter((r: any) => !r.status || r.status === "paid")
        .map((r: any) => ({
          date: parseReportDate(r.date),
          amount: Number(r.amount || 0),
        }));

      return {
        docNumber: String(inv.invoiceNumber || ""),
        status: inv.status || "",
        balance: Number(inv.balance || 0),
        totalAmount,
        vatAmount,
        paidAmount: Number(inv.paidAmount || 0),
        recordDate: parseReportDate(inv.date) || parseReportDate(inv.createdAt),
        settlements,
        buildRow: (breakdown, paymentDateLabel, statusLabel, bal) => ({
          "INVOICE NO": inv.invoiceNumber,
          "PAID DATE": paymentDateLabel,
          "INVOICE DATE": formatReportDate(inv.date),
          "CLIENT": inv.clientName || inv.client?.companyName || "N/A",
          "INVOICE AMOUNT": round2(totalAmount),
          "INVOICE VAT": round2(vatAmount),
          "PAID AMOUNT": breakdown.paidTotal,
          "PAID VAT": breakdown.paidVat,
          "BALANCE": bal,
          "STATUS": statusLabel,
        }),
      };
    },
    includeUnpaidInvoiced
  );
}

export const VENDOR_VAT_COLUMNS = [
  "BILL NO",
  "SUPPLIER INV #",
  "PAID DATE",
  "BILL DATE",
  "AWARDING BODY",
  "BILL AMOUNT",
  "BILL VAT",
  "PAID AMOUNT",
  "PAID VAT",
  "BALANCE",
  "STATUS",
];

export function getDefaultVendorVatColumns(
  dateBasis: VatReportDateBasis,
  includeUnpaidInvoiced = false
): string[] {
  if (dateBasis === "payment_date") {
    return [
      "BILL NO",
      "SUPPLIER INV #",
      "PAID DATE",
      "AWARDING BODY",
      "BILL AMOUNT",
      "BILL VAT",
      "PAID AMOUNT",
      "PAID VAT",
      "BALANCE",
      "STATUS",
    ];
  }
  return includeUnpaidInvoiced
    ? [
        "BILL NO",
        "SUPPLIER INV #",
        "BILL DATE",
        "AWARDING BODY",
        "BILL AMOUNT",
        "BILL VAT",
        "PAID AMOUNT",
        "BALANCE",
        "STATUS",
      ]
    : [
        "BILL NO",
        "SUPPLIER INV #",
        "BILL DATE",
        "AWARDING BODY",
        "BILL AMOUNT",
        "BILL VAT",
        "PAID AMOUNT",
        "PAID VAT",
        "BALANCE",
        "STATUS",
      ];
}

export const DEFAULT_VENDOR_VAT_COLUMNS = getDefaultVendorVatColumns("invoice_date", true);

export function buildVendorVatReportDataset(params: {
  allBills: any[];
  dateBounds: DateRangeBounds;
  dateBasis: VatReportDateBasis;
  awardingBodyId: string;
  statusFilter: string;
  search: string;
  includeUnpaidInvoiced?: boolean;
}): VatReportDataset {
  const {
    allBills,
    dateBounds,
    dateBasis,
    awardingBodyId,
    statusFilter,
    search,
    includeUnpaidInvoiced = dateBasis === "invoice_date",
  } = params;
  const query = search.trim().toLowerCase();

  return buildVatDatasetCore(
    allBills,
    dateBounds,
    dateBasis,
    statusFilter,
    (b) => {
      if (awardingBodyId !== "all" && b.awardingBodyId !== awardingBodyId) {
        return false;
      }
      if (query) {
        const bNo = (b.billNumber || "").toLowerCase();
        const supNo = (b.supplierInvoiceNumber || "").toLowerCase();
        const vName = (b.vendorName || "").toLowerCase();
        const notes = (b.notes || "").toLowerCase();
        if (!bNo.includes(query) && !supNo.includes(query) && !vName.includes(query) && !notes.includes(query)) {
          return false;
        }
      }
      return true;
    },
    (b) => {
      const totalAmount = Number(b.totalAmount || 0);
      const vatAmount = Number(b.vatAmount || 0);
      const settlements = (b.payments || [])
        .filter((p: any) => !p.status || p.status === "COMPLETED")
        .map((p: any) => ({
          date: parseReportDate(p.paymentDate || p.date),
          amount: Number(p.amount || 0),
        }));

      return {
        docNumber: String(b.billNumber || ""),
        status: b.status || "",
        balance: Number(b.balance || 0),
        totalAmount,
        vatAmount,
        paidAmount: Number(b.paidAmount || 0),
        recordDate: parseReportDate(b.date || b.billDate || b.createdAt),
        settlements,
        buildRow: (breakdown, paymentDateLabel, statusLabel, bal) => ({
          "BILL NO": b.billNumber,
          "SUPPLIER INV #": b.supplierInvoiceNumber || "—",
          "PAID DATE": paymentDateLabel,
          "BILL DATE": formatReportDate(b.date || b.billDate),
          "AWARDING BODY": b.vendorName || "N/A",
          "BILL AMOUNT": round2(totalAmount),
          "BILL VAT": round2(vatAmount),
          "PAID AMOUNT": breakdown.paidTotal,
          "PAID VAT": breakdown.paidVat,
          "BALANCE": bal,
          "STATUS": statusLabel,
        }),
      };
    },
    includeUnpaidInvoiced
  );
}
