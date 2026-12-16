import type {
  AdherenceDailyPoint,
  AdherenceStats,
  DoseRecord,
  Medicine,
  MedicineAdherenceBreakdown,
} from '../types';

/**
 * Pure date string helper (YYYY-MM-DD) in a specific IANA timezone or local fallback.
 */
export function formatDateInTimeZone(date: Date, timeZone?: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function formatTimeInTimeZone(date: Date, timeZone?: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return formatter.format(date);
  } catch {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export function getWeekdayFromDateString(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.getUTCDay();
}

export function enumerateDateStrings(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  if (startDate > endDate) return dates;
  let current = startDate;
  let safety = 0;
  while (current <= endDate && safety < 366) {
    dates.push(current);
    current = addDaysToDateString(current, 1);
    safety += 1;
  }
  return dates;
}

export function buildScheduledIso(dateStr: string, timeStr: string, timeZone?: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!timeZone) {
    return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
  }
  try {
    // Compute UTC timestamp matching wall-clock time in target IANA timezone
    const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0));
    const zonedDateStr = formatDateInTimeZone(utcGuess, timeZone);
    const zonedTimeStr = formatTimeInTimeZone(utcGuess, timeZone);
    const [zy, zm, zd] = zonedDateStr.split('-').map(Number);
    const [zh, zmin] = zonedTimeStr.split(':').map(Number);
    const zonedAsUtc = Date.UTC(zy, zm - 1, zd, zh, zmin, 0, 0);
    const desiredAsUtc = Date.UTC(y, m - 1, d, hh, mm, 0, 0);
    const diffMs = desiredAsUtc - zonedAsUtc;
    return new Date(utcGuess.getTime() + diffMs).toISOString();
  } catch {
    return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
  }
}

export function expandReminderTimesForMedicine(medicine: Medicine): string[] {
  if (medicine.frequencyType === 'every_x_hours') {
    const interval = Math.max(1, Math.min(24, medicine.frequencyConfig?.intervalHours || 8));
    const anchor = (medicine.reminderTimes || [])[0] || '08:00';
    const [startH, startM] = anchor.split(':').map(Number);
    const times: string[] = [];
    let currentMinutes = startH * 60 + startM;
    const seen = new Set<string>();
    while (currentMinutes < 24 * 60) {
      const hh = String(Math.floor(currentMinutes / 60)).padStart(2, '0');
      const mm = String(currentMinutes % 60).padStart(2, '0');
      const formatted = `${hh}:${mm}`;
      if (!seen.has(formatted)) {
        seen.add(formatted);
        times.push(formatted);
      }
      currentMinutes += interval * 60;
    }
    return times.sort();
  }
  return Array.from(new Set(medicine.reminderTimes || [])).filter((t) => /^\d{2}:\d{2}$/.test(t)).sort();
}

export function isMedicineScheduledOnDate(medicine: Medicine, dateStr: string): boolean {
  if (medicine.status !== 'active') return false;
  if (dateStr < medicine.startDate) return false;
  if (!medicine.isOngoing && medicine.endDate && dateStr > medicine.endDate) return false;

  const weekday = getWeekdayFromDateString(dateStr);
  if (medicine.frequencyType === 'weekly') {
    const startWeekday = getWeekdayFromDateString(medicine.startDate);
    return weekday === startWeekday;
  }
  if (medicine.frequencyType === 'selected_weekdays') {
    const allowed = medicine.frequencyConfig?.weekdays || [];
    return allowed.includes(weekday);
  }
  return true;
}

/**
 * Generates missing scheduled doses for a medicine in [rangeStart, rangeEnd] without
 * duplicating existing doses or altering historical dose records.
 */
export function generateDosesForMedicine(
  medicine: Medicine,
  rangeStart: string,
  rangeEnd: string,
  existingDoses: DoseRecord[],
  nowIso: string,
  timeZone?: string,
  protectBeforeDateStr?: string,
): DoseRecord[] {
  if (medicine.status !== 'active') return [];
  const effectiveStart = medicine.startDate > rangeStart ? medicine.startDate : rangeStart;
  const effectiveEnd =
    !medicine.isOngoing && medicine.endDate && medicine.endDate < rangeEnd
      ? medicine.endDate
      : rangeEnd;

  if (effectiveStart > effectiveEnd) return [];

  const existingById = new Set(existingDoses.map((d) => d.doseRecordId));
  const times = expandReminderTimesForMedicine(medicine);
  const dates = enumerateDateStrings(effectiveStart, effectiveEnd);
  const created: DoseRecord[] = [];

  for (const dateStr of dates) {
    if (protectBeforeDateStr && dateStr < protectBeforeDateStr) {
      continue;
    }
    if (!isMedicineScheduledOnDate(medicine, dateStr)) continue;

    for (const timeStr of times) {
      const deterministicId = `${medicine.medicineId}_${dateStr}_${timeStr.replace(':', '')}`;
      if (existingById.has(deterministicId)) continue;

      const scheduledAt = buildScheduledIso(dateStr, timeStr, timeZone);
      const isPast = scheduledAt <= nowIso;

      created.push({
        doseRecordId: deterministicId,
        userId: medicine.userId,
        medicineId: medicine.medicineId,
        medicineName: medicine.medicineName,
        dosageSummary: `${medicine.dosage} ${medicine.dosageUnit}`.trim(),
        medicineType: medicine.medicineType,
        imageUrl: medicine.imageUrl,
        instructions: medicine.instructions,
        foodTiming: medicine.foodTiming,
        scheduledDate: dateStr,
        scheduledTime: timeStr,
        scheduledAt,
        status: isPast ? 'due' : 'upcoming',
        snoozeCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return created;
}

/**
 * Evaluates current dose statuses relative to `nowIso` and `gracePeriodMinutes`.
 * Preserves terminal states (`taken`, `missed`, `skipped`).
 */
export function evaluateDueAndMissedDoses(
  doses: DoseRecord[],
  nowIso: string,
  gracePeriodMinutes: number,
): { updatedDoses: DoseRecord[]; newlyDue: DoseRecord[]; newlyMissed: DoseRecord[] } {
  const nowMs = new Date(nowIso).getTime();
  const graceMs = gracePeriodMinutes * 60 * 1000;
  const newlyDue: DoseRecord[] = [];
  const newlyMissed: DoseRecord[] = [];

  const updatedDoses = doses.map((dose) => {
    if (dose.status === 'taken' || dose.status === 'missed' || dose.status === 'skipped') {
      return dose;
    }

    const effectiveTriggerMs =
      dose.status === 'snoozed' && dose.snoozedUntil
        ? new Date(dose.snoozedUntil).getTime()
        : new Date(dose.scheduledAt).getTime();

    const scheduledMs = new Date(dose.scheduledAt).getTime();
    const missedDeadlineMs = Math.max(scheduledMs, effectiveTriggerMs) + graceMs;

    if (nowMs >= missedDeadlineMs) {
      const updated: DoseRecord = {
        ...dose,
        status: 'missed',
        updatedAt: nowIso,
      };
      newlyMissed.push(updated);
      return updated;
    }

    if (nowMs >= effectiveTriggerMs) {
      if (dose.status === 'upcoming' || dose.status === 'snoozed') {
        const updated: DoseRecord = {
          ...dose,
          status: 'due',
          updatedAt: nowIso,
        };
        newlyDue.push(updated);
        return updated;
      }
    }

    return dose;
  });

  return { updatedDoses, newlyDue, newlyMissed };
}

/**
 * Calculates adherence using: (Taken Doses / Eligible Scheduled Doses) * 100
 * Excludes future upcoming doses not yet due.
 */
export function calculateAdherenceStats(
  doses: DoseRecord[],
  medicines: Medicine[],
  nowIso: string,
  daysWindow = 7,
  timeZone?: string,
): AdherenceStats {
  const nowMs = new Date(nowIso).getTime();
  const todayStr = formatDateInTimeZone(new Date(nowIso), timeZone);
  const startWindowStr = addDaysToDateString(todayStr, -(daysWindow - 1));

  const windowDoses = doses.filter(
    (d) => d.scheduledDate >= startWindowStr && d.scheduledDate <= todayStr,
  );

  // Eligible doses: either already resolved (taken/missed/skipped) or scheduled <= now
  const eligibleDoses = windowDoses.filter((d) => {
    if (d.status === 'taken' || d.status === 'missed' || d.status === 'skipped') return true;
    return new Date(d.scheduledAt).getTime() <= nowMs;
  });

  const takenCount = eligibleDoses.filter((d) => d.status === 'taken').length;
  const missedCount = eligibleDoses.filter((d) => d.status === 'missed').length;
  const skippedCount = eligibleDoses.filter((d) => d.status === 'skipped').length;
  const pendingCount = windowDoses.filter(
    (d) => d.status === 'upcoming' || d.status === 'due',
  ).length;
  const snoozedCount = windowDoses.filter((d) => d.status === 'snoozed').length;

  const totalEligible = eligibleDoses.length;
  const adherencePercentage =
    totalEligible > 0 ? Math.round((takenCount / totalEligible) * 100) : 0;

  const dates = enumerateDateStrings(startWindowStr, todayStr);
  const dailySeries: AdherenceDailyPoint[] = dates.map((dateStr) => {
    const dayDoses = eligibleDoses.filter((d) => d.scheduledDate === dateStr);
    const taken = dayDoses.filter((d) => d.status === 'taken').length;
    const missed = dayDoses.filter((d) => d.status === 'missed').length;
    const pending = windowDoses.filter(
      (d) => d.scheduledDate === dateStr && (d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed'),
    ).length;
    const rate = dayDoses.length > 0 ? Math.round((taken / dayDoses.length) * 100) : 0;
    const [, mm, dd] = dateStr.split('-');
    return {
      date: dateStr,
      label: `${dd}/${mm}`,
      taken,
      missed,
      pending,
      adherenceRate: rate,
    };
  });

  const medMap = new Map<string, { name: string; taken: number; missed: number; eligible: number }>();
  for (const med of medicines) {
    medMap.set(med.medicineId, {
      name: med.medicineName,
      taken: 0,
      missed: 0,
      eligible: 0,
    });
  }
  for (const dose of eligibleDoses) {
    const entry = medMap.get(dose.medicineId) || {
      name: dose.medicineName,
      taken: 0,
      missed: 0,
      eligible: 0,
    };
    entry.eligible += 1;
    if (dose.status === 'taken') entry.taken += 1;
    if (dose.status === 'missed') entry.missed += 1;
    medMap.set(dose.medicineId, entry);
  }

  const medicineBreakdown: MedicineAdherenceBreakdown[] = Array.from(medMap.entries())
    .filter(([, v]) => v.eligible > 0)
    .map(([medicineId, v]) => ({
      medicineId,
      medicineName: v.name,
      taken: v.taken,
      missed: v.missed,
      eligible: v.eligible,
      adherenceRate: Math.round((v.taken / v.eligible) * 100),
    }));

  const daysWithData = dailySeries.filter((d) => d.taken + d.missed > 0);
  const bestDay =
    daysWithData.length > 0
      ? daysWithData.reduce(
          (best, curr) => (curr.adherenceRate > best.adherenceRate ? curr : best),
          daysWithData[0],
        )
      : null;

  return {
    totalEligible,
    takenCount,
    missedCount,
    pendingCount,
    snoozedCount,
    skippedCount,
    adherencePercentage,
    dailySeries,
    medicineBreakdown,
    bestDay: bestDay ? { date: bestDay.date, adherenceRate: bestDay.adherenceRate } : null,
  };
}

export function getExpiryStatus(
  expiryDate: string | undefined,
  todayStr: string,
): 'ok' | 'expiring_soon' | 'expired' | 'none' {
  if (!expiryDate) return 'none';
  if (expiryDate < todayStr) return 'expired';
  const thirtyDaysOut = addDaysToDateString(todayStr, 30);
  if (expiryDate <= thirtyDaysOut) return 'expiring_soon';
  return 'ok';
}

export function getRefillStatus(
  remainingQuantity: number | undefined,
  refillThreshold: number | undefined,
): 'ok' | 'low' | 'empty' | 'none' {
  if (remainingQuantity === undefined || remainingQuantity === null) return 'none';
  if (remainingQuantity <= 0) return 'empty';
  const threshold = refillThreshold ?? 5;
  if (remainingQuantity <= threshold) return 'low';
  return 'ok';
}

export function calculateAgeFromDob(dobStr: string, todayStr?: string): number | null {
  if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return null;
  const [by, bm, bd] = dobStr.split('-').map(Number);
  const ref = todayStr ? new Date(`${todayStr}T12:00:00Z`) : new Date();
  let age = ref.getUTCFullYear() - by;
  const mDiff = ref.getUTCMonth() + 1 - bm;
  if (mDiff < 0 || (mDiff === 0 && ref.getUTCDate() < bd)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'weak' | 'fair' | 'good' | 'strong';
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const clamped = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  const label =
    clamped <= 1 ? 'weak' : clamped === 2 ? 'fair' : clamped === 3 ? 'good' : 'strong';
  return { score: clamped, label };
}
