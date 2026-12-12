import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, FileText, Stamp, FileCheck, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { apiGetVendorBills } from "@/lib/api/financeApi";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { extractUrlsAndCleanText, printElement } from "../utils/billing.utils";
import type { VendorBill, VendorPayment } from "../types/billing.types";
import { VendorPaymentPrintTemplate } from "../components/VendorPaymentPrintTemplate";

interface VendorPaymentReceiptDialogProps {
  payment: VendorPayment | null;
  bill: VendorBill | null;
  allocations?: { payment: VendorPayment; bill: VendorBill }[];
  onClose: () => void;
}

export function VendorPaymentReceiptDialog({
  payment,
  bill,
  allocations,
  onClose,
}: VendorPaymentReceiptDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [showSeal, setShowSeal] = useState(true);
  const { toast } = useToast();

  const shouldLookupSiblings = Boolean(payment && bill && (!allocations || allocations.length === 0));
  const { data: allBills = [] } = useQuery({
    queryKey: ["billing", "vendor-bills-all-receipts"],
    queryFn: async () => {
      const res = await apiGetVendorBills(1, 10000);
      return (res.data || []) as VendorBill[];
    },
    enabled: shouldLookupSiblings,
    staleTime: 30_000,
  });

  const resolvedAllocations = useMemo(() => {
    if (!payment || !bill) return [];
    if (allocations && allocations.length > 0) {
      return [...allocations].sort((a, b) =>
        String(a.bill.billNumber || "").localeCompare(String(b.bill.billNumber || ""))
      );
    }
    const siblings: { payment: VendorPayment; bill: VendorBill }[] = [];
    for (const b of allBills) {
      if (b.status === "CANCELLED") continue;
      for (const p of b.payments || []) {
        if (p.status !== "CANCELLED" && p.paymentNumber === payment.paymentNumber) {
          siblings.push({ payment: p, bill: b });
        }
      }
    }
    if (siblings.length > 0) {
      return siblings.sort((a, b) =>
        String(a.bill.billNumber || "").localeCompare(String(b.bill.billNumber || ""))
      );
    }
    return [{ payment, bill }];
  }, [payment, bill, allocations, allBills]);

  if (!payment || !bill) return null;

  const { urls: proofUrls } = extractUrlsAndCleanText(payment.notes);

  const handlePrint = () => {
    printElement("vendor-payment-voucher-print-area");
  };

  const handleDownloadPDF = async () => {
    const printContent = document.getElementById("vendor-payment-voucher-print-area");
    if (!printContent) return;

    setGeneratingPdf(true);
    try {
      const canvas = await html2canvas(printContent, {
        scale: 3.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        imageTimeout: 15000,
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "SLOW");
      const sealSuffix = showSeal ? "" : "-without-seal";
      pdf.save(`vendor-payment-voucher-${payment.paymentNumber}${sealSuffix}.pdf`);
      toast({
        title: "Download Successful",
        description: `Payment voucher ${payment.paymentNumber} downloaded successfully.`,
      });
    } catch (err) {
      console.error("Vendor Voucher PDF Generation failed:", err);
      toast({
        title: "Download Failed",
        description: "Failed to generate payment voucher PDF.",
        variant: "destructive",
      });
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <Dialog open={!!payment && !!bill} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] sm:w-full max-w-4xl max-h-[92vh] overflow-y-auto p-3.5 sm:p-6">
        <div className="border-b pb-3 no-print">
          <div className="flex justify-between items-center pr-8 flex-wrap gap-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              <DialogTitle className="text-base sm:text-lg font-bold">
                Vendor Payment Voucher {payment.paymentNumber}
              </DialogTitle>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-muted/60 border border-border/80 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setShowSeal(true)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                    showSeal
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>With Seal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSeal(false)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                    !showSeal
                      ? "bg-amber-500 text-white font-semibold shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Stamp className="w-3.5 h-3.5" />
                  <span>Without Seal</span>
                </button>
              </div>

              {proofUrls.length > 0 && (
                <a
                  href={proofUrls[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border text-xs font-medium hover:bg-muted text-primary"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Attached Proof</span>
                </a>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 gap-1.5 text-xs font-medium border-border hover:bg-muted"
              >
                <Printer className="w-3.5 h-3.5 text-primary" />
                <span>Print</span>
              </Button>

              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold bg-[#004ba0] hover:bg-[#003c80] text-white"
                onClick={handleDownloadPDF}
                disabled={generatingPdf}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{generatingPdf ? "Generating..." : "Download PDF"}</span>
              </Button>
            </div>
          </div>

          {!showSeal && (
            <div className="mt-2 text-[11px] bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <Stamp className="w-3.5 h-3.5 shrink-0" />
              <span>
                <strong>Physical Hard Copy Mode:</strong> Digital seal and signature are hidden for physical ink stamping.
              </span>
            </div>
          )}
        </div>

        <div className="py-4 overflow-x-auto flex justify-start sm:justify-center items-start p-2 sm:p-4">
          <VendorPaymentPrintTemplate
            ref={containerRef}
            id="vendor-payment-voucher-print-area"
            payment={payment}
            bill={bill}
            allocations={resolvedAllocations}
            showSeal={showSeal}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
export default VendorPaymentReceiptDialog;
