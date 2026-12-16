import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlarmClock,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  History,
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

  const firstName = user?.fullName.replace(' (Demo)', '').split(' ')[0] || 'User';

  const todayDoses = useMemo(() => {
    return doses
      .filter((d) => d.scheduledDate === todayStr)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [doses, todayStr]);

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
        {/* Header Greeting */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#738294] dark:text-slate-400">
              {formattedDate}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl dark:text-slate-50">
              {greeting}, {firstName}!
            </h1>
            <p className="mt-1 text-sm text-[#4A5D70] dark:text-slate-300">
              {t('dashboard.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/medicines/new"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{t('dashboard.addMedicine')}</span>
            </Link>
          </div>
        </div>

        {/* 4 Summary Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: t('dashboard.totalMedicines'),
              value: activeMedicinesCount,
              sub: 'Active schedules',
              icon: Pill,
              accent: 'bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400',
            },
            {
              label: t('dashboard.takenToday'),
              value: takenTodayCount,
              sub: `${todayDoses.length} scheduled today`,
              icon: CheckCircle2,
              accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
            },
            {
              label: t('dashboard.pendingDoses'),
              value: pendingTodayCount,
              sub: 'Remaining for today',
              icon: Clock,
              accent: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400',
            },
            {
              label: t('dashboard.missedDoses'),
              value: missedTodayCount,
              sub: 'Needs attention today',
              icon: AlertCircle,
              accent: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#738294] dark:text-slate-400">
                    {card.label}
                  </span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}>
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 font-mono text-3xl font-bold text-[#172B3A] tabular-nums dark:text-slate-50">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#738294] dark:text-slate-400">{card.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Quick Actions */}
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#738294] dark:text-slate-400">
              {t('dashboard.quickActions')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/medicines/new"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('dashboard.addMedicine')}</span>
              </Link>
              <Link
                to="/prescriptions"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{t('dashboard.uploadPrescription')}</span>
              </Link>
              <Link
                to="/health"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{t('dashboard.addHealthRecord')}</span>
              </Link>
              <Link
                to="/history"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <History className="h-3.5 w-3.5" />
                <span>{t('dashboard.viewHistory')}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Today's Schedule */}
          <section className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#172B3A] dark:text-slate-100">
                    {t('dashboard.todaySchedule')}
                  </h2>
                  <p className="text-xs text-[#738294] dark:text-slate-400">
                    Chronological doses for {todayStr}
                  </p>
                </div>
                <Link
                  to="/reminders"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  Reminder Settings
                </Link>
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
              ) : (
                <div className="mt-4 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {todayDoses.map((dose) => {
                    const isResolved =
                      dose.status === 'taken' ||
                      dose.status === 'missed' ||
                      dose.status === 'skipped';

                    return (
                      <div
                        key={dose.doseRecordId}
                        className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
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
                              · {dose.foodTiming.replace('_', ' ')}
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

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!isResolved && (
                            <>
                              <button
                                type="button"
                                onClick={() => markDoseTaken(dose.doseRecordId)}
                                aria-label={`Mark ${dose.medicineName} at ${dose.scheduledTime} as taken`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{t('dashboard.markTaken')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => snoozeDose(dose.doseRecordId)}
                                aria-label={`Snooze ${dose.medicineName} at ${dose.scheduledTime}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E8EDF2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <AlarmClock className="h-3.5 w-3.5 text-amber-600" />
                                <span>{t('dashboard.snooze')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => markDoseMissed(dose.doseRecordId)}
                                aria-label={`Mark ${dose.medicineName} at ${dose.scheduledTime} as missed`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E8EDF2] bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400"
                              >
                                <span>{t('dashboard.markMissed')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => triggerReminderModal(dose)}
                                aria-label={`Preview reminder for ${dose.medicineName}`}
                                className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#E8EDF2] p-2 text-[#738294] hover:text-[#0D7377] dark:border-slate-700 dark:text-slate-400"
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
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#172B3A] dark:text-slate-100">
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

              <div className="mt-4 h-52 w-full">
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

          {/* Right Column: Upcoming, Refill/Expiry Alerts, Health Summary, Recent Activity */}
          <aside className="lg:col-span-5 space-y-6">
            {/* Upcoming Reminders */}
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                {t('dashboard.upcomingReminders')}
              </h2>
              {upcomingDoses.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294] dark:text-slate-400">
                  All doses for today have been resolved.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {upcomingDoses.slice(0, 4).map((d) => (
                    <div
                      key={d.doseRecordId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60"
                    >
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
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.refillAlerts')}
                </h2>
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </div>
              {refillAndExpiryAlerts.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294] dark:text-slate-400">
                  All active medicine supplies and expiry dates are within configured thresholds.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {refillAndExpiryAlerts.map(({ medicine, refill, expiry }) => (
                    <div
                      key={medicine.medicineId}
                      className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/medicines/${medicine.medicineId}`}
                            className="text-sm font-semibold text-[#172B3A] hover:underline dark:text-slate-100"
                          >
                            {medicine.medicineName}
                          </Link>
                          <p className="mt-0.5 text-xs text-amber-900 dark:text-amber-200">
                            {(refill === 'low' || refill === 'empty') &&
                              `Remaining: ${medicine.remainingQuantity ?? 0} (threshold ${medicine.refillThreshold ?? 5})`}
                            {(refill === 'low' || refill === 'empty') &&
                              (expiry === 'expiring_soon' || expiry === 'expired') &&
                              ' · '}
                            {expiry === 'expired'
                              ? `Expired on ${medicine.expiryDate}`
                              : expiry === 'expiring_soon'
                                ? `Expiring soon (${medicine.expiryDate})`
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
                            className="shrink-0 whitespace-nowrap rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#0D7377] border border-amber-200 hover:bg-amber-100/50 dark:bg-slate-800 dark:text-teal-400 dark:border-slate-700"
                          >
                            +{medicine.refillQuantity || 15} Refill
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Health Summary */}
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.healthSummary')}
                </h2>
                <Link
                  to="/health"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  Log Reading
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">Blood Pressure</p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestBp
                      ? `${latestBp.measurementValue}/${latestBp.secondaryValue}`
                      : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">mmHg</p>
                </div>
                <div className="rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">Blood Sugar</p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestSugar ? `${latestSugar.measurementValue}` : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">{latestSugar?.unit || 'mg/dL'}</p>
                </div>
                <div className="rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <p className="text-[11px] text-[#738294] dark:text-slate-400">Weight</p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#172B3A] tabular-nums dark:text-slate-100">
                    {latestWeight ? `${latestWeight.measurementValue}` : '—'}
                  </p>
                  <p className="text-[10px] text-[#738294]">{latestWeight?.unit || 'kg'}</p>
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  {t('dashboard.recentActivity')}
                </h2>
                <Link
                  to="/history"
                  className="text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  All History
                </Link>
              </div>
              {recentActivity.length === 0 ? (
                <p className="mt-3 text-xs text-[#738294]">No dose logs recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                  {recentActivity.map((act) => (
                    <div key={act.doseRecordId} className="flex items-center justify-between gap-2 py-2.5">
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
