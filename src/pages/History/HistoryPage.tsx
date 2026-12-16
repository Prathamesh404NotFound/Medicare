import { useMemo, useState } from 'react';
import { Download, History as HistoryIcon } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { useAuth } from '../../context/AuthContext';
import {
  addDaysToDateString,
  calculateAdherenceStats,
  formatDateInTimeZone,
} from '../../utils/scheduling';
import { DoseStatusIndicator } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { exportDosesToCsv } from '../../utils/export';
import type { DoseStatus } from '../../types';

export function HistoryPage() {
  const { user } = useAuth();
  const { doses, medicines } = useMediCare();

  const todayStr = formatDateInTimeZone(new Date(), user?.timeZone);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('weekly');
  const [medicineFilter, setMedicineFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');
  const [startDate, setStartDate] = useState(addDaysToDateString(todayStr, -6));
  const [endDate, setEndDate] = useState(todayStr);
  const [pageSize, setPageSize] = useState(20);

  const effectiveRange = useMemo(() => {
    if (period === 'daily') return { start: todayStr, end: todayStr };
    if (period === 'weekly') return { start: addDaysToDateString(todayStr, -6), end: todayStr };
    if (period === 'monthly') return { start: addDaysToDateString(todayStr, -29), end: todayStr };
    return { start: startDate, end: endDate };
  }, [period, todayStr, startDate, endDate]);

  const filteredDoses = useMemo(() => {
    return doses
      .filter((d) => {
        if (d.scheduledDate < effectiveRange.start || d.scheduledDate > effectiveRange.end) {
          return false;
        }
        if (medicineFilter !== 'all' && d.medicineId !== medicineFilter) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  }, [doses, effectiveRange, medicineFilter, statusFilter]);

  const stats = useMemo(() => {
    const days = period === 'daily' ? 1 : period === 'monthly' ? 30 : 7;
    return calculateAdherenceStats(doses, medicines, new Date().toISOString(), days, user?.timeZone);
  }, [doses, medicines, period, user?.timeZone]);

  const visibleDoses = filteredDoses.slice(0, pageSize);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Medicine History
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Complete timeline of taken, missed, snoozed, and scheduled doses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportDosesToCsv(filteredDoses)}
            disabled={filteredDoses.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E8EDF2] bg-white px-4 py-2 text-sm font-semibold text-[#172B3A] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Adherence Rate ({period})</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0D7377] tabular-nums dark:text-teal-400">
              {stats.adherencePercentage}%
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Total Taken</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {stats.takenCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Total Missed</p>
            <p className="mt-1 font-mono text-2xl font-bold text-red-600 tabular-nums dark:text-red-400">
              {stats.missedCount}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            {(['daily', 'weekly', 'monthly', 'custom'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  period === p
                    ? 'bg-[#0D7377] text-white'
                    : 'bg-[#F7F9FC] text-[#4A5D70] hover:text-[#172B3A] dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="hist-med" className="block text-xs font-medium text-[#738294]">
                Medicine
              </label>
              <select
                id="hist-med"
                value={medicineFilter}
                onChange={(e) => setMedicineFilter(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="all">All Medicines</option>
                {medicines.map((m) => (
                  <option key={m.medicineId} value={m.medicineId}>
                    {m.medicineName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hist-status" className="block text-xs font-medium text-[#738294]">
                Status
              </label>
              <select
                id="hist-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | DoseStatus)}
                className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="all">All Statuses</option>
                <option value="taken">Taken</option>
                <option value="missed">Missed</option>
                <option value="due">Due</option>
                <option value="upcoming">Upcoming</option>
                <option value="snoozed">Snoozed</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>

            {period === 'custom' && (
              <>
                <div>
                  <label htmlFor="hist-start" className="block text-xs font-medium text-[#738294]">
                    From Date
                  </label>
                  <input
                    id="hist-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="hist-end" className="block text-xs font-medium text-[#738294]">
                    To Date
                  </label>
                  <input
                    id="hist-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* History Timeline Table */}
        {visibleDoses.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title="No history records match these filters"
            description="Adjust the date range, medicine, or status filter to view dose logs."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E8EDF2] bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E8EDF2] bg-[#F7F9FC] text-xs font-semibold text-[#738294] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Actual Action Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                {visibleDoses.map((d) => (
                  <tr key={d.doseRecordId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172B3A] dark:text-slate-100">
                        {d.medicineName}
                      </p>
                      <p className="text-xs text-[#738294]">{d.dosageSummary}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#4A5D70] dark:text-slate-300">
                      {d.scheduledDate} · {d.scheduledTime}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#738294]">
                      {d.takenAt
                        ? new Date(d.takenAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <DoseStatusIndicator status={d.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[#738294] max-w-xs truncate">
                      {d.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredDoses.length > visibleDoses.length && (
              <div className="border-t border-[#E8EDF2] p-3 text-center dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPageSize((s) => s + 20)}
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  Load more ({filteredDoses.length - visibleDoses.length} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
