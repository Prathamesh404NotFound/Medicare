import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, History as HistoryIcon, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { useAuth } from '../../context/AuthContext';
import {
  addDaysToDateString,
  calculateAdherenceStats,
  formatDateInTimeZone,
} from '../../utils/scheduling';
import { exportDosesToCsv } from '../../utils/export';
import { DoseStatusIndicator } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { SmartThinkingAssistant } from '../../components/insights/SmartThinkingAssistant';
import type { DoseStatus } from '../../types';

export function ReportsPage() {
  const { user } = useAuth();
  const { doses, medicines } = useMediCare();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'history' ? 'history' : 'analytics';
  const [activeTab, setActiveTab] = useState<'analytics' | 'history'>(initialTab);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'history') setActiveTab('history');
    else if (paramTab === 'analytics') setActiveTab('analytics');
  }, [searchParams]);

  const switchTab = (tab: 'analytics' | 'history') => {
    setActiveTab(tab);
    setSearchParams(tab === 'history' ? { tab: 'history' } : {});
  };

  // Analytics state
  const [reportView, setReportView] = useState<'weekly' | 'monthly'>('weekly');
  const daysWindow = reportView === 'weekly' ? 7 : 30;
  const stats = useMemo(
    () =>
      calculateAdherenceStats(
        doses,
        medicines,
        new Date().toISOString(),
        daysWindow,
        user?.timeZone,
      ),
    [doses, medicines, daysWindow, user?.timeZone],
  );

  const pieData = [
    { name: 'Taken', value: stats.takenCount, color: '#0D7377' },
    { name: 'Missed', value: stats.missedCount, color: '#DC2626' },
    { name: 'Pending / Snoozed', value: stats.pendingCount + stats.snoozedCount, color: '#0EA5E9' },
  ].filter((d) => d.value > 0);

  // Dose History Log state (consolidated from HistoryPage)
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

  const visibleDoses = filteredDoses.slice(0, pageSize);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Reports &amp; Dose Logs
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Adherence analytics, medicine-wise metrics, printable clinic summaries, and searchable dose history.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {activeTab === 'analytics' && (
              <div className="flex rounded-lg border border-[#E8EDF2] bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setReportView('weekly')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    reportView === 'weekly'
                      ? 'bg-[#0D7377] text-white'
                      : 'text-[#4A5D70] dark:text-slate-300'
                  }`}
                >
                  Weekly (7d)
                </button>
                <button
                  type="button"
                  onClick={() => setReportView('monthly')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    reportView === 'monthly'
                      ? 'bg-[#0D7377] text-white'
                      : 'text-[#4A5D70] dark:text-slate-300'
                  }`}
                >
                  Monthly (30d)
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                exportDosesToCsv(
                  activeTab === 'history' ? filteredDoses : doses,
                  `medicare-${activeTab === 'history' ? 'dose-history' : reportView}-report.csv`,
                )
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* SaaS View Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Reports and logs views"
          className="no-print inline-flex rounded-lg border border-[#E8EDF2] bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analytics'}
            onClick={() => switchTab('analytics')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'bg-[#0D7377] text-white'
                : 'text-[#4A5D70] hover:text-[#172B3A] dark:text-slate-300'
            }`}
          >
            Adherence Analytics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => switchTab('history')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-[#0D7377] text-white'
                : 'text-[#4A5D70] hover:text-[#172B3A] dark:text-slate-300'
            }`}
          >
            Dose History Log ({doses.length})
          </button>
        </div>

        {activeTab === 'analytics' ? (
          <>
            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 divide-y divide-[#E8EDF2] overflow-hidden rounded-xl border border-[#E8EDF2] bg-white sm:grid-cols-4 sm:divide-y-0 sm:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              <div className="p-5">
                <p className="text-xs font-medium text-[#738294]">Adherence Rate</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#0D7377] tabular-nums dark:text-teal-400">
                  {stats.adherencePercentage}%
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-[#738294]">Eligible Doses</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                  {stats.totalEligible}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-[#738294]">Taken / Missed</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                  {stats.takenCount} / {stats.missedCount}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-[#738294]">Best Day</p>
                <p className="mt-1.5 font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {stats.bestDay ? `${stats.bestDay.date} (${stats.bestDay.adherenceRate}%)` : '—'}
                </p>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Adherence Trend (%)
                </h2>
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.dailySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF2" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#738294' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#738294' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="adherenceRate"
                        name="Adherence %"
                        stroke="#0D7377"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Taken vs Missed Doses
                </h2>
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.dailySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF2" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#738294' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#738294' }} />
                      <Tooltip />
                      <Bar dataKey="taken" name="Taken" fill="#0D7377" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="missed" name="Missed" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Distribution Donut & Calendar Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Dose Distribution
                </h2>
                {pieData.length === 0 ? (
                  <p className="mt-6 text-center text-xs text-[#738294]">No dose records in this range.</p>
                ) : (
                  <div className="mt-4 h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Calendar Adherence View
                </h2>
                <div className="mt-4 grid grid-cols-7 gap-2">
                  {stats.dailySeries.map((day) => {
                    const hasData = day.taken + day.missed > 0;
                    const bg = !hasData
                      ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      : day.adherenceRate >= 90
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : day.adherenceRate >= 60
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300';
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.adherenceRate}% (${day.taken} taken, ${day.missed} missed)`}
                        className={`rounded-lg p-2 text-center ${bg}`}
                      >
                        <p className="font-mono text-[10px] font-medium">{day.label}</p>
                        <p className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                          {hasData ? `${day.adherenceRate}%` : '—'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Medicine-wise Breakdown */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Medicine-Wise Statistics
              </h2>
              {stats.medicineBreakdown.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294]">No eligible medicine doses recorded in this window.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E8EDF2] text-xs font-semibold text-[#738294] dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 pr-4">Medicine</th>
                        <th className="py-2.5 px-4 text-right">Eligible</th>
                        <th className="py-2.5 px-4 text-right">Taken</th>
                        <th className="py-2.5 px-4 text-right">Missed</th>
                        <th className="py-2.5 pl-4 text-right">Adherence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                      {stats.medicineBreakdown.map((item) => (
                        <tr key={item.medicineId}>
                          <td className="py-3 pr-4 font-semibold">{item.medicineName}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{item.eligible}</td>
                          <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                            {item.taken}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-red-600 tabular-nums dark:text-red-400">
                            {item.missed}
                          </td>
                          <td className="py-3 pl-4 text-right font-mono font-bold text-[#0D7377] tabular-nums dark:text-teal-400">
                            {item.adherenceRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Smart Thinking Analyzer (Gemini 4 Carbon) */}
            <div className="no-print">
              <SmartThinkingAssistant />
            </div>
          </>
        ) : (
          /* DOSE HISTORY LOG TAB */
          <div className="space-y-5">
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['daily', 'weekly', 'monthly', 'custom'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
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
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {visibleDoses.length === 0 ? (
              <EmptyState
                icon={HistoryIcon}
                title="No history records match these filters"
                description="Adjust the date range, medicine, or status filter to view dose logs."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E8EDF2] bg-white dark:border-slate-800 dark:bg-slate-900">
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
        )}
      </div>
    </AppLayout>
  );
}
