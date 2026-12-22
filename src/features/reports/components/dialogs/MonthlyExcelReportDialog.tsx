import React from "react";
import { Download, FileSpreadsheet, Loader2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiDownloadMonthlyExcelReport } from "@/lib/api/financeApi";

const MONTHS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

interface MonthlyExcelReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MonthlyExcelReportDialog({
  open,
  onOpenChange,
}: MonthlyExcelReportDialogProps) {
  const { toast } = useToast();
  const now = new Date();
  // Default to last completed month (previous month in calendar)
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [selectedYear, setSelectedYear] = React.useState(
    String(prevMonthDate.getFullYear()),
  );
  const [selectedMonth, setSelectedMonth] = React.useState(
    String(prevMonthDate.getMonth() + 1),
  );
  const [isDownloading, setIsDownloading] = React.useState(false);

  const years = React.useMemo(() => {
    const currentYear = new Date().getFullYear();
    const startYear = Math.min(2024, currentYear - 2);
    const list: string[] = [];
    for (let y = currentYear + 1; y >= startYear; y--) {
      list.push(String(y));
    }
    return list;
  }, []);

  const handleDownload = async () => {
    const year = Number(selectedYear);
    const month = Number(selectedMonth);
    setIsDownloading(true);
    try {
      const { blob, filename } = await apiDownloadMonthlyExcelReport(year, month);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast({
        title: "Report Downloaded",
        description: `${filename} is ready.`,
      });
      onOpenChange(false);
    } catch (err: any) {
      let msg = err?.message || "Failed to download monthly Excel report.";
      // Attempt to parse JSON error message if server returned a blob error body
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) msg = parsed.message;
        } catch {
          // ignore parse failure
        }
      }
      toast({
        title: "Download Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const monthLabel =
    MONTHS.find((m) => m.value === selectedMonth)?.label || "Month";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Download Monthly Excel Report</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Extended 3-sheet styled workbook with live Excel formulas.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="monthly-report-month" className="text-xs font-medium">
                Month
              </Label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger id="monthly-report-month" className="h-9">
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="monthly-report-year" className="text-xs font-medium">
                Year
              </Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger id="monthly-report-year" className="h-9">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              Included for {monthLabel} {selectedYear}:
            </div>
            <ul className="space-y-1 pl-4 list-disc">
              <li>
                <span className="font-medium text-foreground">Sales Invoices</span> — 13 columns, totals, client &amp; status summaries
              </li>
              <li>
                <span className="font-medium text-foreground">Expenses &amp; Salary</span> — payroll earned, operating expenses, salary cash paid &amp; petty cash
              </li>
              <li>
                <span className="font-medium text-foreground">Vendor Bills &amp; COGS</span> — bills, payments &amp; proof links
              </li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDownloading}
          >
            Cancel
          </Button>
          <Button onClick={handleDownload} disabled={isDownloading} className="gap-2">
            {isDownloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download Excel
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
