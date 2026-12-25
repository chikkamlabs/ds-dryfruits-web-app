'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  UserCog,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { updateStaff } from '@/lib/staffsStore';
import type { Staff } from '@/lib/types';

interface OpenStaffModalProps {
  staff: Staff;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function OpenStaffModal({
  staff,
  isOpen,
  onClose,
  onSuccess,
}: OpenStaffModalProps) {
  const [staffId, setStaffId] = useState(staff.staff_id || '');
  const [name, setName] = useState(staff.name || '');
  const [mobile, setMobile] = useState(staff.mobile || '');
  const [passCode, setPassCode] = useState(staff.pass_code || '');
  const [baseSalary, setBaseSalary] = useState(String(staff.base_salary ?? 0));
  const [address, setAddress] = useState(staff.address || '');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!name.trim()) {
      setErrorMessage('Staff name is required.');
      return;
    }

    if (!staffId.trim()) {
      setErrorMessage('Staff ID is required.');
      return;
    }

    const salaryNum = parseFloat(baseSalary);
    if (isNaN(salaryNum) || salaryNum < 0) {
      setErrorMessage('Please enter a valid base salary (0 or greater).');
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateStaff(staff.id, {
        staff_id: staffId.trim(),
        name: name.trim(),
        mobile: mobile.trim() || null,
        pass_code: passCode.trim() || null,
        base_salary: salaryNum,
        address: address.trim() || null,
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Staff details updated successfully.');
        onSuccess();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update staff.';
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div id="open-staff-modal" className="modal-backdrop z-50">
      <div
        id="open-staff-dialog"
        className="modal-container max-w-lg w-full max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <UserCog className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">{staff.name}</h2>
              <span className="font-mono text-caption text-text-muted">
                {staff.staff_id}
              </span>
            </div>
          </div>
          <button
            id="close-open-staff-btn"
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="btn-base btn-ghost btn-icon-sm"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
          <div className="modal-body p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div
                id="open-staff-error-banner"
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
                id="open-staff-success-banner"
                className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {/* Staff ID */}
            <div className="form-group">
              <label htmlFor="edit-staff-id-input" className="form-label">
                Staff ID <span className="text-danger">*</span>
              </label>
              <input
                id="edit-staff-id-input"
                type="text"
                required
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="input-base font-mono w-full"
              />
            </div>

            {/* Name */}
            <div className="form-group">
              <label htmlFor="edit-staff-name-input" className="form-label">
                Name <span className="text-danger">*</span>
              </label>
              <input
                id="edit-staff-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-base w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Mobile */}
              <div className="form-group">
                <label htmlFor="edit-staff-mobile-input" className="form-label">
                  Mobile
                </label>
                <input
                  id="edit-staff-mobile-input"
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="input-base w-full"
                />
              </div>

              {/* Pass Code */}
              <div className="form-group">
                <label htmlFor="edit-staff-passcode-input" className="form-label">
                  Pass Code
                </label>
                <input
                  id="edit-staff-passcode-input"
                  type="text"
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value)}
                  className="input-base font-mono w-full"
                />
              </div>
            </div>

            {/* Base Salary */}
            <div className="form-group">
              <label htmlFor="edit-staff-salary-input" className="form-label">
                Base Salary (₹)
              </label>
              <input
                id="edit-staff-salary-input"
                type="number"
                step="0.01"
                min="0"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="input-base w-full"
              />
            </div>

            {/* Address */}
            <div className="form-group">
              <label htmlFor="edit-staff-address-input" className="form-label">
                Address
              </label>
              <textarea
                id="edit-staff-address-input"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="textarea-base w-full"
              />
            </div>

            {/* Metadata */}
            <div className="pt-3 border-t border-subtle grid grid-cols-1 sm:grid-cols-2 gap-2 text-caption text-text-muted">
              <div className="layout-flex-start gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Created: {new Date(staff.created_at).toLocaleDateString()}</span>
              </div>
              <div className="layout-flex-start gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Updated: {new Date(staff.updated_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="modal-footer layout-flex-between shrink-0">
            <button
              id="cancel-open-staff-btn"
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="btn-base btn-secondary"
            >
              Close
            </button>
            <button
              id="save-staff-changes-btn"
              type="submit"
              disabled={isSaving}
              className="btn-base btn-primary layout-flex-start gap-2"
            >
              {isSaving ? (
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
          </div>
        </form>
      </div>
    </div>
  );
}
