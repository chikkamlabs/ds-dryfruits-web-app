'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Save,
  Undo2,
  Receipt,
  Wallet,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  createReturnBill,
  getBillByBillId,
  type BillLookupResult,
} from '@/lib/returnBillsStore';
import type {
  ExpensePaymentMode,
  ReturnBillStatus,
  ReturnItemStatus,
} from '@/lib/types';

interface SelectableBillItem {
  o_bill_item_id: string;
  product_name: string;
  product_code: string;
  original_qty: number;
  original_selling_price: number;
  retail_quantity: number;
  selected: boolean;
  qty: string;
  amount: string;
  item_status: ReturnItemStatus;
  notes: string;
}

function getLocalTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function AddReturnBillPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [billIdInput, setBillIdInput] = useState('');
  const [isSearchingBill, setIsSearchingBill] = useState(false);
  const [loadedBill, setLoadedBill] = useState<BillLookupResult | null>(null);

  const [date, setDate] = useState(getLocalTodayString);
  const [status, setStatus] = useState<ReturnBillStatus>('draft');
  const [notes, setNotes] = useState('');
  const [paymentMode, setPaymentMode] = useState<ExpensePaymentMode>('cash');

  const [itemRows, setItemRows] = useState<SelectableBillItem[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleFetchBill = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmed = billIdInput.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a Bill ID to load its items.');
      return;
    }

    setIsSearchingBill(true);
    try {
      const res = await getBillByBillId(trimmed);
      if (res.error || !res.data) {
        setErrorMessage(res.error || 'Bill not found.');
        setLoadedBill(null);
        setItemRows([]);
      } else {
        setLoadedBill(res.data);
        setItemRows(
          res.data.items.map((item) => ({
            o_bill_item_id: item.id,
            product_name: item.product_name,
            product_code: item.product_code,
            original_qty: item.quantity,
            original_selling_price: item.selling_price,
            retail_quantity: item.retail_quantity,
            selected: false,
            qty: String(item.quantity),
            amount: String(item.selling_price),
            item_status: 'saleable',
            notes: '',
          }))
        );
      }
    } finally {
      setIsSearchingBill(false);
    }
  };

  const updateItemRow = (
    oBillItemId: string,
    patch: Partial<SelectableBillItem>
  ) => {
    setItemRows((prev) =>
      prev.map((row) =>
        row.o_bill_item_id === oBillItemId ? { ...row, ...patch } : row
      )
    );
  };

  const selectedItems = useMemo(
    () => itemRows.filter((row) => row.selected),
    [itemRows]
  );

  const totalReturnAmount = useMemo(() => {
    return selectedItems.reduce((sum, row) => {
      const qty = parseFloat(row.qty);
      const amt = parseFloat(row.amount);
      if (!Number.isFinite(qty) || !Number.isFinite(amt)) return sum;
      return sum + qty * amt;
    }, 0);
  }, [selectedItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loadedBill) {
      setErrorMessage('Please search and load a valid Bill ID first.');
      return;
    }

    if (selectedItems.length === 0) {
      setErrorMessage('Please select at least one item to return.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createReturnBill({
        o_bill_id: loadedBill.id,
        date,
        status,
        notes: notes.trim() || null,
        payment_mode: status === 'completed' ? paymentMode : undefined,
        items: selectedItems.map((row) => ({
          o_bill_item_id: row.o_bill_item_id,
          qty: parseFloat(row.qty),
          amount: parseFloat(row.amount),
          item_status: row.item_status,
          notes: row.notes.trim() || null,
        })),
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Return bill saved successfully.');
        setTimeout(() => {
          router.push('/admin/returnBills/dashboard');
        }, 500);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to save return bill.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-return-bill-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
      <AdminHeader
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onOpenSidebar={() => setIsSidebarOpen(true)}
      />

      <div className="flex flex-1 overflow-hidden relative">
        <AdminSidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main
          id="add-return-bill-main"
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
        >
          <div className="layout-responsive-container max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="layout-flex-between flex-wrap gap-4">
              <div>
                <div className="breadcrumb-nav mb-1">
                  <Link href="/admin/dashboard" className="breadcrumb-item">
                    Home
                  </Link>
                  <span>/</span>
                  <Link href="/admin/bills/dashboard" className="breadcrumb-item">
                    Bills
                  </Link>
                  <span>/</span>
                  <Link href="/admin/returnBills/dashboard" className="breadcrumb-item">
                    Return Bills
                  </Link>
                  <span>/</span>
                  <span className="breadcrumb-item-active">Add Return</span>
                </div>
                <h1 id="add-return-bill-title" className="text-page-title font-bold">
                  Add Return Bill
                </h1>
                <p className="text-subtitle mt-1">
                  Enter return details, load original bill items, and record the return
                </p>
              </div>

              <Link
                href="/admin/returnBills/dashboard"
                className="btn-base btn-secondary px-4 py-2 rounded-lg layout-flex-start gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Link>
            </div>

            {errorMessage && (
              <div
                id="add-return-bill-error"
                className="p-4 rounded-lg bg-danger-bg border border-danger-border text-danger-text layout-flex-between gap-3"
              >
                <div className="layout-flex-start gap-3">
                  <AlertCircle className="w-5 h-5 text-danger shrink-0" />
                  <span className="text-small font-medium">{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-danger font-bold text-small hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {successMessage && (
              <div
                id="add-return-bill-success"
                className="p-4 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Section 1: Return Bill Details */}
              <div className="card-base p-5 space-y-4">
                <div className="layout-flex-start gap-2 border-b border-border pb-3">
                  <Undo2 className="w-5 h-5 text-primary" />
                  <h2 className="text-card-title font-semibold">Return Bill Details</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  {/* Original Bill ID lookup */}
                  <div className="md:col-span-4 form-group">
                    <label htmlFor="return-bill-id-input" className="form-label">
                      Original Bill ID <span className="text-danger">*</span>
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                        <input
                          id="return-bill-id-input"
                          type="text"
                          value={billIdInput}
                          onChange={(e) => setBillIdInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleFetchBill();
                            }
                          }}
                          placeholder="e.g. bill-241225-101"
                          className="input-base input-with-icon-left w-full"
                        />
                      </div>
                      <button
                        id="fetch-bill-items-btn"
                        type="button"
                        onClick={handleFetchBill}
                        disabled={isSearchingBill}
                        className="btn-base btn-secondary px-4 shrink-0"
                      >
                        {isSearchingBill ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          'Load'
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Date */}
                  <div className="md:col-span-2 form-group">
                    <label htmlFor="return-date" className="form-label">
                      Date <span className="text-danger">*</span>
                    </label>
                    <input
                      id="return-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="input-base w-full"
                    />
                  </div>

                  {/* Status */}
                  <div className="md:col-span-2 form-group">
                    <label htmlFor="return-status" className="form-label">
                      Status <span className="text-danger">*</span>
                    </label>
                    <select
                      id="return-status"
                      required
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ReturnBillStatus)}
                      className="select-base w-full"
                    >
                      <option value="draft">Draft</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>

                  {/* Total Amount (computed) */}
                  <div className="md:col-span-2 form-group">
                    <label htmlFor="return-amount-display" className="form-label">
                      Return Amount
                    </label>
                    <input
                      id="return-amount-display"
                      type="text"
                      readOnly
                      value={`₹${totalReturnAmount.toFixed(2)}`}
                      className="input-base w-full font-semibold bg-surface-subtle"
                    />
                  </div>

                  {/* Notes */}
                  <div className="md:col-span-2 form-group">
                    <label htmlFor="return-notes" className="form-label">
                      Notes
                    </label>
                    <input
                      id="return-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Notes..."
                      className="input-base w-full"
                    />
                  </div>
                </div>

                {loadedBill && (
                  <div className="p-3 rounded-lg bg-surface-subtle border border-border layout-flex-between flex-wrap gap-2 text-small">
                    <div className="layout-flex-start gap-2">
                      <Receipt className="w-4 h-4 text-primary" />
                      <span className="font-mono font-semibold text-text-primary">
                        {loadedBill.bill_id}
                      </span>
                      <span className="badge-base badge-neutral capitalize">
                        {loadedBill.status}
                      </span>
                    </div>
                    <div className="layout-flex-start gap-4 text-text-secondary">
                      <span>
                        Bill Total:{' '}
                        <strong className="text-text-primary">
                          ₹{loadedBill.total.toFixed(2)}
                        </strong>
                      </span>
                      <span>
                        Items: <strong className="text-text-primary">{loadedBill.items.length}</strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: Bill Items */}
              <div className="card-base overflow-hidden">
                <div className="p-5 border-b border-border layout-flex-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-card-title font-semibold">Bill Items</h2>
                    <p className="text-caption text-text-muted">
                      Select items to return and adjust quantity, amount, item status, and notes
                    </p>
                  </div>
                  <span className="badge-base badge-primary">
                    Selected: {selectedItems.length}
                  </span>
                </div>

                {!loadedBill ? (
                  <div className="p-10 text-center text-small text-text-muted">
                    Enter a Bill ID above and click <strong>Load</strong> to display bill items.
                  </div>
                ) : itemRows.length === 0 ? (
                  <div className="p-10 text-center text-small text-text-muted">
                    This bill has no items.
                  </div>
                ) : (
                  <div className="table-container">
                    <table id="return-bill-items-table" className="table-base">
                      <thead className="table-header">
                        <tr>
                          <th className="table-th text-center w-12">Select</th>
                          <th className="table-th">Product</th>
                          <th className="table-th text-right">Billed Qty</th>
                          <th className="table-th">Return Qty</th>
                          <th className="table-th">Amount (Unit)</th>
                          <th className="table-th text-right">Row Total</th>
                          <th className="table-th">Item Status</th>
                          <th className="table-th">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {itemRows.map((row) => {
                          const qtyNum = parseFloat(row.qty);
                          const amtNum = parseFloat(row.amount);
                          const rowTotal =
                            Number.isFinite(qtyNum) && Number.isFinite(amtNum)
                              ? qtyNum * amtNum
                              : 0;

                          return (
                            <tr
                              key={row.o_bill_item_id}
                              id={`bill-item-return-row-${row.o_bill_item_id}`}
                              className={`table-row transition-colors ${
                                row.selected ? 'bg-primary-muted/30' : ''
                              }`}
                            >
                              <td className="table-td text-center">
                                <input
                                  type="checkbox"
                                  checked={row.selected}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      selected: e.target.checked,
                                    })
                                  }
                                  aria-label={`Select ${row.product_name}`}
                                  className="w-4 h-4 accent-primary cursor-pointer"
                                />
                              </td>

                              <td className="table-td">
                                <div className="flex flex-col">
                                  <span className="font-medium text-text-primary">
                                    {row.product_name}
                                  </span>
                                  <span className="text-caption text-text-muted font-mono">
                                    {row.product_code} • Retail: {row.retail_quantity}
                                  </span>
                                </div>
                              </td>

                              <td className="table-td text-right text-text-secondary font-medium">
                                {row.original_qty}
                              </td>

                              <td className="table-td min-w-[110px]">
                                <input
                                  type="number"
                                  min="0.001"
                                  max={row.original_qty}
                                  step="0.001"
                                  disabled={!row.selected}
                                  required={row.selected}
                                  value={row.qty}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      qty: e.target.value,
                                    })
                                  }
                                  className="input-base w-full disabled:opacity-60"
                                />
                              </td>

                              <td className="table-td min-w-[120px]">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={!row.selected}
                                  required={row.selected}
                                  value={row.amount}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      amount: e.target.value,
                                    })
                                  }
                                  className="input-base w-full disabled:opacity-60"
                                />
                              </td>

                              <td className="table-td text-right font-semibold text-text-primary whitespace-nowrap">
                                ₹{rowTotal.toFixed(2)}
                              </td>

                              <td className="table-td min-w-[140px]">
                                <select
                                  disabled={!row.selected}
                                  value={row.item_status}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      item_status: e.target.value as ReturnItemStatus,
                                    })
                                  }
                                  className="select-base w-full disabled:opacity-60"
                                >
                                  <option value="saleable">Saleable</option>
                                  <option value="damage">Damage</option>
                                  <option value="repair">Repair</option>
                                </select>
                              </td>

                              <td className="table-td min-w-[160px]">
                                <input
                                  type="text"
                                  disabled={!row.selected}
                                  value={row.notes}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      notes: e.target.value,
                                    })
                                  }
                                  placeholder="Notes..."
                                  className="input-base w-full disabled:opacity-60"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Section 3: Payment Type (when status = completed) */}
              {status === 'completed' && (
                <div
                  id="return-payment-type-section"
                  className="card-base p-5 space-y-3"
                >
                  <div className="layout-flex-start gap-2 border-b border-border pb-3">
                    <Wallet className="w-5 h-5 text-primary" />
                    <div>
                      <h2 className="text-card-title font-semibold">Payment Type</h2>
                      <p className="text-caption text-text-muted">
                        Recorded in expenses when this return is saved as Completed
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="form-group">
                      <label htmlFor="return-payment-mode" className="form-label">
                        Payment Mode <span className="text-danger">*</span>
                      </label>
                      <select
                        id="return-payment-mode"
                        required
                        value={paymentMode}
                        onChange={(e) =>
                          setPaymentMode(e.target.value as ExpensePaymentMode)
                        }
                        className="select-base w-full"
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="layout-flex-between flex-wrap gap-3 pt-2">
                <Link
                  href="/admin/returnBills/dashboard"
                  className="btn-base btn-secondary px-5 py-2.5"
                >
                  Cancel
                </Link>
                <button
                  id="save-return-bill-btn"
                  type="submit"
                  disabled={isSubmitting || !loadedBill}
                  className="btn-base btn-primary px-6 py-2.5 layout-flex-start gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save Return Bill</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
