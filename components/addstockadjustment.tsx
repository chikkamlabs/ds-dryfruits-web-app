'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';
import {
  createStockAdjustments,
  getProductsForAdjustment,
  type ProductStockOption,
} from '@/lib/stockadjustmentsStore';
import type { StockAdjustmentFunction, StorageLoc } from '@/lib/types';

interface AdjustmentRow {
  rowId: string;
  product_id: string;
  location: StorageLoc;
  qty: string;
  function: StockAdjustmentFunction;
  reason: string;
}

interface AddStockAdjustmentProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function createEmptyRow(index: number): AdjustmentRow {
  return {
    rowId: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: '',
    location: 'retail',
    qty: '',
    function: 'add',
    reason: '',
  };
}

export default function AddStockAdjustment({
  isOpen,
  onClose,
  onSuccess,
}: AddStockAdjustmentProps) {
  const [products, setProducts] = useState<ProductStockOption[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [rows, setRows] = useState<AdjustmentRow[]>([createEmptyRow(0)]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const loadProducts = async () => {
      const res = await getProductsForAdjustment();
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.data) {
        setErrorMessage(null);
        setProducts(res.data);
      }
      setIsLoadingProducts(false);
    };

    loadProducts();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const productMap = useMemo(() => {
    const map = new Map<string, ProductStockOption>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  if (!isOpen) return null;

  const handleRowChange = <K extends keyof AdjustmentRow>(
    rowId: string,
    field: K,
    value: AdjustmentRow[K]
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(prev.length)]);
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload = rows.map((row) => ({
      product_id: row.product_id,
      location: row.location,
      qty: parseFloat(row.qty),
      function: row.function,
      reason: row.reason.trim() || null,
    }));

    setIsSubmitting(true);
    try {
      const res = await createStockAdjustments(payload);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage(
          `${payload.length} stock adjustment${payload.length > 1 ? 's' : ''} added successfully.`
        );
        onSuccess();
        setTimeout(() => {
          onClose();
        }, 400);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to save stock adjustments.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-stock-adjustment-modal" className="modal-backdrop z-50">
      <div
        id="add-stock-adjustment-dialog"
        className="modal-container max-w-5xl w-full max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">Add Stock Adjustment</h2>
              <p className="text-caption text-text-muted">
                Add one or more adjustments to update retail or warehouse product stock
              </p>
            </div>
          </div>
          <button
            id="close-add-adjustment-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="btn-base btn-ghost btn-icon-sm"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="modal-body p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div
                id="add-adjustment-error-banner"
                className="p-3 rounded-lg bg-danger-bg border border-danger-border text-danger-text layout-flex-between gap-3"
              >
                <div className="layout-flex-start gap-2">
                  <AlertCircle className="w-4 h-4 text-danger shrink-0" />
                  <span className="text-small font-medium">{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-danger text-small font-semibold hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {successMessage && (
              <div
                id="add-adjustment-success-banner"
                className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {isLoadingProducts ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                <span className="text-small text-text-muted">Loading products...</span>
              </div>
            ) : (
              <div className="space-y-4">
                {rows.map((row, idx) => {
                  const selectedProduct = row.product_id
                    ? productMap.get(row.product_id)
                    : undefined;

                  return (
                    <div
                      key={row.rowId}
                      id={`adjustment-row-${idx}`}
                      className="card-base p-4 bg-surface-subtle space-y-3"
                    >
                      <div className="layout-flex-between">
                        <span className="text-label font-semibold text-primary">
                          Row #{idx + 1}
                        </span>
                        {rows.length > 1 && (
                          <button
                            id={`remove-adjustment-row-${idx}`}
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleRemoveRow(row.rowId)}
                            className="btn-base btn-ghost btn-sm text-danger layout-flex-start gap-1"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
                        {/* Product */}
                        <div className="lg:col-span-4 form-group">
                          <label
                            htmlFor={`adj-product-${idx}`}
                            className="form-label"
                          >
                            Product <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`adj-product-${idx}`}
                            required
                            value={row.product_id}
                            onChange={(e) =>
                              handleRowChange(row.rowId, 'product_id', e.target.value)
                            }
                            className="select-base w-full"
                          >
                            <option value="">-- Select Product --</option>
                            {products.map((prod) => (
                              <option key={prod.id} value={prod.id}>
                                {prod.name} ({prod.product_id})
                              </option>
                            ))}
                          </select>
                          {selectedProduct && (
                            <span className="form-hint">
                              Retail: {Number(selectedProduct.retail_quantity) || 0} | Warehouse:{' '}
                              {Number(selectedProduct.warehouse_quantity) || 0}
                            </span>
                          )}
                        </div>

                        {/* Location */}
                        <div className="lg:col-span-2 form-group">
                          <label
                            htmlFor={`adj-location-${idx}`}
                            className="form-label"
                          >
                            Location <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`adj-location-${idx}`}
                            required
                            value={row.location}
                            onChange={(e) =>
                              handleRowChange(
                                row.rowId,
                                'location',
                                e.target.value as StorageLoc
                              )
                            }
                            className="select-base w-full"
                          >
                            <option value="retail">Retail</option>
                            <option value="warehouse">Warehouse</option>
                          </select>
                        </div>

                        {/* Function (add/remove) */}
                        <div className="lg:col-span-2 form-group">
                          <label
                            htmlFor={`adj-function-${idx}`}
                            className="form-label"
                          >
                            Function <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`adj-function-${idx}`}
                            required
                            value={row.function}
                            onChange={(e) =>
                              handleRowChange(
                                row.rowId,
                                'function',
                                e.target.value as StockAdjustmentFunction
                              )
                            }
                            className="select-base w-full"
                          >
                            <option value="add">Add</option>
                            <option value="remove">Remove</option>
                          </select>
                        </div>

                        {/* Qty */}
                        <div className="lg:col-span-1 form-group">
                          <label htmlFor={`adj-qty-${idx}`} className="form-label">
                            Qty <span className="text-danger">*</span>
                          </label>
                          <input
                            id={`adj-qty-${idx}`}
                            type="number"
                            required
                            min="0.001"
                            step="0.001"
                            value={row.qty}
                            onChange={(e) =>
                              handleRowChange(row.rowId, 'qty', e.target.value)
                            }
                            placeholder="0"
                            className="input-base w-full"
                          />
                        </div>

                        {/* Reason */}
                        <div className="lg:col-span-3 form-group">
                          <label htmlFor={`adj-reason-${idx}`} className="form-label">
                            Reason
                          </label>
                          <input
                            id={`adj-reason-${idx}`}
                            type="text"
                            value={row.reason}
                            onChange={(e) =>
                              handleRowChange(row.rowId, 'reason', e.target.value)
                            }
                            placeholder="Enter reason..."
                            className="input-base w-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <button
                  id="add-another-adjustment-row-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleAddRow}
                  className="btn-base btn-outline layout-flex-start gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Row</span>
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="modal-footer layout-flex-between shrink-0">
            <button
              id="cancel-add-adjustment-btn"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="btn-base btn-secondary"
            >
              Cancel
            </button>
            <button
              id="submit-add-adjustment-btn"
              type="submit"
              disabled={isSubmitting || isLoadingProducts}
              className="btn-base btn-primary layout-flex-start gap-2"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
