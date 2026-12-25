'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Repeat,
  Search,
  Save,
} from 'lucide-react';
import {
  createTransfersInv,
  getProductsForTransfer,
  getStaffsForTransfer,
  type ProductTransferOption,
  type StaffTransferOption,
} from '@/lib/transfersinvStore';
import type { StorageLoc, TransferInvStatus } from '@/lib/types';

interface TransferRow {
  rowId: string;
  product_id: string;
  product_search: string;
  from_loc: StorageLoc;
  to_loc: StorageLoc;
  qty: string;
  staff_id: string;
  status: TransferInvStatus;
  notes: string;
}

interface AddTransferInvProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function createEmptyRow(index: number): TransferRow {
  return {
    rowId: `transfer-row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: '',
    product_search: '',
    from_loc: 'warehouse',
    to_loc: 'retail',
    qty: '',
    staff_id: '',
    status: 'completed',
    notes: '',
  };
}

export default function AddTransferInv({
  isOpen,
  onClose,
  onSuccess,
}: AddTransferInvProps) {
  const modalBodyRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<ProductTransferOption[]>([]);
  const [staffs, setStaffs] = useState<StaffTransferOption[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [rows, setRows] = useState<TransferRow[]>([createEmptyRow(0)]);
  const [openDropdownRowId, setOpenDropdownRowId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const loadOptions = async () => {
      const [productsRes, staffsRes] = await Promise.all([
        getProductsForTransfer(),
        getStaffsForTransfer(),
      ]);

      if (!isMounted) return;

      if (productsRes.error) {
        setErrorMessage(productsRes.error);
      } else if (productsRes.data) {
        setProducts(productsRes.data);
      }

      if (staffsRes.error && !productsRes.error) {
        setErrorMessage(staffsRes.error);
      } else if (staffsRes.data) {
        setStaffs(staffsRes.data);
      }

      setIsLoadingOptions(false);
    };

    loadOptions();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        if (openDropdownRowId) {
          setOpenDropdownRowId(null);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, openDropdownRowId, onClose]);

  useEffect(() => {
    if (!openDropdownRowId) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest(`[data-product-combobox="${openDropdownRowId}"]`)) {
        setOpenDropdownRowId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdownRowId]);

  const productMap = useMemo(() => {
    const map = new Map<string, ProductTransferOption>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  if (!isOpen) return null;

  const handleRowChange = <K extends keyof TransferRow>(
    rowId: string,
    field: K,
    value: TransferRow[K]
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleSelectProduct = (rowId: string, product: ProductTransferOption) => {
    setRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? { ...row, product_id: product.id, product_search: product.name }
          : row
      )
    );
    setOpenDropdownRowId(null);
  };

  const handleClearProduct = (rowId: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId ? { ...row, product_id: '', product_search: '' } : row
      )
    );
    setOpenDropdownRowId(rowId);
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(prev.length)]);
  };

  const handleRemoveRow = (rowId: string) => {
    if (openDropdownRowId === rowId) {
      setOpenDropdownRowId(null);
    }
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload = rows.map((row) => ({
      product_id: row.product_id,
      from_loc: row.from_loc,
      to_loc: row.to_loc,
      qty: parseFloat(row.qty),
      staff_id: row.staff_id || null,
      status: row.status,
      notes: row.notes.trim() || null,
    }));

    setIsSubmitting(true);
    try {
      const res = await createTransfersInv(payload);
      if (res.error) {
        setErrorMessage(res.error);
        modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setSuccessMessage(
          `${payload.length} transfer${payload.length > 1 ? 's' : ''} saved successfully.`
        );
        onSuccess();
        setTimeout(() => {
          onClose();
        }, 400);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to save inventory transfers.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-transfer-inv-modal" className="modal-backdrop z-50">
      <div
        id="add-transfer-inv-dialog"
        className="modal-container modal-container-wide flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <Repeat className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">Add Inventory Transfers</h2>
              <p className="text-caption text-text-muted">
                Transfer stock between retail and warehouse locations for one or more products
              </p>
            </div>
          </div>
          <button
            id="close-add-transfer-btn"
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
          <div
            ref={modalBodyRef}
            className="modal-body p-4 sm:p-6 space-y-4 overflow-y-auto flex-1"
          >
            {errorMessage && (
              <div
                id="add-transfer-error-banner"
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
                id="add-transfer-success-banner"
                className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {isLoadingOptions ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                <span className="text-small text-text-muted">Loading products and staff...</span>
              </div>
            ) : (
              <div className="space-y-4">
                {rows.map((row, idx) => {
                  const selectedProduct = row.product_id
                    ? productMap.get(row.product_id)
                    : undefined;
                  const searchTerm = row.product_search.trim().toLowerCase();
                  const filteredProducts = searchTerm
                    ? products.filter(
                        (p) =>
                          p.name.toLowerCase().includes(searchTerm) ||
                          p.product_id.toLowerCase().includes(searchTerm)
                      )
                    : products;
                  const isDropdownOpen = openDropdownRowId === row.rowId;

                  return (
                    <div
                      key={row.rowId}
                      id={`transfer-row-${idx}`}
                      className={`card-base card-overflow-visible p-4 bg-surface-subtle space-y-3 relative ${
                        isDropdownOpen ? 'z-20' : 'z-0'
                      }`}
                    >
                      <div className="layout-flex-between">
                        <span className="text-label font-semibold text-primary">
                          Row #{idx + 1}
                        </span>
                        {rows.length > 1 && (
                          <button
                            id={`remove-transfer-row-${idx}`}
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
                        {/* Search & Select Product */}
                        <div
                          className="lg:col-span-4 form-group relative"
                          data-product-combobox={row.rowId}
                        >
                          <label htmlFor={`transfer-product-${idx}`} className="form-label">
                            Product <span className="text-danger">*</span>
                          </label>
                          <div className="relative">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                            <input
                              id={`transfer-product-${idx}`}
                              type="text"
                              autoComplete="off"
                              value={row.product_search}
                              onFocus={() => setOpenDropdownRowId(row.rowId)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.rowId === row.rowId
                                      ? { ...r, product_search: val, product_id: '' }
                                      : r
                                  )
                                );
                                setOpenDropdownRowId(row.rowId);
                              }}
                              placeholder="Search product name..."
                              className="input-base input-with-icon-left pr-8 w-full"
                            />
                            {(row.product_search || row.product_id) && (
                              <button
                                type="button"
                                onClick={() => handleClearProduct(row.rowId)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                                aria-label="Clear selected product"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {isDropdownOpen && (
                            <div className="dropdown-panel absolute left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto z-50">
                              {filteredProducts.length === 0 ? (
                                <div className="px-3 py-2.5 text-small text-text-muted">
                                  No matching products found
                                </div>
                              ) : (
                                filteredProducts.slice(0, 50).map((prod) => {
                                  const isSelected = prod.id === row.product_id;
                                  return (
                                    <button
                                      key={prod.id}
                                      type="button"
                                      onClick={() => handleSelectProduct(row.rowId, prod)}
                                      className={`w-full text-left px-3 py-2 transition-colors border-b border-border-subtle last:border-b-0 ${
                                        isSelected
                                          ? 'bg-primary-muted text-primary'
                                          : 'hover:bg-surface-hover text-text-primary'
                                      }`}
                                    >
                                      <div className="text-small font-medium truncate">
                                        {prod.name}
                                      </div>
                                      <div className="text-caption text-text-muted layout-flex-between gap-2">
                                        <span className="font-mono">{prod.product_id}</span>
                                        <span>
                                          R: {Number(prod.retail_quantity) || 0} | W:{' '}
                                          {Number(prod.warehouse_quantity) || 0}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          )}

                          {selectedProduct && (
                            <span className="form-hint">
                              Retail: {Number(selectedProduct.retail_quantity) || 0} | Warehouse:{' '}
                              {Number(selectedProduct.warehouse_quantity) || 0}
                            </span>
                          )}
                        </div>

                        {/* From Location */}
                        <div className="lg:col-span-2 form-group">
                          <label htmlFor={`transfer-from-${idx}`} className="form-label">
                            From <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`transfer-from-${idx}`}
                            required
                            value={row.from_loc}
                            onChange={(e) =>
                              handleRowChange(
                                row.rowId,
                                'from_loc',
                                e.target.value as StorageLoc
                              )
                            }
                            className="select-base w-full"
                          >
                            <option value="warehouse">Warehouse</option>
                            <option value="retail">Retail</option>
                          </select>
                        </div>

                        {/* To Location */}
                        <div className="lg:col-span-2 form-group">
                          <label htmlFor={`transfer-to-${idx}`} className="form-label">
                            To <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`transfer-to-${idx}`}
                            required
                            value={row.to_loc}
                            onChange={(e) =>
                              handleRowChange(
                                row.rowId,
                                'to_loc',
                                e.target.value as StorageLoc
                              )
                            }
                            className="select-base w-full"
                          >
                            <option value="retail">Retail</option>
                            <option value="warehouse">Warehouse</option>
                          </select>
                        </div>

                        {/* Qty */}
                        <div className="lg:col-span-2 form-group">
                          <label htmlFor={`transfer-qty-${idx}`} className="form-label">
                            Qty <span className="text-danger">*</span>
                          </label>
                          <input
                            id={`transfer-qty-${idx}`}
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

                        {/* Status */}
                        <div className="lg:col-span-2 form-group">
                          <label htmlFor={`transfer-status-${idx}`} className="form-label">
                            Status <span className="text-danger">*</span>
                          </label>
                          <select
                            id={`transfer-status-${idx}`}
                            required
                            value={row.status}
                            onChange={(e) =>
                              handleRowChange(
                                row.rowId,
                                'status',
                                e.target.value as TransferInvStatus
                              )
                            }
                            className="select-base w-full"
                          >
                            <option value="completed">Completed</option>
                            <option value="pending">Pending</option>
                          </select>
                        </div>

                        {/* Staff */}
                        <div className="lg:col-span-4 form-group">
                          <label htmlFor={`transfer-staff-${idx}`} className="form-label">
                            Staff
                          </label>
                          <select
                            id={`transfer-staff-${idx}`}
                            value={row.staff_id}
                            onChange={(e) =>
                              handleRowChange(row.rowId, 'staff_id', e.target.value)
                            }
                            className="select-base w-full"
                          >
                            <option value="">-- Select Staff (Optional) --</option>
                            {staffs.map((staff) => (
                              <option key={staff.id} value={staff.id}>
                                {staff.name} ({staff.staff_id})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Notes */}
                        <div className="lg:col-span-8 form-group">
                          <label htmlFor={`transfer-notes-${idx}`} className="form-label">
                            Notes
                          </label>
                          <input
                            id={`transfer-notes-${idx}`}
                            type="text"
                            value={row.notes}
                            onChange={(e) =>
                              handleRowChange(row.rowId, 'notes', e.target.value)
                            }
                            placeholder="Enter notes..."
                            className="input-base w-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <button
                  id="add-another-transfer-row-btn"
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
              id="cancel-add-transfer-btn"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="btn-base btn-secondary"
            >
              Cancel
            </button>
            <button
              id="submit-add-transfer-btn"
              type="submit"
              disabled={isSubmitting || isLoadingOptions}
              className="btn-base btn-primary layout-flex-start gap-2"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
