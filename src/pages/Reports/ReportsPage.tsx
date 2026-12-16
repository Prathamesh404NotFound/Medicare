import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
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
import { calculateAdherenceStats } from '../../utils/scheduling';
import { exportDosesToCsv } from '../../utils/export';
import { SmartThinkingAssistant } from '../../components/insights/SmartThinkingAssistant';

export function ReportsPage() {
  const { user } = useAuth();
  const { doses, medicines } = useMediCare();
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

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Smart Reports & Analytics
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Weekly and monthly medication adherence calculated from your logged doses.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[#E8EDF2] bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setReportView('weekly')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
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
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  reportView === 'monthly'
                    ? 'bg-[#0D7377] text-white'
                    : 'text-[#4A5D70] dark:text-slate-300'
                }`}
              >
                Monthly (30d)
              </button>
            </div>
            <button
              type="button"
              onClick={() => exportDosesToCsv(doses, `medicare-${reportView}-report.csv`)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0D7377] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Download / Print PDF</span>
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Adherence Percentage</p>
            <p className="mt-2 font-mono text-3xl font-bold text-[#0D7377] tabular-nums dark:text-teal-400">
              {stats.adherencePercentage}%
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Eligible Scheduled Doses</p>
            <p className="mt-2 font-mono text-3xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
              {stats.totalEligible}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Taken vs Missed</p>
            <p className="mt-2 font-mono text-3xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
              {stats.takenCount} / {stats.missedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-[#738294]">Best Adherence Day</p>
            <p className="mt-2 font-mono text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {stats.bestDay ? `${stats.bestDay.date} (${stats.bestDay.adherenceRate}%)` : '—'}
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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

          <div className="lg:col-span-6 rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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
          <div className="lg:col-span-5 rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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

          <div className="lg:col-span-7 rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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
                    className={`rounded-xl p-2 text-center ${bg}`}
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
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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
      </div>
    </AppLayout>
  );
}
