import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlarmClock,
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  FileText,
  Pill,
  Plus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { useMediCare } from '../../context/MediCareContext';
import {
  calculateAdherenceStats,
  formatDateInTimeZone,
  getExpiryStatus,
  getRefillStatus,
} from '../../utils/scheduling';
import { MedicineVisual } from '../../components/common/MedicineVisual';
import { DoseStatusIndicator } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';

type TimeBucket = 'all' | 'morning' | 'afternoon' | 'evening' | 'night';

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    loading,
    medicines,
    doses,
    healthRecords,
    markDoseTaken,
    markDoseMissed,
    snoozeDose,
    triggerReminderModal,
    restockMedicine,
  } = useMediCare();

  const [bucketFilter, setBucketFilter] = useState<TimeBucket>('all');

  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = formatDateInTimeZone(now, user?.timeZone);

  const hour = now.getHours();
  const greeting =
    hour < 12
      ? t('dashboard.greetingMorning')
      : hour < 17
        ? t('dashboard.greetingAfternoon')
        : t('dashboard.greetingEvening');

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'User';

  const todayDoses = useMemo(() => {
    return doses
      .filter((d) => d.scheduledDate === todayStr)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [doses, todayStr]);

  const filteredTodayDoses = useMemo(() => {
    if (bucketFilter === 'all') return todayDoses;
    return todayDoses.filter((d) => {
      const h = Number(d.scheduledTime.split(':')[0]);
      if (bucketFilter === 'morning') return h >= 5 && h < 12;
      if (bucketFilter === 'afternoon') return h >= 12 && h < 17;
      if (bucketFilter === 'evening') return h >= 17 && h < 21;
      return h >= 21 || h < 5;
    });
  }, [todayDoses, bucketFilter]);

  const activeMedicinesCount = medicines.filter((m) => m.status === 'active').length;
  const takenTodayCount = todayDoses.filter((d) => d.status === 'taken').length;
  const pendingTodayCount = todayDoses.filter(
    (d) => d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed',
  ).length;
  const missedTodayCount = todayDoses.filter((d) => d.status === 'missed').length;

  const weeklyStats = useMemo(
    () => calculateAdherenceStats(doses, medicines, nowIso, 7, user?.timeZone),
    [doses, medicines, nowIso, user?.timeZone],
  );

  const upcomingDoses = todayDoses.filter(
    (d) => d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed',
  );

  const recentActivity = useMemo(() => {
    return doses
      .filter((d) => d.status === 'taken' || d.status === 'missed' || d.status === 'skipped')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 5);
  }, [doses]);

  const refillAndExpiryAlerts = useMemo(() => {
    return medicines
      .filter((m) => m.status === 'active')
      .map((m) => {
        const refill = getRefillStatus(m.remainingQuantity, m.refillThreshold);
        const expiry = getExpiryStatus(m.expiryDate, todayStr);
        return { medicine: m, refill, expiry };
      })
      .filter(
        (item) =>
          item.refill === 'low' ||
          item.refill === 'empty' ||
          item.expiry === 'expiring_soon' ||
          item.expiry === 'expired',
      );
  }, [medicines, todayStr]);

  const sortedHealthRecords = useMemo(
    () => [...healthRecords].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt)),
    [healthRecords],
  );
  const latestBp = sortedHealthRecords.find((r) => r.recordType === 'blood_pressure');
  const latestSugar = sortedHealthRecords.find((r) => r.recordType === 'blood_sugar');
  const latestWeight = sortedHealthRecords.find((r) => r.recordType === 'weight');

  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <SkeletonLoader rows={4} />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* SaaS Header Toolbar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-[#738294] dark:text-slate-400">
              {formattedDate}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#172B3A] dark:text-slate-50">
              {greeting}, {firstName}
            </h1>
            <p className="mt-0.5 text-sm text-[#4A5D70] dark:text-slate-300">
              {t('dashboard.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/prescriptions"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5 text-[#738294]" />
              <span>Upload Rx</span>
            </Link>
            <Link
              to="/health"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Activity className="h-3.5 w-3.5 text-[#738294]" />
              <span>Log Vital</span>
            </Link>
            <Link
              to="/medicines/new"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('dashboard.addMedicine')}</span>
            </Link>
          </div>
        </div>

        {/* Unified 4-Column SaaS Metric Strip (Single-Elevation) */}
        <div className="grid grid-cols-2 divide-y divide-[#E8EDF2] overflow-hidden rounded-xl border border-[#E8EDF2] bg-white sm:grid-cols-4 sm:divide-y-0 sm:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {[
            {
              label: t('dashboard.totalMedicines'),
              value: activeMedicinesCount,
              sub: 'Active schedules',
              tone: 'text-[#172B3A] dark:text-slate-100',
            },
            {
              label: t('dashboard.takenToday'),
              value: takenTodayCount,
              sub: `${todayDoses.length} scheduled today`,
              tone: 'text-[#0D7377] dark:text-teal-400',
            },
            {
              label: t('dashboard.pendingDoses'),
              value: pendingTodayCount,
              sub: 'Remaining today',
              tone: 'text-[#172B3A] dark:text-slate-100',
            },
            {
              label: t('dashboard.missedDoses'),
              value: missedTodayCount,
              sub: `${weeklyStats.adherencePercentage}% 7-day adherence`,
              tone: missedTodayCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-[#172B3A] dark:text-slate-100',
            },
          ].map((metric) => (
            <div key={metric.label} className="px-5 py-4">
              <p className="text-xs font-medium text-[#738294] dark:text-slate-400">
                {metric.label}
              </p>
              <p className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${metric.tone}`}>
                {metric.value}
              </p>
              <p className="mt-0.5 text-[11px] text-[#738294] tabular-nums dark:text-slate-400">
                {metric.sub}
              </p>
            </div>
          ))}
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Today's Dose Queue + Time-of-Day Filter */}
          <section className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                    {t('dashboard.todaySchedule')}
                  </h2>
                  <p className="font-mono text-xs text-[#738294] tabular-nums dark:text-slate-400">
                    {todayStr} · {takenTodayCount}/{todayDoses.length} completed
                  </p>
                </div>
                <Link
                  to="/settings?tab=reminders"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  Reminder Settings
                </Link>
              </div>

              {/* Segmented Time-of-Day Filter */}
              <div className="mt-3 flex flex-wrap items-center gap-1 rounded-lg bg-[#F7F9FC] p-1 dark:bg-slate-800/70">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'morning', label: 'Morning' },
                    { id: 'afternoon', label: 'Afternoon' },
                    { id: 'evening', label: 'Evening' },
                    { id: 'night', label: 'Night' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBucketFilter(b.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      bucketFilter === b.id
                        ? 'bg-white text-[#172B3A] shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-[#738294] hover:text-[#172B3A] dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {todayDoses.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={Pill}
                    title="No doses scheduled today"
                    description="Add a medicine with reminder times to generate your daily schedule."
                    actionLabel={t('dashboard.addMedicine')}
                    onAction={() => navigate('/medicines/new')}
                  />
                </div>
              ) : filteredTodayDoses.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#738294]">
                  No doses scheduled in the {bucketFilter} window today.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {filteredTodayDoses.map((dose) => {
                    const isResolved =
                      dose.status === 'taken' ||
                      dose.status === 'missed' ||
                      dose.status === 'skipped';

                    return (
                      <div
                        key={dose.doseRecordId}
                        className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <MedicineVisual
                            imageUrl={dose.imageUrl}
                            medicineType={dose.medicineType}
                            medicineName={dose.medicineName}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/medicines/${dose.medicineId}`}
                                className="font-display text-sm font-semibold text-[#172B3A] hover:text-[#0D7377] dark:text-slate-100"
                              >
                                {dose.medicineName}
                              </Link>
                              <DoseStatusIndicator status={dose.status} />
                            </div>
                            <p className="mt-0.5 text-xs text-[#4A5D70] dark:text-slate-300">
                              {dose.dosageSummary} ·{' '}
                              <span className="font-mono font-semibold tabular-nums">
                                {dose.scheduledTime}
                              </span>{' '}
                              · {(dose.foodTiming || 'as_directed').replace(/_/g, ' ')}
                            </p>
                            {dose.snoozedUntil && dose.status === 'snoozed' && (
                              <p className="mt-0.5 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                                Snoozed until{' '}
                                {new Date(dose.snoozedUntil).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {!isResolved && (
                            <>
                              <button
                                type="button"
                                onClick={() => markDoseTaken(dose.doseRecordId)}
                                aria-label={`Mark ${dose.medicineName} at ${dose.scheduledTime} as taken`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0D7377] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{t('dashboard.markTaken')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => snoozeDose(dose.doseRecordId)}
                                aria-label={`Snooze ${dose.medicineName} at ${dose.scheduledTime}`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E8EDF2] bg-white px-2.5 py-1 text-xs font-medium text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                              >
                                <AlarmClock className="h-3.5 w-3.5 text-amber-600" />
                                <span>{t('dashboard.snooze')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => markDoseMissed(dose.doseRecordId)}
                                aria-label={`Mark ${dose.medicineName} at ${dose.scheduledTime} as missed`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E8EDF2] bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400 whitespace-nowrap"
                              >
                                <span>{t('dashboard.markMissed')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => triggerReminderModal(dose)}
                                aria-label={`Preview reminder for ${dose.medicineName}`}
                                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#E8EDF2] p-1.5 text-[#738294] hover:text-[#0D7377] dark:border-slate-700 dark:text-slate-400"
                                title="Open reminder popup"
                              >
                                <Bell className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {dose.status === 'taken' && dose.takenAt && (
                            <span className="font-mono text-xs text-emerald-700 tabular-nums dark:text-emerald-400">
                              Logged{' '}
                              {new Date(dose.takenAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Weekly Adherence Overview */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                    {t('dashboard.weeklyAdherence')}
                  </h2>
                  <p className="text-xs text-[#738294] dark:text-slate-400">
                    Last 7 days · Overall:{' '}
                    <span className="font-mono font-semibold text-[#0D7377] tabular-nums dark:text-teal-400">
                      {weeklyStats.adherencePercentage}%
                    </span>
                  </p>
                </div>
                <Link
                  to="/reports"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Full Reports</span>
                </Link>
              </div>

              <div className="mt-4 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyStats.dailySeries}>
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
          </section>

          {/* Right Column: Upcoming, Refill/Expiry Alerts, Health Snapshot, Recent Activity */}
          <aside className="lg:col-span-5 space-y-5">
            {/* Upcoming Reminders */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                {t('dashboard.upcomingReminders')}
              </h2>
              {upcomingDoses.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294] dark:text-slate-400">
                  All doses for today have been resolved.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {upcomingDoses.slice(0, 4).map((d) => (
                    <div key={d.doseRecordId} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                          {d.medicineName}
                        </p>
                        <p className="text-xs text-[#738294] dark:text-slate-400">
                          {d.dosageSummary}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#0D7377] tabular-nums dark:text-teal-400">
                        {d.scheduledTime}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Refill & Expiry Alerts */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.refillAlerts')}
                </h2>
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </div>
              {refillAndExpiryAlerts.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294] dark:text-slate-400">
                  All active medicine supplies and expiry dates are within configured thresholds.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {refillAndExpiryAlerts.map(({ medicine, refill, expiry }) => (
                    <div key={medicine.medicineId} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div>
                        <Link
                          to={`/medicines/${medicine.medicineId}`}
                          className="text-sm font-semibold text-[#172B3A] hover:underline dark:text-slate-100"
                        >
                          {medicine.medicineName}
                        </Link>
                        <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                          {(refill === 'low' || refill === 'empty') &&
                            `Remaining: ${medicine.remainingQuantity ?? 0} (threshold ${medicine.refillThreshold ?? 5})`}
                          {(refill === 'low' || refill === 'empty') &&
                            (expiry === 'expiring_soon' || expiry === 'expired') &&
                            ' · '}
                          {expiry === 'expired'
                            ? `Expired ${medicine.expiryDate}`
                            : expiry === 'expiring_soon'
                              ? `Expiring ${medicine.expiryDate}`
                              : ''}
                        </p>
                      </div>
                      {(refill === 'low' || refill === 'empty') && (
                        <button
                          type="button"
                          onClick={() =>
                            restockMedicine(
                              medicine.medicineId,
                              medicine.refillQuantity || 15,
                            )
                          }
                          className="shrink-0 whitespace-nowrap rounded-lg border border-[#DCE4EC] bg-[#F7F9FC] px-2.5 py-1 text-xs font-semibold text-[#0D7377] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-400"
                        >
                          +{medicine.refillQuantity || 15} Refill
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Health Snapshot (Unified 3-Column Strip) */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.healthSummary')}
                </h2>
                <Link
                  to="/health"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  Log Reading
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-3 divide-x divide-[#E8EDF2] border-t border-[#E8EDF2] pt-3 dark:divide-slate-800 dark:border-slate-800">
                <div className="pr-3">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">BP</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestBp ? `${latestBp.measurementValue}/${latestBp.secondaryValue ?? '—'}` : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">mmHg</p>
                </div>
                <div className="px-3">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">Sugar</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestSugar ? `${latestSugar.measurementValue}` : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">{latestSugar?.unit || 'mg/dL'}</p>
                </div>
                <div className="pl-3">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">Weight</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestWeight ? `${latestWeight.measurementValue}` : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">{latestWeight?.unit || 'kg'}</p>
                </div>
              </div>
            </div>

            {/* Recent Dose Activity */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.recentActivity')}
                </h2>
                <Link
                  to="/reports?tab=history"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  All Logs
                </Link>
              </div>
              {recentActivity.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294]">No dose logs recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {recentActivity.map((act) => (
                    <div key={act.doseRecordId} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#172B3A] dark:text-slate-100">
                          {act.medicineName}
                        </p>
                        <p className="font-mono text-[11px] text-[#738294] tabular-nums">
                          {act.scheduledDate} · {act.scheduledTime}
                        </p>
                      </div>
                      <DoseStatusIndicator status={act.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppLayout>
  );
}
