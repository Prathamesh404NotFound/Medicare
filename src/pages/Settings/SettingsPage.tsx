import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, LogOut, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { useMediCare } from '../../context/MediCareContext';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { exportAccountBackupJson } from '../../utils/export';
import type { LanguageCode } from '../../types';

export function SettingsPage() {
  const { user, isDemo, updateProfile, changePassword, logout, deleteAccount } = useAuth();
  const {
    medicines,
    doses,
    prescriptions,
    healthRecords,
    caregivers,
    settings,
    updateSettings,
    pushToast,
  } = useMediCare();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [dob, setDob] = useState(user?.dateOfBirth || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [language, setLanguage] = useState<LanguageCode>(user?.preferredLanguage || 'en');
  const [timeZone, setTimeZone] = useState(user?.timeZone || 'UTC');

  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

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
      if (typeof reader.result === 'string') {
        updateProfile({ profileImage: reader.result });
        pushToast({ type: 'success', title: 'Profile picture updated' });
      }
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

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
            Settings & Preferences
          </h1>
          <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
            Manage your profile, security, reminders, privacy exports, and appearance.
          </p>
        </div>

        {/* Profile Settings */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
            Profile Settings
          </h2>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="flex items-center gap-4">
              {user?.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-2xl object-cover border border-[#E8EDF2]"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0D7377] text-lg font-bold text-white">
                  {user?.fullName?.charAt(0).toUpperCase() || 'M'}
                </div>
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="set-lang" className="block text-xs font-medium text-[#738294]">
                  Preferred language
                </label>
                <select
                  id="set-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="mr">मराठी (Marathi)</option>
                </select>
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#0D7377] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
            >
              Save Profile Changes
            </button>
          </form>
        </section>

        {/* Appearance */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
            Appearance & Display
          </h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-[#738294]">Switch between light healthcare canvas and dark mode.</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#E8EDF2] p-1 dark:border-slate-700">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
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
        </section>

        {/* Notification & Caregiver Alert Settings */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Notification & Privacy Controls
            </h2>
            <Link to="/reminders" className="text-xs font-semibold text-[#0D7377] hover:underline">
              Full Reminder Settings
            </Link>
          </div>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Notify authorized caregivers on missed doses</span>
            <input
              type="checkbox"
              checked={settings.caregiverMissedAlertsEnabled}
              onChange={(e) => updateSettings({ caregiverMissedAlertsEnabled: e.target.checked })}
              className="h-4.5 w-4.5 rounded border-slate-300 text-[#0D7377]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E8EDF2] pt-4 text-xs dark:border-slate-800">
            <div>
              <p className="font-medium text-sm text-[#172B3A] dark:text-slate-100">
                Privacy & Stored Records
              </p>
              <p className="text-[#738294]">
                {caregivers.filter((c) => c.status === 'active').length} active caregivers ·{' '}
                {prescriptions.length} stored prescriptions
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/caregivers"
                className="rounded-xl border border-[#E8EDF2] px-3.5 py-2 font-semibold hover:bg-slate-50 dark:border-slate-700"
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] px-3.5 py-2 font-semibold text-[#0D7377] hover:bg-slate-50 dark:border-slate-700 dark:text-teal-400"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Account Data (JSON)</span>
              </button>
            </div>
          </div>
        </section>

        {/* Security Settings */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
            Security & Account Actions
          </h2>

          {!isDemo && (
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
              >
                Change Password
              </button>
              {pwdMsg && (
                <p
                  className={`sm:col-span-3 text-xs ${
                    pwdMsg.ok ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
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
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E8EDF2] px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
            >
              <LogOut className="h-4 w-4" />
              <span>{isDemo ? 'Exit Demo Mode' : 'Log Out'}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete Account & Data</span>
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={confirmDeleteAccount}
        title="Delete Account Permanently?"
        description="This deletes your profile, medicines, dose history, prescriptions, health records, and caregiver configurations from this device."
        confirmLabel="Delete Permanently"
        destructive
        onCancel={() => setConfirmDeleteAccount(false)}
        onConfirm={() => {
          deleteAccount();
          setConfirmDeleteAccount(false);
          navigate('/');
        }}
      />
    </AppLayout>
  );
}
