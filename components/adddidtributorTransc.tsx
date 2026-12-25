'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { createDistributorTransaction } from '@/lib/distributorFinancials';
import type { TransactionCalculation } from '@/lib/types';

interface AddDistributorTranscProps {
  distributorId: string;
  currentBalance: number;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function getTodayLocalDate(): string {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function AddDistributorTransc({
  distributorId,
  currentBalance,
  isOpen,
  onClose,
  onSuccess,
}: AddDistributorTranscProps) {
  const [amount, setAmount] = useState('');
  const [transType, setTransType] = useState<TransactionCalculation>('sum');
  const [date, setDate] = useState(() => getTodayLocalDate());
  const [notes, setNotes] = useState('');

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

  const parsedAmount = parseFloat(amount);
  const hasValidAmount = !isNaN(parsedAmount) && parsedAmount >= 0;
  const previewBalance = hasValidAmount
    ? transType === 'sum'
      ? currentBalance + parsedAmount
      : currentBalance - parsedAmount
    : currentBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!hasValidAmount) {
      setErrorMessage('Please enter a valid amount (0 or greater).');
      return;
    }

    if (!date) {
      setErrorMessage('Please select a date.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createDistributorTransaction({
        distributor_id: distributorId,
        amount: parsedAmount,
        trans_function: transType,
        date,
        notes: notes.trim() || null,
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage('Transaction saved successfully.');
        onSuccess();
        setTimeout(() => {
          onClose();
        }, 400);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to save transaction.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-distributor-transc-modal" className="modal-backdrop z-50">
      <div
        id="add-distributor-transc-dialog"
        className="modal-container max-w-md w-full max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <Wallet className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">Add Transaction</h2>
              <p className="text-caption text-text-muted">
                Current Balance: ₹{currentBalance.toFixed(2)}
              </p>
            </div>
          </div>
          <button
            id="close-add-dist-transc-btn"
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
                id="add-dist-transc-error-banner"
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
                id="add-dist-transc-success-banner"
                className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="text-small font-medium">{successMessage}</span>
              </div>
            )}

            {/* Amount */}
            <div className="form-group">
              <label htmlFor="dist-transc-amount-input" className="form-label">
                Amount (₹) <span className="text-danger">*</span>
              </label>
              <input
                id="dist-transc-amount-input"
                type="number"
                step="0.01"
                min="0"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="input-base w-full"
              />
            </div>

            {/* Type (sum / subtract) */}
            <div className="form-group">
              <label htmlFor="dist-transc-type-select" className="form-label">
                Type <span className="text-danger">*</span>
              </label>
              <select
                id="dist-transc-type-select"
                required
                value={transType}
                onChange={(e) =>
                  setTransType(e.target.value as TransactionCalculation)
                }
                className="select-base w-full"
              >
                <option value="sum">Sum (+)</option>
                <option value="subtract">Subtract (-)</option>
              </select>
              {hasValidAmount && (
                <span className="form-hint">
                  Updated Balance: ₹{previewBalance.toFixed(2)}
                </span>
              )}
            </div>

            {/* Date */}
            <div className="form-group">
              <label htmlFor="dist-transc-date-input" className="form-label">
                Date <span className="text-danger">*</span>
              </label>
              <input
                id="dist-transc-date-input"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-base w-full"
              />
            </div>

            {/* Notes */}
            <div className="form-group">
              <label htmlFor="dist-transc-notes-input" className="form-label">
                Notes
              </label>
              <textarea
                id="dist-transc-notes-input"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter notes (optional)"
                className="textarea-base w-full"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="modal-footer layout-flex-between shrink-0">
            <button
              id="cancel-add-dist-transc-btn"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="btn-base btn-secondary"
            >
              Cancel
            </button>
            <button
              id="save-dist-transc-btn"
              type="submit"
              disabled={isSubmitting}
              className="btn-base btn-primary layout-flex-start gap-2"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
