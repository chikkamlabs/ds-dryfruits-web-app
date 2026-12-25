'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  PlusCircle,
  RefreshCw,
  AlertCircle,
  Wallet,
  ReceiptText,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import AddStaffFinance from '@/components/addstafffinance';
import {
  getStaffForFinancials,
  getStaffSalaries,
} from '@/lib/staffsFinancials';
import type { Staff, StaffSalary } from '@/lib/types';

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

function StaffFinancialsContent() {
  const searchParams = useSearchParams();
  const staffIdParam = searchParams.get('id') || '';

  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [staff, setStaff] = useState<Staff | null>(null);
  const [transactions, setTransactions] = useState<StaffSalary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  const loadData = useCallback(async () => {
    if (!staffIdParam) {
      setErrorMessage('No staff ID was provided in the URL.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const [staffRes, txRes] = await Promise.all([
      getStaffForFinancials(staffIdParam),
      getStaffSalaries({ staffId: staffIdParam, fromDate, toDate }),
    ]);

    if (staffRes.error) {
      setErrorMessage(staffRes.error);
      setStaff(null);
    } else if (staffRes.data) {
      setStaff(staffRes.data);
    }

    if (txRes.error) {
      setErrorMessage(txRes.error);
      setTransactions([]);
    } else if (txRes.data) {
      setTransactions(txRes.data);
    }

    setIsLoading(false);
  }, [staffIdParam, fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchInitial = async () => {
      if (!staffIdParam) {
        if (!isMounted) return;
        setErrorMessage('No staff ID was provided in the URL.');
        setIsLoading(false);
        return;
      }

      const [staffRes, txRes] = await Promise.all([
        getStaffForFinancials(staffIdParam),
        getStaffSalaries({ staffId: staffIdParam, fromDate, toDate }),
      ]);

      if (!isMounted) return;

      if (staffRes.error) {
        setErrorMessage(staffRes.error);
        setStaff(null);
      } else if (staffRes.data) {
        setErrorMessage(null);
        setStaff(staffRes.data);
      }

      if (txRes.error) {
        setErrorMessage(txRes.error);
        setTransactions([]);
      } else if (txRes.data) {
        setTransactions(txRes.data);
      }

      setIsLoading(false);
    };

    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, [staffIdParam, fromDate, toDate]);

  return (
    <div id="staff-financials-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="staff-financials-main"
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
        >
          <div className="layout-responsive-container max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="layout-flex-between flex-wrap gap-4">
              <div>
                <Link
                  id="back-to-staffs-btn"
                  href="/admin/staffs/dashboard"
                  className="layout-flex-start gap-1 text-small font-semibold text-primary hover:underline mb-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Staffs</span>
                </Link>
                <div className="layout-flex-start gap-3 flex-wrap">
                  <h1 id="staff-financials-title" className="text-page-title font-bold">
                    {staff ? `${staff.name} - Financials` : 'Staff Financials'}
                  </h1>
                  {staff && (
                    <span className="badge-base badge-primary font-mono text-small">
                      {staff.staff_id}
                    </span>
                  )}
                </div>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-staff-financials-btn"
                  type="button"
                  onClick={loadData}
                  disabled={isLoading || !staffIdParam}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh transactions"
                  aria-label="Refresh transactions"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  id="add-staff-transaction-btn"
                  type="button"
                  disabled={!staff}
                  onClick={() => setIsAddModalOpen(true)}
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Add Transaction</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="staff-financials-error-banner"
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

            {/* Base Salary Card */}
            <div className="layout-grid-dashboard">
              <div id="staff-base-salary-card" className="card-base p-4 sm:p-5">
                <div className="layout-flex-between">
                  <span className="text-label font-medium text-text-secondary">
                    Base Salary
                  </span>
                  <div className="p-2 rounded-lg bg-primary-light text-primary">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <span
                    id="staff-base-salary-value"
                    className="text-stat-number font-bold text-text-primary"
                  >
                    {isLoading
                      ? '...'
                      : `₹${(Number(staff?.base_salary) || 0).toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Date Filters */}
            <div id="staff-financials-filters" className="card-base p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
                <div className="md:col-span-3 form-group">
                  <label htmlFor="staff-fin-from-date" className="form-label">
                    From Date
                  </label>
                  <input
                    id="staff-fin-from-date"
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
                <div className="md:col-span-3 form-group">
                  <label htmlFor="staff-fin-to-date" className="form-label">
                    To Date
                  </label>
                  <input
                    id="staff-fin-to-date"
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

            {/* Transactions Table */}
            <div id="staff-financials-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="staff-financials-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th text-right">Amount</th>
                      <th className="table-th text-center">Type</th>
                      <th className="table-th">Notes</th>
                      <th className="table-th">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading transactions...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <ReceiptText className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No transactions found
                            </p>
                            <p className="text-small text-text-muted">
                              No salary transactions match the selected date range.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      transactions.map((tx) => (
                        <tr key={tx.id} id={`staff-tx-row-${tx.id}`} className="table-row">
                          <td className="table-td text-right font-semibold text-text-primary">
                            ₹{(Number(tx.amount) || 0).toFixed(2)}
                          </td>
                          <td className="table-td text-center">
                            <span
                              className={`badge-base capitalize ${
                                tx.type === 'salary'
                                  ? 'badge-success'
                                  : tx.type === 'advance'
                                  ? 'badge-warning'
                                  : 'badge-danger'
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="table-td text-text-secondary">
                            {tx.notes || '-'}
                          </td>
                          <td className="table-td text-text-secondary">
                            {tx.date}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoading && transactions.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{transactions.length}</strong> transaction
                    {transactions.length === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {isAddModalOpen && staff && (
        <AddStaffFinance
          staffId={staff.id}
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}

export default function StaffFinancialsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg-app flex items-center justify-center">
          <RefreshCw className="w-8 h-8 text-primary animate-spin" />
        </div>
      }
    >
      <StaffFinancialsContent />
    </Suspense>
  );
}
