import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FormDialog } from "@/components/ui/form-dialog-layout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomCalendar } from "@/components/ui/custom-calendar";
import { useToast } from "@/hooks/use-toast";
import { cn, formatAED } from "@/lib/utils";
import { apiCreateVendorReceipt, apiGetVendorBills } from "@/lib/api/financeApi";
import { Building2, ExternalLink, FileText, Receipt } from "lucide-react";
import type { VendorBill } from "../types/billing.types";

interface AddVendorReceiptDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  preselectedVendorId?: string;
}

const formatLocalYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export function AddVendorReceiptDialog({
  open,
  onClose,
  onSuccess,
  preselectedVendorId,
}: AddVendorReceiptDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [allocations, setAllocations] = useState<
    Record<string, { selected: boolean; amount: string }>
  >({});
  const [paymentDate, setPaymentDate] = useState<Date>(new Date());
  const [paymentMethod, setPaymentMethod] = useState<
    "BANK_TRANSFER" | "CHEQUE" | "CASH"
  >("BANK_TRANSFER");
  const [referenceNo, setReferenceNo] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: allBills = [], isLoading } = useQuery({
    queryKey: ["billing", "vendor-bills-open-for-receipt", open],
    queryFn: async () => {
      const res = await apiGetVendorBills(1, 10000);
      return (res.data || []) as VendorBill[];
    },
    enabled: open,
    staleTime: 10_000,
  });

  const openBills = useMemo(
    () =>
      allBills.filter(
        (b) =>
          b.status !== "CANCELLED" &&
          b.status !== "DRAFT" &&
          Number(b.balance || 0) > 0.005
      ),
    [allBills]
  );

  // Unique vendors with open bills
  const vendorsWithOpenBills = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; count: number; totalDue: number }
    >();
    for (const b of openBills) {
      const existing = map.get(b.awardingBodyId) || {
        id: b.awardingBodyId,
        name: b.vendorName,
        count: 0,
        totalDue: 0,
      };
      existing.count += 1;
      existing.totalDue += Number(b.balance || 0);
      map.set(b.awardingBodyId, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [openBills]);

  const vendorOpenBills = useMemo(
    () => openBills.filter((b) => b.awardingBodyId === selectedVendorId),
    [openBills, selectedVendorId]
  );

  useEffect(() => {
    if (!open) return;
    setPaymentDate(new Date());
    setPaymentMethod("BANK_TRANSFER");
    setReferenceNo("");
    setBankAccount("");
    setNotes("");
    if (preselectedVendorId) {
      setSelectedVendorId(preselectedVendorId);
    } else if (vendorsWithOpenBills.length > 0 && !selectedVendorId) {
      setSelectedVendorId(vendorsWithOpenBills[0].id);
    }
  }, [open, preselectedVendorId, vendorsWithOpenBills]);

  // Reset allocations whenever vendor changes
  useEffect(() => {
    if (!open) return;
    const next: Record<string, { selected: boolean; amount: string }> = {};
    for (const b of vendorOpenBills) {
      next[b.id] = {
        selected: true,
        amount: Number(b.balance || 0).toFixed(2),
      };
    }
    setAllocations(next);
  }, [open, selectedVendorId, vendorOpenBills]);

  const selectedEntries = useMemo(
    () =>
      vendorOpenBills
        .map((bill) => {
          const entry = allocations[bill.id];
          const amt = parseFloat(entry?.amount || "0") || 0;
          return { bill, selected: Boolean(entry?.selected), amount: amt };
        })
        .filter((e) => e.selected && e.amount > 0),
    [vendorOpenBills, allocations]
  );

  const totalPaying = useMemo(
    () =>
      Math.round(
        selectedEntries.reduce((sum, e) => sum + e.amount, 0) * 100
      ) / 100,
    [selectedEntries]
  );

  const handleToggleBill = (bill: VendorBill) => {
    setAllocations((prev) => {
      const cur = prev[bill.id];
      const nextSelected = !cur?.selected;
      return {
        ...prev,
        [bill.id]: {
          selected: nextSelected,
          amount: nextSelected
            ? cur?.amount && parseFloat(cur.amount) > 0
              ? cur.amount
              : Number(bill.balance || 0).toFixed(2)
            : "0.00",
        },
      };
    });
  };

  const handleAmountChange = (billId: string, val: string) => {
    if (val !== "" && !/^\d*\.?\d{0,2}$/.test(val)) return;
    setAllocations((prev) => ({
      ...prev,
      [billId]: {
        selected: (parseFloat(val) || 0) > 0,
        amount: val,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVendorId) {
      toast({
        title: "Select Vendor",
        description: "Please choose a vendor first.",
        variant: "destructive",
      });
      return;
    }
    if (selectedEntries.length === 0) {
      toast({
        title: "Select Vendor Bill",
        description: "Select at least one open vendor bill and enter an amount.",
        variant: "destructive",
      });
      return;
    }

    for (const entry of selectedEntries) {
      if (entry.amount > Number(entry.bill.balance || 0) + 0.01) {
        toast({
          title: "Over-Payment Guard",
          description: `Amount for ${entry.bill.billNumber} (${formatAED(entry.amount)}) exceeds balance (${formatAED(entry.bill.balance)}).`,
          variant: "destructive",
        });
        return;
      }
    }

    setSaving(true);
    try {
      const ymd = formatLocalYMD(paymentDate);
      const res = await apiCreateVendorReceipt({
        awardingBodyId: selectedVendorId,
        allocations: selectedEntries.map((entry) => ({
          billId: entry.bill.id,
          amount: entry.amount,
        })),
        paymentDate: ymd,
        paymentMethod,
        referenceNo,
        bankAccount,
        notes,
      });
      if (!res.success) {
        throw new Error(res.message || "Failed to create vendor receipt.");
      }

      const createdNo = res.data?.paymentNumber;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["billing"] }),
        queryClient.invalidateQueries({ queryKey: ["finance"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);

      toast({
        title: createdNo ? `Vendor Receipt ${createdNo} Created` : "Vendor Receipt Created",
        description: `Recorded ${formatAED(totalPaying)} across ${selectedEntries.length} bill${selectedEntries.length > 1 ? "s" : ""}.`,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to create vendor receipt.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const proofUrl = notes.match(/https?:\/\/[^\s]+/)?.[0];

  return (
    <FormDialog
      open={open}
      onCloseAttempt={onClose}
      title="Create Vendor Receipt"
      description="Pay an existing Vendor Bill — same simple flow as Client Receipts."
      icon={Receipt}
      onSubmit={handleSubmit}
      isSubmitting={saving}
      submitLabel={`Create Receipt (${formatAED(totalPaying)})`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {/* 1. Vendor Selector */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-primary" />
            <span>Select Vendor / Awarding Body *</span>
          </Label>
          {isLoading ? (
            <div className="h-9 rounded-md bg-muted animate-pulse" />
          ) : vendorsWithOpenBills.length === 0 ? (
            <div className="p-3 rounded-lg border border-dashed border-border/70 bg-muted/20 text-xs text-muted-foreground">
              No unpaid Vendor Bills found. Add a Vendor Bill first under Vendor Bills (AP).
            </div>
          ) : (
            <Select value={selectedVendorId} onValueChange={setSelectedVendorId}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Choose vendor with open bills..." />
              </SelectTrigger>
              <SelectContent>
                {vendorsWithOpenBills.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} — {v.count} bill{v.count !== 1 ? "s" : ""} (Due{" "}
                    {formatAED(v.totalDue)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* 2. Open Vendor Bills Selection */}
        {selectedVendorId && vendorOpenBills.length > 0 && (
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span>Select Bill(s) to Pay ({vendorOpenBills.length})</span>
            </Label>

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {vendorOpenBills.map((bill) => {
                const entry = allocations[bill.id] || {
                  selected: false,
                  amount: Number(bill.balance || 0).toFixed(2),
                };
                return (
                  <div
                    key={bill.id}
                    className={cn(
                      "p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-3",
                      entry.selected
                        ? "border-primary/40 bg-primary/[0.04]"
                        : "border-border/60 bg-card/40"
                    )}
                  >
                    <div
                      onClick={() => handleToggleBill(bill)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <Checkbox
                        checked={entry.selected}
                        onCheckedChange={() => handleToggleBill(bill)}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-xs text-primary">
                            {bill.billNumber}
                          </span>
                          {bill.supplierInvoiceNumber && (
                            <span className="font-mono text-[10px] bg-muted px-1.5 py-0.2 rounded border border-border/50">
                              Inv: {bill.supplierInvoiceNumber}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Date: {bill.date} • Due: {formatAED(bill.balance)}
                        </p>
                      </div>
                    </div>

                    <div className="w-28 shrink-0">
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={entry.amount}
                        onChange={(e) => handleAmountChange(bill.id, e.target.value)}
                        className="h-8 text-right font-mono text-xs font-semibold"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Payment Details */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Paid Date *</Label>
            <CustomCalendar
              value={paymentDate}
              onChange={(d) => d && setPaymentDate(d)}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Payment Method *</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v: any) => setPaymentMethod(v)}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                <SelectItem value="CASH">Cash / Petty Cash</SelectItem>
                <SelectItem value="CHEQUE">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Reference / Cheque #</Label>
            <Input
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. TXN-998822"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Bank Account</Label>
            <Input
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="e.g. ADIB / Wio"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold">Notes / Proof URL</Label>
            {proofUrl && (
              <a
                href={proofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-primary hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <ExternalLink className="w-2.5 h-2.5" /> Preview Link
              </a>
            )}
          </div>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Payment notes or paste transfer receipt URL (https://...)"
            className="h-9 text-xs"
          />
        </div>
      </div>
    </FormDialog>
  );
}
export default AddVendorReceiptDialog;
