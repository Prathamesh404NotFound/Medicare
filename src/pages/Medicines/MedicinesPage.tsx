import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Edit,
  Eye,
  LayoutGrid,
  List,
  Pill,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { MedicineVisual } from '../../components/common/MedicineVisual';
import { MedicineStatusIndicator } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { formatDateInTimeZone, getExpiryStatus, getRefillStatus } from '../../utils/scheduling';
import type { Medicine, MedicineStatus, MedicineType } from '../../types';

export function MedicinesPage() {
  const { medicines, deleteMedicine } = useMediCare();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MedicineType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MedicineStatus>('all');
  const [sortBy, setSortBy] = useState<'name' | 'startDate'>('name');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);

  const todayStr = formatDateInTimeZone(new Date());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines
      .filter((m) => {
        if (
          q &&
          !m.medicineName.toLowerCase().includes(q) &&
          !(m.category || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        if (typeFilter !== 'all' && m.medicineType !== typeFilter) return false;
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) =>
        sortBy === 'name'
          ? a.medicineName.localeCompare(b.medicineName)
          : b.startDate.localeCompare(a.startDate),
      );
  }, [medicines, search, typeFilter, statusFilter, sortBy]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Medicines
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Manage medications, dosages, reminder times, expiry dates, and refill thresholds.
            </p>
          </div>
          <Link
            to="/medicines/new"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Medicine</span>
          </Link>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738294]" />
              <label htmlFor="med-search" className="sr-only">
                Search medicines
              </label>
              <input
                id="med-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by medicine or category..."
                className="min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] pl-9 pr-3 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="med-type-filter" className="sr-only">
                Filter by medicine type
              </label>
              <select
                id="med-type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | MedicineType)}
                className="min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="all">All Types</option>
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injection</option>
                <option value="drops">Drops</option>
                <option value="inhaler">Inhaler</option>
                <option value="cream">Cream</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="med-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="med-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | MedicineStatus)}
                className="min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="med-sort" className="sr-only">
                Sort medicines
              </label>
              <select
                id="med-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'startDate')}
                className="min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="name">Sort: Name</option>
                <option value="startDate">Sort: Start Date</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-1 md:col-span-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={`rounded-lg p-2 ${
                  viewMode === 'grid'
                    ? 'bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400'
                    : 'text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={`rounded-lg p-2 ${
                  viewMode === 'list'
                    ? 'bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400'
                    : 'text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Medicines Grid / List */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No medicines found"
            description={
              medicines.length === 0
                ? 'Start by adding your first medicine and setting up reminder times.'
                : 'Try adjusting your search or filter criteria.'
            }
            actionLabel="Add Medicine"
            onAction={() => navigate('/medicines/new')}
          />
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((med) => {
              const expiry = getExpiryStatus(med.expiryDate, todayStr);
              const refill = getRefillStatus(med.remainingQuantity, med.refillThreshold);

              return (
                <div
                  key={med.medicineId}
                  className="flex flex-col justify-between rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <MedicineVisual
                        imageUrl={med.imageUrl}
                        medicineType={med.medicineType}
                        medicineName={med.medicineName}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/medicines/${med.medicineId}`}
                            className="truncate font-display text-base font-semibold text-[#172B3A] hover:text-[#0D7377] dark:text-slate-100"
                          >
                            {med.medicineName}
                          </Link>
                          <MedicineStatusIndicator status={med.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-[#738294] dark:text-slate-400">
                          {med.category} · <span className="capitalize">{med.medicineType}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-[#4A5D70] dark:text-slate-300">
                      <p>
                        Dosage:{' '}
                        <strong className="text-[#172B3A] dark:text-slate-100">
                          {med.dosage} {med.dosageUnit}
                        </strong>{' '}
                        · {(med.foodTiming || 'as_directed').replace(/_/g, ' ')}
                      </p>
                      <p>
                        Times:{' '}
                        <span className="font-mono font-medium tabular-nums">
                          {(med.reminderTimes || []).join(', ') || '—'}
                        </span>
                      </p>
                      {(refill === 'low' || refill === 'empty' || expiry === 'expiring_soon' || expiry === 'expired') && (
                        <p className="text-amber-700 font-medium dark:text-amber-400">
                          {refill === 'low' || refill === 'empty'
                            ? `Low stock (${med.remainingQuantity ?? 0} left)`
                            : ''}
                          {(refill === 'low' || refill === 'empty') &&
                          (expiry === 'expiring_soon' || expiry === 'expired')
                            ? ' · '
                            : ''}
                          {expiry === 'expired'
                            ? 'Expired'
                            : expiry === 'expiring_soon'
                              ? `Expiring ${med.expiryDate}`
                              : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E8EDF2] pt-3.5 dark:border-slate-800">
                    <Link
                      to={`/medicines/${med.medicineId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Details</span>
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/medicines/${med.medicineId}/edit`}
                        aria-label={`Edit ${med.medicineName}`}
                        className="rounded-lg border border-[#E8EDF2] p-2 text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(med)}
                        aria-label={`Delete ${med.medicineName}`}
                        className="rounded-lg border border-[#E8EDF2] p-2 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E8EDF2] bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E8EDF2] bg-[#F7F9FC] text-xs font-semibold text-[#738294] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Dosage</th>
                  <th className="px-4 py-3">Reminder Times</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                {filtered.map((med) => (
                  <tr key={med.medicineId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <Link
                        to={`/medicines/${med.medicineId}`}
                        className="font-semibold text-[#172B3A] hover:text-[#0D7377] dark:text-slate-100"
                      >
                        {med.medicineName}
                      </Link>
                      <p className="text-xs text-[#738294]">{med.category} · {med.medicineType}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A5D70] dark:text-slate-300">
                      {med.dosage} {med.dosageUnit}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#4A5D70] dark:text-slate-300">
                      {(med.reminderTimes || []).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <MedicineStatusIndicator status={med.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/medicines/${med.medicineId}/edit`}
                          className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(med)}
                          className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.medicineName}?`}
        description="This removes the medicine and its upcoming scheduled doses. Previously logged historical doses remain preserved in your history."
        confirmLabel="Delete Medicine"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMedicine(deleteTarget.medicineId);
          setDeleteTarget(null);
        }}
      />
    </AppLayout>
  );
}
