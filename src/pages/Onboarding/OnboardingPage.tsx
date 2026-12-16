import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useMediCare } from '../../context/MediCareContext';
import { calculateAgeFromDob } from '../../utils/scheduling';
import type { LanguageCode } from '../../types';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC',
];

export function OnboardingPage() {
  const { user, updateProfile } = useAuth();
  const { addEmergencyContact, pushToast } = useMediCare();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    user?.preferredLanguage || 'en',
  );
  const [timeZone, setTimeZone] = useState(
    user?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
  );
  const [emergencyName, setEmergencyName] = useState(user?.emergencyContactName || '');
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergencyContactPhone || '');

  useEffect(() => {
    if (searchParams.get('autostart') === '1' && user) {
      updateProfile({ onboardingCompleted: true });
      navigate('/dashboard', { replace: true });
    }
  }, [searchParams, user, updateProfile, navigate]);

  const age = calculateAgeFromDob(dateOfBirth);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !dateOfBirth) {
      pushToast({ type: 'error', title: 'Please complete your name and date of birth.' });
      return;
    }

    updateProfile({
      fullName: fullName.trim(),
      dateOfBirth,
      phone: phone.trim() || undefined,
      preferredLanguage,
      timeZone,
      emergencyContactName: emergencyName.trim() || undefined,
      emergencyContactPhone: emergencyPhone.trim() || undefined,
      onboardingCompleted: true,
    });

    if (emergencyName.trim() && emergencyPhone.trim()) {
      addEmergencyContact({
        name: emergencyName.trim(),
        relationship: 'Emergency Contact',
        phone: emergencyPhone.trim(),
        isPrimary: true,
      });
    }

    pushToast({ type: 'success', title: 'Profile setup complete' });
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] px-4 py-10 dark:bg-[#0B1319]">
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E8EDF2] bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo size="sm" />
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7377] dark:text-teal-400">
            <CheckCircle2 className="h-4 w-4" />
            Profile Setup
          </span>
        </div>

        <h1 className="mt-5 font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
          Personalize your reminder schedule
        </h1>
        <p className="mt-1.5 text-sm text-[#738294] dark:text-slate-400">
          Confirm your time zone and optional emergency contact so MediCare calculates dose times accurately.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="onb-name" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Full name *
              </label>
              <input
                id="onb-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="onb-dob" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Date of birth *
              </label>
              <input
                id="onb-dob"
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {age !== null && (
                <p className="mt-1 font-mono text-xs text-[#0D7377] tabular-nums dark:text-teal-400">
                  Calculated age: {age} years
                </p>
              )}
            </div>

            <div>
              <label htmlFor="onb-phone" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Contact number (optional)
              </label>
              <input
                id="onb-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="onb-lang" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Preferred language
              </label>
              <select
                id="onb-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="mr">मराठी (Marathi)</option>
              </select>
            </div>

            <div>
              <label htmlFor="onb-tz" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Time zone
              </label>
              <select
                id="onb-tz"
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {Array.from(new Set([timeZone, ...COMMON_TIMEZONES])).map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
              Emergency Contact (Optional)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onb-ec-name" className="block text-xs font-medium text-[#738294] dark:text-slate-400">
                  Contact name
                </label>
                <input
                  id="onb-ec-name"
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="onb-ec-phone" className="block text-xs font-medium text-[#738294] dark:text-slate-400">
                  Contact phone
                </label>
                <input
                  id="onb-ec-phone"
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                updateProfile({ onboardingCompleted: true });
                navigate('/dashboard');
              }}
              className="min-h-[44px] rounded-xl border border-[#E8EDF2] px-4 py-2 text-sm font-medium text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Skip for now
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D7377] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
            >
              <span>Complete Setup</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
