import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, PlayCircle, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useAuth } from '../../context/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { t } = useTranslation();
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    const res = await login(values.email, values.password, Boolean(values.rememberMe));
    if (!res.ok) {
      setServerError(res.error || 'Unable to sign in.');
      return;
    }
    navigate('/dashboard');
  };

  const handleDemo = () => {
    loginDemo();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1319]">
      <PublicNavbar />
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6">
            <BrandLogo size="sm" />
            <h1 className="mt-4 font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              {t('auth.welcomeBack')}
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                {t('auth.email')}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  {t('auth.password')}
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#0D7377] hover:underline dark:text-teal-400"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...register('password')}
                  className="min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 pr-10 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#738294] hover:text-[#172B3A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                id="login-remember"
                type="checkbox"
                {...register('rememberMe')}
                className="h-4 w-4 rounded border-slate-300 text-[#0D7377] focus:ring-[#0D7377]"
              />
              <label htmlFor="login-remember" className="text-sm text-[#4A5D70] dark:text-slate-300">
                {t('auth.rememberMe')}
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] disabled:opacity-60 transition-colors"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t('auth.signIn')}</span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E8EDF2] dark:bg-slate-800" />
            <span className="text-xs text-[#738294]">or explore instantly</span>
            <div className="h-px flex-1 bg-[#E8EDF2] dark:bg-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleDemo}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0D7377]/30 bg-[#E6F4F6] px-4 py-2.5 text-sm font-semibold text-[#0D7377] hover:bg-[#D5EEF1] transition-colors dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t('auth.tryDemo')}</span>
          </button>

          <p className="mt-6 text-center text-sm text-[#738294] dark:text-slate-400">
            New to MediCare?{' '}
            <Link to="/register" className="font-semibold text-[#0D7377] hover:underline dark:text-teal-400">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
