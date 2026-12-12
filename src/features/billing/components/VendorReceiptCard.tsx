import { motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  MoreHorizontal,
  Receipt as ReceiptIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatAED } from "@/lib/utils";
import type { GroupedVendorReceipt, VendorBill } from "../types/billing.types";
import { extractUrlsAndCleanText, formatDateDDMMYYYY } from "../utils/billing.utils";

interface VendorReceiptCardProps {
  receipt: GroupedVendorReceipt;
  index?: number;
  onViewVoucher: (receipt: GroupedVendorReceipt) => void;
  onViewVendorBill?: (bill: VendorBill) => void;
}

export function VendorReceiptCard({
  receipt,
  index = 0,
  onViewVoucher,
  onViewVendorBill,
}: VendorReceiptCardProps) {
  const { payment, allocations } = receipt;
  const formattedDate = formatDateDDMMYYYY(payment.paymentDate);
  const { urls: proofUrls, cleanText } = extractUrlsAndCleanText(payment.notes);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.03 * index }}
      className="grid-card relative group hover:border-primary/40 hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer"
      onClick={() => onViewVoucher(receipt)}
    >
      <div>
        {/* Card Header: Avatar, Voucher # and Status Badge */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <ReceiptIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-mono font-bold text-primary text-sm tracking-tight truncate">
                {receipt.paymentNumber}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {allocations.length} bill{allocations.length === 1 ? "" : "s"} settled
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 gap-1 text-[11px] font-semibold px-2 py-0.5 shrink-0"
          >
            <CheckCircle2 className="w-3 h-3" /> Paid
          </Badge>
        </div>

        {/* Vendor Info */}
        <div className="p-2.5 rounded-lg bg-muted/40 dark:bg-muted/15 border border-border/50 mb-3 space-y-1">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-foreground text-xs truncate">
              {receipt.vendorName}
            </p>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20 shrink-0">
              Supplier
            </span>
          </div>
          {receipt.vendorTRN ? (
            <p className="text-[10px] text-muted-foreground font-mono">
              TRN: {receipt.vendorTRN}
            </p>
          ) : (
            <p className="text-[10px] text-muted-foreground/60">
              Awarding Body / Supplier
            </p>
          )}
        </div>

        {/* Dates & Financial Breakdown */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground/70" />
              Payment Date
            </span>
            <span className="font-medium text-foreground">{formattedDate}</span>
          </div>

          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-muted-foreground/70" />
              Payment Method
            </span>
            <span className="font-medium text-foreground uppercase font-mono">
              {(payment.paymentMethod || "BANK_TRANSFER").replace("_", " ")}
            </span>
          </div>

          {/* Financial Breakdown Section */}
          <div className="mt-3 rounded-xl bg-muted/40 dark:bg-muted/15 border border-border/60 p-2.5 space-y-1.5">
            {payment.referenceNo && (
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Reference / Cheque</span>
                <span className="font-mono text-foreground truncate max-w-[130px]">
                  {payment.referenceNo}
                </span>
              </div>
            )}

            {payment.bankAccount && (
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Account / Bank</span>
                <span className="font-medium text-foreground truncate max-w-[130px]">
                  {payment.bankAccount}
                </span>
              </div>
            )}

            <div className="pt-1 flex justify-between items-center">
              <span className="text-xs font-semibold text-foreground">
                Total Paid
              </span>
              <span className="text-base font-bold font-mono text-primary">
                {formatAED(receipt.totalAmount, true)}
              </span>
            </div>

            {allocations.length > 0 && (
              <div
                className="pt-1.5 border-t border-dashed border-border/60 flex justify-between items-start gap-2 text-[11px]"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-muted-foreground shrink-0">
                  Bills Settled ({allocations.length})
                </span>
                <div className="flex flex-wrap justify-end gap-x-1.5 gap-y-0.5 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {allocations.map(({ bill }, idx) => (
                    <span key={bill.id} className="inline-flex items-center">
                      {onViewVendorBill ? (
                        <button
                          type="button"
                          onClick={() => onViewVendorBill(bill)}
                          className="hover:underline"
                          title={
                            bill.supplierInvoiceNumber
                              ? `Supplier Inv: ${bill.supplierInvoiceNumber}`
                              : bill.billNumber
                          }
                        >
                          {bill.billNumber}
                        </button>
                      ) : (
                        <span>{bill.billNumber}</span>
                      )}
                      {idx < allocations.length - 1 && <span>,</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Attached Notes / Link */}
          {(cleanText || proofUrls.length > 0) && (
            <div className="mt-2.5 p-2 rounded-lg bg-muted/40 dark:bg-muted/15 border border-border/50 text-[11px] space-y-1">
              <div className="flex items-start justify-between gap-1.5">
                {cleanText ? (
                  <p className="text-muted-foreground line-clamp-2 min-w-0">
                    <span className="font-semibold text-foreground">Note: </span>
                    {cleanText}
                  </p>
                ) : (
                  <span className="text-[10px] text-muted-foreground font-medium">
                    Payment Proof Attached
                  </span>
                )}
                {proofUrls.length > 0 && (
                  <a
                    href={proofUrls[0]}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline bg-primary/10 px-1.5 py-0.5 rounded"
                    title="Open Attached Proof"
                  >
                    <ExternalLink className="w-3 h-3" /> Link
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Card Action Buttons */}
      <div
        className="mt-3 pt-3 border-t border-border flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="outline"
          size="sm"
          className="flex-1 rounded-lg h-8 text-xs gap-1.5 text-primary hover:bg-primary/10 border-primary/20 font-medium"
          onClick={() => onViewVoucher(receipt)}
        >
          <FileText className="w-3.5 h-3.5" />
          Voucher
        </Button>

        {proofUrls.length > 0 && (
          <a
            href={proofUrls[0]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-lg h-8 text-xs px-2.5 gap-1.5 text-foreground hover:bg-muted border border-border font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Proof
          </a>
        )}

        {onViewVendorBill && allocations.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0 rounded-lg shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted"
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="bg-popover border border-border shadow-lg min-w-[165px]"
            >
              <DropdownMenuItem onClick={() => onViewVoucher(receipt)}>
                <FileText className="w-4 h-4 mr-2 text-primary" /> View Voucher
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {allocations.map(({ bill }) => (
                <DropdownMenuItem key={bill.id} onClick={() => onViewVendorBill(bill)}>
                  <Eye className="w-4 h-4 mr-2 text-muted-foreground" />
                  Bill {bill.billNumber}
                  {bill.supplierInvoiceNumber ? ` (${bill.supplierInvoiceNumber})` : ""}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </motion.div>
  );
}

export default VendorReceiptCard;
