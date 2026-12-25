'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  UserCog,
  UserPlus,
  Search,
  RefreshCw,
  AlertCircle,
  FolderOpen,
  Users,
  Wallet,
  CalendarCheck,
} from 'lucide-react';
import AdminHeader from '@/app/admin/header/page';
import AdminSidebar from '@/app/admin/sidebar/page';
import AddStaffModal from '@/components/addstaff';
import OpenStaffModal from '@/components/openstaff';
import StaffAttendanceModal from '@/components/staffAttendance';
import { getStaffs } from '@/lib/staffsStore';
import type { Staff } from '@/lib/types';

export default function AdminStaffsDashboardPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [staffs, setStaffs] = useState<Staff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [attendanceStaff, setAttendanceStaff] = useState<Staff | null>(null);

  const loadStaffs = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getStaffs();
    if (res.error) {
      setErrorMessage(res.error);
      setStaffs([]);
    } else if (res.data) {
      setStaffs(res.data);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchInitial = async () => {
      const res = await getStaffs();
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setStaffs([]);
      } else if (res.data) {
        setErrorMessage(null);
        setStaffs(res.data);
      }

      setIsLoading(false);
    };

    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredStaffs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return staffs;

    return staffs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.staff_id.toLowerCase().includes(q)
    );
  }, [staffs, searchQuery]);

  return (
    <div id="admin-staffs-layout" className="flex flex-col h-screen overflow-hidden bg-bg-app">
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
          id="admin-staffs-main"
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
                  <span className="breadcrumb-item-active">Staffs</span>
                </div>
                <h1 id="staffs-page-title" className="text-page-title font-bold">
                  Staffs Management
                </h1>
                <p className="text-subtitle mt-1">
                  Manage staff accounts, contact details, and salary info
                </p>
              </div>

              <div className="layout-flex-start gap-3">
                <button
                  id="refresh-staffs-btn"
                  type="button"
                  onClick={loadStaffs}
                  disabled={isLoading}
                  className="btn-base btn-secondary px-3 py-2 rounded-lg layout-flex-center shadow-xs"
                  title="Refresh staffs list"
                  aria-label="Refresh staffs list"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  id="add-staff-btn"
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="btn-base btn-primary px-4 py-2 rounded-lg layout-flex-start gap-2 shadow-xs font-medium"
                >
                  <UserPlus className="w-5 h-5" />
                  <span>Add Staff</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                id="staffs-error-banner"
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

            {/* Total Staffs Stat Card */}
            <div className="layout-grid-dashboard">
              <div id="stat-total-staffs" className="card-base card-interactive p-4 sm:p-5">
                <div className="layout-flex-between">
                  <span className="text-label font-medium text-text-secondary">
                    Total Staffs
                  </span>
                  <div className="p-2 rounded-lg bg-primary-light text-primary">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <span
                    id="stat-total-staffs-value"
                    className="text-stat-number font-bold text-text-primary"
                  >
                    {isLoading ? '...' : staffs.length}
                  </span>
                  <p className="text-caption text-text-muted mt-1">
                    Registered staff members in Supabase
                  </p>
                </div>
              </div>
            </div>

            {/* Search Bar */}
            <div id="staffs-search-section" className="card-base p-4">
              <div className="form-group max-w-md">
                <label htmlFor="search-staff-input" className="form-label">
                  Search Staff
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
                  <input
                    id="search-staff-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by staff name or staff ID..."
                    className="input-base input-with-icon-left w-full"
                  />
                </div>
              </div>
            </div>

            {/* Staffs Table */}
            <div id="staffs-table-card" className="card-base overflow-hidden">
              <div className="table-container">
                <table id="staffs-list-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Staff ID</th>
                      <th className="table-th">Name</th>
                      <th className="table-th">Mobile</th>
                      <th className="table-th text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                            <span className="text-body text-text-secondary font-medium">
                              Loading staffs from Supabase...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredStaffs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="table-td text-center py-12">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <UserCog className="w-10 h-10 text-text-muted stroke-[1.5]" />
                            <p className="text-card-title font-semibold text-text-primary">
                              No staffs found
                            </p>
                            <p className="text-small text-text-muted max-w-md">
                              {searchQuery
                                ? 'No staff members match your search query.'
                                : 'No staff records added yet. Click "Add Staff" to create your first staff member.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredStaffs.map((staff) => (
                        <tr
                          key={staff.id}
                          id={`staff-row-${staff.staff_id}`}
                          className="table-row hover:bg-surface-hover transition-colors"
                        >
                          <td className="table-td">
                            <span className="font-mono font-bold text-primary">
                              {staff.staff_id}
                            </span>
                          </td>
                          <td className="table-td font-medium text-text-primary">
                            {staff.name}
                          </td>
                          <td className="table-td text-text-secondary">
                            {staff.mobile || '-'}
                          </td>
                          <td className="table-td text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                id={`staff-attendences-btn-${staff.staff_id}`}
                                type="button"
                                onClick={() => setAttendanceStaff(staff)}
                                className="btn-base btn-secondary btn-sm layout-flex-start gap-1.5 inline-flex"
                              >
                                <CalendarCheck className="w-4 h-4 text-primary" />
                                <span>Attendences</span>
                              </button>
                              <Link
                                id={`staff-financials-btn-${staff.staff_id}`}
                                href={`/admin/staffs/financials?id=${staff.id}`}
                                className="btn-base btn-secondary btn-sm layout-flex-start gap-1.5 inline-flex"
                              >
                                <Wallet className="w-4 h-4 text-primary" />
                                <span>Financials</span>
                              </Link>
                              <button
                                id={`open-staff-btn-${staff.staff_id}`}
                                type="button"
                                onClick={() => setSelectedStaff(staff)}
                                className="btn-base btn-outline btn-sm layout-flex-start gap-1.5 inline-flex"
                              >
                                <FolderOpen className="w-4 h-4 text-primary" />
                                <span>Open</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoading && filteredStaffs.length > 0 && (
                <div className="table-pagination layout-flex-between">
                  <span className="text-caption text-text-muted">
                    Showing <strong>{filteredStaffs.length}</strong> of{' '}
                    <strong>{staffs.length}</strong> staffs
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {isAddModalOpen && (
        <AddStaffModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={loadStaffs}
        />
      )}

      {selectedStaff && (
        <OpenStaffModal
          key={selectedStaff.id}
          staff={selectedStaff}
          isOpen={Boolean(selectedStaff)}
          onClose={() => setSelectedStaff(null)}
          onSuccess={loadStaffs}
        />
      )}

      {attendanceStaff && (
        <StaffAttendanceModal
          key={attendanceStaff.id}
          staff={attendanceStaff}
          isOpen={Boolean(attendanceStaff)}
          onClose={() => setAttendanceStaff(null)}
        />
      )}
    </div>
  );
}
