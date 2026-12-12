import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCheck,
  Download,
  FileSpreadsheet,
  Info,
  Percent,
  XCircle,
} from "lucide-react";
import { DIRHAM_SYMBOL } from "@/lib/utils";
import {
  VatReportDataset,
  VatReportDateBasis,
} from "../../utils/vatReportUtils";

interface VatReportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  periodLabel: string;
  allColumns: string[];
  defaultColumns: string[];
  dateBasis: VatReportDateBasis;
  onDateBasisChange: (basis: VatReportDateBasis) => void;
  isInvoicedBasis?: boolean;
  dataset: VatReportDataset;
  onExport: (selectedKeys: string[], format: "excel" | "csv") => void;
}

const formatAEDAmount = (val: number) =>
  val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function VatReportExportDialog({
  open,
  onOpenChange,
  title,
  periodLabel,
  allColumns,
  defaultColumns,
  dateBasis,
  onDateBasisChange,
  isInvoicedBasis = false,
  dataset,
  onExport,
}: VatReportExportDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(defaultColumns);

  const prevOpenRef = React.useRef(open);
  const prevBasisRef = React.useRef(dateBasis);
  useEffect(() => {
    if ((open && !prevOpenRef.current) || prevBasisRef.current !== dateBasis) {
      setSelectedKeys(defaultColumns);
    }
    prevOpenRef.current = open;
    prevBasisRef.current = dateBasis;
  }, [open, dateBasis, defaultColumns]);

  const handleToggleColumn = (key: string) => {
    setSelectedKeys((prev) => {
      const next = prev.includes(key)
        ? prev.filter((k) => k !== key)
        : [...prev, key];
      return allColumns.filter((k) => next.includes(k));
    });
  };

  const isAllSelected = selectedKeys.length === allColumns.length;
  const isNoneSelected = selectedKeys.length === 0;
  const { summary } = dataset;

  const handleExport = (format: "excel" | "csv") => {
    if (isNoneSelected || summary.includedCount === 0) return;
    onExport(selectedKeys, format);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw] p-0 gap-0 overflow-hidden border-border/80 bg-background shadow-2xl rounded-2xl">
        {/* HEADER */}
        <DialogHeader className="p-5 sm:p-6 pb-4 border-b border-border/60 bg-muted/20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                <Percent className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2 flex-wrap">
                  <span>{title}</span>
                  <Badge variant="outline" className="text-[11px] font-medium">
                    {periodLabel}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  {isInvoicedBasis
                    ? "Full Output VAT export based on all valid invoices issued in your selected period."
                    : "Paid VAT export based strictly on amounts settled in your selected period."}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* BODY */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {/* Date Basis Selector */}
          <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <CalendarCheck2 className="w-3.5 h-3.5 text-primary" />
                Date Basis for VAT Filing
              </span>
              <div className="inline-flex rounded-lg border border-border/80 bg-background p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => onDateBasisChange("payment_date")}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    dateBasis === "payment_date"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Paid Date (Cash Basis)
                </button>
                <button
                  type="button"
                  onClick={() => onDateBasisChange("invoice_date")}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    dateBasis === "invoice_date"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Invoice Date
                </button>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {dateBasis === "invoice_date"
                ? isInvoicedBasis
                  ? "Includes ALL valid invoices/bills issued inside your selected period with full invoiced VAT."
                  : "Includes paid & partially paid records whose invoice/bill date falls within your selected period."
                : "Includes payments/receipts actually settled inside your selected period (paid VAT only)."}
            </p>
          </div>

          {/* Live Paid VAT Preview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border/70 bg-card/60 p-3">
              <span className="text-[11px] text-muted-foreground font-medium block">
                Full Amount (VAT: {formatAEDAmount(summary.totalInvoicedVat)})
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-foreground mt-0.5 flex items-center gap-1">
                <span>{DIRHAM_SYMBOL}</span>
                {formatAEDAmount(summary.totalInvoiceValue)}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium block">
                Paid Amount (Balance: {formatAEDAmount(summary.totalBalance)})
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                <span>{DIRHAM_SYMBOL}</span>
                {formatAEDAmount(summary.totalCollected)}
              </span>
            </div>
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
              <span className="text-[11px] text-primary font-semibold block">
                {isInvoicedBasis ? "Output VAT 5% (Invoiced)" : "Paid VAT 5% (Correct VAT)"}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-primary mt-0.5 flex items-center gap-1">
                <span>{DIRHAM_SYMBOL}</span>
                {formatAEDAmount(isInvoicedBasis ? summary.totalInvoicedVat : summary.totalVatPaid)}
              </span>
            </div>
          </div>

          {/* Status & Partial-Payment Notice */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border border-border/60 bg-muted/30">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-[11px] font-semibold">
                {summary.includedCount} records included
              </Badge>
              <span className="text-muted-foreground">
                {summary.paidCount} full • {summary.partialCount} partial
                {summary.unpaidCount > 0 && ` • ${summary.unpaidCount} unpaid`}
                {summary.excludedUnpaidCount > 0 &&
                  ` • ${summary.excludedUnpaidCount} unpaid excluded`}
              </span>
            </div>
          </div>

          {!isInvoicedBasis && summary.partialCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-[11px] text-blue-700 dark:text-blue-300">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                <strong>{summary.partialCount} partially paid</strong>{" "}
                {summary.partialCount === 1 ? "record is" : "records are"} prorated to the paid amount (VAT 5% = Invoiced VAT × Paid ÷ Total), so you only report VAT on what was actually paid.
              </span>
            </div>
          )}

          {/* Column Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Export Columns ({selectedKeys.length} / {allColumns.length})
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedKeys(allColumns)}
                  disabled={isAllSelected}
                  className="h-7 px-2 text-[11px] flex items-center gap-1"
                >
                  <CheckCheck className="w-3 h-3 text-emerald-600" />
                  <span>Select All</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedKeys([])}
                  disabled={isNoneSelected}
                  className="h-7 px-2 text-[11px] flex items-center gap-1"
                >
                  <XCircle className="w-3 h-3 text-muted-foreground" />
                  <span>Clear</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allColumns.map((colKey) => {
                const isSelected = selectedKeys.includes(colKey);
                return (
                  <div
                    key={colKey}
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => handleToggleColumn(colKey)}
                    className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition-all duration-150 select-none ${
                      isSelected
                        ? "bg-emerald-500/10 border-emerald-500/50 text-foreground shadow-xs font-semibold"
                        : "bg-card/40 border-border/60 text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    }`}
                  >
                    <Checkbox
                      checked={isSelected}
                      className={
                        isSelected
                          ? "data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 pointer-events-none"
                          : "pointer-events-none"
                      }
                      tabIndex={-1}
                    />
                    <span className="flex-1 truncate tracking-wide">{colKey}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <DialogFooter className="p-4 sm:px-6 border-t border-border/60 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="text-xs text-muted-foreground w-full sm:w-auto text-center sm:text-left">
            {isNoneSelected ? (
              <span className="text-destructive font-medium flex items-center justify-center sm:justify-start gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Select at least 1 column to export
              </span>
            ) : summary.includedCount === 0 ? (
              <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center justify-center sm:justify-start gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                No paid records found in this period
              </span>
            ) : (
              <span>
                Includes <strong>TOTAL</strong> row + <strong>Monthly Summary</strong> sheet in Excel
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 px-3 text-xs"
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isNoneSelected || summary.includedCount === 0}
              onClick={() => handleExport("csv")}
              className="h-9 px-3 text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={isNoneSelected || summary.includedCount === 0}
              onClick={() => handleExport("excel")}
              className="h-9 px-3.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1.5 shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download VAT Excel</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
