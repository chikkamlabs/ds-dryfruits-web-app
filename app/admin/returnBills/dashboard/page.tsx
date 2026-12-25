'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Undo2,
  PlusCircle,
  Search,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Receipt,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import {
  getReturnBills,
  type ReturnBillWithBill,
} from '@/lib/returnBillsStore';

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

export default function ReturnBillsDashboardPage() {
  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [returnBills, setReturnBills] = useState<ReturnBillWithBill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  const loadReturnBills = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getReturnBills({ fromDate, toDate });
    if (res.error) {
      setErrorMessage(res.error);
      setReturnBills([]);
    } else if (res.data) {
      setReturnBills(res.data);
    }

    setIsLoading(false);
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchReturns = async () => {
      const res = await getReturnBills({ fromDate, toDate });
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setReturnBills([]);
      } else if (res.data) {
        setErrorMessage(null);
        setReturnBills(res.data);
      }

      setIsLoading(false);
    };

    fetchReturns();

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate]);

  const filteredReturnBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return returnBills;

    return returnBills.filter(
      (item) =>
        item.bill_code.toLowerCase().includes(q) ||
        item.o_bill_id.toLowerCase().includes(q)
    );
  }, [returnBills, searchQuery]);

  return (
    <div id="return-bills-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="return-bills-main"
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
                  <Link href="/admin/bills/dashboard" className="breadcrumb-item">
                    Bills
                  </Link>
                  <span>/</span>
                  <span className="breadcrumb-item-active">Return Bills</span>
                </div>
                <h1 id="return-bills-title" className="text-page-title font-bold">
                  Return Bills
                </h1>
                <p className="text-subtitle mt-1">
                  Track and manage customer bill returns and refunds
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-return-bills-btn"
                  type="button"
                  onClick={loadReturnBills}
                  disabled={isLoading}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh return bills"
                  aria-label="Refresh return bills"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  id="add-return-bill-btn"
                  href="/admin/returnBills/addreturnbill"
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Add Return</span>
                </Link>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="return-bills-error-banner"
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

            {/* Total Returns Stat Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div id="total-returns-card" className="card-base p-5 layout-flex-between">
                <div>
                  <span className="text-label text-text-muted">Total Returns</span>
                  <div className="text-stat-number font-bold text-text-primary mt-1">
                    {isLoading ? '—' : returnBills.length}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-primary-muted layout-flex-center shrink-0">
                  <Undo2 className="w-5 h-5 text-primary" />
                </div>
              </div>
            </div>

            {/* Search and Date Range Filters */}
            <div id="return-bills-filters" className="card-base p-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                {/* Search Bar */}
                <div className="md:col-span-6 form-group">
                  <label htmlFor="return-search-bill-id" className="form-label">
                    Search Bill ID
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                    <input
                      id="return-search-bill-id"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by bill ID..."
                      className="input-base input-with-icon-left w-full"
                    />
                  </div>
                </div>

                {/* From Date */}
                <div className="md:col-span-3 form-group">
                  <label htmlFor="return-filter-from-date" className="form-label">
                    From Date
                  </label>
                  <input
                    id="return-filter-from-date"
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
                  <label htmlFor="return-filter-to-date" className="form-label">
                    To Date
                  </label>
                  <input
                    id="return-filter-to-date"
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

            {/* Returns Table */}
            <div id="return-bills-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="return-bills-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Bill ID</th>
                      <th className="table-th text-right">Amount</th>
                      <th className="table-th text-center">Status</th>
                      <th className="table-th text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading return bills...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredReturnBills.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Receipt className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No return bills found
                            </p>
                            <p className="text-small text-text-muted max-w-md">
                              No returns match the selected date range or Bill ID search.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredReturnBills.map((item) => (
                        <tr
                          key={item.id}
                          id={`return-bill-row-${item.id}`}
                          className="table-row hover:bg-surface-hover transition-colors"
                        >
                          <td className="table-td">
                            <div className="flex flex-col">
                              <span className="font-mono font-medium text-text-primary">
                                {item.bill_code}
                              </span>
                              <span className="text-caption text-text-muted">
                                {item.date}
                              </span>
                            </div>
                          </td>

                          <td className="table-td text-right font-semibold text-text-primary">
                            ₹{Number(item.amount).toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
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
                              id={`open-return-bill-${item.id}`}
                              href={`/admin/returnBills/openreturnbill?id=${item.id}`}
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

              {!isLoading && filteredReturnBills.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{filteredReturnBills.length}</strong> of{' '}
                    <strong>{returnBills.length}</strong> return
                    {returnBills.length === 1 ? '' : 's'}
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
