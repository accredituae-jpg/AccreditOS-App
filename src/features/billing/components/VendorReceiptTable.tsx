import { memo } from "react";
import {
  CheckCircle2,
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
import { Skeleton } from "@/components/ui/skeleton";
import { formatAED } from "@/lib/utils";
import type { GroupedVendorReceipt, VendorBill } from "../types/billing.types";
import { extractUrlsAndCleanText, formatDateDDMMYYYY } from "../utils/billing.utils";

interface VendorReceiptTableProps {
  receipts: GroupedVendorReceipt[];
  onViewVoucher: (receipt: GroupedVendorReceipt) => void;
  onViewVendorBill?: (bill: VendorBill) => void;
  loading?: boolean;
}

export const VendorReceiptTable = memo(function VendorReceiptTable({
  receipts,
  onViewVoucher,
  onViewVendorBill,
  loading = false,
}: VendorReceiptTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Voucher #</th>
            <th>Vendor Details</th>
            <th>Dates</th>
            <th className="text-right">Amount</th>
            <th>Status</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skel-vrec-${i}`}>
                <td>
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-9 h-9 rounded-xl" />
                    <div className="space-y-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                </td>
                <td>
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                </td>
                <td>
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </td>
                <td className="text-right">
                  <Skeleton className="h-4 w-20 ml-auto" />
                </td>
                <td>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </td>
                <td className="text-right">
                  <Skeleton className="h-8 w-20 ml-auto rounded-lg" />
                </td>
              </tr>
            ))
          ) : receipts.length === 0 ? (
            <tr>
              <td colSpan={6} className="text-center py-12 text-muted-foreground text-sm">
                <ReceiptIcon className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                No vendor receipts found.
              </td>
            </tr>
          ) : (
            receipts.map((group) => {
              const { payment, allocations } = group;
              const { urls: pUrls } = extractUrlsAndCleanText(payment.notes);

              return (
                <tr
                  key={group.paymentNumber}
                  onClick={() => onViewVoucher(group)}
                  className="transition-colors duration-150 hover:bg-muted/10 cursor-pointer"
                >
                  {/* Voucher # */}
                  <td>
                    <div>
                      <p className="font-mono font-bold text-primary text-sm hover:underline">
                        {group.paymentNumber}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {allocations.length} Bill{allocations.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </td>

                  {/* Vendor Details */}
                  <td>
                    <div className="space-y-0.5">
                      <p className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                        <span className="truncate max-w-[220px]">{group.vendorName}</span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                          Supplier
                        </span>
                      </p>
                      <div
                        className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-muted-foreground"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {allocations.map(({ bill }, idx) => (
                          <span key={bill.id} className="inline-flex items-center whitespace-nowrap">
                            {onViewVendorBill ? (
                              <button
                                type="button"
                                onClick={() => onViewVendorBill(bill)}
                                className="text-primary hover:underline font-semibold"
                              >
                                {bill.billNumber}
                              </button>
                            ) : (
                              <span className="font-semibold text-foreground">{bill.billNumber}</span>
                            )}
                            {bill.supplierInvoiceNumber && (
                              <span className="ml-1">({bill.supplierInvoiceNumber})</span>
                            )}
                            {idx < allocations.length - 1 && (
                              <span className="text-muted-foreground/60 ml-1">,</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  </td>

                  {/* Dates & Method */}
                  <td>
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground text-xs">
                        {formatDateDDMMYYYY(payment.paymentDate)}
                      </p>
                      <p className="text-[11px] text-muted-foreground uppercase font-mono flex items-center gap-1">
                        <span>{(payment.paymentMethod || "BANK_TRANSFER").replace("_", " ")}</span>
                        {payment.referenceNo && (
                          <span className="text-muted-foreground/70 truncate max-w-[100px]">
                            • {payment.referenceNo}
                          </span>
                        )}
                      </p>
                    </div>
                  </td>

                  {/* Amount */}
                  <td className="text-right">
                    <p className="font-mono font-bold text-foreground text-sm">
                      {formatAED(group.totalAmount, true)}
                    </p>
                  </td>

                  {/* Status */}
                  <td>
                    <Badge
                      variant="outline"
                      className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 gap-1 text-[11px] font-semibold px-2 py-0.5"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Paid
                    </Badge>
                  </td>

                  {/* Actions */}
                  <td className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="bg-popover shadow-lg border border-border min-w-[170px]"
                        >
                          <DropdownMenuItem onClick={() => onViewVoucher(group)}>
                            <FileText className="w-4 h-4 mr-2 text-primary" /> View Voucher / Slip
                          </DropdownMenuItem>
                          {pUrls.length > 0 && (
                            <DropdownMenuItem asChild>
                              <a
                                href={pUrls[0]}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center"
                              >
                                <ExternalLink className="w-4 h-4 mr-2 text-primary" /> Open Proof
                              </a>
                            </DropdownMenuItem>
                          )}
                          {onViewVendorBill && allocations.length > 0 && (
                            <>
                              <DropdownMenuSeparator />
                              {allocations.map(({ bill }) => (
                                <DropdownMenuItem
                                  key={bill.id}
                                  onClick={() => onViewVendorBill(bill)}
                                >
                                  <Eye className="w-4 h-4 mr-2 text-muted-foreground" />
                                  Bill {bill.billNumber}
                                  {bill.supplierInvoiceNumber ? ` (${bill.supplierInvoiceNumber})` : ""}
                                </DropdownMenuItem>
                              ))}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
});

export default VendorReceiptTable;
