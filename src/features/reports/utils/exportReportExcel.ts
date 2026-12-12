import * as XLSX from "xlsx";
import { VatMonthlySummaryRow, round2 } from "./vatReportUtils";

export interface NormalizedCertificateReportRow {
  certificateId: string;
  certNo: string;
  regDate: string;
  candidate: string;
  client: string;
  course: string;
  serviceType?: string;
  mobile: string;
  issDate: string;
  expDate: string;
  invNo: string;
  invDate: string;
  shared: string;
  amount: number;
  vat5Percent: number;
  totalInclVat: number;
  paid: string;
  status: string;
  certificateType: string;
  awardingBodyName: string;
}

export function exportCertificatesReportToExcel(
  rows: NormalizedCertificateReportRow[],
  filenamePrefix = "Certificates_Report",
  selectedColumns?: string[]
) {
  // Map normalized certificate rows to full property map matching EXACT table headers
  const fullRows = rows.map((r) => ({
    "CERT. NO": r.certNo || "N/A",
    "REG. DATE": r.regDate || "N/A",
    CANDIDATE: r.candidate || "N/A",
    CLIENT: r.client || "N/A",
    COURSE: r.course || "N/A",
    "SERVICE TYPE": r.serviceType === "inspection" ? "Inspection" : "Training",
    MOBILE: r.mobile || "N/A",
    "ISS. DATE": r.issDate || "N/A",
    "EXP. DATE": r.expDate || "N/A",
    "INV. NO": r.invNo || "N/A",
    "INV. DATE": r.invDate || "N/A",
    SHARED: r.shared || "No",
    "AMOUNT (AED)": Number(r.amount || 0),
    "VAT 5%": Number(r.vat5Percent || 0),
    "TOTAL (AED)": Number(r.totalInclVat || 0),
    PAID: r.paid || "No",
  }));

  const defaultKeys = [
    "CERT. NO",
    "REG. DATE",
    "CANDIDATE",
    "CLIENT",
    "COURSE",
    "SERVICE TYPE",
    "MOBILE",
    "ISS. DATE",
    "EXP. DATE",
    "INV. NO",
    "INV. DATE",
    "SHARED",
    "AMOUNT (AED)",
    "VAT 5%",
    "TOTAL (AED)",
    "PAID",
  ];

  const columnsToExport =
    selectedColumns && selectedColumns.length > 0
      ? selectedColumns
      : defaultKeys;

  exportCustomReportToExcel(
    "Certificates Report",
    fullRows,
    columnsToExport,
    filenamePrefix
  );
}

function buildStyledWorksheet(
  rows: Record<string, any>[],
  selectedColumnKeys: string[],
  numericColumnKeys: Set<string> = new Set(),
  boldBottomRow = false
) {
  const filteredRows = rows.map((row) => {
    const item: Record<string, any> = {};
    for (const key of selectedColumnKeys) {
      item[key] = row[key] !== undefined && row[key] !== null ? row[key] : "";
    }
    return item;
  });

  const worksheet = XLSX.utils.json_to_sheet(filteredRows, {
    header: selectedColumnKeys,
  });

  if (worksheet["!ref"]) {
    const range = XLSX.utils.decode_range(worksheet["!ref"]);
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const address = XLSX.utils.encode_cell({ r: 0, c: C });
      if (worksheet[address]) {
        worksheet[address].s = {
          font: { bold: true, color: { rgb: "FFFFFF" } },
          fill: { fgColor: { rgb: "1E293B" } },
          alignment: { horizontal: "center", vertical: "center" },
        };
      }
    }

    if (numericColumnKeys.size > 0 || boldBottomRow) {
      for (let R = 1; R <= range.e.r; ++R) {
        const isLastRow = boldBottomRow && R === range.e.r;
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const colKey = selectedColumnKeys[C];
          const address = XLSX.utils.encode_cell({ r: R, c: C });
          const cell = worksheet[address];
          if (!cell) continue;
          if (numericColumnKeys.has(colKey) && typeof cell.v === "number") {
            cell.z = "#,##0.00";
          }
          if (isLastRow) {
            cell.s = {
              font: { bold: true },
              fill: { fgColor: { rgb: "F1F5F9" } },
            };
          }
        }
      }
    }
  }

  worksheet["!cols"] = selectedColumnKeys.map((colKey) => {
    let maxLen = colKey.length;
    for (let i = 0; i < Math.min(filteredRows.length, 60); i++) {
      const val = filteredRows[i][colKey];
      const len = val !== null && val !== undefined ? String(val).length : 0;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });

  return worksheet;
}

export function exportCustomReportToExcel(
  sheetName: string,
  rows: Record<string, any>[],
  selectedColumnKeys: string[],
  filenamePrefix: string
) {
  const worksheet = buildStyledWorksheet(rows, selectedColumnKeys);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const todayStr = new Date().toISOString().split("T")[0];
  XLSX.writeFile(workbook, `${filenamePrefix}_${todayStr}.xlsx`);
}

const VAT_NUMERIC_COLUMNS = new Set([
  "INVOICE AMOUNT",
  "INVOICE VAT",
  "BILL AMOUNT",
  "BILL VAT",
  "PAID AMOUNT",
  "PAID VAT",
  "BALANCE",
  "Invoice Amount",
  "Invoice VAT",
  "Paid Amount",
  "Paid VAT",
  "Balance",
  "Sales Invoiced (AED)",
  "Sales Collected (AED)",
  "Output VAT (AED)",
  "Purchases Billed (AED)",
  "Purchases Paid (AED)",
  "Input VAT (AED)",
  "Net VAT Payable (AED)",
]);

function buildTotalRow(
  rows: Record<string, any>[],
  columnKeys: string[],
  label = "TOTAL"
): Record<string, any> {
  const totalRow: Record<string, any> = {};
  const labelCol = columnKeys[0];
  for (const key of columnKeys) {
    if (key === labelCol) {
      totalRow[key] = label;
    } else if (VAT_NUMERIC_COLUMNS.has(key)) {
      totalRow[key] = round2(
        rows.reduce((sum, r) => sum + Number(r[key] || 0), 0)
      );
    } else {
      totalRow[key] = "";
    }
  }
  return totalRow;
}

export function exportVatReportToExcel(params: {
  sheetName: string;
  rows: Record<string, any>[];
  selectedColumnKeys: string[];
  filenamePrefix: string;
  monthlySummary: VatMonthlySummaryRow[];
}) {
  const { sheetName, rows, selectedColumnKeys, filenamePrefix, monthlySummary } = params;

  const totalRow = buildTotalRow(rows, selectedColumnKeys);
  const rowsWithTotal = rows.length > 0 ? [...rows, totalRow] : rows;
  const mainSheet = buildStyledWorksheet(
    rowsWithTotal,
    selectedColumnKeys,
    VAT_NUMERIC_COLUMNS,
    rows.length > 0
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, mainSheet, sheetName);

  if (monthlySummary.length > 0) {
    const summaryKeys = [
      "Month",
      "Records",
      "Invoice Amount",
      "Invoice VAT",
      "Paid Amount",
      "Paid VAT",
      "Balance",
    ];
    const summaryRows: Record<string, any>[] = monthlySummary.map((m) => ({
      Month: m.monthLabel,
      Records: m.recordCount,
      "Invoice Amount": m.invoiceAmount,
      "Invoice VAT": m.invoiceVat,
      "Paid Amount": m.paidAmount,
      "Paid VAT": m.paidVat,
      Balance: m.balance,
    }));
    summaryRows.push({
      Month: "TOTAL",
      Records: monthlySummary.reduce((s, m) => s + m.recordCount, 0),
      "Invoice Amount": round2(
        monthlySummary.reduce((s, m) => s + m.invoiceAmount, 0)
      ),
      "Invoice VAT": round2(
        monthlySummary.reduce((s, m) => s + m.invoiceVat, 0)
      ),
      "Paid Amount": round2(
        monthlySummary.reduce((s, m) => s + m.paidAmount, 0)
      ),
      "Paid VAT": round2(
        monthlySummary.reduce((s, m) => s + m.paidVat, 0)
      ),
      Balance: round2(monthlySummary.reduce((s, m) => s + m.balance, 0)),
    });
    const summarySheet = buildStyledWorksheet(
      summaryRows,
      summaryKeys,
      VAT_NUMERIC_COLUMNS,
      true
    );
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Monthly Summary");
  }

  const todayStr = new Date().toISOString().split("T")[0];
  XLSX.writeFile(workbook, `${filenamePrefix}_${todayStr}.xlsx`);
}

export function exportCombinedVatReportToExcel(params: {
  periodLabel: string;
  clientBasisLabel: string;
  vendorBasisLabel?: string;
  useClientInvoicedVat?: boolean;
  useVendorBilledVat?: boolean;
  clientRows: Record<string, any>[];
  clientColumns: string[];
  clientMonthly: VatMonthlySummaryRow[];
  vendorRows: Record<string, any>[];
  vendorColumns: string[];
  vendorMonthly: VatMonthlySummaryRow[];
  filenamePrefix?: string;
}) {
  const {
    periodLabel,
    clientBasisLabel,
    vendorBasisLabel = "Bill Date (Full Billed)",
    useClientInvoicedVat = true,
    useVendorBilledVat = true,
    clientRows,
    clientColumns,
    clientMonthly,
    vendorRows,
    vendorColumns,
    vendorMonthly,
    filenamePrefix = "UAE_VAT_Return",
  } = params;

  const workbook = XLSX.utils.book_new();

  // Merge month-by-month Output vs Input VAT
  const monthMap = new Map<
    string,
    {
      monthKey: string;
      monthLabel: string;
      salesAmount: number;
      outputVat: number;
      purchasesAmount: number;
      inputVat: number;
    }
  >();

  for (const m of clientMonthly) {
    monthMap.set(m.monthKey, {
      monthKey: m.monthKey,
      monthLabel: m.monthLabel,
      salesAmount: useClientInvoicedVat ? m.invoiceAmount : m.paidAmount,
      outputVat: useClientInvoicedVat ? m.invoiceVat : m.paidVat,
      purchasesAmount: 0,
      inputVat: 0,
    });
  }
  for (const m of vendorMonthly) {
    const existing = monthMap.get(m.monthKey) || {
      monthKey: m.monthKey,
      monthLabel: m.monthLabel,
      salesAmount: 0,
      outputVat: 0,
      purchasesAmount: 0,
      inputVat: 0,
    };
    existing.purchasesAmount = round2(
      existing.purchasesAmount + (useVendorBilledVat ? m.invoiceAmount : m.paidAmount)
    );
    existing.inputVat = round2(
      existing.inputVat + (useVendorBilledVat ? m.invoiceVat : m.paidVat)
    );
    monthMap.set(m.monthKey, existing);
  }

  const salesColName = useClientInvoicedVat
    ? "Sales Invoiced (AED)"
    : "Sales Collected (AED)";
  const purchasesColName = useVendorBilledVat
    ? "Purchases Billed (AED)"
    : "Purchases Paid (AED)";

  const combinedMonthlyRows: Record<string, any>[] = Array.from(monthMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      Month: m.monthLabel,
      Period: `${periodLabel} (Client: ${clientBasisLabel} | Supplier: ${vendorBasisLabel})`,
      [salesColName]: round2(m.salesAmount),
      "Output VAT (AED)": round2(m.outputVat),
      [purchasesColName]: round2(m.purchasesAmount),
      "Input VAT (AED)": round2(m.inputVat),
      "Net VAT Payable (AED)": round2(m.outputVat - m.inputVat),
    }));

  const summaryCols = [
    "Month",
    "Period",
    salesColName,
    "Output VAT (AED)",
    purchasesColName,
    "Input VAT (AED)",
    "Net VAT Payable (AED)",
  ];
  const summaryTotal = buildTotalRow(combinedMonthlyRows, summaryCols);
  const summarySheet = buildStyledWorksheet(
    combinedMonthlyRows.length > 0
      ? [...combinedMonthlyRows, summaryTotal]
      : combinedMonthlyRows,
    summaryCols,
    VAT_NUMERIC_COLUMNS,
    combinedMonthlyRows.length > 0
  );
  XLSX.utils.book_append_sheet(workbook, summarySheet, "VAT Return Summary");

  const clientWithTotal =
    clientRows.length > 0
      ? [...clientRows, buildTotalRow(clientRows, clientColumns)]
      : clientRows;
  XLSX.utils.book_append_sheet(
    workbook,
    buildStyledWorksheet(
      clientWithTotal,
      clientColumns,
      VAT_NUMERIC_COLUMNS,
      clientRows.length > 0
    ),
    "Client Sales VAT"
  );

  const vendorWithTotal =
    vendorRows.length > 0
      ? [...vendorRows, buildTotalRow(vendorRows, vendorColumns)]
      : vendorRows;
  XLSX.utils.book_append_sheet(
    workbook,
    buildStyledWorksheet(
      vendorWithTotal,
      vendorColumns,
      VAT_NUMERIC_COLUMNS,
      vendorRows.length > 0
    ),
    "Supplier Purchase VAT"
  );

  const todayStr = new Date().toISOString().split("T")[0];
  XLSX.writeFile(workbook, `${filenamePrefix}_${todayStr}.xlsx`);
}

export function exportGenericReportToExcel(
  sheetName: string,
  rows: Record<string, any>[],
  filenamePrefix: string
) {
  if (rows.length === 0) return;
  const columnKeys = Object.keys(rows[0] || {});
  exportCustomReportToExcel(sheetName, rows, columnKeys, filenamePrefix);
}

