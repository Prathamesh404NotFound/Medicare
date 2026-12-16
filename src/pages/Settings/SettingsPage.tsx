import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Clock,
  Download,
  Info,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { useMediCare } from '../../context/MediCareContext';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { PWAInstallButton } from '../../components/common/PWAInstallButton';
import { exportAccountBackupJson } from '../../utils/export';
import { buildVoiceReminderText, playReminderTone, speakReminderText } from '../../utils/audioAndSpeech';
import type { LanguageCode } from '../../types';

type SettingsTab = 'account' | 'reminders' | 'appearance';

export function SettingsPage() {
  const { user, updateProfile, changePassword, logout, deleteAccount } = useAuth();
  const {
    dbSyncState,
    syncWorkspaceNow,
    medicines,
    doses,
    prescriptions,
    healthRecords,
    caregivers,
    settings,
    updateSettings,
    requestBrowserNotificationPermission,
    sendTestNotification,
    triggerReminderModal,
    pushToast,
  } = useMediCare();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab: SettingsTab =
    searchParams.get('tab') === 'reminders'
      ? 'reminders'
      : searchParams.get('tab') === 'appearance'
        ? 'appearance'
        : 'account';

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'reminders' || t === 'appearance' || t === 'account') {
      setActiveTab(t);
    }
  }, [searchParams]);

  const switchTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'account' ? {} : { tab });
  };

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [dob, setDob] = useState(user?.dateOfBirth || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [language, setLanguage] = useState<LanguageCode>(user?.preferredLanguage || 'en');
  const [timeZone, setTimeZone] = useState(user?.timeZone || 'UTC');

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setDob(user.dateOfBirth || '');
    setPhone(user.phone || '');
    setLanguage(user.preferredLanguage || 'en');
    setTimeZone(user.timeZone || 'UTC');
  }, [user]);

  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const permissionStatus =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    updateProfile({
      fullName: fullName.trim(),
      dateOfBirth: dob,
      phone: phone.trim() || undefined,
      preferredLanguage: language,
      timeZone,
    });
    pushToast({ type: 'success', title: 'Profile updated' });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compactUrl = canvas.toDataURL('image/jpeg', 0.82);
          updateProfile({ profileImage: compactUrl });
          pushToast({ type: 'success', title: 'Profile picture updated' });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (newPwd.length < 8) {
      setPwdMsg({ ok: false, text: 'New password must be at least 8 characters.' });
      return;
    }
    const res = await changePassword(currPwd, newPwd);
    if (!res.ok) {
      setPwdMsg({ ok: false, text: res.error || 'Could not update password.' });
      return;
    }
    setPwdMsg({ ok: true, text: 'Password updated successfully.' });
    setCurrPwd('');
    setNewPwd('');
  };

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
    const previewMed = medicines[0]?.medicineName || 'Vitamin D';
    const previewDose = medicines[0] ? `${medicines[0].dosage} ${medicines[0].dosageUnit}` : '1 capsule';
    const text = buildVoiceReminderText(previewMed, previewDose, settings.voiceLanguage);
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
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Settings &amp; Preferences
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Configure your profile, reminder audio channels, appearance, and account data exports.
            </p>
          </div>
          {doses.length > 0 && activeTab === 'reminders' && (
            <button
              type="button"
              onClick={() => triggerReminderModal(doses.find((d) => d.status !== 'taken') || doses[0])}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] whitespace-nowrap"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Preview Reminder Popup</span>
            </button>
          )}
        </div>

        {/* SaaS Settings Tab Bar */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="inline-flex flex-wrap gap-1 rounded-lg border border-[#E8EDF2] bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {[
            { id: 'account' as const, label: 'Account & Profile' },
            { id: 'reminders' as const, label: 'Reminders & Alerts' },
            { id: 'appearance' as const, label: 'Appearance & Data' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => switchTab(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-[#0D7377] text-white'
                  : 'text-[#4A5D70] hover:text-[#172B3A] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: ACCOUNT & PROFILE */}
        {activeTab === 'account' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Profile Information
              </h2>
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                <div className="flex items-center gap-4">
                  {user?.profileImage ? (
                    <img
                      src={user.profileImage}
                      alt={user.fullName}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-xl object-cover border border-[#E8EDF2]"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#0D7377] text-lg font-bold text-white">
                      {user?.fullName?.charAt(0).toUpperCase() || 'M'}
                    </div>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Update Profile Picture</span>
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="sr-only" />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="set-name" className="block text-xs font-medium text-[#738294]">
                      Full name
                    </label>
                    <input
                      id="set-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-dob" className="block text-xs font-medium text-[#738294]">
                      Date of birth
                    </label>
                    <input
                      id="set-dob"
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-phone" className="block text-xs font-medium text-[#738294]">
                      Contact number
                    </label>
                    <input
                      id="set-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-tz" className="block text-xs font-medium text-[#738294]">
                      Time zone
                    </label>
                    <input
                      id="set-tz"
                      type="text"
                      value={timeZone}
                      onChange={(e) => setTimeZone(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
                >
                  Save Profile Changes
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Security &amp; Session
              </h2>

              {user?.authProvider === 'google' ? (
                <div className="rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] p-4 text-xs text-[#4A5D70] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold text-[#172B3A] dark:text-slate-100">
                    Signed in with Google (Gmail)
                  </p>
                  <p className="mt-1">
                    Authenticated as <strong className="text-[#172B3A] dark:text-slate-100">{user.email}</strong>. Password and 2-step verification are managed through your Google Account.
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePasswordChange} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label htmlFor="sec-curr" className="block text-xs font-medium text-[#738294]">
                      Current password
                    </label>
                    <input
                      id="sec-curr"
                      type="password"
                      value={currPwd}
                      onChange={(e) => setCurrPwd(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="sec-new" className="block text-xs font-medium text-[#738294]">
                      New password (min 8 chars)
                    </label>
                    <input
                      id="sec-new"
                      type="password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
                  >
                    Change Password
                  </button>
                  {pwdMsg && (
                    <p className={`sm:col-span-3 text-xs ${pwdMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {pwdMsg.text}
                    </p>
                  )}
                </form>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E8EDF2] px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Account &amp; Data</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: REMINDERS & ALERTS (Consolidated from RemindersPage) */}
        {activeTab === 'reminders' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Notification Channels &amp; Timing
                </h2>

                <label className="flex items-center justify-between gap-4">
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
                </label>

                <label className="flex items-center justify-between gap-4 border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                      Notify Caregivers on Missed Doses
                    </p>
                    <p className="text-xs text-[#738294]">
                      Dispatch missed-dose updates to authorized caregivers.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.caregiverMissedAlertsEnabled}
                    onChange={(e) => updateSettings({ caregiverMissedAlertsEnabled: e.target.checked })}
                    className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                      Browser &amp; App Notifications
                    </p>
                    <p className="text-xs text-[#738294]">
                      Permission status: <strong className="capitalize">{permissionStatus}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sendTestNotification()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      <span>Test Notification</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void requestBrowserNotificationPermission()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      <span>{permissionStatus === 'granted' ? 'Notifications Enabled' : 'Enable Notifications'}</span>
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
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value={30}>30 minutes</option>
                      <option value={60}>60 minutes</option>
                      <option value={120}>120 minutes</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  Sound &amp; Voice Synthesis
                </h2>

                <label className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                      Reminder Chime Sound
                    </p>
                    <p className="text-xs text-[#738294]">Plays a chime when a dose triggers.</p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Enable reminder chime sound"
                    checked={settings.soundEnabled}
                    onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                    className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
                  />
                </label>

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
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="gentle_chime">Gentle Chime</option>
                      <option value="soft_bell">Soft Bell</option>
                      <option value="clinical_pulse">Clinical Pulse</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handlePreviewSound}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Preview Sound</span>
                  </button>
                </div>

                <div className="border-t border-[#E8EDF2] pt-4 space-y-3 dark:border-slate-800">
                  <label className="flex items-center justify-between gap-4">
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
                  </label>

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
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="en">English</option>
                        <option value="hi">हिन्दी (Hindi)</option>
                        <option value="mr">मराठी (Marathi)</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handlePreviewVoice}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Preview Voice</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-[#E8EDF2] bg-white p-4 text-xs leading-relaxed text-[#4A5D70] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Info className="h-4 w-4 shrink-0 text-[#0D7377] mt-0.5 dark:text-teal-400" />
              <p>
                In-app reminders, chime audio, voice prompts, and desktop notifications operate while MediCare is open. Closed-tab background push requires Firebase Cloud Messaging (VAPID) and scheduled Cloud Functions.
              </p>
            </div>
          </div>
        )}

        {/* TAB 3: APPEARANCE & DATA */}
        {activeTab === 'appearance' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Appearance &amp; Localization
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Theme</p>
                  <p className="text-xs text-[#738294]">Switch between light healthcare canvas and dark mode.</p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-[#E8EDF2] p-1 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => updateSettings({ theme: 'light' })}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                      settings.theme === 'light'
                        ? 'bg-[#0D7377] text-white'
                        : 'text-[#4A5D70] dark:text-slate-300'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ theme: 'dark' })}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                      settings.theme === 'dark'
                        ? 'bg-[#0D7377] text-white'
                        : 'text-[#4A5D70] dark:text-slate-300'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium">Interface Language</p>
                  <p className="text-xs text-[#738294]">Applied immediately across labels and reminders.</p>
                </div>
                <select
                  aria-label="Interface language"
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as LanguageCode;
                    setLanguage(nextLang);
                    updateProfile({ preferredLanguage: nextLang });
                    pushToast({ type: 'success', title: 'Language updated' });
                  }}
                  className="min-h-[38px] rounded-lg border border-[#E8EDF2] bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="mr">मराठी (Marathi)</option>
                </select>
              </div>
            </section>

            <section className="rounded-xl border border-[#E8EDF2] bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                    Web App Installation &amp; Cloud Sync
                  </h2>
                  <p className="mt-1 text-xs text-[#738294]">
                    {caregivers.filter((c) => c.status === 'active').length} active caregivers ·{' '}
                    {prescriptions.length} stored prescriptions · {doses.length} logged doses
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PWAInstallButton variant="compact" label="Install Web App" />
                  <button
                    type="button"
                    onClick={() => void syncWorkspaceNow()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EDF2] px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] dark:border-slate-700 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Sync Cloud Data</span>
                  </button>
                  <Link
                    to="/caregivers"
                    className="rounded-lg border border-[#E8EDF2] px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    Manage Caregivers
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      exportAccountBackupJson({
                        exportedAt: new Date().toISOString(),
                        medicines,
                        doses,
                        healthRecords,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7377] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Account Backup (JSON)</span>
                  </button>
                </div>
              </div>

              {(dbSyncState.status === 'permission-denied' || dbSyncState.status === 'quota-exceeded') &&
                dbSyncState.errorMessage && (
                  <div
                    role="alert"
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    {dbSyncState.errorMessage}
                  </div>
                )}
            </section>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteAccount}
        title="Delete Account Permanently?"
        description="This deletes your profile, medicines, dose history, prescriptions, health records, and caregiver configurations from your account and cloud database."
        confirmLabel="Delete Permanently"
        destructive
        onCancel={() => setConfirmDeleteAccount(false)}
        onConfirm={() => {
          void deleteAccount();
          setConfirmDeleteAccount(false);
          navigate('/');
        }}
      />
    </AppLayout>
  );
}
