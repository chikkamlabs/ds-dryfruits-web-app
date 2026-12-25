'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Undo2,
  Lock,
  Wallet,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  getReturnBillById,
  updateReturnBill,
  type ReturnBillDetail,
} from '@/lib/returnBillsStore';
import type {
  ExpensePaymentMode,
  ReturnBillStatus,
  ReturnItemStatus,
} from '@/lib/types';

interface EditableBillItemRow {
  o_bill_item_id: string;
  product_name: string;
  product_code: string;
  original_qty: number;
  retail_quantity: number;
  selected: boolean;
  qty: string;
  amount: string;
  item_status: ReturnItemStatus;
  notes: string;
}

function OpenReturnBillContent() {
  const searchParams = useSearchParams();
  const returnId = searchParams.get('id') || '';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [detail, setDetail] = useState<ReturnBillDetail | null>(null);
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<ReturnBillStatus>('draft');
  const [notes, setNotes] = useState('');
  const [paymentMode, setPaymentMode] = useState<ExpensePaymentMode>('cash');
  const [itemRows, setItemRows] = useState<EditableBillItemRow[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const applyDetailToState = useCallback((loaded: ReturnBillDetail) => {
    setDetail(loaded);
    setDate(loaded.return_bill.date);
    setStatus(loaded.return_bill.status);
    setNotes(loaded.return_bill.notes || '');

    const returnItemMap = new Map(
      loaded.items.map((ri) => [ri.o_bill_item_id, ri])
    );

    if (loaded.return_bill.status === 'draft') {
      // Show all original bill items with previously saved return items checked
      setItemRows(
        loaded.bill_items.map((bi) => {
          const saved = returnItemMap.get(bi.id);
          return {
            o_bill_item_id: bi.id,
            product_name: bi.product_name,
            product_code: bi.product_code,
            original_qty: bi.quantity,
            retail_quantity: bi.retail_quantity,
            selected: Boolean(saved),
            qty: saved ? String(saved.qty) : String(bi.quantity),
            amount: saved ? String(saved.amount) : String(bi.selling_price),
            item_status: saved ? saved.item_status : 'saleable',
            notes: saved?.notes || '',
          };
        })
      );
    } else {
      // Completed return bills display only the saved returned items (read-only)
      setItemRows(
        loaded.items.map((ri) => ({
          o_bill_item_id: ri.o_bill_item_id,
          product_name: ri.product_name,
          product_code: ri.product_code,
          original_qty: ri.original_qty,
          retail_quantity: ri.retail_quantity,
          selected: true,
          qty: String(ri.qty),
          amount: String(ri.amount),
          item_status: ri.item_status,
          notes: ri.notes || '',
        }))
      );
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!returnId) {
      setErrorMessage('No return bill ID was provided in the URL.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const res = await getReturnBillById(returnId);
    if (res.error) {
      setErrorMessage(res.error);
      setDetail(null);
    } else if (res.data) {
      applyDetailToState(res.data);
    }

    setIsLoading(false);
  }, [returnId, applyDetailToState]);

  useEffect(() => {
    let isMounted = true;

    const fetchDetail = async () => {
      if (!returnId) {
        if (isMounted) {
          setErrorMessage('No return bill ID was provided in the URL.');
          setIsLoading(false);
        }
        return;
      }

      const res = await getReturnBillById(returnId);
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setDetail(null);
      } else if (res.data) {
        setErrorMessage(null);
        applyDetailToState(res.data);
      }

      setIsLoading(false);
    };

    fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [returnId, applyDetailToState]);

  const isEditable = detail?.return_bill.status === 'draft';

  const updateItemRow = (
    oBillItemId: string,
    patch: Partial<EditableBillItemRow>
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !isEditable) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (selectedItems.length === 0) {
      setErrorMessage('Please select at least one item to return.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateReturnBill({
        id: detail.return_bill.id,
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
        setSuccessMessage('Return bill updated successfully.');
        await loadData();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to update return bill.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="open-return-bill-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="open-return-bill-main"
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
                  <span className="breadcrumb-item-active">Open Return Bill</span>
                </div>
                <div className="layout-flex-start gap-3 flex-wrap">
                  <h1 id="open-return-bill-title" className="text-page-title font-bold">
                    Return Bill Details
                  </h1>
                  {detail && (
                    <span
                      className={`badge-base capitalize ${
                        detail.return_bill.status === 'completed'
                          ? 'badge-success'
                          : 'badge-warning'
                      }`}
                    >
                      {detail.return_bill.status}
                    </span>
                  )}
                </div>
                <p className="text-subtitle mt-1">
                  View return bill details and edit while status is draft
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  type="button"
                  onClick={loadData}
                  disabled={isLoading || isSubmitting}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh return bill"
                  aria-label="Refresh return bill"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  href="/admin/returnBills/dashboard"
                  className="btn-base btn-secondary px-4 py-2 rounded-lg layout-flex-start gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </Link>
              </div>
            </div>

            {errorMessage && (
              <div
                id="open-return-bill-error"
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
                id="open-return-bill-success"
                className="p-4 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {isLoading ? (
              <div className="card-base p-12 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                <span className="text-body text-text-secondary">
                  Loading return bill details...
                </span>
              </div>
            ) : !detail ? (
              <div className="card-base p-12 text-center space-y-3">
                <p className="text-card-title font-semibold text-text-primary">
                  Return bill not found
                </p>
                <Link
                  href="/admin/returnBills/dashboard"
                  className="btn-base btn-primary inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Return Bills</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-6">
                {!isEditable && (
                  <div className="p-3.5 rounded-lg bg-surface-subtle border border-border layout-flex-start gap-2.5 text-small text-text-secondary">
                    <Lock className="w-4 h-4 text-text-muted shrink-0" />
                    <span>
                      This return bill is <strong>completed</strong> and locked for editing.
                    </span>
                  </div>
                )}

                {/* Section 1: Return Bill Info */}
                <div className="card-base p-5 space-y-4">
                  <div className="layout-flex-between flex-wrap gap-2 border-b border-border pb-3">
                    <div className="layout-flex-start gap-2">
                      <Undo2 className="w-5 h-5 text-primary" />
                      <h2 className="text-card-title font-semibold">Return Bill Information</h2>
                    </div>
                    <span className="text-caption text-text-muted font-mono">
                      Bill: {detail.return_bill.bill_code}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="form-group">
                      <label htmlFor="open-return-bill-code" className="form-label">
                        Original Bill ID
                      </label>
                      <input
                        id="open-return-bill-code"
                        type="text"
                        readOnly
                        value={detail.return_bill.bill_code}
                        className="input-base w-full font-mono bg-surface-subtle"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-return-date" className="form-label">
                        Date
                      </label>
                      <input
                        id="open-return-date"
                        type="date"
                        required
                        disabled={!isEditable}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="input-base w-full disabled:opacity-70"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-return-status" className="form-label">
                        Status
                      </label>
                      <select
                        id="open-return-status"
                        required
                        disabled={!isEditable}
                        value={status}
                        onChange={(e) => setStatus(e.target.value as ReturnBillStatus)}
                        className="select-base w-full disabled:opacity-70"
                      >
                        <option value="draft">Draft</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-return-amount" className="form-label">
                        Return Amount
                      </label>
                      <input
                        id="open-return-amount"
                        type="text"
                        readOnly
                        value={`₹${totalReturnAmount.toFixed(2)}`}
                        className="input-base w-full font-semibold bg-surface-subtle"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-return-notes" className="form-label">
                        Notes
                      </label>
                      <input
                        id="open-return-notes"
                        type="text"
                        disabled={!isEditable}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="No notes"
                        className="input-base w-full disabled:opacity-70"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Return Items */}
                <div className="card-base overflow-hidden">
                  <div className="p-5 border-b border-border layout-flex-between flex-wrap gap-2">
                    <div>
                      <h2 className="text-card-title font-semibold">Return Items</h2>
                      <p className="text-caption text-text-muted">
                        {isEditable
                          ? 'Update selected return items, quantity, amount, item status, and notes'
                          : 'Returned items recorded for this completed return bill'}
                      </p>
                    </div>
                    <span className="badge-base badge-primary">
                      Items: {selectedItems.length}
                    </span>
                  </div>

                  <div className="table-container">
                    <table id="open-return-items-table" className="table-base">
                      <thead className="table-header">
                        <tr>
                          {isEditable && (
                            <th className="table-th text-center w-12">Select</th>
                          )}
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
                          const rowDisabled = !isEditable || !row.selected;

                          return (
                            <tr
                              key={row.o_bill_item_id}
                              className={`table-row transition-colors ${
                                isEditable && row.selected ? 'bg-primary-muted/30' : ''
                              }`}
                            >
                              {isEditable && (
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
                              )}

                              <td className="table-td">
                                <div className="flex flex-col">
                                  <span className="font-medium text-text-primary">
                                    {row.product_name}
                                  </span>
                                  <span className="text-caption text-text-muted font-mono">
                                    {row.product_code}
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
                                  disabled={rowDisabled}
                                  required={isEditable && row.selected}
                                  value={row.qty}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      qty: e.target.value,
                                    })
                                  }
                                  className="input-base w-full disabled:opacity-70"
                                />
                              </td>

                              <td className="table-td min-w-[120px]">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={rowDisabled}
                                  required={isEditable && row.selected}
                                  value={row.amount}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      amount: e.target.value,
                                    })
                                  }
                                  className="input-base w-full disabled:opacity-70"
                                />
                              </td>

                              <td className="table-td text-right font-semibold text-text-primary whitespace-nowrap">
                                ₹{rowTotal.toFixed(2)}
                              </td>

                              <td className="table-td min-w-[140px]">
                                <select
                                  disabled={rowDisabled}
                                  value={row.item_status}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      item_status: e.target.value as ReturnItemStatus,
                                    })
                                  }
                                  className="select-base w-full disabled:opacity-70"
                                >
                                  <option value="saleable">Saleable</option>
                                  <option value="damage">Damage</option>
                                  <option value="repair">Repair</option>
                                </select>
                              </td>

                              <td className="table-td min-w-[160px]">
                                <input
                                  type="text"
                                  disabled={rowDisabled}
                                  value={row.notes}
                                  onChange={(e) =>
                                    updateItemRow(row.o_bill_item_id, {
                                      notes: e.target.value,
                                    })
                                  }
                                  placeholder="Notes..."
                                  className="input-base w-full disabled:opacity-70"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Payment Mode when completing a draft */}
                {isEditable && status === 'completed' && (
                  <div
                    id="open-return-payment-section"
                    className="card-base p-5 space-y-3"
                  >
                    <div className="layout-flex-start gap-2 border-b border-border pb-3">
                      <Wallet className="w-5 h-5 text-primary" />
                      <div>
                        <h2 className="text-card-title font-semibold">Payment Type</h2>
                        <p className="text-caption text-text-muted">
                          Select payment mode to record in expenses when completing this return
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="form-group">
                        <label htmlFor="open-return-payment-mode" className="form-label">
                          Payment Mode <span className="text-danger">*</span>
                        </label>
                        <select
                          id="open-return-payment-mode"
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
                    Back to List
                  </Link>
                  {isEditable && (
                    <button
                      id="save-open-return-bill-btn"
                      type="submit"
                      disabled={isSubmitting}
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
                          <span>Save Changes</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function OpenReturnBillPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-bg-app">
          <RefreshCw className="w-7 h-7 text-primary animate-spin" />
        </div>
      }
    >
      <OpenReturnBillContent />
    </Suspense>
  );
}
