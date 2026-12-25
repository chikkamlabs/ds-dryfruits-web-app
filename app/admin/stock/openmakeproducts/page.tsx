'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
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
  Lock,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  getMakeProductById,
  getProductsForMake,
  getStaffsForMake,
  updateMakeProduct,
  type MakeProductDetail,
  type ProductMakeOption,
  type StaffMakeOption,
} from '@/lib/makeproductsStore';
import type { MakeProductsStatus, StorageLoc } from '@/lib/types';

interface EditableMakeRow {
  rowId: string;
  id?: string;
  originalStatus?: MakeProductsStatus;
  product_id: string;
  product_search: string;
  loc: StorageLoc;
  qty: string;
  status: MakeProductsStatus;
  notes: string;
}

function createEmptyRow(prefix: 'from' | 'to', index: number): EditableMakeRow {
  return {
    rowId: `new-${prefix}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: '',
    product_search: '',
    loc: prefix === 'from' ? 'warehouse' : 'retail',
    qty: '',
    status: 'pending',
    notes: '',
  };
}

function OpenMakeProductsContent() {
  const searchParams = useSearchParams();
  const makeId = searchParams.get('id') || '';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [products, setProducts] = useState<ProductMakeOption[]>([]);
  const [staffs, setStaffs] = useState<StaffMakeOption[]>([]);
  const [detail, setDetail] = useState<MakeProductDetail | null>(null);

  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<MakeProductsStatus>('pending');
  const [notes, setNotes] = useState('');
  const [fromRows, setFromRows] = useState<EditableMakeRow[]>([]);
  const [toRows, setToRows] = useState<EditableMakeRow[]>([]);

  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const applyDetailToState = useCallback((loaded: MakeProductDetail) => {
    setDetail(loaded);
    setStaffId(loaded.make_product.staff_id || '');
    setDate(loaded.make_product.date);
    setStatus(loaded.make_product.status);
    setNotes(loaded.make_product.notes || '');
    setFromRows(
      loaded.from_items.map((item) => ({
        rowId: item.id,
        id: item.id,
        originalStatus: item.status,
        product_id: item.product_id,
        product_search: item.product_name,
        loc: item.from_loc,
        qty: String(item.qty),
        status: item.status,
        notes: item.notes || '',
      }))
    );
    setToRows(
      loaded.to_items.map((item) => ({
        rowId: item.id,
        id: item.id,
        originalStatus: item.status,
        product_id: item.product_id,
        product_search: item.product_name,
        loc: item.to_loc,
        qty: String(item.qty),
        status: item.status,
        notes: item.notes || '',
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    if (!makeId) {
      setErrorMessage('No make product ID was provided in the URL.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const [detailRes, productsRes, staffsRes] = await Promise.all([
      getMakeProductById(makeId),
      getProductsForMake(),
      getStaffsForMake(),
    ]);

    if (detailRes.error) {
      setErrorMessage(detailRes.error);
      setDetail(null);
    } else if (detailRes.data) {
      applyDetailToState(detailRes.data);
    }

    if (productsRes.data) {
      setProducts(productsRes.data);
    } else if (productsRes.error && !detailRes.error) {
      setErrorMessage(productsRes.error);
    }

    if (staffsRes.data) {
      setStaffs(staffsRes.data);
    } else if (staffsRes.error && !detailRes.error && !productsRes.error) {
      setErrorMessage(staffsRes.error);
    }

    setIsLoading(false);
  }, [makeId, applyDetailToState]);

  useEffect(() => {
    let isMounted = true;

    const fetchInitial = async () => {
      if (!makeId) {
        if (isMounted) {
          setErrorMessage('No make product ID was provided in the URL.');
          setIsLoading(false);
        }
        return;
      }

      const [detailRes, productsRes, staffsRes] = await Promise.all([
        getMakeProductById(makeId),
        getProductsForMake(),
        getStaffsForMake(),
      ]);

      if (!isMounted) return;

      if (detailRes.error) {
        setErrorMessage(detailRes.error);
        setDetail(null);
      } else if (detailRes.data) {
        setErrorMessage(null);
        applyDetailToState(detailRes.data);
      }

      if (productsRes.data) {
        setProducts(productsRes.data);
      } else if (productsRes.error && !detailRes.error) {
        setErrorMessage(productsRes.error);
      }

      if (staffsRes.data) {
        setStaffs(staffsRes.data);
      } else if (staffsRes.error && !detailRes.error && !productsRes.error) {
        setErrorMessage(staffsRes.error);
      }

      setIsLoading(false);
    };

    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, [makeId, applyDetailToState]);

  useEffect(() => {
    if (!openDropdownKey) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest(`[data-open-make-combobox="${openDropdownKey}"]`)) {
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

  const isHeaderEditable = detail?.make_product.status === 'pending';
  const hasAnyEditableRow = useMemo(() => {
    const editableFrom = fromRows.some((r) => r.originalStatus !== 'completed');
    const editableTo = toRows.some((r) => r.originalStatus !== 'completed');
    return editableFrom || editableTo;
  }, [fromRows, toRows]);
  const canSave = isHeaderEditable || hasAnyEditableRow;

  const updateRow = (
    setter: React.Dispatch<React.SetStateAction<EditableMakeRow[]>>,
    rowId: string,
    patch: Partial<EditableMakeRow>
  ) => {
    setter((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))
    );
  };

  const removeRow = (
    setter: React.Dispatch<React.SetStateAction<EditableMakeRow[]>>,
    rowId: string,
    keyPrefix: string
  ) => {
    if (openDropdownKey === `${keyPrefix}-${rowId}`) {
      setOpenDropdownKey(null);
    }
    setter((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !canSave) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const res = await updateMakeProduct({
        id: detail.make_product.id,
        staff_id: staffId || null,
        status,
        date,
        notes: notes.trim() || null,
        from_items: fromRows.map((r) => ({
          id: r.id,
          product_id: r.product_id,
          from_loc: r.loc,
          qty: parseFloat(r.qty),
          status: r.status,
          notes: r.notes.trim() || null,
        })),
        to_items: toRows.map((r) => ({
          id: r.id,
          product_id: r.product_id,
          to_loc: r.loc,
          qty: parseFloat(r.qty),
          status: r.status,
          notes: r.notes.trim() || null,
        })),
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Make product changes saved successfully.');
        await loadData();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to update make products.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderRows = (
    sectionKey: 'from' | 'to',
    rows: EditableMakeRow[],
    setter: React.Dispatch<React.SetStateAction<EditableMakeRow[]>>,
    locLabel: string
  ) => {
    if (rows.length === 0) {
      return (
        <div className="p-6 text-center rounded-lg border border-dashed border-border bg-surface-subtle text-small text-text-muted">
          No {sectionKey === 'from' ? 'From' : 'To'} products recorded.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {rows.map((row, idx) => {
          const isRowLocked = row.originalStatus === 'completed';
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
          const isDropdownOpen = !isRowLocked && openDropdownKey === comboKey;

          return (
            <div
              key={row.rowId}
              id={`open-${sectionKey}-row-${idx}`}
              className={`card-base card-overflow-visible p-4 bg-surface-subtle space-y-3 relative ${
                isDropdownOpen ? 'z-20' : 'z-0'
              }`}
            >
              <div className="layout-flex-between flex-wrap gap-2">
                <div className="layout-flex-start gap-2">
                  <span className="text-label font-semibold text-primary">
                    {sectionKey === 'from' ? 'From' : 'To'} Row #{idx + 1}
                  </span>
                  <span
                    className={`badge-base capitalize ${
                      row.originalStatus === 'completed'
                        ? 'badge-success'
                        : 'badge-warning'
                    }`}
                  >
                    {row.originalStatus === 'completed' ? 'Completed (Locked)' : row.originalStatus ? 'Pending' : 'New'}
                  </span>
                </div>

                {!isRowLocked && (isHeaderEditable || !row.id) && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => removeRow(setter, row.rowId, sectionKey)}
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
                <div
                  className="lg:col-span-4 form-group relative"
                  data-open-make-combobox={comboKey}
                >
                  <label htmlFor={`${comboKey}-product`} className="form-label">
                    Product
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                    <input
                      id={`${comboKey}-product`}
                      type="text"
                      autoComplete="off"
                      disabled={isRowLocked}
                      value={row.product_search}
                      onFocus={() => {
                        if (!isRowLocked) setOpenDropdownKey(comboKey);
                      }}
                      onChange={(e) => {
                        updateRow(setter, row.rowId, {
                          product_search: e.target.value,
                          product_id: '',
                        });
                        setOpenDropdownKey(comboKey);
                      }}
                      placeholder="Search product name..."
                      className="input-base input-with-icon-left pr-8 w-full disabled:opacity-70"
                    />
                    {!isRowLocked && (row.product_search || row.product_id) && (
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
                        filteredProducts.slice(0, 50).map((prod) => (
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
                              prod.id === row.product_id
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
                        ))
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
                    {locLabel}
                  </label>
                  <select
                    id={`${comboKey}-loc`}
                    required
                    disabled={isRowLocked}
                    value={row.loc}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, {
                        loc: e.target.value as StorageLoc,
                      })
                    }
                    className="select-base w-full disabled:opacity-70"
                  >
                    <option value="warehouse">Warehouse</option>
                    <option value="retail">Retail</option>
                  </select>
                </div>

                {/* Qty */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-qty`} className="form-label">
                    Qty
                  </label>
                  <input
                    id={`${comboKey}-qty`}
                    type="number"
                    required
                    min="0.001"
                    step="0.001"
                    disabled={isRowLocked}
                    value={row.qty}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, { qty: e.target.value })
                    }
                    className="input-base w-full disabled:opacity-70"
                  />
                </div>

                {/* Status */}
                <div className="lg:col-span-2 form-group">
                  <label htmlFor={`${comboKey}-status`} className="form-label">
                    Status
                  </label>
                  <select
                    id={`${comboKey}-status`}
                    required
                    disabled={isRowLocked}
                    value={row.status}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, {
                        status: e.target.value as MakeProductsStatus,
                      })
                    }
                    className="select-base w-full disabled:opacity-70"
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
                    disabled={isRowLocked}
                    value={row.notes}
                    onChange={(e) =>
                      updateRow(setter, row.rowId, { notes: e.target.value })
                    }
                    placeholder="Notes..."
                    className="input-base w-full disabled:opacity-70"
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
    <div id="open-make-products-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="open-make-products-main"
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
                  <span className="breadcrumb-item-active">Open Make Product</span>
                </div>
                <div className="layout-flex-start gap-3 flex-wrap">
                  <h1 id="open-make-products-title" className="text-page-title font-bold">
                    Make Product Details
                  </h1>
                  {detail && (
                    <span
                      className={`badge-base capitalize ${
                        detail.make_product.status === 'completed'
                          ? 'badge-success'
                          : 'badge-warning'
                      }`}
                    >
                      {detail.make_product.status}
                    </span>
                  )}
                </div>
                <p className="text-subtitle mt-1">
                  View all details and edit records while status is pending
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  type="button"
                  onClick={loadData}
                  disabled={isLoading || isSubmitting}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh details"
                  aria-label="Refresh details"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  href="/admin/stock/makeproducts"
                  className="btn-base btn-secondary px-4 py-2 rounded-lg layout-flex-start gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </Link>
              </div>
            </div>

            {errorMessage && (
              <div
                id="open-make-products-error"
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
                id="open-make-products-success"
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
                  Loading make product details...
                </span>
              </div>
            ) : !detail ? (
              <div className="card-base p-12 text-center space-y-3">
                <p className="text-card-title font-semibold text-text-primary">
                  Make product record not found
                </p>
                <Link
                  href="/admin/stock/makeproducts"
                  className="btn-base btn-primary inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Make Products</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-6">
                {!isHeaderEditable && (
                  <div className="p-3.5 rounded-lg bg-surface-subtle border border-border layout-flex-start gap-2.5 text-small text-text-secondary">
                    <Lock className="w-4 h-4 text-text-muted shrink-0" />
                    <span>
                      This batch header is <strong>completed</strong> and locked.
                      {hasAnyEditableRow
                        ? ' Pending From/To items below can still be updated and completed.'
                        : ' All items are completed.'}
                    </span>
                  </div>
                )}

                {/* Section 1: Make Product Header */}
                <div className="card-base p-5 space-y-4">
                  <div className="layout-flex-between flex-wrap gap-2 border-b border-border pb-3">
                    <div className="layout-flex-start gap-2">
                      <Factory className="w-5 h-5 text-primary" />
                      <h2 className="text-card-title font-semibold">Make Product Details</h2>
                    </div>
                    <span className="text-caption text-text-muted font-mono">
                      ID: {detail.make_product.id}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="form-group">
                      <label htmlFor="open-make-staff" className="form-label">
                        Staff
                      </label>
                      <select
                        id="open-make-staff"
                        disabled={!isHeaderEditable}
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
                        className="select-base w-full disabled:opacity-70"
                      >
                        <option value="">-- No Staff --</option>
                        {staffs.map((staff) => (
                          <option key={staff.id} value={staff.id}>
                            {staff.name} ({staff.staff_id})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-make-date" className="form-label">
                        Date
                      </label>
                      <input
                        id="open-make-date"
                        type="date"
                        required
                        disabled={!isHeaderEditable}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="input-base w-full disabled:opacity-70"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-make-status" className="form-label">
                        Status
                      </label>
                      <select
                        id="open-make-status"
                        required
                        disabled={!isHeaderEditable}
                        value={status}
                        onChange={(e) => setStatus(e.target.value as MakeProductsStatus)}
                        className="select-base w-full disabled:opacity-70"
                      >
                        <option value="pending">Pending</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="open-make-notes" className="form-label">
                        Notes
                      </label>
                      <input
                        id="open-make-notes"
                        type="text"
                        disabled={!isHeaderEditable}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="No notes"
                        className="input-base w-full disabled:opacity-70"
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
                          Changing a pending item to Completed decreases stock at its selected location
                        </p>
                      </div>
                    </div>
                    {isHeaderEditable && (
                      <button
                        id="open-add-from-row-btn"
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
                    )}
                  </div>

                  {renderRows('from', fromRows, setFromRows, 'From Loc')}
                </div>

                {/* Section 3: To Products */}
                <div className="card-base card-overflow-visible p-5 space-y-4 relative z-10">
                  <div className="layout-flex-between flex-wrap gap-3 border-b border-border pb-3">
                    <div className="layout-flex-start gap-2">
                      <ArrowDownLeft className="w-5 h-5 text-success" />
                      <div>
                        <h2 className="text-card-title font-semibold">To Products</h2>
                        <p className="text-caption text-text-muted">
                          Changing a pending item to Completed increases stock at its selected location
                        </p>
                      </div>
                    </div>
                    {isHeaderEditable && (
                      <button
                        id="open-add-to-row-btn"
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
                    )}
                  </div>

                  {renderRows('to', toRows, setToRows, 'To Loc')}
                </div>

                {/* Footer Actions */}
                <div className="layout-flex-between flex-wrap gap-3 pt-2">
                  <Link
                    href="/admin/stock/makeproducts"
                    className="btn-base btn-secondary px-5 py-2.5"
                  >
                    Back to List
                  </Link>
                  {canSave && (
                    <button
                      id="save-open-make-products-btn"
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

export default function OpenMakeProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-bg-app">
          <RefreshCw className="w-7 h-7 text-primary animate-spin" />
        </div>
      }
    >
      <OpenMakeProductsContent />
    </Suspense>
  );
}
