import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../../components/common/BrandLogo';
import { PWAInstallButton } from '../../components/common/PWAInstallButton';
import { useAuth } from '../../context/AuthContext';
import { evaluatePasswordStrength } from '../../utils/scheduling';
import type { LanguageCode } from '../../types';

export type AuthMode = 'login' | 'register' | 'reset';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  rememberMe: z.boolean().optional(),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Please enter your full name.'),
    email: z.string().email('Please enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().min(1, 'Please select your date of birth.'),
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

const resetSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

export function AuthPage({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const { t } = useTranslation();
  const {
    login,
    loginWithGoogle,
    authConfigured,
    register: registerAccount,
    requestPasswordReset,
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setServerError(null);
    setResetMessage(null);
  }, [initialMode]);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      dateOfBirth: '',
      phone: '',
      preferredLanguage: 'en',
      acceptConsent: false,
    },
  });

  const resetForm = useForm<{ email: string }>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: '' },
  });

  const watchedRegPwd = registerForm.watch('password') || '';
  const strength = evaluatePasswordStrength(watchedRegPwd);

  const handleLogin = async (values: LoginFormValues) => {
    setServerError(null);
    const res = await login(values.email, values.password, Boolean(values.rememberMe));
    if (!res.ok) {
      setServerError(res.error || 'Unable to sign in.');
      return;
    }
    navigate('/dashboard');
  };

  const handleRegister = async (values: RegisterFormValues) => {
    setServerError(null);
    const res = await registerAccount({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      dateOfBirth: values.dateOfBirth,
      phone: values.phone,
      preferredLanguage: values.preferredLanguage as LanguageCode,
    });
    if (!res.ok) {
      setServerError(res.error || 'Registration failed.');
      return;
    }
    navigate('/dashboard');
  };

  const handleReset = async (values: { email: string }) => {
    setServerError(null);
    setResetMessage(null);
    const res = await requestPasswordReset(values.email);
    if (!res.ok) {
      setServerError(res.message);
      return;
    }
    setResetMessage(res.message);
  };

  const handleGoogleSignIn = async () => {
    setServerError(null);
    setResetMessage(null);
    setGoogleLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res.ok) {
        setServerError(res.error || 'Unable to sign in with Google.');
        return;
      }
      if (!res.redirected) {
        navigate('/dashboard');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#172B3A] dark:bg-[#0B1319] dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          {/* Left SaaS Workspace Summary Column */}
          <div className="flex flex-col justify-between border-b border-[#E8EDF2] bg-[#F7F9FC] p-7 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-9 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <div className="flex items-center justify-between gap-3">
                <BrandLogo />
                <PWAInstallButton variant="compact" label="Install App" />
              </div>
              <p className="mt-6 text-xs font-medium text-[#738294] dark:text-slate-400">
                Medication &amp; Adherence Workspace
              </p>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#172B3A] dark:text-slate-50">
                Sign in to your MediCare workspace
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5D70] dark:text-slate-300">
                Manage daily schedules, audio reminders, prescription records, health vitals, and caregiver permissions in one private console.
              </p>

              <ul className="mt-7 space-y-4 border-t border-[#E8EDF2] pt-6 dark:border-slate-800">
                <li className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
                    <BellRing className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      Schedules &amp; Audio Reminders
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#738294] dark:text-slate-400">
                      Track daily doses, snoozes, refill thresholds, and voice alerts in English, Hindi, or Marathi.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      Prescriptions, Vitals &amp; Reports
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#738294] dark:text-slate-400">
                      Store prescription documents, blood pressure and sugar logs, and export clinician-ready summaries.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      Permission-Scoped Caregivers
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#738294] dark:text-slate-400">
                      Share adherence updates with trusted family members with instant revocation and audit logs.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="mt-8 flex items-start gap-2.5 border-t border-[#E8EDF2] pt-5 text-xs text-[#738294] dark:border-slate-800 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0D7377] mt-0.5 dark:text-teal-400" aria-hidden="true" />
              <span>
                Personal record-keeping workspace only. Never recommends dosages or replaces clinical advice.
              </span>
            </div>
          </div>

          {/* Right Authentication Console */}
          <div className="p-6 sm:p-8 lg:col-span-7 lg:p-9">
            {/* Segmented Mode Tabs */}
            <div
              role="tablist"
              aria-label="Workspace authentication mode"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] p-1 dark:border-slate-800 dark:bg-slate-800/70"
            >
              {[
                { id: 'login' as const, label: 'Sign In' },
                { id: 'register' as const, label: 'Create Account' },
                { id: 'reset' as const, label: 'Reset Password' },
              ].map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setMode(tab.id);
                      setServerError(null);
                      setResetMessage(null);
                    }}
                    className={`min-h-[36px] rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#172B3A] shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-[#738294] hover:text-[#172B3A] dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {!authConfigured && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Firebase Authentication environment variables are not configured. Set VITE_FIREBASE_* values in .env to enable sign-in.
                </span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            {(mode === 'login' || mode === 'register') && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#DCE4EC] bg-white px-4 py-2.5 text-sm font-semibold text-[#172B3A] shadow-2xs hover:bg-[#F7F9FC] hover:border-[#C2CFD9] disabled:opacity-60 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/80"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#0D7377]" aria-hidden="true" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.55-5.15 3.55-8.65Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.28a12 12 0 0 0 0 10.74l4-3.09Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  <span>{t('auth.continueWithGoogle')}</span>
                </button>

                <div className="relative my-5 flex items-center">
                  <div className="flex-grow border-t border-[#E8EDF2] dark:border-slate-800" />
                  <span className="mx-3 shrink-0 text-[11px] font-medium text-[#738294] dark:text-slate-400">
                    {t('auth.orContinueWithEmail')}
                  </span>
                  <div className="flex-grow border-t border-[#E8EDF2] dark:border-slate-800" />
                </div>
              </div>
            )}

            {/* SIGN IN FORM */}
            {mode === 'login' && (
              <form
                onSubmit={loginForm.handleSubmit(handleLogin)}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <label htmlFor="auth-login-email" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                    {t('auth.email')}
                  </label>
                  <input
                    id="auth-login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@domain.com"
                    {...loginForm.register('email')}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  {loginForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-login-pwd" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.password')}
                    </label>
                    <button
                      type="button"
                      onClick={() => setMode('reset')}
                      className="text-xs font-medium text-[#0D7377] hover:underline dark:text-teal-400"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-login-pwd"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      {...loginForm.register('password')}
                      className="min-h-[42px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3.5 py-2 pr-10 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#738294] hover:text-[#172B3A]"
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#4A5D70] dark:text-slate-300">
                  <input
                    type="checkbox"
                    {...loginForm.register('rememberMe')}
                    className="h-4 w-4 rounded border-slate-300 text-[#0D7377] focus:ring-[#0D7377]"
                  />
                  <span>{t('auth.rememberMe')}</span>
                </label>

                <button
                  type="submit"
                  disabled={loginForm.formState.isSubmitting}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F1E2A] disabled:opacity-60 transition-colors dark:bg-[#0D7377] dark:hover:bg-[#0A5C5F]"
                >
                  {loginForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t('auth.signIn')}</span>
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form
                onSubmit={registerForm.handleSubmit(handleRegister)}
                className="mt-5 space-y-3.5"
                noValidate
              >
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="auth-reg-name" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.fullName')} *
                    </label>
                    <input
                      id="auth-reg-name"
                      type="text"
                      {...registerForm.register('fullName')}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    {registerForm.formState.errors.fullName && (
                      <p className="mt-1 text-xs text-red-600">{registerForm.formState.errors.fullName.message}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="auth-reg-email" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.email')} *
                    </label>
                    <input
                      id="auth-reg-email"
                      type="email"
                      {...registerForm.register('email')}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    {registerForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-red-600">{registerForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="auth-reg-pwd" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.password')} *
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="auth-reg-pwd"
                        type={showPwd ? 'text' : 'password'}
                        {...registerForm.register('password')}
                        className="min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 pr-9 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#738294]"
                      >
                        {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {watchedRegPwd.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#738294] capitalize">
                        Strength: {strength.label}
                      </p>
                    )}
                    {registerForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-red-600">{registerForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="auth-reg-confirm" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.confirmPassword')} *
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="auth-reg-confirm"
                        type={showConfirm ? 'text' : 'password'}
                        {...registerForm.register('confirmPassword')}
                        className="min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 pr-9 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#738294]"
                      >
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {registerForm.formState.errors.confirmPassword && (
                      <p className="mt-1 text-xs text-red-600">
                        {registerForm.formState.errors.confirmPassword.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="auth-reg-dob" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.dob')} *
                    </label>
                    <input
                      id="auth-reg-dob"
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      {...registerForm.register('dateOfBirth')}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    {registerForm.formState.errors.dateOfBirth && (
                      <p className="mt-1 text-xs text-red-600">
                        {registerForm.formState.errors.dateOfBirth.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="auth-reg-lang" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                      {t('auth.language')}
                    </label>
                    <select
                      id="auth-reg-lang"
                      {...registerForm.register('preferredLanguage')}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                      <option value="mr">मराठी (Marathi)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="flex items-start gap-2 text-xs leading-relaxed text-[#4A5D70] dark:text-slate-300">
                    <input
                      type="checkbox"
                      {...registerForm.register('acceptConsent')}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0D7377]"
                    />
                    <span>{t('auth.consentText')}</span>
                  </label>
                  {registerForm.formState.errors.acceptConsent && (
                    <p className="mt-1 text-xs text-red-600">
                      {registerForm.formState.errors.acceptConsent.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={registerForm.formState.isSubmitting}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F1E2A] disabled:opacity-60 transition-colors dark:bg-[#0D7377] dark:hover:bg-[#0A5C5F]"
                >
                  {registerForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Create Personal Workspace</span>
                </button>
              </form>
            )}

            {/* RESET PASSWORD FORM */}
            {mode === 'reset' && (
              <form
                onSubmit={resetForm.handleSubmit(handleReset)}
                className="mt-6 space-y-4"
                noValidate
              >
                <p className="text-xs leading-relaxed text-[#738294] dark:text-slate-400">
                  Enter your registered workspace email to receive a password reset link.
                </p>

                {resetMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{resetMessage}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-reset-email" className="block text-xs font-semibold text-[#172B3A] dark:text-slate-200">
                    Registered Email
                  </label>
                  <input
                    id="auth-reset-email"
                    type="email"
                    {...resetForm.register('email')}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#DCE4EC] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  {resetForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-red-600">{resetForm.formState.errors.email.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={resetForm.formState.isSubmitting}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F1E2A] disabled:opacity-60 dark:bg-[#0D7377] dark:hover:bg-[#0A5C5F]"
                >
                  {resetForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Send Reset Link</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
