'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Search,
  X,
  Factory,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  createMakeProduct,
  getProductsForMake,
  getStaffsForMake,
  type ProductMakeOption,
  type StaffMakeOption,
} from '@/lib/makeproductsStore';
import type { MakeProductsStatus, StorageLoc } from '@/lib/types';

interface MakeRowState {
  rowId: string;
  product_id: string;
  product_search: string;
  loc: StorageLoc;
  qty: string;
  status: MakeProductsStatus;
  notes: string;
}

function getLocalTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyRow(prefix: string, index: number): MakeRowState {
  return {
    rowId: `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: '',
    product_search: '',
    loc: prefix === 'from' ? 'warehouse' : 'retail',
    qty: '',
    status: 'pending',
    notes: '',
  };
}

export default function AddMakeProductsPage() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [products, setProducts] = useState<ProductMakeOption[]>([]);
  const [staffs, setStaffs] = useState<StaffMakeOption[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);

  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState(getLocalTodayString);
  const [status, setStatus] = useState<MakeProductsStatus>('pending');
  const [notes, setNotes] = useState('');

  const [fromRows, setFromRows] = useState<MakeRowState[]>([createEmptyRow('from', 0)]);
  const [toRows, setToRows] = useState<MakeRowState[]>([createEmptyRow('to', 0)]);

  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadOptions = async () => {
      const [productsRes, staffsRes] = await Promise.all([
        getProductsForMake(),
        getStaffsForMake(),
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
  }, []);

  useEffect(() => {
    if (!openDropdownKey) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest(`[data-make-combobox="${openDropdownKey}"]`)) {
        setOpenDropdownKey(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdownKey]);

  const productMap = useMemo(() => {
    const map = new Map<string, ProductMakeOption>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const updateRow = (
    setter: React.Dispatch<React.SetStateAction<MakeRowState[]>>,
    rowId: string,
    patch: Partial<MakeRowState>
  ) => {
    setter((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))
    );
  };

  const removeRow = (
    setter: React.Dispatch<React.SetStateAction<MakeRowState[]>>,
    rowId: string,
    keyPrefix: string
  ) => {
    if (openDropdownKey === `${keyPrefix}-${rowId}`) {
      setOpenDropdownKey(null);
    }
    setter((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload = {
      staff_id: staffId || null,
      status,
      date,
      notes: notes.trim() || null,
      from_items: fromRows.map((r) => ({
        product_id: r.product_id,
        from_loc: r.loc,
        qty: parseFloat(r.qty),
        status: r.status,
        notes: r.notes.trim() || null,
      })),
      to_items: toRows.map((r) => ({
        product_id: r.product_id,
        to_loc: r.loc,
        qty: parseFloat(r.qty),
        status: r.status,
        notes: r.notes.trim() || null,
      })),
    };

    setIsSubmitting(true);
    try {
      const res = await createMakeProduct(payload);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Make products created successfully.');
        setTimeout(() => {
          router.push('/admin/stock/makeproducts');
        }, 500);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to create make products.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderProductRows = (
    sectionKey: 'from' | 'to',
    rows: MakeRowState[],
    setter: React.Dispatch<React.SetStateAction<MakeRowState[]>>,
    locLabel: string
  ) => {
    if (rows.length === 0) {
      return (
        <div className="p-6 text-center rounded-lg border border-dashed border-border bg-surface-subtle text-small text-text-muted">
          No {sectionKey === 'from' ? 'From' : 'To'} products added. Click &ldquo;Add Row&rdquo; to add one.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {rows.map((row, idx) => {
          const comboKey = `${sectionKey}-${row.rowId}`;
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
          const isDropdownOpen = openDropdownKey === comboKey;

          return (
            <div
              key={row.rowId}
              id={`${sectionKey}-make-row-${idx}`}
              className={`card-base card-overflow-visible p-4 bg-surface-subtle space-y-3 relative ${
                isDropdownOpen ? 'z-20' : 'z-0'
              }`}
            >
              <div className="layout-flex-between">
                <span className="text-label font-semibold text-primary">
                  {sectionKey === 'from' ? 'From' : 'To'} Row #{idx + 1}
                </span>
                <button
                  id={`remove-${sectionKey}-row-${idx}`}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => removeRow(setter, row.rowId, sectionKey)}
                  className="btn-base btn-ghost btn-sm text-danger layout-flex-start gap-1"
                  title="Remove row"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
                {/* Search & Select Product */}
                <div
                  className="lg:col-span-4 form-group relative"
                  data-make-combobox={comboKey}
                >
                  <label htmlFor={`${comboKey}-product`} className="form-label">
                    Product <span className="text-danger">*</span>
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                    <input
                      id={`${comboKey}-product`}
                      type="text"
                      autoComplete="off"
                      value={row.product_search}
                      onFocus={() => setOpenDropdownKey(comboKey)}
                      onChange={(e) => {
                        updateRow(setter, row.rowId, {
                          product_search: e.target.value,
                          product_id: '',
                        });
                        setOpenDropdownKey(comboKey);
                      }}
                      placeholder="Search product name..."
                      className="input-base input-with-icon-left pr-8 w-full"
                    />
                    {(row.product_search || row.product_id) && (
                      <button
                        type="button"
                        onClick={() => {
                          updateRow(setter, row.rowId, {
                            product_id: '',
                            product_search: '',
                          });
                          setOpenDropdownKey(comboKey);
                        }}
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
                              onClick={() => {
                                updateRow(setter, row.rowId, {
                                  product_id: prod.id,
                                  product_search: prod.name,
                                });
                                setOpenDropdownKey(null);
                              }}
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

                {/* Location */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-loc`} className="form-label">
                    {locLabel} <span className="text-danger">*</span>
                  </label>
                  <select
                    id={`${comboKey}-loc`}
                    required
                    value={row.loc}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, {
                        loc: e.target.value as StorageLoc,
                      })
                    }
                    className="select-base w-full"
                  >
                    <option value="warehouse">Warehouse</option>
                    <option value="retail">Retail</option>
                  </select>
                </div>

                {/* Qty */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-qty`} className="form-label">
                    Qty <span className="text-danger">*</span>
                  </label>
                  <input
                    id={`${comboKey}-qty`}
                    type="number"
                    required
                    min="0.001"
                    step="0.001"
                    value={row.qty}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, { qty: e.target.value })
                    }
                    placeholder="0"
                    className="input-base w-full"
                  />
                </div>

                {/* Status */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-status`} className="form-label">
                    Status <span className="text-danger">*</span>
                  </label>
                  <select
                    id={`${comboKey}-status`}
                    required
                    value={row.status}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, {
                        status: e.target.value as MakeProductsStatus,
                      })
                    }
                    className="select-base w-full"
                  >
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                {/* Notes */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-notes`} className="form-label">
                    Notes
                  </label>
                  <input
                    id={`${comboKey}-notes`}
                    type="text"
                    value={row.notes}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, { notes: e.target.value })
                    }
                    placeholder="Notes..."
                    className="input-base w-full"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div id="add-make-products-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="add-make-products-main"
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
        >
          <div className="layout-responsive-container max-w-7xl mx-auto space-y-6">
            {/* Header Section */}
            <div className="layout-flex-between flex-wrap gap-4">
              <div>
                <div className="breadcrumb-nav mb-1">
                  <Link href="/admin/dashboard" className="breadcrumb-item">
                    Home
                  </Link>
                  <span>/</span>
                  <Link href="/admin/products/dashboard" className="breadcrumb-item">
                    Products
                  </Link>
                  <span>/</span>
                  <Link href="/admin/stock/makeproducts" className="breadcrumb-item">
                    Make Products
                  </Link>
                  <span>/</span>
                  <span className="breadcrumb-item-active">Create Make Products</span>
                </div>
                <h1 id="add-make-products-title" className="text-page-title font-bold">
                  Create Make Products
                </h1>
                <p className="text-subtitle mt-1">
                  Add batch details, source (From) products, and output (To) products
                </p>
              </div>

              <Link
                href="/admin/stock/makeproducts"
                className="btn-base btn-secondary px-4 py-2 rounded-lg layout-flex-start gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Link>
            </div>

            {errorMessage && (
              <div
                id="add-make-products-error"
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
                id="add-make-products-success"
                className="p-4 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {isLoadingOptions ? (
              <div className="card-base p-12 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                <span className="text-body text-text-secondary">
                  Loading products and staff...
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Section 1: Make Product Details */}
                <div className="card-base p-5 space-y-4">
                  <div className="layout-flex-start gap-2 border-b border-border pb-3">
                    <Factory className="w-5 h-5 text-primary" />
                    <h2 className="text-card-title font-semibold">Make Product Details</h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="form-group">
                      <label htmlFor="make-staff" className="form-label">
                        Staff
                      </label>
                      <select
                        id="make-staff"
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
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

                    <div className="form-group">
                      <label htmlFor="make-date" className="form-label">
                        Date <span className="text-danger">*</span>
                      </label>
                      <input
                        id="make-date"
                        type="date"
                        required
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="input-base w-full"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="make-status" className="form-label">
                        Status <span className="text-danger">*</span>
                      </label>
                      <select
                        id="make-status"
                        required
                        value={status}
                        onChange={(e) => setStatus(e.target.value as MakeProductsStatus)}
                        className="select-base w-full"
                      >
                        <option value="pending">Pending</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="make-notes" className="form-label">
                        Notes
                      </label>
                      <input
                        id="make-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Enter batch notes..."
                        className="input-base w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: From Products */}
                <div className="card-base card-overflow-visible p-5 space-y-4 relative z-20">
                  <div className="layout-flex-between flex-wrap gap-3 border-b border-border pb-3">
                    <div className="layout-flex-start gap-2">
                      <ArrowUpRight className="w-5 h-5 text-danger" />
                      <div>
                        <h2 className="text-card-title font-semibold">From Products</h2>
                        <p className="text-caption text-text-muted">
                          Completed items will decrease stock at the selected location
                        </p>
                      </div>
                    </div>
                    <button
                      id="add-from-product-row-btn"
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        setFromRows((prev) => [...prev, createEmptyRow('from', prev.length)])
                      }
                      className="btn-base btn-outline btn-sm layout-flex-start gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Row</span>
                    </button>
                  </div>

                  {renderProductRows('from', fromRows, setFromRows, 'From Loc')}
                </div>

                {/* Section 3: To Products */}
                <div className="card-base card-overflow-visible p-5 space-y-4 relative z-10">
                  <div className="layout-flex-between flex-wrap gap-3 border-b border-border pb-3">
                    <div className="layout-flex-start gap-2">
                      <ArrowDownLeft className="w-5 h-5 text-success" />
                      <div>
                        <h2 className="text-card-title font-semibold">To Products</h2>
                        <p className="text-caption text-text-muted">
                          Completed items will increase stock at the selected location
                        </p>
                      </div>
                    </div>
                    <button
                      id="add-to-product-row-btn"
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        setToRows((prev) => [...prev, createEmptyRow('to', prev.length)])
                      }
                      className="btn-base btn-outline btn-sm layout-flex-start gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Row</span>
                    </button>
                  </div>

                  {renderProductRows('to', toRows, setToRows, 'To Loc')}
                </div>

                {/* Submit Footer */}
                <div className="layout-flex-between flex-wrap gap-3 pt-2">
                  <Link
                    href="/admin/stock/makeproducts"
                    className="btn-base btn-secondary px-5 py-2.5"
                  >
                    Cancel
                  </Link>
                  <button
                    id="submit-make-products-btn"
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
                        <span>Save Make Products</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
