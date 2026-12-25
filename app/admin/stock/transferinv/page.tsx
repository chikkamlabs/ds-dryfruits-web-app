'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  PlusCircle,
  RefreshCw,
  AlertCircle,
  Package,
  ArrowRight,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import AddTransferInv from '@/components/addtransferinv';
import {
  getTransfersInv,
  type TransferInvWithDetails,
} from '@/lib/transfersinvStore';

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

export default function TransferInventoryPage() {
  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [transfers, setTransfers] = useState<TransferInvWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  const loadTransfers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getTransfersInv({ fromDate, toDate });
    if (res.error) {
      setErrorMessage(res.error);
      setTransfers([]);
    } else if (res.data) {
      setTransfers(res.data);
    }

    setIsLoading(false);
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchTransfers = async () => {
      const res = await getTransfersInv({ fromDate, toDate });
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setTransfers([]);
      } else if (res.data) {
        setErrorMessage(null);
        setTransfers(res.data);
      }

      setIsLoading(false);
    };

    fetchTransfers();

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate]);

  return (
    <div id="transfer-inv-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="transfer-inv-main"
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
                  <span className="breadcrumb-item-active">Transfer Inventory</span>
                </div>
                <h1 id="transfer-inv-title" className="text-page-title font-bold">
                  Transfer Inventory
                </h1>
                <p className="text-subtitle mt-1">
                  Move stock between retail and warehouse locations and track transfers
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-transfers-btn"
                  type="button"
                  onClick={loadTransfers}
                  disabled={isLoading}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh inventory transfers"
                  aria-label="Refresh inventory transfers"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  id="open-add-transfers-btn"
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Add Transfers</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="transfer-inv-error-banner"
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

            {/* Date Range Filters */}
            <div id="transfer-inv-filters" className="card-base p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                {/* From Date */}
                <div className="form-group">
                  <label htmlFor="transfer-filter-from-date" className="form-label">
                    From Date
                  </label>
                  <input
                    id="transfer-filter-from-date"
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
                <div className="form-group">
                  <label htmlFor="transfer-filter-to-date" className="form-label">
                    To Date
                  </label>
                  <input
                    id="transfer-filter-to-date"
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

            {/* Transfers Table */}
            <div id="transfer-inv-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="transfer-inv-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Product Name</th>
                      <th className="table-th">From</th>
                      <th className="table-th">To</th>
                      <th className="table-th text-right">Qty</th>
                      <th className="table-th">Date</th>
                      <th className="table-th text-center">Status</th>
                      <th className="table-th">Staff</th>
                      <th className="table-th">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={8} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading transfers...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : transfers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Package className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No transfers found
                            </p>
                            <p className="text-small text-text-muted max-w-md">
                              No inventory transfers match the selected date range.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      transfers.map((item) => (
                        <tr
                          key={item.id}
                          id={`transfer-list-row-${item.id}`}
                          className="table-row hover:bg-surface-hover transition-colors"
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
                                item.from_loc === 'retail'
                                  ? 'badge-info'
                                  : 'badge-secondary'
                              }`}
                            >
                              {item.from_loc}
                            </span>
                          </td>

                          <td className="table-td">
                            <div className="layout-flex-start gap-1.5">
                              <ArrowRight className="w-3.5 h-3.5 text-text-muted shrink-0" />
                              <span
                                className={`badge-base capitalize ${
                                  item.to_loc === 'retail'
                                    ? 'badge-info'
                                    : 'badge-secondary'
                                }`}
                              >
                                {item.to_loc}
                              </span>
                            </div>
                          </td>

                          <td className="table-td text-right font-semibold text-text-primary">
                            {Number(item.qty).toLocaleString()}
                          </td>

                          <td className="table-td text-small text-text-secondary whitespace-nowrap">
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

                          <td className="table-td text-small text-text-secondary whitespace-nowrap">
                            {item.staff_name || '—'}
                          </td>

                          <td className="table-td text-small text-text-secondary max-w-xs break-words">
                            {item.notes?.trim() || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoading && transfers.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{transfers.length}</strong> transfer
                    {transfers.length === 1 ? '' : 's'}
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

      {isAddModalOpen && (
        <AddTransferInv
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={loadTransfers}
        />
      )}
    </div>
  );
}
