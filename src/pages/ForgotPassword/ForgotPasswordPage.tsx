import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useAuth } from '../../context/AuthContext';

const resetSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: { email: string }) => {
    const res = await requestPasswordReset(values.email);
    setStatusMessage(res.message);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1319]">
      <PublicNavbar />
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <BrandLogo size="sm" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
            Enter your registered email address to receive password reset instructions.
          </p>

          {statusMessage && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="reset-email" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Registered Email
              </label>
              <input
                id="reset-email"
                type="email"
                {...register('email')}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send Reset Instructions</span>
            </button>
          </form>

          <Link
            to="/login"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#0D7377] hover:underline dark:text-teal-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
