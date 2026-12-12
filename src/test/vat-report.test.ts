import { describe, it, expect } from "vitest";
import {
  calculatePaidVatBreakdown,
  buildClientVatReportDataset,
  buildVendorVatReportDataset,
  getDefaultClientVatColumns,
} from "../features/reports/utils/vatReportUtils";

describe("UAE Paid VAT Report Calculations", () => {
  it("prorates VAT and taxable amount for partially paid invoices (INV-5407 case)", () => {
    // INV-5407: Subtotal 300, VAT 15, Total 315, Paid 231, Balance 84
    // Ratio = 231 / 315 = 11/15 -> Paid VAT = 11.00, Paid Taxable = 220.00
    const breakdown = calculatePaidVatBreakdown({
      vatAmount: 15,
      totalAmount: 315,
      paidAmount: 231,
    });

    expect(breakdown.isFullyPaid).toBe(false);
    expect(breakdown.paidVat).toBe(11);
    expect(breakdown.paidTaxable).toBe(220);
    expect(breakdown.paidTotal).toBe(231);
    expect(breakdown.paidTaxable + breakdown.paidVat).toBe(231);
  });

  it("preserves exact VAT on tax-inclusive fully paid invoices (INV-5418 case)", () => {
    const breakdown = calculatePaidVatBreakdown({
      vatAmount: 7.14,
      totalAmount: 150,
      paidAmount: 150,
    });

    expect(breakdown.isFullyPaid).toBe(true);
    expect(breakdown.paidVat).toBe(7.14);
    expect(breakdown.paidTaxable).toBe(142.86);
    expect(breakdown.paidTotal).toBe(150);
  });

  it("keeps VAT at 0 on zero-VAT or unpaid invoices", () => {
    expect(
      calculatePaidVatBreakdown({ vatAmount: 0, totalAmount: 500, paidAmount: 250 })
    ).toEqual({
      paidTaxable: 250,
      paidVat: 0,
      paidTotal: 250,
      isFullyPaid: false,
    });

    expect(
      calculatePaidVatBreakdown({ vatAmount: 25, totalAmount: 525, paidAmount: 0 })
    ).toEqual({
      paidTaxable: 0,
      paidVat: 0,
      paidTotal: 0,
      isFullyPaid: false,
    });
  });

  it("includes all issued invoices with full VAT by Invoice Date, and prorates Cash Basis by Paid Date", () => {
    const sampleInvoices = [
      {
        invoiceNumber: "INV-5404",
        date: "16-11-2026",
        clientName: "Emirates Recruitment Services LLC",
        clientTRN: "100111222000003",
        vatAmount: 11.25,
        totalAmount: 236.25,
        paidAmount: 236.25,
        balance: 0,
        status: "paid",
        pendingReceipts: [{ date: "16-11-2026", amount: 236.25, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5407",
        date: "21-11-2026",
        clientName: "Emirates Recruitment Services LLC",
        clientTRN: "100111222000003",
        vatAmount: 15,
        totalAmount: 315,
        paidAmount: 231,
        balance: 84,
        status: "partially_paid",
        pendingReceipts: [{ date: "25-11-2026", amount: 231, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5411",
        date: "23-11-2026",
        clientName: "Naithils International Employment Services",
        clientTRN: "100333444000003",
        vatAmount: 7.5,
        totalAmount: 157.5,
        paidAmount: 157.5,
        balance: 0,
        status: "paid",
        // Paid in December!
        pendingReceipts: [{ date: "05-12-2026", amount: 157.5, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5416",
        date: "28-11-2026",
        clientName: "Sky High HR",
        vatAmount: 19.05,
        totalAmount: 400,
        paidAmount: 0,
        balance: 400,
        status: "issued",
        pendingReceipts: [],
      },
    ];

    const novBounds = {
      startDate: "2026-11-01T00:00:00.000Z",
      endDate: "2026-11-30T23:59:59.999Z",
      label: "November 2026",
    };

    // Standard UAE Output VAT by Invoice Date: includes all 4 valid invoices (paid + partial + unpaid)
    const byInvoiceDate = buildClientVatReportDataset({
      allInvoices: sampleInvoices,
      dateBounds: novBounds,
      dateBasis: "invoice_date",
      clientId: "all",
      statusFilter: "all",
      search: "",
    });

    expect(byInvoiceDate.rows).toHaveLength(4);
    expect(byInvoiceDate.summary.unpaidCount).toBe(1);
    expect(byInvoiceDate.summary.partialCount).toBe(1);
    expect(byInvoiceDate.summary.paidCount).toBe(2);
    expect(byInvoiceDate.summary.totalInvoicedVat).toBe(52.8); // 11.25 + 15 + 7.5 + 19.05
    expect(byInvoiceDate.summary.totalInvoiceValue).toBe(1108.75); // 236.25 + 315 + 157.5 + 400
    expect(getDefaultClientVatColumns("invoice_date", true)).toEqual([
      "INVOICE NO",
      "INVOICE DATE",
      "CLIENT",
      "INVOICE AMOUNT",
      "INVOICE VAT",
      "PAID AMOUNT",
      "BALANCE",
      "STATUS",
    ]);

    const inv5407 = byInvoiceDate.rows.find((r) => r["INVOICE NO"] === "INV-5407");
    expect(inv5407?.["INVOICE DATE"]).toBe("21-Nov-26");
    expect(inv5407?.["INVOICE AMOUNT"]).toBe(315);
    expect(inv5407?.["INVOICE VAT"]).toBe(15);
    expect(inv5407?.["PAID AMOUNT"]).toBe(231);
    expect(inv5407?.["PAID VAT"]).toBe(11);
    expect(inv5407?.["BALANCE"]).toBe(84);
    expect(inv5407?.["STATUS"]).toBe("PARTIAL");

    const inv5416 = byInvoiceDate.rows.find((r) => r["INVOICE NO"] === "INV-5416");
    expect(inv5416?.["STATUS"]).toBe("UNPAID");
    expect(inv5416?.["INVOICE VAT"]).toBe(19.05);

    // Optional Paid-Only by Invoice Date excludes unpaid
    const paidOnlyByInvDate = buildClientVatReportDataset({
      allInvoices: sampleInvoices,
      dateBounds: novBounds,
      dateBasis: "invoice_date",
      clientId: "all",
      statusFilter: "all",
      search: "",
      includeUnpaidInvoiced: false,
    });
    expect(paidOnlyByInvDate.rows).toHaveLength(3);
    expect(paidOnlyByInvDate.summary.excludedUnpaidCount).toBe(1);

    // In Payment Date (Cash Basis) for November, INV-5411 (paid 05-Dec) & unpaid INV-5416 are excluded
    const byPaymentDate = buildClientVatReportDataset({
      allInvoices: sampleInvoices,
      dateBounds: novBounds,
      dateBasis: "payment_date",
      clientId: "all",
      statusFilter: "all",
      search: "",
    });

    expect(getDefaultClientVatColumns("payment_date")).toEqual([
      "INVOICE NO",
      "PAID DATE",
      "CLIENT",
      "INVOICE AMOUNT",
      "INVOICE VAT",
      "PAID AMOUNT",
      "PAID VAT",
      "BALANCE",
      "STATUS",
    ]);
    expect(byPaymentDate.rows).toHaveLength(2);
    expect(byPaymentDate.rows[0]["INVOICE NO"]).toBe("INV-5404");
    expect(byPaymentDate.rows[1]["INVOICE NO"]).toBe("INV-5407");
    expect(byPaymentDate.summary.totalVatPaid).toBe(22.25); // 11.25 + 11.00
    expect(byPaymentDate.summary.totalTaxablePaid).toBe(445); // 225 + 220
    expect(byPaymentDate.summary.totalCollected).toBe(467.25); // 236.25 + 231.00
  });

  it("handles vendor bills Input VAT with partial payment proration", () => {
    const bills = [
      {
        billNumber: "BILL-7012",
        supplierInvoiceNumber: "59594",
        vendorName: "Capital Zone",
        vendorTRN: "100454900000003",
        date: "2026-10-13",
        vatAmount: 15,
        totalAmount: 315,
        paidAmount: 210,
        balance: 105,
        status: "PARTIALLY_PAID",
        payments: [{ paymentDate: "2026-10-20", amount: 210, status: "COMPLETED" }],
      },
      {
        billNumber: "BILL-7020",
        supplierInvoiceNumber: "99999",
        vendorName: "Icrq",
        date: "2026-10-22",
        vatAmount: 10,
        totalAmount: 210,
        paidAmount: 0,
        balance: 210,
        status: "ISSUED",
        payments: [],
      },
    ];

    const octBounds = {
      startDate: "2026-10-01T00:00:00.000Z",
      endDate: "2026-10-31T23:59:59.999Z",
      label: "October 2026",
    };

    // Standard Bill Date mode includes all valid supplier bills (paid + partial + unpaid)
    const dsAccrual = buildVendorVatReportDataset({
      allBills: bills,
      dateBounds: octBounds,
      dateBasis: "invoice_date",
      awardingBodyId: "all",
      statusFilter: "all",
      search: "",
    });

    expect(dsAccrual.rows).toHaveLength(2);
    expect(dsAccrual.summary.unpaidCount).toBe(1);
    expect(dsAccrual.summary.totalInvoicedVat).toBe(25); // 15 + 10
    expect(dsAccrual.summary.totalInvoiceValue).toBe(525); // 315 + 210

    // Paid Date mode only includes settled supplier payments in October (excludes unpaid BILL-7020)
    const dsPaid = buildVendorVatReportDataset({
      allBills: bills,
      dateBounds: octBounds,
      dateBasis: "payment_date",
      awardingBodyId: "all",
      statusFilter: "all",
      search: "",
    });

    expect(dsPaid.rows).toHaveLength(1);
    expect(dsPaid.summary.excludedUnpaidCount).toBe(1);
    expect(dsPaid.rows[0]["BILL AMOUNT"]).toBe(315);
    expect(dsPaid.rows[0]["BILL VAT"]).toBe(15);
    expect(dsPaid.rows[0]["PAID AMOUNT"]).toBe(210);
    expect(dsPaid.rows[0]["PAID VAT"]).toBe(10);
    expect(dsPaid.rows[0]["BALANCE"]).toBe(105);
  });

  it("sorts Paid Date export chronologically across months (Sep -> Oct -> Nov) regardless of input order", () => {
    const unsortedInvoices = [
      {
        invoiceNumber: "INV-5410",
        date: "21-11-2026",
        clientName: "Nov Client",
        vatAmount: 30,
        totalAmount: 630,
        paidAmount: 630,
        balance: 0,
        status: "paid",
        pendingReceipts: [{ date: "22-11-2026", amount: 630, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5360",
        date: "05-10-2026",
        clientName: "Oct Client B",
        vatAmount: 4.25,
        totalAmount: 89.25,
        paidAmount: 89.25,
        balance: 0,
        status: "paid",
        pendingReceipts: [{ date: "10-10-2026", amount: 89.25, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5321",
        date: "21-08-2026",
        clientName: "Aug Invoice Paid in Sep",
        vatAmount: 70,
        totalAmount: 1470,
        paidAmount: 1470,
        balance: 0,
        status: "paid",
        pendingReceipts: [{ date: "19-09-2026", amount: 1470, status: "paid" }],
      },
      {
        invoiceNumber: "INV-5355",
        date: "01-10-2026",
        clientName: "Oct Client A",
        vatAmount: 7.5,
        totalAmount: 157.5,
        paidAmount: 157.5,
        balance: 0,
        status: "paid",
        pendingReceipts: [{ date: "10-10-2026", amount: 157.5, status: "paid" }],
      },
    ];

    const qBounds = {
      startDate: "2026-09-01T00:00:00.000Z",
      endDate: "2026-11-30T23:59:59.999Z",
      label: "Sep - Nov 2026",
    };

    const ds = buildClientVatReportDataset({
      allInvoices: unsortedInvoices,
      dateBounds: qBounds,
      dateBasis: "payment_date",
      clientId: "all",
      statusFilter: "all",
      search: "",
    });

    expect(ds.rows.map((r) => [r["INVOICE NO"], r["PAID DATE"]])).toEqual([
      ["INV-5321", "19-Sep-26"],
      ["INV-5355", "10-Oct-26"],
      ["INV-5360", "10-Oct-26"],
      ["INV-5410", "22-Nov-26"],
    ]);
    expect(ds.monthlySummary.map((m) => m.monthLabel)).toEqual([
      "September 2026",
      "October 2026",
      "November 2026",
    ]);

    // Even when filtering by invoice_date, rows sort by Invoice Date (includeUnpaidInvoiced: true)
    // or by Paid Date (includeUnpaidInvoiced: false)
    const invoiceDatePaidOrder = buildClientVatReportDataset({
      allInvoices: unsortedInvoices,
      dateBounds: qBounds,
      dateBasis: "invoice_date",
      clientId: "all",
      statusFilter: "all",
      search: "",
      includeUnpaidInvoiced: false,
    });
    expect(invoiceDatePaidOrder.rows.map((r) => [r["INVOICE NO"], r["PAID DATE"]])).toEqual([
      ["INV-5355", "10-Oct-26"],
      ["INV-5360", "10-Oct-26"],
      ["INV-5410", "22-Nov-26"],
    ]);
  });
});
