'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  PlusCircle,
  Search,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import AddStockAdjustment from '@/components/addstockadjustment';
import {
  getStockAdjustments,
  type StockAdjustmentWithProduct,
} from '@/lib/stockadjustmentsStore';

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

export default function StockAdjustmentsPage() {
  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [adjustments, setAdjustments] = useState<StockAdjustmentWithProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const loadAdjustments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getStockAdjustments({ fromDate, toDate });
    if (res.error) {
      setErrorMessage(res.error);
      setAdjustments([]);
    } else if (res.data) {
      setAdjustments(res.data);
    }

    setIsLoading(false);
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchAdjustments = async () => {
      const res = await getStockAdjustments({ fromDate, toDate });
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setAdjustments([]);
      } else if (res.data) {
        setErrorMessage(null);
        setAdjustments(res.data);
      }

      setIsLoading(false);
    };

    fetchAdjustments();

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate]);

  const filteredAdjustments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return adjustments;

    return adjustments.filter(
      (item) =>
        item.product_name.toLowerCase().includes(q) ||
        item.product_code.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q)
    );
  }, [adjustments, searchQuery]);

  const toggleExpandReason = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  return (
    <div id="stock-adjustments-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="stock-adjustments-main"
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
                  <span className="breadcrumb-item-active">Stock Adjustments</span>
                </div>
                <h1 id="stock-adjustments-title" className="text-page-title font-bold">
                  Stock Adjustments
                </h1>
                <p className="text-subtitle mt-1">
                  Track and manage manual retail and warehouse stock changes
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-adjustments-btn"
                  type="button"
                  onClick={loadAdjustments}
                  disabled={isLoading}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh stock adjustments"
                  aria-label="Refresh stock adjustments"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  id="open-add-adjustment-btn"
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Add Adjustment</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="stock-adjustments-error-banner"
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

            {/* Search and Date Range Filters */}
            <div id="stock-adjustments-filters" className="card-base p-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                {/* Search Bar */}
                <div className="md:col-span-6 form-group">
                  <label htmlFor="search-adjustment-input" className="form-label">
                    Search Product
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                    <input
                      id="search-adjustment-input"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by product name or id..."
                      className="input-base input-with-icon-left w-full"
                    />
                  </div>
                </div>

                {/* From Date */}
                <div className="md:col-span-3 form-group">
                  <label htmlFor="filter-from-date" className="form-label">
                    From Date
                  </label>
                  <input
                    id="filter-from-date"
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

                {/* To Date */}
                <div className="md:col-span-3 form-group">
                  <label htmlFor="filter-to-date" className="form-label">
                    To Date
                  </label>
                  <input
                    id="filter-to-date"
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

            {/* Adjustments Table */}
            <div id="stock-adjustments-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="stock-adjustments-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Product Name</th>
                      <th className="table-th">Location</th>
                      <th className="table-th text-right">Qty</th>
                      <th className="table-th text-center">Function</th>
                      <th className="table-th">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={5} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading stock adjustments...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredAdjustments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Package className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No stock adjustments found
                            </p>
                            <p className="text-small text-text-muted max-w-md">
                              No adjustments match the selected date range or search query.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredAdjustments.map((item) => {
                        const isExpanded = expandedRowId === item.id;
                        const reasonText = item.reason?.trim() || 'No reason provided';

                        return (
                          <React.Fragment key={item.id}>
                            <tr
                              id={`adjustment-list-row-${item.id}`}
                              onClick={() => toggleExpandReason(item.id)}
                              className="table-row hover:bg-surface-hover cursor-pointer transition-colors"
                            >
                              <td className="table-td">
                                <div className="flex flex-col">
                                  <span className="font-medium text-text-primary">
                                    {item.product_name}
                                  </span>
                                  <span className="font-mono text-caption text-text-muted">
                                    {item.product_code}
                                  </span>
                                </div>
                              </td>

                              <td className="table-td">
                                <span
                                  className={`badge-base capitalize ${
                                    item.location === 'retail'
                                      ? 'badge-info'
                                      : 'badge-secondary'
                                  }`}
                                >
                                  {item.location}
                                </span>
                              </td>

                              <td className="table-td text-right font-semibold text-text-primary">
                                {Number(item.qty).toLocaleString()}
                              </td>

                              <td className="table-td text-center">
                                <span
                                  className={`badge-base capitalize ${
                                    item.function === 'add'
                                      ? 'badge-success'
                                      : 'badge-danger'
                                  }`}
                                >
                                  {item.function}
                                </span>
                              </td>

                              <td className="table-td max-w-xs">
                                <div className="layout-flex-between gap-2">
                                  <span className="truncate text-small text-text-secondary">
                                    {reasonText}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4 text-text-muted shrink-0" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-text-muted shrink-0" />
                                  )}
                                </div>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-surface-subtle">
                                <td colSpan={5} className="table-td py-3 px-6">
                                  <div className="space-y-1">
                                    <div className="layout-flex-between flex-wrap gap-2">
                                      <span className="text-label font-semibold text-text-primary flex items-center gap-1.5">
                                        <ArrowLeftRight className="w-3.5 h-3.5 text-primary" />
                                        Reason Details
                                      </span>
                                      <span className="text-caption text-text-muted">
                                        {new Date(item.created_at).toLocaleString()}
                                      </span>
                                    </div>
                                    <p className="text-small text-text-secondary whitespace-pre-wrap break-words">
                                      {reasonText}
                                    </p>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoading && filteredAdjustments.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{filteredAdjustments.length}</strong> of{' '}
                    <strong>{adjustments.length}</strong> adjustments
                  </span>
                  <span className="text-caption text-text-muted">
                    Tap any row to expand reason details
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {isAddModalOpen && (
        <AddStockAdjustment
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={loadAdjustments}
        />
      )}
    </div>
  );
}
