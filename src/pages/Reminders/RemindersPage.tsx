import { useMemo } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Info,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { useAuth } from '../../context/AuthContext';
import { formatDateInTimeZone } from '../../utils/scheduling';
import { DoseStatusIndicator } from '../../components/common/StatusBadge';
import { buildVoiceReminderText, playReminderTone, speakReminderText } from '../../utils/audioAndSpeech';
import type { LanguageCode } from '../../types';

export function RemindersPage() {
  const { user } = useAuth();
  const {
    doses,
    settings,
    updateSettings,
    requestBrowserNotificationPermission,
    triggerReminderModal,
    markDoseTaken,
    pushToast,
  } = useMediCare();

  const todayStr = formatDateInTimeZone(new Date(), user?.timeZone);
  const todayDoses = useMemo(
    () =>
      doses
        .filter((d) => d.scheduledDate === todayStr)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [doses, todayStr],
  );

  const grouped = useMemo(() => {
    const groups = {
      morning: [] as typeof todayDoses,
      afternoon: [] as typeof todayDoses,
      evening: [] as typeof todayDoses,
      night: [] as typeof todayDoses,
    };
    for (const d of todayDoses) {
      const hour = Number(d.scheduledTime.split(':')[0]);
      if (hour >= 5 && hour < 12) groups.morning.push(d);
      else if (hour >= 12 && hour < 17) groups.afternoon.push(d);
      else if (hour >= 17 && hour < 21) groups.evening.push(d);
      else groups.night.push(d);
    }
    return groups;
  }, [todayDoses]);

  const permissionStatus =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const handlePreviewSound = () => {
    const ok = playReminderTone(settings.soundTone);
    if (!ok) {
      pushToast({
        type: 'warning',
        title: 'Audio playback blocked',
        description: 'Interact with the page or enable browser audio to preview chime.',
      });
    }
  };

  const handlePreviewVoice = () => {
    const sampleMed = todayDoses[0]?.medicineName || 'Vitamin D';
    const sampleDose = todayDoses[0]?.dosageSummary || '1 capsule';
    const text = buildVoiceReminderText(sampleMed, sampleDose, settings.voiceLanguage);
    const ok = speakReminderText(text, settings.voiceLanguage);
    if (!ok) {
      pushToast({
        type: 'warning',
        title: 'Voice synthesis unavailable',
        description: 'Speech Synthesis API is not supported in this browser.',
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Smart Medicine Reminders
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Morning, afternoon, evening, and night reminders with audio, voice, and snooze controls.
            </p>
          </div>
          {todayDoses.length > 0 && (
            <button
              type="button"
              onClick={() => triggerReminderModal(todayDoses.find((d) => d.status !== 'taken') || todayDoses[0])}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
            >
              <BellRing className="h-4 w-4" />
              <span>Preview Due Reminder Popup</span>
            </button>
          )}
        </div>

        {/* Time-of-day Reminder Slots */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            { key: 'morning', label: 'Morning (05:00 – 11:59)', icon: Sunrise, items: grouped.morning },
            { key: 'afternoon', label: 'Afternoon (12:00 – 16:59)', icon: Sun, items: grouped.afternoon },
            { key: 'evening', label: 'Evening (17:00 – 20:59)', icon: Sunset, items: grouped.evening },
            { key: 'night', label: 'Night (21:00 – 04:59)', icon: Moon, items: grouped.night },
          ].map((slot) => {
            const Icon = slot.icon;
            return (
              <div
                key={slot.key}
                className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2.5 border-b border-[#E8EDF2] pb-3 dark:border-slate-800">
                  <Icon className="h-4.5 w-4.5 text-[#0D7377] dark:text-teal-400" />
                  <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                    {slot.label}
                  </h2>
                </div>
                {slot.items.length === 0 ? (
                  <p className="mt-3 text-xs text-[#738294] dark:text-slate-400">
                    No reminders in this window today.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {slot.items.map((dose) => (
                      <div
                        key={dose.doseRecordId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 dark:border-slate-800 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                            {dose.medicineName}
                          </p>
                          <p className="text-xs text-[#738294] dark:text-slate-400">
                            <span className="font-mono tabular-nums">{dose.scheduledTime}</span> ·{' '}
                            {dose.dosageSummary}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <DoseStatusIndicator status={dose.status} />
                          {dose.status !== 'taken' && (
                            <button
                              type="button"
                              onClick={() => markDoseTaken(dose.doseRecordId)}
                              aria-label={`Mark ${dose.medicineName} taken`}
                              className="rounded-lg bg-[#0D7377] p-1.5 text-white hover:bg-[#0A5C5F]"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Notification, Sound, Voice & Snooze Preferences */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Notification & Browser Channels
            </h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  In-app Reminder Popups
                </p>
                <p className="text-xs text-[#738294]">
                  Show modal popup when a dose becomes due while MediCare is open.
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Enable in-app reminder popups"
                checked={settings.remindersEnabled}
                onChange={(e) => updateSettings({ remindersEnabled: e.target.checked })}
                className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
              />
            </div>

            <div className="border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Browser Desktop Notifications
                  </p>
                  <p className="text-xs text-[#738294]">
                    Permission status: <strong className="capitalize">{permissionStatus}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestBrowserNotificationPermission}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>{permissionStatus === 'granted' ? 'Enabled' : 'Request Permission'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#E8EDF2] pt-4 sm:grid-cols-2 dark:border-slate-800">
              <div>
                <label htmlFor="rem-snooze" className="block text-xs font-medium text-[#738294]">
                  Default Snooze Duration
                </label>
                <select
                  id="rem-snooze"
                  value={settings.snoozeDurationMinutes}
                  onChange={(e) =>
                    updateSettings({
                      snoozeDurationMinutes: Number(e.target.value) as 5 | 10 | 15 | 30,
                    })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>
              <div>
                <label htmlFor="rem-grace" className="block text-xs font-medium text-[#738294]">
                  Missed Grace Period
                </label>
                <select
                  id="rem-grace"
                  value={settings.missedGracePeriodMinutes}
                  onChange={(e) =>
                    updateSettings({
                      missedGracePeriodMinutes: Number(e.target.value) as 30 | 60 | 120,
                    })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={120}>120 minutes</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Sound & Voice Reminders (Speech Synthesis)
            </h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Reminder Chime Sound
                </p>
                <p className="text-xs text-[#738294]">Plays a gentle chime when a dose triggers.</p>
              </div>
              <input
                type="checkbox"
                aria-label="Enable reminder chime sound"
                checked={settings.soundEnabled}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
              />
            </div>

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label htmlFor="rem-tone" className="block text-xs font-medium text-[#738294]">
                  Sound Tone
                </label>
                <select
                  id="rem-tone"
                  value={settings.soundTone}
                  onChange={(e) =>
                    updateSettings({
                      soundTone: e.target.value as 'gentle_chime' | 'soft_bell' | 'clinical_pulse',
                    })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="gentle_chime">Gentle Chime</option>
                  <option value="soft_bell">Soft Bell</option>
                  <option value="clinical_pulse">Clinical Pulse</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handlePreviewSound}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-4 py-2 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Preview Sound</span>
              </button>
            </div>

            <div className="border-t border-[#E8EDF2] pt-4 space-y-3 dark:border-slate-800">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Voice Reminders (Text-to-Speech)
                  </p>
                  <p className="text-xs text-[#738294]">
                    Speaks dose reminders in English, Hindi, or Marathi.
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable voice reminders"
                  checked={settings.voiceRemindersEnabled}
                  onChange={(e) => updateSettings({ voiceRemindersEnabled: e.target.checked })}
                  className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
                />
              </div>

              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label htmlFor="rem-voice-lang" className="block text-xs font-medium text-[#738294]">
                    Voice Language
                  </label>
                  <select
                    id="rem-voice-lang"
                    value={settings.voiceLanguage}
                    onChange={(e) =>
                      updateSettings({ voiceLanguage: e.target.value as LanguageCode })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="en">English</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="mr">मराठी (Marathi)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-4 py-2 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Preview Voice</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Platform Limitations Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#E8EDF2] bg-white p-5 text-xs leading-relaxed text-[#4A5D70] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Info className="h-4.5 w-4.5 shrink-0 text-[#0D7377] mt-0.5 dark:text-teal-400" />
          <div>
            <p className="font-semibold text-[#172B3A] dark:text-slate-100">
              How background & push notifications work
            </p>
            <p className="mt-1">
              In-app reminders, chime audio, voice prompts, and desktop notifications work reliably while MediCare is open in your browser. Browsers suspend JavaScript timers when tabs or devices sleep, so true closed-app push delivery requires configuring Firebase Cloud Messaging (VAPID key) and a server-side Cloud Function scheduler.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
