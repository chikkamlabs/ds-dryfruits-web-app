'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Pencil,
  Check,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Ruler,
} from 'lucide-react';
import { createUnit, getUnits, updateUnit } from '@/lib/productsStore';
import type { Unit } from '@/lib/types';

interface UnitsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UnitsModal({ isOpen, onClose }: UnitsModalProps) {
  const [units, setUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newUnitName, setNewUnitName] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editingUnitName, setEditingUnitName] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const loadUnits = async () => {
      const res = await getUnits();
      if (!isMounted) return;

      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.data) {
        setErrorMessage(null);
        setUnits(res.data);
      }
      setIsLoading(false);
    };

    loadUnits();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAdding && !isSavingEdit) {
        if (editingUnitId) {
          setEditingUnitId(null);
          setEditingUnitName('');
          return;
        }
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isAdding, isSavingEdit, editingUnitId, onClose]);

  if (!isOpen) return null;

  const refreshUnits = async () => {
    const res = await getUnits();
    if (res.data) {
      setUnits(res.data);
    } else if (res.error) {
      setErrorMessage(res.error);
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmed = newUnitName.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a unit name.');
      return;
    }

    setIsAdding(true);
    try {
      const res = await createUnit(trimmed);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setNewUnitName('');
        setSuccessMessage(`Unit "${trimmed}" added successfully.`);
        await refreshUnits();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add unit.';
      setErrorMessage(message);
    } finally {
      setIsAdding(false);
    }
  };

  const startEditing = (unit: Unit) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingUnitId(unit.id);
    setEditingUnitName(unit.name);
  };

  const cancelEditing = () => {
    setEditingUnitId(null);
    setEditingUnitName('');
  };

  const handleSaveEdit = async (unitId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmed = editingUnitName.trim();
    if (!trimmed) {
      setErrorMessage('Unit name cannot be empty.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await updateUnit(unitId, trimmed);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setEditingUnitId(null);
        setEditingUnitName('');
        setSuccessMessage('Unit updated successfully.');
        await refreshUnits();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update unit.';
      setErrorMessage(message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div id="units-modal" className="modal-backdrop z-50">
      <div
        id="units-dialog"
        className="modal-container max-w-xl w-full max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="modal-header layout-flex-between shrink-0">
          <div className="layout-flex-start gap-2.5">
            <Ruler className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-card-title font-bold">Manage Units</h2>
              <p className="text-caption text-text-muted">
                Add new measurement units or edit existing ones
              </p>
            </div>
          </div>
          <button
            id="close-units-modal-btn"
            type="button"
            onClick={onClose}
            className="btn-base btn-ghost btn-icon-sm"
            aria-label="Close units modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {errorMessage && (
            <div
              id="units-error-banner"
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
              id="units-success-banner"
              className="p-3 rounded-lg bg-success-bg border border-success-border text-success-text layout-flex-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
              <span className="text-small font-medium">{successMessage}</span>
            </div>
          )}

          {/* Add Unit Form */}
          <form onSubmit={handleAddUnit} className="space-y-2">
            <label htmlFor="add-unit-name-input" className="form-label">
              Add Unit
            </label>
            <div className="flex gap-2">
              <input
                id="add-unit-name-input"
                type="text"
                required
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="e.g. Kg, Gram, Pack, Piece"
                className="input-base flex-1"
              />
              <button
                id="add-unit-submit-btn"
                type="submit"
                disabled={isAdding}
                className="btn-base btn-primary layout-flex-start gap-1.5 shrink-0"
              >
                {isAdding ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Add Unit</span>
              </button>
            </div>
          </form>

          {/* Available Units List */}
          <div className="space-y-2">
            <h3 className="text-label font-semibold text-text-secondary">
              Available Units ({units.length})
            </h3>

            {isLoading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                <span className="text-small text-text-muted">Loading units...</span>
              </div>
            ) : units.length === 0 ? (
              <div className="card-base p-6 text-center bg-surface-subtle">
                <p className="text-small text-text-muted">
                  No units found. Add your first unit above.
                </p>
              </div>
            ) : (
              <div className="card-base overflow-hidden">
                <table id="units-list-table" className="table-base">
                  <thead className="table-header">
                    <tr>
                      <th className="table-th">Unit Name</th>
                      <th className="table-th text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((unit) => {
                      const isEditing = editingUnitId === unit.id;

                      return (
                        <tr key={unit.id} id={`unit-row-${unit.id}`} className="table-row">
                          <td className="table-td">
                            {isEditing ? (
                              <input
                                id={`edit-unit-input-${unit.id}`}
                                type="text"
                                autoFocus
                                value={editingUnitName}
                                onChange={(e) => setEditingUnitName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveEdit(unit.id);
                                  }
                                }}
                                className="input-base w-full"
                              />
                            ) : (
                              <span className="font-medium text-text-primary">
                                {unit.name}
                              </span>
                            )}
                          </td>
                          <td className="table-td text-right">
                            {isEditing ? (
                              <div className="layout-flex-start justify-end gap-2">
                                <button
                                  id={`save-unit-btn-${unit.id}`}
                                  type="button"
                                  disabled={isSavingEdit}
                                  onClick={() => handleSaveEdit(unit.id)}
                                  className="btn-base btn-primary btn-sm layout-flex-start gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSavingEdit}
                                  onClick={cancelEditing}
                                  className="btn-base btn-secondary btn-sm"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                id={`edit-unit-btn-${unit.id}`}
                                type="button"
                                onClick={() => startEditing(unit)}
                                className="btn-base btn-outline btn-sm layout-flex-start gap-1 inline-flex"
                              >
                                <Pencil className="w-3.5 h-3.5 text-primary" />
                                <span>Edit</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer layout-flex-between shrink-0">
          <span className="text-caption text-text-muted">
            Units are stored in the Supabase units table
          </span>
          <button
            id="done-units-modal-btn"
            type="button"
            onClick={onClose}
            className="btn-base btn-secondary"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
