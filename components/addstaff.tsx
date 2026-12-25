'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  UserPlus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { createStaff, generateStaffId } from '@/lib/staffsStore';

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddStaffModal({
  isOpen,
  onClose,
  onSuccess,
}: AddStaffModalProps) {
  const [staffId, setStaffId] = useState(() => generateStaffId());
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [passCode, setPassCode] = useState('');
  const [baseSalary, setBaseSalary] = useState('0');
  const [address, setAddress] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

    if (!name.trim()) {
      setErrorMessage('Please enter staff name.');
      return;
    }

    if (!staffId.trim()) {
      setErrorMessage('Please enter staff ID.');
      return;
    }

    const salaryNum = parseFloat(baseSalary);
    if (isNaN(salaryNum) || salaryNum < 0) {
      setErrorMessage('Please enter a valid base salary (0 or greater).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createStaff({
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
        setSuccessMessage(`Staff "${name.trim()}" created successfully.`);
        onSuccess();
        setTimeout(() => {
          onClose();
        }, 400);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create staff.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-staff-modal" className="modal-backdrop z-50">
      <div
        id="add-staff-dialog"
        className="modal-container max-w-lg w-full max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <UserPlus className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">Add Staff</h2>
              <p className="text-caption text-text-muted">
                Create a new staff profile in the directory
              </p>
            </div>
          </div>
          <button
            id="close-add-staff-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="btn-base btn-ghost btn-icon-sm"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="modal-body p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div
                id="add-staff-error-banner"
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
                id="add-staff-success-banner"
                className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {/* Staff ID */}
            <div className="form-group">
              <label htmlFor="add-staff-id-input" className="form-label">
                Staff ID <span className="text-danger">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="add-staff-id-input"
                  type="text"
                  required
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="input-base font-mono flex-1"
                />
                <button
                  id="regenerate-staff-id-btn"
                  type="button"
                  onClick={() => setStaffId(generateStaffId())}
                  className="btn-base btn-secondary px-3 layout-flex-center shrink-0"
                  title="Generate new random staff ID"
                  aria-label="Generate new random staff ID"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <span className="form-hint">Auto-generated format: staff_XXX</span>
            </div>

            {/* Name */}
            <div className="form-group">
              <label htmlFor="add-staff-name-input" className="form-label">
                Name <span className="text-danger">*</span>
              </label>
              <input
                id="add-staff-name-input"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter staff full name"
                className="input-base w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Mobile */}
              <div className="form-group">
                <label htmlFor="add-staff-mobile-input" className="form-label">
                  Mobile
                </label>
                <input
                  id="add-staff-mobile-input"
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Enter mobile number"
                  className="input-base w-full"
                />
              </div>

              {/* Pass Code */}
              <div className="form-group">
                <label htmlFor="add-staff-passcode-input" className="form-label">
                  Pass Code
                </label>
                <input
                  id="add-staff-passcode-input"
                  type="text"
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value)}
                  placeholder="Enter pass code"
                  className="input-base font-mono w-full"
                />
              </div>
            </div>

            {/* Base Salary */}
            <div className="form-group">
              <label htmlFor="add-staff-salary-input" className="form-label">
                Base Salary (₹)
              </label>
              <input
                id="add-staff-salary-input"
                type="number"
                step="0.01"
                min="0"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                placeholder="0.00"
                className="input-base w-full"
              />
            </div>

            {/* Address */}
            <div className="form-group">
              <label htmlFor="add-staff-address-input" className="form-label">
                Address
              </label>
              <textarea
                id="add-staff-address-input"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter staff address"
                className="textarea-base w-full"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="modal-footer layout-flex-between shrink-0">
            <button
              id="cancel-add-staff-btn"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="btn-base btn-secondary"
            >
              Cancel
            </button>
            <button
              id="create-staff-submit-btn"
              type="submit"
              disabled={isSubmitting}
              className="btn-base btn-primary layout-flex-start gap-2"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Create</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
