import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { evaluatePasswordStrength } from '../../utils/scheduling';

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Please enter your full name.'),
    email: z.string().email('Please enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().min(1, 'Please select your date of birth.'),
    gender: z.string().optional(),
    phone: z.string().optional(),
    preferredLanguage: z.enum(['en', 'hi', 'mr']),
    acceptConsent: z.boolean().refine((v) => v === true, {
      message: 'Please accept the terms and privacy notice to continue.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { t } = useTranslation();
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      dateOfBirth: '',
      gender: '',
      phone: '',
      preferredLanguage: 'en',
      acceptConsent: false,
    },
  });

  const watchedPwd = watch('password') || '';
  const strength = evaluatePasswordStrength(watchedPwd);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    const res = await registerAccount({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      phone: values.phone,
      preferredLanguage: values.preferredLanguage,
    });

    if (!res.ok) {
      setServerError(res.error || 'Registration failed.');
      return;
    }
    navigate('/onboarding');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1319]">
      <PublicNavbar />
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <BrandLogo size="sm" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
            {t('auth.createAccount')}
          </h1>
          <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
            {t('auth.registerSubtitle')}
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.fullName')} *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  {...register('fullName')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.fullName.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="reg-email" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.email')} *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  {...register('email')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.password')} *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPwd ? 'text' : 'password'}
                    {...register('password')}
                    className="min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 pr-10 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#738294]"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {watchedPwd.length > 0 && (
                  <div className="mt-2">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded-full ${
                            strength.score >= lvl
                              ? strength.score <= 1
                                ? 'bg-red-500'
                                : strength.score === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-[#738294] capitalize">
                      Strength: {strength.label}
                    </p>
                  </div>
                )}
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.confirmPassword')} *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    {...register('confirmPassword')}
                    className="min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 pr-10 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#738294]"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reg-dob" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.dob')} *
                </label>
                <input
                  id="reg-dob"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  {...register('dateOfBirth')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.dateOfBirth.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-gender" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.gender')}
                </label>
                <select
                  id="reg-gender"
                  {...register('gender')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.phone')}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="+91 98000 00000"
                  {...register('phone')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="reg-lang" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.language')}
                </label>
                <select
                  id="reg-lang"
                  {...register('preferredLanguage')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="mr">मराठी (Marathi)</option>
                </select>
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#4A5D70] dark:text-slate-300">
                <input
                  type="checkbox"
                  {...register('acceptConsent')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0D7377] focus:ring-[#0D7377]"
                />
                <span>{t('auth.consentText')}</span>
              </label>
              {errors.acceptConsent && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.acceptConsent.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] disabled:opacity-60 transition-colors"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t('auth.registerButton')}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#738294] dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#0D7377] hover:underline dark:text-teal-400">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
