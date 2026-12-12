import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetInvoices, apiGetVendorBills } from "@/lib/api/financeApi";
import {
  DateRangePreset,
  MONTH_OPTIONS,
  getDateRangeBounds,
  getMonthYearDateBounds,
} from "@/features/certificates/utils/dateRangeUtils";
import {
  Building2,
  CalendarCheck2,
  ChevronDown,
  FileSpreadsheet,
  Filter,
  Percent,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CustomCalendar } from "@/components/ui/custom-calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DIRHAM_SYMBOL, cn } from "@/lib/utils";
import {
  CLIENT_VAT_COLUMNS,
  VENDOR_VAT_COLUMNS,
  VatReportDateBasis,
  buildClientVatReportDataset,
  buildVendorVatReportDataset,
  getDefaultClientVatColumns,
  getDefaultVendorVatColumns,
  round2,
} from "../../utils/vatReportUtils";
import {
  exportCombinedVatReportToExcel,
  exportVatReportToExcel,
} from "../../utils/exportReportExcel";
import { exportGenericReportToCsv } from "../../utils/exportReportCsv";
import { VatReportExportDialog } from "../dialogs/VatReportExportDialog";

const formatMoney = (v: number) =>
  Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function TaxVatReportTab() {
  const [filterMode, setFilterMode] = useState<"month_select" | "preset" | "custom">("month_select");
  const [selectedYear, setSelectedYear] = useState<string>("2026");
  const [selectedMonth, setSelectedMonth] = useState<string>(String(new Date().getMonth()));
  const [datePreset, setDatePreset] = useState<DateRangePreset>("this_month");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  // Both Client Output VAT & Supplier Input VAT default to Invoice / Bill Date (all invoiced in period)
  const [dateBasis, setDateBasis] = useState<VatReportDateBasis>("invoice_date");
  const [search, setSearch] = useState<string>("");
  const [activeView, setActiveView] = useState<"clients" | "vendors" | "monthly">("clients");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [clientDialogOpen, setClientDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);

  const dateBounds = useMemo(() => {
    if (filterMode === "month_select") {
      return getMonthYearDateBounds(parseInt(selectedYear, 10), selectedMonth);
    }
    return getDateRangeBounds(datePreset, customStartDate, customEndDate);
  }, [filterMode, selectedYear, selectedMonth, datePreset, customStartDate, customEndDate]);

  const {
    data: rawInvoices = [],
    isLoading: loadingInvoices,
    isFetching: fetchingInvoices,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ["reports", "vat_tax", "invoices"],
    queryFn: async () => {
      const res = await apiGetInvoices(1, 10000);
      return res.data || [];
    },
    staleTime: 60_000,
  });

  const {
    data: rawBills = [],
    isLoading: loadingBills,
    isFetching: fetchingBills,
    refetch: refetchBills,
  } = useQuery({
    queryKey: ["reports", "vat_tax", "vendor_bills"],
    queryFn: async () => {
      const res = await apiGetVendorBills(1, 10000);
      return res.data || [];
    },
    staleTime: 60_000,
  });

  const isLoading = loadingInvoices || loadingBills;
  const isFetching = fetchingInvoices || fetchingBills;
  const useInvoicedAccrual = dateBasis === "invoice_date";

  const clientDataset = useMemo(
    () =>
      buildClientVatReportDataset({
        allInvoices: rawInvoices,
        dateBounds,
        dateBasis,
        clientId: "all",
        statusFilter: "all",
        search,
        includeUnpaidInvoiced: useInvoicedAccrual,
      }),
    [rawInvoices, dateBounds, dateBasis, search, useInvoicedAccrual]
  );

  const vendorDataset = useMemo(
    () =>
      buildVendorVatReportDataset({
        allBills: rawBills,
        dateBounds,
        dateBasis,
        awardingBodyId: "all",
        statusFilter: "all",
        search,
        includeUnpaidInvoiced: useInvoicedAccrual,
      }),
    [rawBills, dateBounds, dateBasis, search, useInvoicedAccrual]
  );

  const monthlyComparison = useMemo(() => {
    const map = new Map<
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

    for (const m of clientDataset.monthlySummary) {
      map.set(m.monthKey, {
        monthKey: m.monthKey,
        monthLabel: m.monthLabel,
        salesAmount: useInvoicedAccrual ? m.invoiceAmount : m.paidAmount,
        outputVat: useInvoicedAccrual ? m.invoiceVat : m.paidVat,
        purchasesAmount: 0,
        inputVat: 0,
      });
    }
    for (const m of vendorDataset.monthlySummary) {
      const existing = map.get(m.monthKey) || {
        monthKey: m.monthKey,
        monthLabel: m.monthLabel,
        salesAmount: 0,
        outputVat: 0,
        purchasesAmount: 0,
        inputVat: 0,
      };
      existing.purchasesAmount = round2(
        existing.purchasesAmount + (useInvoicedAccrual ? m.invoiceAmount : m.paidAmount)
      );
      existing.inputVat = round2(
        existing.inputVat + (useInvoicedAccrual ? m.invoiceVat : m.paidVat)
      );
      map.set(m.monthKey, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => ({
        ...m,
        netVat: round2(m.outputVat - m.inputVat),
      }));
  }, [clientDataset.monthlySummary, vendorDataset.monthlySummary, useInvoicedAccrual]);

  const totalOutputSales = useInvoicedAccrual
    ? clientDataset.summary.totalInvoiceValue
    : clientDataset.summary.totalCollected;
  const totalOutputVat = useInvoicedAccrual
    ? clientDataset.summary.totalInvoicedVat
    : clientDataset.summary.totalVatPaid;
  const totalInputPurchases = useInvoicedAccrual
    ? vendorDataset.summary.totalInvoiceValue
    : vendorDataset.summary.totalCollected;
  const totalInputVat = useInvoicedAccrual
    ? vendorDataset.summary.totalInvoicedVat
    : vendorDataset.summary.totalVatPaid;
  const netVatPayable = round2(totalOutputVat - totalInputVat);

  const clientColumns = getDefaultClientVatColumns(dateBasis, useInvoicedAccrual);
  const vendorColumns = getDefaultVendorVatColumns(dateBasis, useInvoicedAccrual);

  const handleCombinedExport = () => {
    exportCombinedVatReportToExcel({
      periodLabel: dateBounds?.label || "All Time",
      clientBasisLabel: useInvoicedAccrual ? "Invoice Date (All Invoiced)" : "Paid Date",
      vendorBasisLabel: useInvoicedAccrual ? "Bill Date (All Invoiced)" : "Paid Date",
      useClientInvoicedVat: useInvoicedAccrual,
      useVendorBilledVat: useInvoicedAccrual,
      clientRows: clientDataset.rows,
      clientColumns,
      clientMonthly: clientDataset.monthlySummary,
      vendorRows: vendorDataset.rows,
      vendorColumns,
      vendorMonthly: vendorDataset.monthlySummary,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. TAX FILTER CONTROLS */}
      <Card className="p-4 sm:p-5 border-border/80 shadow-xs bg-card/60 backdrop-blur-xs">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-border/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <Filter className="w-4 h-4 text-primary shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold tracking-tight whitespace-nowrap leading-tight">
                UAE VAT &amp; Tax Period Filters
              </span>
              <span className="text-[11px] text-muted-foreground font-medium truncate leading-tight mt-0.5">
                {dateBounds?.label || "This Month"} •{" "}
                {useInvoicedAccrual
                  ? "By Invoice / Bill Date (All Invoiced in Period)"
                  : "By Paid Date (Cash Settled Only)"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="sm:hidden h-8 px-2 text-xs flex items-center gap-1 font-medium bg-muted/40"
            >
              <span>{mobileFiltersOpen ? "Hide" : "Filters"}</span>
              <ChevronDown
                className={cn(
                  "w-3.5 h-3.5 transition-transform duration-200",
                  mobileFiltersOpen && "rotate-180"
                )}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                refetchInvoices();
                refetchBills();
              }}
              disabled={isFetching}
              className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
              title="Refresh Tax Data"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilterMode("month_select");
                setSelectedYear("2026");
                setSelectedMonth(String(new Date().getMonth()));
                setDatePreset("this_month");
                setCustomStartDate("");
                setCustomEndDate("");
                setDateBasis("invoice_date");
                setSearch("");
              }}
              className="h-8 px-2 sm:px-2.5 text-xs shrink-0"
            >
              Reset<span className="hidden sm:inline">&nbsp;Filters</span>
            </Button>
          </div>
        </div>

        <div className={mobileFiltersOpen ? "block" : "hidden sm:block"}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Year */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                Select Year
              </label>
              <Select
                value={selectedYear}
                onValueChange={(val) => {
                  setSelectedYear(val);
                  setFilterMode("month_select");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2026">2026</SelectItem>
                  <SelectItem value="2025">2025</SelectItem>
                  <SelectItem value="2024">2024</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Month */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                Select Month
              </label>
              <Select
                value={filterMode === "month_select" ? selectedMonth : "custom"}
                onValueChange={(val) => {
                  if (val === "custom") {
                    setFilterMode("custom");
                    setDatePreset("custom");
                  } else {
                    setFilterMode("month_select");
                    setSelectedMonth(val);
                  }
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">-- Custom Date Range --</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Quick Ranges */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                Quick Ranges
              </label>
              <Select
                value={filterMode === "preset" ? datePreset : filterMode === "custom" ? "custom" : "month_mode"}
                onValueChange={(val: string) => {
                  if (val === "month_mode") {
                    setFilterMode("month_select");
                  } else if (val === "custom") {
                    setFilterMode("custom");
                    setDatePreset("custom");
                  } else {
                    setFilterMode("preset");
                    setDatePreset(val as DateRangePreset);
                  }
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Ranges" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="month_mode">By Month &amp; Year (Above)</SelectItem>
                  <SelectItem value="this_month">Current Month</SelectItem>
                  <SelectItem value="last_month">Last Month</SelectItem>
                  <SelectItem value="this_year">Full Year-to-Date</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="custom">Custom Date Pickers (e.g. Sep–Nov)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Tax Basis */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground mb-1 flex items-center gap-1">
                <CalendarCheck2 className="w-3 h-3 text-primary" />
                <span>Tax Date Basis</span>
              </label>
              <Select
                value={dateBasis}
                onValueChange={(v) => setDateBasis(v as VatReportDateBasis)}
              >
                <SelectTrigger className="h-9 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="invoice_date">Invoice / Bill Date (All Invoiced)</SelectItem>
                  <SelectItem value="payment_date">Paid Date (Cash Basis)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Search */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                Search Invoice / Client / Supplier
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="INV-, BILL-, client..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 pl-8 pr-7 text-xs bg-background shadow-2xs"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {(datePreset === "custom" || filterMode === "custom") && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-border/40">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                  Start Date
                </label>
                <CustomCalendar
                  value={customStartDate || undefined}
                  onChange={(date) => {
                    const y = date.getFullYear();
                    const m = String(date.getMonth() + 1).padStart(2, "0");
                    const d = String(date.getDate()).padStart(2, "0");
                    setCustomStartDate(`${y}-${m}-${d}`);
                  }}
                  placeholder="From Date"
                  className="h-9 text-xs w-full"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                  End Date
                </label>
                <CustomCalendar
                  value={customEndDate || undefined}
                  onChange={(date) => {
                    const y = date.getFullYear();
                    const m = String(date.getMonth() + 1).padStart(2, "0");
                    const d = String(date.getDate()).padStart(2, "0");
                    setCustomEndDate(`${y}-${m}-${d}`);
                  }}
                  placeholder="To Date"
                  className="h-9 text-xs w-full"
                />
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* 2. UAE VAT RETURN KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 border-border/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">
              Output VAT ({useInvoicedAccrual ? "Clients — Invoice Date" : "Clients — Paid Date"})
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span>{DIRHAM_SYMBOL}</span>
              {formatMoney(totalOutputVat)}
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {useInvoicedAccrual ? "Invoiced" : "Collected"}: {DIRHAM_SYMBOL}{" "}
              {formatMoney(totalOutputSales)} ({clientDataset.summary.includedCount} invoices)
            </p>
          </div>
        </Card>

        <Card className="p-4 border-border/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">
              Input VAT ({useInvoicedAccrual ? "Suppliers — Bill Date" : "Suppliers — Paid Date"})
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <span>{DIRHAM_SYMBOL}</span>
              {formatMoney(totalInputVat)}
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {useInvoicedAccrual ? "Billed" : "Paid"}: {DIRHAM_SYMBOL}{" "}
              {formatMoney(totalInputPurchases)} ({vendorDataset.summary.includedCount} bills)
            </p>
          </div>
        </Card>

        <Card className="p-4 border-primary/30 bg-primary/[0.03] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-primary">
              Net UAE VAT Payable
            </span>
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Scale className="w-4 h-4 text-primary" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-primary flex items-center gap-1">
              <span>{DIRHAM_SYMBOL}</span>
              {formatMoney(netVatPayable)}
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Output VAT − Input VAT
            </p>
          </div>
        </Card>

        <Card className="p-4 border-border/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">
              Client Payment Breakdown
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Percent className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-bold tracking-tight flex items-center gap-1">
              <span>{DIRHAM_SYMBOL}</span>
              {formatMoney(clientDataset.summary.totalCollected)}
              <span className="text-xs font-medium text-muted-foreground ml-1">paid</span>
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {clientDataset.summary.paidCount} paid • {clientDataset.summary.partialCount} partial •{" "}
              {clientDataset.summary.unpaidCount} unpaid (Bal {formatMoney(clientDataset.summary.totalBalance)})
            </p>
          </div>
        </Card>
      </div>

      {/* 3. SUB-VIEW SWITCHER & EXPORT ACTIONS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-muted/30 p-3 rounded-lg border border-border/60">
        <div className="flex items-center gap-1 p-1 bg-background/80 rounded-lg border border-border/70 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveView("clients")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all",
              activeView === "clients"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Client Sales VAT ({clientDataset.rows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView("vendors")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all",
              activeView === "vendors"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Supplier Purchase VAT ({vendorDataset.rows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView("monthly")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all",
              activeView === "monthly"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Monthly Summary ({monthlyComparison.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setClientDialogOpen(true)}
            disabled={isLoading || clientDataset.rows.length === 0}
            className="h-8 px-2.5 text-xs"
          >
            Client VAT
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVendorDialogOpen(true)}
            disabled={isLoading || vendorDataset.rows.length === 0}
            className="h-8 px-2.5 text-xs"
          >
            Supplier VAT
          </Button>
          <Button
            size="sm"
            onClick={handleCombinedExport}
            disabled={
              isLoading ||
              (clientDataset.rows.length === 0 && vendorDataset.rows.length === 0)
            }
            className="h-8 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Combined VAT Excel</span>
          </Button>
        </div>
      </div>

      {/* 4. DATA PREVIEW TABLE */}
      <Card className="border-border/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="h-48 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <RefreshCw className="w-6 h-6 animate-spin text-primary" />
              <span>Loading UAE VAT records...</span>
            </div>
          ) : activeView === "clients" ? (
            <Table>
              <TableHeader className="bg-slate-900 dark:bg-slate-950 text-white">
                <TableRow className="hover:bg-slate-900 border-slate-800">
                  <TableHead className="text-white text-[11px] font-semibold uppercase py-3 w-10">#</TableHead>
                  {clientColumns.map((col) => (
                    <TableHead
                      key={col}
                      className={cn(
                        "text-white text-[11px] font-semibold uppercase whitespace-nowrap",
                        ["INVOICE AMOUNT", "INVOICE VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col) &&
                          "text-right",
                        col === "STATUS" && "text-center"
                      )}
                    >
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientDataset.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={clientColumns.length + 1} className="h-40 text-center text-sm text-muted-foreground">
                      No client invoices found in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  clientDataset.rows.map((row, idx) => (
                    <TableRow key={`${row["INVOICE NO"]}-${idx}`} className="hover:bg-muted/40 text-xs">
                      <TableCell className="font-mono text-muted-foreground">{idx + 1}</TableCell>
                      {clientColumns.map((col) => {
                        const val = row[col];
                        const isMoney = ["INVOICE AMOUNT", "INVOICE VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col);
                        if (col === "STATUS") {
                          return (
                            <TableCell key={col} className="text-center">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px] font-semibold",
                                  val === "PAID"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    : val === "PARTIAL"
                                    ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                )}
                              >
                                {val}
                              </Badge>
                            </TableCell>
                          );
                        }
                        return (
                          <TableCell
                            key={col}
                            className={cn(
                              col === "INVOICE NO" && "font-mono font-semibold",
                              col === "INVOICE VAT" && useInvoicedAccrual && "font-mono font-bold text-primary text-right tabular-nums",
                              col === "PAID VAT" && !useInvoicedAccrual && "font-mono font-bold text-primary text-right tabular-nums",
                              col === "PAID AMOUNT" && "font-mono font-semibold text-emerald-600 dark:text-emerald-400 text-right tabular-nums",
                              isMoney &&
                                !(col === "INVOICE VAT" && useInvoicedAccrual) &&
                                !(col === "PAID VAT" && !useInvoicedAccrual) &&
                                col !== "PAID AMOUNT" &&
                                "font-mono text-right tabular-nums text-muted-foreground",
                              (col === "PAID DATE" || col === "INVOICE DATE") && "whitespace-nowrap text-muted-foreground"
                            )}
                          >
                            {isMoney ? formatMoney(Number(val || 0)) : val}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                )}
              </TableBody>
              {clientDataset.rows.length > 0 && (
                <TableFooter className="bg-muted/60 font-bold text-xs">
                  <TableRow>
                    <TableCell />
                    {clientColumns.map((col, i) => (
                      <TableCell
                        key={col}
                        className={cn(
                          ["INVOICE AMOUNT", "INVOICE VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col) &&
                            "text-right font-mono tabular-nums",
                          ((col === "INVOICE VAT" && useInvoicedAccrual) ||
                            (col === "PAID VAT" && !useInvoicedAccrual)) &&
                            "text-primary"
                        )}
                      >
                        {i === 0
                          ? "TOTAL"
                          : col === "INVOICE AMOUNT"
                          ? formatMoney(clientDataset.summary.totalInvoiceValue)
                          : col === "INVOICE VAT"
                          ? formatMoney(clientDataset.summary.totalInvoicedVat)
                          : col === "PAID AMOUNT"
                          ? formatMoney(clientDataset.summary.totalCollected)
                          : col === "PAID VAT"
                          ? formatMoney(clientDataset.summary.totalVatPaid)
                          : col === "BALANCE"
                          ? formatMoney(clientDataset.summary.totalBalance)
                          : ""}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          ) : activeView === "vendors" ? (
            <Table>
              <TableHeader className="bg-slate-900 dark:bg-slate-950 text-white">
                <TableRow className="hover:bg-slate-900 border-slate-800">
                  <TableHead className="text-white text-[11px] font-semibold uppercase py-3 w-10">#</TableHead>
                  {vendorColumns.map((col) => (
                    <TableHead
                      key={col}
                      className={cn(
                        "text-white text-[11px] font-semibold uppercase whitespace-nowrap",
                        ["BILL AMOUNT", "BILL VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col) &&
                          "text-right",
                        col === "STATUS" && "text-center"
                      )}
                    >
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendorDataset.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={vendorColumns.length + 1} className="h-40 text-center text-sm text-muted-foreground">
                      No paid supplier bills in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  vendorDataset.rows.map((row, idx) => (
                    <TableRow key={`${row["BILL NO"]}-${idx}`} className="hover:bg-muted/40 text-xs">
                      <TableCell className="font-mono text-muted-foreground">{idx + 1}</TableCell>
                      {vendorColumns.map((col) => {
                        const val = row[col];
                        const isMoney = ["BILL AMOUNT", "BILL VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col);
                        if (col === "STATUS") {
                          return (
                            <TableCell key={col} className="text-center">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px] font-semibold",
                                  val === "PAID"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    : val === "PARTIAL"
                                    ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                )}
                              >
                                {val}
                              </Badge>
                            </TableCell>
                          );
                        }
                        return (
                          <TableCell
                            key={col}
                            className={cn(
                              col === "BILL NO" && "font-mono font-semibold",
                              col === "SUPPLIER INV #" && "font-mono text-primary",
                              col === "BILL VAT" && useInvoicedAccrual && "font-mono font-bold text-amber-600 dark:text-amber-400 text-right tabular-nums",
                              col === "PAID VAT" && !useInvoicedAccrual && "font-mono font-bold text-amber-600 dark:text-amber-400 text-right tabular-nums",
                              col === "PAID AMOUNT" && "font-mono font-semibold text-emerald-600 dark:text-emerald-400 text-right tabular-nums",
                              isMoney &&
                                !(col === "BILL VAT" && useInvoicedAccrual) &&
                                !(col === "PAID VAT" && !useInvoicedAccrual) &&
                                col !== "PAID AMOUNT" &&
                                "font-mono text-right tabular-nums text-muted-foreground",
                              (col === "PAID DATE" || col === "BILL DATE") && "whitespace-nowrap text-muted-foreground"
                            )}
                          >
                            {isMoney ? formatMoney(Number(val || 0)) : val}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                )}
              </TableBody>
              {vendorDataset.rows.length > 0 && (
                <TableFooter className="bg-muted/60 font-bold text-xs">
                  <TableRow>
                    <TableCell />
                    {vendorColumns.map((col, i) => (
                      <TableCell
                        key={col}
                        className={cn(
                          ["BILL AMOUNT", "BILL VAT", "PAID AMOUNT", "PAID VAT", "BALANCE"].includes(col) &&
                            "text-right font-mono tabular-nums",
                          ((col === "BILL VAT" && useInvoicedAccrual) ||
                            (col === "PAID VAT" && !useInvoicedAccrual)) &&
                            "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {i === 0
                          ? "TOTAL"
                          : col === "BILL AMOUNT"
                          ? formatMoney(vendorDataset.summary.totalInvoiceValue)
                          : col === "BILL VAT"
                          ? formatMoney(vendorDataset.summary.totalInvoicedVat)
                          : col === "PAID AMOUNT"
                          ? formatMoney(vendorDataset.summary.totalCollected)
                          : col === "PAID VAT"
                          ? formatMoney(vendorDataset.summary.totalVatPaid)
                          : col === "BALANCE"
                          ? formatMoney(vendorDataset.summary.totalBalance)
                          : ""}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          ) : (
            <Table>
              <TableHeader className="bg-slate-900 dark:bg-slate-950 text-white">
                <TableRow className="hover:bg-slate-900 border-slate-800">
                  <TableHead className="text-white text-[11px] font-semibold uppercase py-3">MONTH</TableHead>
                  <TableHead className="text-white text-[11px] font-semibold uppercase text-right">
                    {useInvoicedAccrual ? "SALES INVOICED (AED)" : "SALES PAID (AED)"}
                  </TableHead>
                  <TableHead className="text-white text-[11px] font-semibold uppercase text-right">OUTPUT VAT (AED)</TableHead>
                  <TableHead className="text-white text-[11px] font-semibold uppercase text-right">
                    {useInvoicedAccrual ? "SUPPLIER BILLED (AED)" : "SUPPLIER PAID (AED)"}
                  </TableHead>
                  <TableHead className="text-white text-[11px] font-semibold uppercase text-right">INPUT VAT (AED)</TableHead>
                  <TableHead className="text-white text-[11px] font-semibold uppercase text-right">NET VAT PAYABLE (AED)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthlyComparison.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-sm text-muted-foreground">
                      No monthly VAT records in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  monthlyComparison.map((m) => (
                    <TableRow key={m.monthKey} className="hover:bg-muted/40 text-xs">
                      <TableCell className="font-semibold">{m.monthLabel}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatMoney(m.salesAmount)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(m.outputVat)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatMoney(m.purchasesAmount)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                        {formatMoney(m.inputVat)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-bold text-primary">
                        {formatMoney(m.netVat)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              {monthlyComparison.length > 0 && (
                <TableFooter className="bg-muted/60 font-bold text-xs">
                  <TableRow>
                    <TableCell>TOTAL</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatMoney(totalOutputSales)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatMoney(totalOutputVat)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatMoney(totalInputPurchases)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {formatMoney(totalInputVat)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-primary">
                      {formatMoney(netVatPayable)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          )}
        </div>
      </Card>

      {/* CLIENT CUSTOMIZABLE VAT DIALOG */}
      <VatReportExportDialog
        open={clientDialogOpen}
        onOpenChange={setClientDialogOpen}
        title="Client VAT Report (Output VAT)"
        periodLabel={dateBounds?.label || "All Time"}
        allColumns={CLIENT_VAT_COLUMNS}
        defaultColumns={clientColumns}
        dateBasis={dateBasis}
        onDateBasisChange={setDateBasis}
        isInvoicedBasis={useInvoicedAccrual}
        dataset={clientDataset}
        onExport={(selectedKeys, format) => {
          if (format === "excel") {
            exportVatReportToExcel({
              sheetName: "Client VAT Report",
              rows: clientDataset.rows,
              selectedColumnKeys: selectedKeys,
              filenamePrefix: "UAE_VAT_Client_Report",
              monthlySummary: clientDataset.monthlySummary,
            });
          } else {
            exportGenericReportToCsv(
              selectedKeys,
              clientDataset.rows,
              "UAE_VAT_Client_Report"
            );
          }
        }}
      />

      {/* SUPPLIER CUSTOMIZABLE VAT DIALOG */}
      <VatReportExportDialog
        open={vendorDialogOpen}
        onOpenChange={setVendorDialogOpen}
        title="Supplier VAT Report (Input VAT)"
        periodLabel={dateBounds?.label || "All Time"}
        allColumns={VENDOR_VAT_COLUMNS}
        defaultColumns={vendorColumns}
        dateBasis={dateBasis}
        onDateBasisChange={setDateBasis}
        isInvoicedBasis={useInvoicedAccrual}
        dataset={vendorDataset}
        onExport={(selectedKeys, format) => {
          if (format === "excel") {
            exportVatReportToExcel({
              sheetName: "Supplier VAT Report",
              rows: vendorDataset.rows,
              selectedColumnKeys: selectedKeys,
              filenamePrefix: "UAE_VAT_Supplier_Report",
              monthlySummary: vendorDataset.monthlySummary,
            });
          } else {
            exportGenericReportToCsv(
              selectedKeys,
              vendorDataset.rows,
              "UAE_VAT_Supplier_Report"
            );
          }
        }}
      />
    </div>
  );
}
