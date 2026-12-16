import { useMemo, useState } from 'react';
import { Activity, Download, Edit, Plus, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { MedicalDisclaimer } from '../../components/common/MedicalDisclaimer';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { addDaysToDateString, formatDateInTimeZone } from '../../utils/scheduling';
import { exportHealthRecordsToCsv } from '../../utils/export';
import type { HealthRecord, HealthRecordType, SugarContext } from '../../types';

const METRIC_LABELS: Record<HealthRecordType, string> = {
  blood_pressure: 'Blood Pressure',
  blood_sugar: 'Blood Sugar',
  weight: 'Weight',
};

export function HealthRecordsPage() {
  const { healthRecords, addHealthRecord, updateHealthRecord, deleteHealthRecord } = useMediCare();

  const [activeTab, setActiveTab] = useState<HealthRecordType>('blood_pressure');
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90 | 180 | 365>(30);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HealthRecord | null>(null);

  const todayStr = formatDateInTimeZone(new Date());
  const [val1, setVal1] = useState('');
  const [val2, setVal2] = useState('');
  const [unit, setUnit] = useState('mmHg');
  const [context, setContext] = useState<SugarContext>('fasting');
  const [dateInput, setDateInput] = useState(todayStr);
  const [timeInput, setTimeInput] = useState('08:30');
  const [notes, setNotes] = useState('');

  const openNewForm = (type: HealthRecordType) => {
    setActiveTab(type);
    setEditingId(null);
    setVal1('');
    setVal2('');
    setUnit(type === 'blood_pressure' ? 'mmHg' : type === 'blood_sugar' ? 'mg/dL' : 'kg');
    setDateInput(todayStr);
    setTimeInput('08:30');
    setNotes('');
    setShowForm(true);
  };

  const openEditForm = (rec: HealthRecord) => {
    setActiveTab(rec.recordType);
    setEditingId(rec.recordId);
    setVal1(String(rec.measurementValue));
    setVal2(rec.secondaryValue !== undefined ? String(rec.secondaryValue) : '');
    setUnit(rec.unit);
    setContext(rec.context || 'fasting');
    const dt = new Date(rec.measuredAt);
    const localYear = dt.getFullYear();
    const localMonth = String(dt.getMonth() + 1).padStart(2, '0');
    const localDay = String(dt.getDate()).padStart(2, '0');
    const localHour = String(dt.getHours()).padStart(2, '0');
    const localMin = String(dt.getMinutes()).padStart(2, '0');
    setDateInput(`${localYear}-${localMonth}-${localDay}`);
    setTimeInput(`${localHour}:${localMin}`);
    setNotes(rec.notes || '');
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const num1 = Number(val1);
    const num2 = val2 ? Number(val2) : undefined;
    if (!Number.isFinite(num1) || num1 <= 0) return;
    if (activeTab === 'blood_pressure' && (num2 === undefined || !Number.isFinite(num2) || num2 <= 0)) {
      return;
    }

    const parsedDate = new Date(`${dateInput}T${timeInput || '08:30'}:00`);
    const measuredAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    if (editingId) {
      updateHealthRecord(editingId, {
        measurementValue: num1,
        secondaryValue: activeTab === 'blood_pressure' ? num2 : undefined,
        unit,
        context: activeTab === 'blood_sugar' ? context : undefined,
        measuredAt,
        notes: notes.trim() || undefined,
      });
    } else {
      addHealthRecord({
        recordType: activeTab,
        measurementValue: num1,
        secondaryValue: activeTab === 'blood_pressure' ? num2 : undefined,
        unit,
        context: activeTab === 'blood_sugar' ? context : undefined,
        measuredAt,
        notes: notes.trim() || undefined,
      });
    }
    setShowForm(false);
    setEditingId(null);
  };

  const cutoffIso = `${addDaysToDateString(todayStr, -rangeDays)}T00:00:00.000Z`;

  const tabRecords = useMemo(() => {
    return healthRecords
      .filter((r) => r.recordType === activeTab && r.measuredAt >= cutoffIso)
      .sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
  }, [healthRecords, activeTab, cutoffIso]);

  const chartData = useMemo(() => {
    return tabRecords.map((r) => ({
      date: new Date(r.measuredAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      primary: r.measurementValue,
      secondary: r.secondaryValue,
    }));
  }, [tabRecords]);

  const latestBp = healthRecords
    .filter((r) => r.recordType === 'blood_pressure')
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
  const latestSugar = healthRecords
    .filter((r) => r.recordType === 'blood_sugar')
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
  const latestWeight = healthRecords
    .filter((r) => r.recordType === 'weight')
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Health Monitoring
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              User-recorded blood pressure, blood sugar, and weight measurements over time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportHealthRecordsToCsv(healthRecords)}
              disabled={healthRecords.length === 0}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E8EDF2] bg-white px-4 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => openNewForm(activeTab)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Record</span>
            </button>
          </div>
        </div>

        <MedicalDisclaimer />

        {/* Latest Recorded Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab('blood_pressure')}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === 'blood_pressure'
                ? 'border-[#0D7377] bg-white dark:border-teal-500 dark:bg-slate-900'
                : 'border-[#E8EDF2] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-medium text-[#738294]">Latest Blood Pressure (Recorded)</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
              {latestBp ? `${latestBp.measurementValue}/${latestBp.secondaryValue ?? '—'} mmHg` : 'No data'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('blood_sugar')}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === 'blood_sugar'
                ? 'border-[#0D7377] bg-white dark:border-teal-500 dark:bg-slate-900'
                : 'border-[#E8EDF2] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-medium text-[#738294]">Latest Blood Sugar (Recorded)</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
              {latestSugar ? `${latestSugar.measurementValue} ${latestSugar.unit}` : 'No data'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('weight')}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === 'weight'
                ? 'border-[#0D7377] bg-white dark:border-teal-500 dark:bg-slate-900'
                : 'border-[#E8EDF2] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-medium text-[#738294]">Latest Weight (Recorded)</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
              {latestWeight ? `${latestWeight.measurementValue} ${latestWeight.unit}` : 'No data'}
            </p>
          </button>
        </div>

        {/* Add/Edit Measurement Form */}
        {showForm && (
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              {editingId ? 'Edit Measurement' : 'Record New Measurement'} — {METRIC_LABELS[activeTab]}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="hr-val1" className="block text-xs font-medium text-[#738294]">
                  {activeTab === 'blood_pressure'
                    ? 'Systolic (mmHg) *'
                    : activeTab === 'blood_sugar'
                      ? 'Blood sugar value *'
                      : 'Weight *'}
                </label>
                <input
                  id="hr-val1"
                  type="number"
                  step="0.1"
                  required
                  value={val1}
                  onChange={(e) => setVal1(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {activeTab === 'blood_pressure' && (
                <div>
                  <label htmlFor="hr-val2" className="block text-xs font-medium text-[#738294]">
                    Diastolic (mmHg) *
                  </label>
                  <input
                    id="hr-val2"
                    type="number"
                    required
                    value={val2}
                    onChange={(e) => setVal2(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}

              {activeTab === 'blood_sugar' && (
                <>
                  <div>
                    <label htmlFor="hr-unit" className="block text-xs font-medium text-[#738294]">
                      Unit
                    </label>
                    <select
                      id="hr-unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="mg/dL">mg/dL</option>
                      <option value="mmol/L">mmol/L</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="hr-ctx" className="block text-xs font-medium text-[#738294]">
                      Measurement context
                    </label>
                    <select
                      id="hr-ctx"
                      value={context}
                      onChange={(e) => setContext(e.target.value as SugarContext)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="fasting">Fasting</option>
                      <option value="before_meal">Before meal</option>
                      <option value="after_meal">After meal</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </>
              )}

              {activeTab === 'weight' && (
                <div>
                  <label htmlFor="hr-wt-unit" className="block text-xs font-medium text-[#738294]">
                    Unit
                  </label>
                  <select
                    id="hr-wt-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="kg">kg</option>
                    <option value="lb">lb</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="hr-date" className="block text-xs font-medium text-[#738294]">
                  Date
                </label>
                <input
                  id="hr-date"
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="hr-time" className="block text-xs font-medium text-[#738294]">
                  Time
                </label>
                <input
                  id="hr-time"
                  type="time"
                  value={timeInput}
                  onChange={(e) => setTimeInput(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="hr-notes" className="block text-xs font-medium text-[#738294]">
                  Optional notes
                </label>
                <input
                  id="hr-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Morning seated check"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[38px] rounded-xl border border-[#E8EDF2] px-4 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#0D7377] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
              >
                Save Reading
              </button>
            </div>
          </form>
        )}

        {/* Trend Chart */}
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              {METRIC_LABELS[activeTab]} Trend (User-Recorded)
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {([7, 30, 90, 180, 365] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    rangeDays === days
                      ? 'bg-[#0D7377] text-white'
                      : 'bg-[#F7F9FC] text-[#4A5D70] dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {days === 7
                    ? '7 days'
                    : days === 30
                      ? '30 days'
                      : days === 90
                        ? '3 months'
                        : days === 180
                          ? '6 months'
                          : '1 year'}
                </button>
              ))}
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Activity}
                title="No readings in this time range"
                description="Log a measurement to view historical trend charts."
                actionLabel="Add Record"
                onAction={() => openNewForm(activeTab)}
              />
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF2" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#738294' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#738294' }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="primary"
                    name={activeTab === 'blood_pressure' ? 'Systolic' : 'Value'}
                    stroke="#0D7377"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  {activeTab === 'blood_pressure' && (
                    <Line
                      type="monotone"
                      dataKey="secondary"
                      name="Diastolic"
                      stroke="#0EA5E9"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Date-wise History */}
        {tabRecords.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-[#E8EDF2] bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E8EDF2] bg-[#F7F9FC] text-xs font-semibold text-[#738294] dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Recorded Value</th>
                  <th className="px-4 py-3">Context / Notes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                {[...tabRecords].reverse().map((r) => (
                  <tr key={r.recordId}>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {new Date(r.measuredAt).toLocaleString([], {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                      {r.recordType === 'blood_pressure'
                        ? `${r.measurementValue}/${r.secondaryValue ?? '—'} ${r.unit}`
                        : `${r.measurementValue} ${r.unit}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#738294]">
                      {r.context ? `${r.context.replace('_', ' ')} · ` : ''}
                      {r.notes || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(r)}
                          aria-label="Edit health record"
                          className="rounded-lg border border-[#E8EDF2] p-1.5 text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          aria-label="Delete health record"
                          className="rounded-lg border border-[#E8EDF2] p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
        title="Delete Health Record?"
        description="This permanently removes the selected measurement from your health history."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteHealthRecord(deleteTarget.recordId);
          setDeleteTarget(null);
        }}
      />
    </AppLayout>
  );
}
