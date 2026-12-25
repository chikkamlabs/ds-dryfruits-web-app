'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  CalendarCheck,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  createStaffAttendance,
  getStaffAttendances,
} from '@/lib/staffattendances';
import type { AttendanceStatus, Staff, StaffAttendence } from '@/lib/types';

interface StaffAttendanceModalProps {
  staff: Staff;
  isOpen: boolean;
  onClose: () => void;
}

function formatLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthRange(): { fromDate: string; toDate: string; today: string } {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const todayStr = formatLocalDateInput(now);
  return {
    fromDate: formatLocalDateInput(firstDay),
    toDate: todayStr,
    today: todayStr,
  };
}

export default function StaffAttendanceModal({
  staff,
  isOpen,
  onClose,
}: StaffAttendanceModalProps) {
  const defaultRange = useMemo(() => getCurrentMonthRange(), []);

  // Add form state
  const [attendanceDate, setAttendanceDate] = useState(defaultRange.today);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>('present');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter state (default: this month from 1st date to today)
  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);

  // List state
  const [attendances, setAttendances] = useState<StaffAttendence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadAttendances = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const res = await getStaffAttendances({
      staffId: staff.id,
      fromDate,
      toDate,
    });

    if (res.error) {
      setErrorMessage(res.error);
      setAttendances([]);
    } else if (res.data) {
      setAttendances(res.data);
    }

    setIsLoading(false);
  }, [staff.id, fromDate, toDate]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const fetchRecords = async () => {
      const res = await getStaffAttendances({
        staffId: staff.id,
        fromDate,
        toDate,
      });

      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
        setAttendances([]);
      } else if (res.data) {
        setErrorMessage(null);
        setAttendances(res.data);
      }

      setIsLoading(false);
    };

    fetchRecords();

    return () => {
      isMounted = false;
    };
  }, [isOpen, staff.id, fromDate, toDate]);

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

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const res = await createStaffAttendance({
        staff_id: staff.id,
        date: attendanceDate,
        attendance_status: attendanceStatus,
        notes: notes.trim() || null,
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Attendance saved successfully.');
        setNotes('');
        await loadAttendances();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to save attendance.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadgeClass = (status: AttendanceStatus): string => {
    if (status === 'present') return 'badge-success';
    if (status === 'halfday') return 'badge-warning';
    return 'badge-danger';
  };

  return (
    <div id="staff-attendance-modal" className="modal-backdrop z-50">
      <div
        id="staff-attendance-dialog"
        className="modal-container modal-container-wide flex flex-col"
      >
        {/* Header */}
        <div className="modal-header shrink-0 gap-3">
          <div className="layout-flex-start gap-2.5 min-w-0">
            <CalendarCheck className="w-5 h-5 text-primary shrink-0" />
            <div className="min-w-0">
              <h2 className="text-card-title font-bold truncate">
                Staff Attendance — {staff.name}
              </h2>
              <p className="text-caption text-text-muted font-mono">
                {staff.staff_id}
              </p>
            </div>
          </div>
          <button
            id="close-staff-attendance-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="btn-base btn-ghost btn-icon-sm shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body flex-1 space-y-5 p-4 sm:p-6">
          {errorMessage && (
            <div
              id="staff-attendance-error"
              className="p-3 rounded-lg bg-danger-bg border border-danger-border text-danger-text layout-flex-between gap-3 flex-wrap"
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
              id="staff-attendance-success"
              className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
              <span className="text-small font-medium">{successMessage}</span>
            </div>
          )}

          {/* Add Attendance Form (Top) */}
          <form
            id="add-staff-attendance-form"
            onSubmit={handleSubmit}
            className="card-base p-4 bg-surface-subtle space-y-4"
          >
            <h3 className="text-label font-semibold text-text-primary">
              Add Attendance
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3 form-group">
                <label htmlFor="attendance-date-input" className="form-label">
                  Date <span className="text-danger">*</span>
                </label>
                <input
                  id="attendance-date-input"
                  type="date"
                  required
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="input-base w-full"
                />
              </div>

              <div className="lg:col-span-3 form-group">
                <label htmlFor="attendance-status-select" className="form-label">
                  Status <span className="text-danger">*</span>
                </label>
                <select
                  id="attendance-status-select"
                  required
                  value={attendanceStatus}
                  onChange={(e) =>
                    setAttendanceStatus(e.target.value as AttendanceStatus)
                  }
                  className="select-base w-full"
                >
                  <option value="present">Present</option>
                  <option value="halfday">Halfday</option>
                  <option value="absent">Absent</option>
                </select>
              </div>

              <div className="lg:col-span-4 form-group">
                <label htmlFor="attendance-notes-input" className="form-label">
                  Notes
                </label>
                <input
                  id="attendance-notes-input"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="input-base w-full"
                />
              </div>

              <div className="lg:col-span-2">
                <button
                  id="save-staff-attendance-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-base btn-primary btn-md w-full layout-flex-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Filters (Default: This Month from 1st date) */}
          <div id="staff-attendance-filters" className="card-base p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div className="form-group">
                <label htmlFor="attendance-filter-from" className="form-label">
                  From Date
                </label>
                <input
                  id="attendance-filter-from"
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
                <label htmlFor="attendance-filter-to" className="form-label">
                  To Date
                </label>
                <input
                  id="attendance-filter-to"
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

              <div className="sm:col-span-2 flex justify-start sm:justify-end">
                <button
                  id="refresh-staff-attendance-btn"
                  type="button"
                  onClick={loadAttendances}
                  disabled={isLoading}
                  className="btn-base btn-secondary btn-md layout-flex-start gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>
          </div>

          {/* Attendances Table */}
          <div id="staff-attendance-table-card" className="card-base">
            <div className="table-container border-0 shadow-none">
              <table id="staff-attendance-table" className="table-base">
                <thead className="table-header">
                  <tr>
                    <th className="table-th">Date</th>
                    <th className="table-th text-center">Status</th>
                    <th className="table-th">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={3} className="table-td text-center py-10">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                          <span className="text-small text-text-muted">
                            Loading attendances...
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : attendances.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="table-td text-center py-10">
                        <p className="text-small text-text-muted">
                          No attendance records found for the selected date range.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    attendances.map((record) => (
                      <tr
                        key={record.id}
                        id={`attendance-row-${record.id}`}
                        className="table-row hover:bg-surface-hover transition-colors"
                      >
                        <td className="table-td font-medium text-text-primary whitespace-nowrap">
                          {record.date}
                        </td>
                        <td className="table-td text-center">
                          <span
                            className={`badge-base capitalize ${getStatusBadgeClass(
                              record.attendance_status
                            )}`}
                          >
                            {record.attendance_status}
                          </span>
                        </td>
                        <td className="table-td text-small text-text-secondary break-words">
                          {record.notes?.trim() || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {!isLoading && attendances.length > 0 && (
              <div className="table-pagination layout-flex-between flex-wrap gap-2">
                <span className="text-caption text-text-muted">
                  Showing <strong>{attendances.length}</strong> record
                  {attendances.length === 1 ? '' : 's'}
                </span>
                <span className="text-caption text-text-muted">
                  {fromDate} to {toDate}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer shrink-0">
          <button
            id="done-staff-attendance-btn"
            type="button"
            onClick={onClose}
            className="btn-base btn-secondary btn-md"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
