import React from "react";
import { formatAED, cn } from "@/lib/utils";
import ReceiptHeaderImg from "@/assets/ReceiptHeader.png";
import FooterImg from "@/assets/Footer.png";
import SealImg from "@/assets/Seal.webp";
import SignatureImg from "@/assets/Signature.webp";
import {
  convertAmountToWords,
  extractUrlsAndCleanText,
  formatDateDDMMYYYY,
} from "../utils/billing.utils";
import type { VendorBill, VendorPayment } from "../types/billing.types";

export interface VendorPaymentPrintTemplateProps {
  payment: VendorPayment;
  bill: VendorBill;
  allocations?: { payment: VendorPayment; bill: VendorBill }[];
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  showSeal?: boolean;
}

export const VendorPaymentPrintTemplate = React.forwardRef<
  HTMLDivElement,
  VendorPaymentPrintTemplateProps
>(
  (
    {
      payment,
      bill,
      allocations,
      id = "vendor-payment-voucher-print-area",
      className,
      style,
      showSeal = true,
    },
    ref
  ) => {
    const resolvedAllocations =
      allocations && allocations.length > 0 ? allocations : [{ payment, bill }];

    const formattedDate = formatDateDDMMYYYY(payment.paymentDate);
    const amountNum = Number(
      resolvedAllocations
        .reduce((sum, item) => sum + Number(item.payment.amount || 0), 0)
        .toFixed(2)
    );
    const decimalStr = amountNum.toFixed(2);
    const [dhsPart, filsPart] = decimalStr.split(".");

    const { cleanText: cleanNotes } = extractUrlsAndCleanText(payment.notes);
    const amountWords = convertAmountToWords(amountNum);

    const settlementRows = resolvedAllocations.map((item) => {
      const allocAmt = Number(item.payment.amount || 0);
      const bTotal = Number(item.bill.totalAmount || 0);
      const paidRatio = bTotal > 0 ? Math.min(1, allocAmt / bTotal) : 1;
      const vatPortion =
        Math.round(Number(item.bill.vatAmount || 0) * paidRatio * 100) / 100;
      return {
        bill: item.bill,
        allocAmt,
        vatPortion,
      };
    });

    const totalBillsAmount = Number(
      settlementRows.reduce((s, r) => s + Number(r.bill.totalAmount || 0), 0).toFixed(2)
    );
    const totalVatPaid = Number(
      settlementRows.reduce((s, r) => s + r.vatPortion, 0).toFixed(2)
    );

    const defaultBeingText =
      resolvedAllocations.length > 1
        ? `Settlement of Vendor Bills: ${resolvedAllocations
            .map(
              (a) =>
                `${a.bill.billNumber}${
                  a.bill.supplierInvoiceNumber ? ` (${a.bill.supplierInvoiceNumber})` : ""
                }`
            )
            .join(", ")}`
        : `Settlement of Vendor Bill ${bill.billNumber}${
            bill.supplierInvoiceNumber ? ` (Supplier Inv: ${bill.supplierInvoiceNumber})` : ""
          }`;

    return (
      <div
        ref={ref}
        id={id}
        className={cn(
          "bg-white shadow-md w-[800px] min-w-[800px] max-w-[800px] p-8 border-2 border-[#004ba0] rounded-none relative text-left text-slate-800 flex flex-col justify-between shrink-0 overflow-hidden",
          className
        )}
        style={{
          minHeight: "1131px",
          height: settlementRows.length <= 8 ? "1131px" : "auto",
          fontSize: "11px",
          fontFamily: "Outfit, system-ui, sans-serif",
          ...style,
        }}
      >
        <div className="flex-1 flex flex-col">
          <div className="mb-4 -mx-[32px] -mt-[32px] overflow-hidden">
            <img
              src={ReceiptHeaderImg}
              alt="Accredit Management Header"
              className="w-full h-auto object-contain"
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "stretch",
              marginBottom: "18px",
              paddingBottom: "14px",
              borderBottom: "1px solid #e5e7eb",
              gap: "16px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {payment.status === "CANCELLED" && (
                <div
                  style={{
                    background: "#fef2f2",
                    color: "#dc2626",
                    border: "1.5px solid #fca5a5",
                    padding: "4px 10px",
                    borderRadius: "4px",
                    fontSize: "10px",
                    fontWeight: "900",
                    letterSpacing: "2px",
                  }}
                >
                  CANCELLED
                </div>
              )}
              <div
                style={{
                  border: "1px solid #dbe4ef",
                  borderRadius: "8px",
                  overflow: "hidden",
                  display: "inline-flex",
                  alignItems: "stretch",
                  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
                }}
              >
                <div
                  style={{
                    background: "#1e3a6e",
                    padding: "6px 12px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "10px", color: "#93c5fd", fontWeight: "700" }}>
                    Dhs
                  </span>
                </div>
                <div
                  style={{
                    padding: "6px 18px",
                    textAlign: "center",
                    fontWeight: "900",
                    fontFamily: "monospace",
                    fontSize: "22px",
                    color: "#111827",
                    borderRight: "1px solid #d1d5db",
                    minWidth: "70px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    background: "#ffffff",
                  }}
                >
                  <span
                    style={{
                      fontSize: "9px",
                      color: "#6b7280",
                      fontWeight: "700",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      marginBottom: "2px",
                    }}
                  >
                    درهم
                  </span>
                  <span>{dhsPart}</span>
                </div>
                <div
                  style={{
                    padding: "6px 14px",
                    textAlign: "center",
                    fontWeight: "800",
                    fontFamily: "monospace",
                    fontSize: "16px",
                    color: "#4b5563",
                    minWidth: "45px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    background: "#f9fafb",
                  }}
                >
                  <span
                    style={{
                      fontSize: "9px",
                      color: "#6b7280",
                      fontWeight: "700",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      marginBottom: "2px",
                    }}
                  >
                    فلس
                  </span>
                  <span>{filsPart}</span>
                </div>
                <div
                  style={{
                    background: "#1e3a6e",
                    padding: "6px 12px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "10px", color: "#93c5fd", fontWeight: "700" }}>
                    Fils
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                flex: "1",
              }}
            >
              <h2
                style={{
                  fontSize: "21px",
                  fontWeight: "900",
                  letterSpacing: "0.5px",
                  color: "#1e3a6e",
                  margin: 0,
                  textTransform: "uppercase",
                  lineHeight: "1.1",
                }}
              >
                PAYMENT VOUCHER
              </h2>
              <h3
                style={{
                  fontSize: "18px",
                  fontWeight: "700",
                  color: "#364f83",
                  margin: "2px 0 0 0",
                  direction: "rtl",
                  lineHeight: "1.1",
                }}
              >
                سند صرف
              </h3>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                alignItems: "flex-end",
                minWidth: "180px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  padding: "4px 10px",
                  width: "100%",
                }}
              >
                <span style={{ fontSize: "11px", color: "#475569", fontWeight: "600" }}>
                  No. / الرقم:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "800",
                    color: "#1e3a6e",
                    fontFamily: "monospace",
                  }}
                >
                  {payment.paymentNumber}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  padding: "4px 10px",
                  width: "100%",
                }}
              >
                <span style={{ fontSize: "11px", color: "#475569", fontWeight: "600" }}>
                  Date / التاريخ:
                </span>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a" }}>
                  {formattedDate}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "#fbfcfe",
                border: "1px solid #e2e8f0",
                borderRadius: "6px",
                minHeight: "44px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", flex: "1", marginRight: "16px" }}>
                <span
                  style={{
                    fontSize: "10px",
                    color: "#64748b",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Paid To / صرفنا إلى (Awarding Body / Supplier)
                </span>
                <span style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>
                  {bill.vendorName}
                  {bill.vendorTRN ? ` (TRN: ${bill.vendorTRN})` : ""}
                </span>
              </div>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: "700",
                  color: "#364f83",
                  direction: "rtl",
                  flexShrink: 0,
                  marginTop: "14px",
                }}
              >
                صرفنا إلى السيد / السادة
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "#fbfcfe",
                border: "1px solid #e2e8f0",
                borderRadius: "6px",
                minHeight: "44px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", flex: "1", marginRight: "16px" }}>
                <span
                  style={{
                    fontSize: "10px",
                    color: "#64748b",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  The Sum of / مبلغ وقدره
                </span>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: "700",
                    color: "#0f172a",
                    marginTop: "2px",
                    lineHeight: "1.3",
                  }}
                >
                  {amountWords}
                </span>
              </div>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: "700",
                  color: "#364f83",
                  direction: "rtl",
                  flexShrink: 0,
                  marginTop: "14px",
                }}
              >
                مبلغ وقدره
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  background: "#fbfcfe",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase" }}>
                    Payment Mode
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", marginTop: "2px", textTransform: "uppercase" }}>
                    {(payment.paymentMethod || "BANK_TRANSFER").replace("_", " ")}
                  </span>
                </div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#364f83", direction: "rtl", marginTop: "14px" }}>
                  طريقة الدفع
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  background: "#fbfcfe",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase" }}>
                    Account / Bank
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>
                    {payment.bankAccount || "—"}
                  </span>
                </div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#364f83", direction: "rtl", marginTop: "14px" }}>
                  الحساب
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  background: "#fbfcfe",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase" }}>
                    Reference No.
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>
                    {payment.referenceNo || "—"}
                  </span>
                </div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#364f83", direction: "rtl", marginTop: "14px" }}>
                  المرجع
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "#fbfcfe",
                border: "1px solid #e2e8f0",
                borderRadius: "6px",
                minHeight: "44px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", flex: "1", marginRight: "16px" }}>
                <span
                  style={{
                    fontSize: "10px",
                    color: "#64748b",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Being / وذلك عن
                </span>
                <span style={{ fontSize: "12px", fontWeight: "600", color: "#0f172a", marginTop: "2px", lineHeight: "1.4" }}>
                  {cleanNotes || defaultBeingText}
                </span>
              </div>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: "700",
                  color: "#364f83",
                  direction: "rtl",
                  flexShrink: 0,
                  marginTop: "14px",
                }}
              >
                وذلك عن
              </span>
            </div>
          </div>

          {/* Settled Bill Table */}
          <div style={{ marginTop: "16px" }}>
            <div style={{ border: "1px solid #cbd5e1", borderRadius: "6px", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                <thead>
                  <tr style={{ background: "#1e3a6e", color: "#ffffff", textAlign: "left" }}>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1" }}>Bill No.</th>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1" }}>Supplier Inv #</th>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1" }}>Bill Date</th>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1", textAlign: "right" }}>
                      Bill Total
                    </th>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1", textAlign: "right" }}>
                      VAT 5% (Paid)
                    </th>
                    <th style={{ padding: "7px 10px", borderBottom: "1px solid #cbd5e1", textAlign: "right" }}>
                      Paid This Voucher
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {settlementRows.map((row) => (
                    <tr key={row.bill.id} style={{ background: "#ffffff", borderBottom: "1px solid #e2e8f0" }}>
                      <td style={{ padding: "8px 10px", fontWeight: "700", color: "#0f172a", fontFamily: "monospace" }}>
                        {row.bill.billNumber}
                      </td>
                      <td style={{ padding: "8px 10px", fontFamily: "monospace", color: "#1e3a6e", fontWeight: "700" }}>
                        {row.bill.supplierInvoiceNumber || "—"}
                      </td>
                      <td style={{ padding: "8px 10px", color: "#475569" }}>
                        {row.bill.date ? formatDateDDMMYYYY(row.bill.date) : "—"}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", color: "#475569", fontFamily: "monospace" }}>
                        {formatAED(row.bill.totalAmount)}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", color: "#475569", fontFamily: "monospace" }}>
                        {formatAED(row.vatPortion)}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#0f172a", fontFamily: "monospace" }}>
                        {formatAED(row.allocAmt)}
                      </td>
                    </tr>
                  ))}
                  {settlementRows.length > 1 && (
                    <tr style={{ background: "#f8fafc", borderTop: "2px solid #cbd5e1" }}>
                      <td colSpan={3} style={{ padding: "8px 10px", fontWeight: "800", color: "#1e3a6e", textTransform: "uppercase" }}>
                        Total ({settlementRows.length} Bills)
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#475569", fontFamily: "monospace" }}>
                        {formatAED(totalBillsAmount)}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#475569", fontFamily: "monospace" }}>
                        {formatAED(totalVatPaid)}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "900", color: "#1e3a6e", fontFamily: "monospace" }}>
                        {formatAED(amountNum)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Signatures & Footer */}
        <div>
          <div className="flex justify-between items-end px-4 pb-6 pt-4">
            <div className="flex flex-col items-center">
              <div className="h-16 flex items-center justify-center" />
              <div className="border-t border-slate-400 w-48 pt-1 text-center">
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "12px", fontWeight: "700", color: "#111" }}>
                    Receiver Sign.
                  </span>
                  <span style={{ fontSize: "12px", color: "#364f83", direction: "rtl", fontWeight: "700" }}>
                    توقيع المستلم
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center">
              <div className="relative w-48 h-16 flex items-center justify-center">
                {showSeal && (
                  <>
                    <img
                      src={SealImg}
                      alt="Accredit Official Seal"
                      className="absolute -left-1 w-16 h-16 object-contain pointer-events-none drop-shadow-xs opacity-95"
                    />
                    <img
                      src={SignatureImg}
                      alt="Authorized Signature"
                      className="relative z-10 w-28 h-auto object-contain"
                    />
                  </>
                )}
              </div>
              <div className="border-t border-slate-400 w-48 pt-1 text-center">
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "12px", fontWeight: "700", color: "#111" }}>
                    Authorized Sign.
                  </span>
                  <span style={{ fontSize: "12px", color: "#364f83", direction: "rtl", fontWeight: "700" }}>
                    التوقيع المعتمد
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="-mx-[32px] -mb-[32px] overflow-hidden">
            <img
              src={FooterImg}
              alt="Accredit Footer"
              className="w-full h-auto object-contain block"
            />
          </div>
        </div>
      </div>
    );
  }
);

VendorPaymentPrintTemplate.displayName = "VendorPaymentPrintTemplate";
