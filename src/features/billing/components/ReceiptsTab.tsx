import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CustomPagination } from "@/components/ui/custom-pagination";
import { Building2, DollarSign, Plus, Receipt as ReceiptIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiGetVendorBills } from "@/lib/api/financeApi";
import { ReceiptTable } from "./ReceiptTable";
import { ReceiptCard } from "./ReceiptCard";
import { VendorReceiptTable } from "./VendorReceiptTable";
import { VendorReceiptCard } from "./VendorReceiptCard";
import { VendorPaymentReceiptDialog } from "../dialogs/VendorPaymentReceiptDialog";
import type { GroupedVendorReceipt, Receipt, VendorBill, VendorPayment } from "../types/billing.types";

interface ReceiptsTabProps {
  receipts: Receipt[];
  view: "list" | "grid";
  subTab?: "client" | "vendor";
  onSubTabChange?: (subTab: "client" | "vendor") => void;
  searchQuery?: string;
  onCreateVendorReceipt?: () => void;
  onViewVendorBill?: (bill: VendorBill) => void;
  permissions: {
    canViewDetails: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
  };
  actions: {
    onView: (receipt: Receipt) => void;
    onPreview?: (receipt: Receipt) => void;
    onConfirmIssue: (id: string, receiptNumStr: string) => void;
    onEditDraft: (receipt: Receipt) => void;
    onDeleteDraft: (id: string) => void;
    onVoidClick: (receipt: Receipt) => void;
  };
  pagination: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
  };
  loading?: boolean;
}

export function ReceiptsTab({
  receipts,
  view,
  subTab: controlledSubTab,
  onSubTabChange,
  searchQuery = "",
  onCreateVendorReceipt,
  onViewVendorBill,
  actions,
  permissions,
  pagination,
  loading = false,
}: ReceiptsTabProps) {
  const [internalSubTab, setInternalSubTab] = useState<"client" | "vendor">("client");
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = onSubTabChange ?? setInternalSubTab;

  const [selectedVoucher, setSelectedVoucher] = useState<{
    payment: VendorPayment;
    bill: VendorBill;
    allocations: { payment: VendorPayment; bill: VendorBill }[];
  } | null>(null);

  const { data: allVendorBills = [], isLoading: loadingVendorBills } = useQuery({
    queryKey: ["billing", "vendor-bills-all-receipts"],
    queryFn: async () => {
      const res = await apiGetVendorBills(1, 10000);
      return (res.data || []) as VendorBill[];
    },
    staleTime: 30_000,
  });

  const vendorReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groupsMap = new Map<string, GroupedVendorReceipt>();

    for (const bill of allVendorBills) {
      if (bill.status === "CANCELLED") continue;
      for (const p of bill.payments || []) {
        if (p.status === "CANCELLED") continue;
        const key = p.paymentNumber || p.id;
        const existing = groupsMap.get(key);
        if (existing) {
          existing.totalAmount = Number((existing.totalAmount + Number(p.amount || 0)).toFixed(2));
          existing.allocations.push({ payment: p, bill });
        } else {
          groupsMap.set(key, {
            paymentNumber: p.paymentNumber,
            payment: p,
            vendorName: bill.vendorName,
            vendorTRN: bill.vendorTRN,
            totalAmount: Number(p.amount || 0),
            allocations: [{ payment: p, bill }],
          });
        }
      }
    }

    const grouped = Array.from(groupsMap.values()).map((g) => ({
      ...g,
      allocations: g.allocations.sort((a, b) =>
        String(a.bill.billNumber || "").localeCompare(String(b.bill.billNumber || ""))
      ),
    }));

    const filtered = q
      ? grouped.filter(
          (g) =>
            g.paymentNumber.toLowerCase().includes(q) ||
            (g.vendorName || "").toLowerCase().includes(q) ||
            (g.payment.referenceNo || "").toLowerCase().includes(q) ||
            g.allocations.some(
              (a) =>
                (a.bill.billNumber || "").toLowerCase().includes(q) ||
                (a.bill.supplierInvoiceNumber || "").toLowerCase().includes(q)
            )
        )
      : grouped;

    return filtered.sort((a, b) => {
      const dateCmp = String(b.payment.paymentDate || "").localeCompare(
        String(a.payment.paymentDate || "")
      );
      if (dateCmp !== 0) return dateCmp;
      return String(b.paymentNumber || "").localeCompare(String(a.paymentNumber || ""));
    });
  }, [allVendorBills, searchQuery]);

  return (
    <TabsContent value="receipts" className="mt-0">
      {/* Sub-Tab Switcher: Client Receipts vs Vendor Receipts */}
      <div className="px-4 md:px-6 pt-3 pb-3 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 bg-muted/40 dark:bg-muted/20 rounded-xl border border-border/60 shadow-2xs self-start">
          <button
            type="button"
            onClick={() => setSubTab("client")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
              subTab === "client"
                ? "bg-background text-foreground shadow-2xs ring-1 ring-border/60"
                : "text-muted-foreground hover:text-foreground hover:bg-background/40"
            )}
          >
            <DollarSign
              className={cn(
                "w-3.5 h-3.5",
                subTab === "client" ? "text-emerald-600" : "text-muted-foreground"
              )}
            />
            <span>Client Receipts</span>
            <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-semibold">
              {receipts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("vendor")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
              subTab === "vendor"
                ? "bg-background text-foreground shadow-2xs ring-1 ring-border/60"
                : "text-muted-foreground hover:text-foreground hover:bg-background/40"
            )}
          >
            <Building2
              className={cn(
                "w-3.5 h-3.5",
                subTab === "vendor" ? "text-primary" : "text-muted-foreground"
              )}
            />
            <span>Vendor Receipts</span>
            <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-semibold">
              {vendorReceipts.length}
            </span>
          </button>
        </div>

        {subTab === "vendor" && permissions.canCreate && onCreateVendorReceipt && (
          <Button
            type="button"
            size="sm"
            onClick={onCreateVendorReceipt}
            className="h-8 text-xs font-semibold gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Vendor Receipt</span>
          </Button>
        )}
      </div>

      {/* SUB-TAB 1: CLIENT RECEIPTS */}
      {subTab === "client" && (
        <>
          {loading ? (
            <div className="grid gap-4 p-4 md:p-6 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="rounded-xl border border-border/60 bg-background/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                    <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-3 w-full animate-pulse rounded bg-muted/80" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-muted/80" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-muted/80" />
                  </div>
                  <div className="mt-4 h-9 animate-pulse rounded-lg bg-muted/80" />
                </div>
              ))}
            </div>
          ) : receipts.length === 0 ? (
            <div className="p-6 md:p-8">
              <div className="text-center py-12 border border-dashed border-border/60 rounded-xl bg-card/20">
                <DollarSign className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-sm font-medium text-muted-foreground">No Client Receipts Recorded</p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Click &quot;Record Receipt&quot; to log payment vouchers received from clients.
                </p>
              </div>
            </div>
          ) : view === "list" ? (
            <ReceiptTable
              receipts={receipts}
              actions={actions}
              permissions={permissions}
              loading={loading}
            />
          ) : (
            <div className="p-3 sm:p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {receipts.map((receipt, index) => (
                <ReceiptCard
                  key={receipt.id}
                  receipt={receipt}
                  index={index}
                  actions={actions}
                  permissions={permissions}
                />
              ))}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-border bg-card/20">
              <CustomPagination
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                onPageChange={pagination.onPageChange}
              />
            </div>
          )}
        </>
      )}

      {/* SUB-TAB 2: VENDOR RECEIPTS (PAYMENT VOUCHERS) */}
      {subTab === "vendor" && (
        <>
          {loadingVendorBills && view === "grid" ? (
            <div className="grid gap-4 p-4 md:p-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="rounded-xl border border-border/60 bg-background/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                    <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-3 w-full animate-pulse rounded bg-muted/80" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-muted/80" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-muted/80" />
                  </div>
                  <div className="mt-4 h-9 animate-pulse rounded-lg bg-muted/80" />
                </div>
              ))}
            </div>
          ) : !loadingVendorBills && vendorReceipts.length === 0 ? (
            <div className="p-6 md:p-8">
              <div className="text-center py-12 border border-dashed border-border/60 rounded-xl bg-card/20">
                <ReceiptIcon className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-sm font-medium text-muted-foreground">
                  No Vendor Receipts Recorded
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Add a Vendor Bill first, then create a Vendor Receipt when you pay it.
                </p>
              </div>
            </div>
          ) : view === "list" ? (
            <VendorReceiptTable
              receipts={vendorReceipts}
              loading={loadingVendorBills}
              onViewVendorBill={onViewVendorBill}
              onViewVoucher={(group) =>
                setSelectedVoucher({
                  payment: group.payment,
                  bill: group.allocations[0].bill,
                  allocations: group.allocations,
                })
              }
            />
          ) : (
            <div className="p-3 sm:p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {vendorReceipts.map((group, index) => (
                <VendorReceiptCard
                  key={group.paymentNumber}
                  receipt={group}
                  index={index}
                  onViewVendorBill={onViewVendorBill}
                  onViewVoucher={(g) =>
                    setSelectedVoucher({
                      payment: g.payment,
                      bill: g.allocations[0].bill,
                      allocations: g.allocations,
                    })
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      <VendorPaymentReceiptDialog
        payment={selectedVoucher?.payment || null}
        bill={selectedVoucher?.bill || null}
        allocations={selectedVoucher?.allocations}
        onClose={() => setSelectedVoucher(null)}
      />
    </TabsContent>
  );
}
export default ReceiptsTab;
