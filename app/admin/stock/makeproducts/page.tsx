'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Factory,
  PlusCircle,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Package,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  getMakeProducts,
  type MakeProductWithStaff,
} from '@/lib/makeproductsStore';

function formatLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultDateRange(): { fromDate: string; toDate: string } {
  const today = new Date();
  const lastWeek = new Date(today);
  lastWeek.setDate(today.getDate() - 6);
  return {
    fromDate: formatLocalDateInput(lastWeek),
    toDate: formatLocalDateInput(today),
  };
}

export default function MakeProductsDashboardPage() {
  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [makeProducts, setMakeProducts] = useState<MakeProductWithStaff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  const loadMakeProducts = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getMakeProducts({ fromDate, toDate });
    if (res.error) {
      setErrorMessage(res.error);
      setMakeProducts([]);
    } else if (res.data) {
      setMakeProducts(res.data);
    }

    setIsLoading(false);
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchRecords = async () => {
      const res = await getMakeProducts({ fromDate, toDate });
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setMakeProducts([]);
      } else if (res.data) {
        setErrorMessage(null);
        setMakeProducts(res.data);
      }

      setIsLoading(false);
    };

    fetchRecords();

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate]);

  return (
    <div id="make-products-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="make-products-main"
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
                  <span className="breadcrumb-item-active">Make Products</span>
                </div>
                <h1 id="make-products-title" className="text-page-title font-bold">
                  Make Products
                </h1>
                <p className="text-subtitle mt-1">
                  Track production batches from source products to finished stock
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-make-products-btn"
                  type="button"
                  onClick={loadMakeProducts}
                  disabled={isLoading}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh make products"
                  aria-label="Refresh make products"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  id="create-make-products-btn"
                  href="/admin/stock/addmakeproducts"
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Create Make Products</span>
                </Link>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="make-products-error-banner"
                className="p-4 rounded-lg bg-danger-bg border border-danger-border text-danger-text layout-flex-between"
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

            {/* Total Makes Stat Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div id="total-makes-card" className="card-base p-5 layout-flex-between">
                <div>
                  <span className="text-label text-text-muted">Total Makes</span>
                  <div className="text-stat-number font-bold text-text-primary mt-1">
                    {isLoading ? '—' : makeProducts.length}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-primary-muted layout-flex-center shrink-0">
                  <Factory className="w-5 h-5 text-primary" />
                </div>
              </div>
            </div>

            {/* Date Range Filters */}
            <div id="make-products-filters" className="card-base p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                <div className="form-group">
                  <label htmlFor="make-filter-from-date" className="form-label">
                    From Date
                  </label>
                  <input
                    id="make-filter-from-date"
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(e) => {
                      setIsLoading(true);
                      setFromDate(e.target.value);
                    }}
                    className="input-base w-full"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="make-filter-to-date" className="form-label">
                    To Date
                  </label>
                  <input
                    id="make-filter-to-date"
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => {
                      setIsLoading(true);
                      setToDate(e.target.value);
                    }}
                    className="input-base w-full"
                  />
                </div>
              </div>
            </div>

            {/* Make Products Table */}
            <div id="make-products-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="make-products-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Date</th>
                      <th className="table-th text-center">Status</th>
                      <th className="table-th text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={3} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading make products...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : makeProducts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Package className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No make products found
                            </p>
                            <p className="text-small text-text-muted max-w-md">
                              No records match the selected date range.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      makeProducts.map((item) => (
                        <tr
                          key={item.id}
                          id={`make-product-row-${item.id}`}
                          className="table-row hover:bg-surface-hover transition-colors"
                        >
                          <td className="table-td font-medium text-text-primary whitespace-nowrap">
                            {item.date}
                          </td>

                          <td className="table-td text-center">
                            <span
                              className={`badge-base capitalize ${
                                item.status === 'completed'
                                  ? 'badge-success'
                                  : 'badge-warning'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>

                          <td className="table-td text-right">
                            <Link
                              id={`open-make-product-${item.id}`}
                              href={`/admin/stock/openmakeproducts?id=${item.id}`}
                              className="btn-base btn-outline btn-sm inline-flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoading && makeProducts.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{makeProducts.length}</strong> record
                    {makeProducts.length === 1 ? '' : 's'}
                  </span>
                  <span className="text-caption text-text-muted">
                    {fromDate} to {toDate}
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
