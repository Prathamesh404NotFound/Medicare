import { AlarmClock, Check, Clock, Volume2, X, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMediCare } from '../../context/MediCareContext';
import { useAuth } from '../../context/AuthContext';
import { MedicineVisual } from '../common/MedicineVisual';
import { buildVoiceReminderText, speakReminderText } from '../../utils/audioAndSpeech';

export function ReminderPopupModal() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const {
    activeReminderDose,
    settings,
    markDoseTaken,
    markDoseMissed,
    snoozeDose,
    closeReminderModal,
  } = useMediCare();

  if (!activeReminderDose) return null;

  const handleReadAloud = () => {
    const lang = settings.voiceLanguage || user?.preferredLanguage || 'en';
    const text = buildVoiceReminderText(
      activeReminderDose.medicineName,
      activeReminderDose.dosageSummary,
      lang,
    );
    speakReminderText(text, lang);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dose-reminder-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E8EDF2] bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-400">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{t('reminder.dueTitle')}</span>
          </div>
          <button
            type="button"
            onClick={closeReminderModal}
            aria-label="Dismiss reminder popup"
            className="rounded-lg p-1.5 text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-4 dark:border-slate-800 dark:bg-slate-800/60">
          <MedicineVisual
            imageUrl={activeReminderDose.imageUrl}
            medicineType={activeReminderDose.medicineType}
            medicineName={activeReminderDose.medicineName}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <h2
              id="dose-reminder-modal-title"
              className="text-lg font-display font-bold text-[#172B3A] dark:text-slate-100"
            >
              {activeReminderDose.medicineName} — {activeReminderDose.dosageSummary}
            </h2>
            <p className="mt-1 font-mono text-xs text-[#4A5D70] dark:text-slate-300 tabular-nums">
              {t('reminder.scheduledFor')} {activeReminderDose.scheduledTime}
            </p>
            {activeReminderDose.instructions && (
              <p className="mt-1.5 text-xs text-[#738294] dark:text-slate-400">
                {activeReminderDose.instructions}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={handleReadAloud}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0D7377] hover:bg-[#E6F4F6] dark:text-teal-400 dark:hover:bg-teal-950/40"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('reminder.readAloud')}</span>
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => markDoseTaken(activeReminderDose.doseRecordId)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] transition-colors"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{t('reminder.taken')}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => snoozeDose(activeReminderDose.doseRecordId, 10)}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <AlarmClock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>{t('reminder.snooze10')}</span>
            </button>
            <button
              type="button"
              onClick={() => snoozeDose(activeReminderDose.doseRecordId, 15)}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <AlarmClock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>{t('reminder.snooze15')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => markDoseMissed(activeReminderDose.doseRecordId)}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100/80 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
          >
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('reminder.markMissed')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
