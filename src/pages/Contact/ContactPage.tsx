import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Clock, Loader2, Mail, MessageSquare, Phone } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AppLayout } from '../../components/layout/AppLayout';
import { SUPPORT_CONFIG } from '../../constants/assets';
import { useAuth } from '../../context/AuthContext';
import { saveContactSubmission } from '../../services/storageService';
import { generateId } from '../../utils/crypto';

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name.'),
  email: z.string().email('Please enter a valid email address.'),
  subject: z.string().min(3, 'Please enter a subject.'),
  kind: z.enum(['support', 'feedback']),
  message: z.string().min(10, 'Message must be at least 10 characters.'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const { user } = useAuth();
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: user?.fullName || '',
      email: user?.email || '',
      subject: '',
      kind: 'support',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setErrorMsg(null);
    setSubmittedRef(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit your message.');
        return;
      }
      saveContactSubmission({
        id: generateId('cnt'),
        ...values,
        createdAt: new Date().toISOString(),
      });
      setSubmittedRef(data.referenceId || 'MC-SUPPORT');
      reset({
        name: user?.fullName || '',
        email: user?.email || '',
        subject: '',
        kind: values.kind,
        message: '',
      });
    } catch {
      setErrorMsg('Network error while submitting form.');
    }
  };

  const content = (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172B3A] sm:text-3xl dark:text-slate-100">
          Contact & Support
        </h1>
        <p className="mt-1.5 text-sm text-[#738294] dark:text-slate-400">
          Send a support request, report an issue, or share product feedback with the MediCare team.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-semibold text-[#172B3A] dark:text-slate-100">
            Send a Message
          </h2>

          {submittedRef && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Thank you. Your message has been received (Reference:{' '}
                <strong className="font-mono">{submittedRef}</strong>).
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cnt-name" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Name *
                </label>
                <input
                  id="cnt-name"
                  type="text"
                  {...register('name')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="cnt-email" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Email *
                </label>
                <input
                  id="cnt-email"
                  type="email"
                  {...register('email')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cnt-kind" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Inquiry Type
                </label>
                <select
                  id="cnt-kind"
                  {...register('kind')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="support">Technical Support</option>
                  <option value="feedback">Product Feedback</option>
                </select>
              </div>
              <div>
                <label htmlFor="cnt-subject" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Subject *
                </label>
                <input
                  id="cnt-subject"
                  type="text"
                  {...register('subject')}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {errors.subject && <p className="mt-1 text-xs text-red-600">{errors.subject.message}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="cnt-message" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                Message *
              </label>
              <textarea
                id="cnt-message"
                rows={4}
                {...register('message')}
                className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Submit Message</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-semibold text-[#172B3A] dark:text-slate-100">
              Support Channels
            </h2>
            <div className="mt-4 space-y-3 text-sm text-[#4A5D70] dark:text-slate-300">
              <div className="flex items-start gap-3">
                <Mail className="h-4.5 w-4.5 text-[#0D7377] shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-[#172B3A] dark:text-slate-100">Configured Email</p>
                  <p className="text-xs text-[#738294]">{SUPPORT_CONFIG.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-4.5 w-4.5 text-[#0D7377] shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-[#172B3A] dark:text-slate-100">Phone Channel</p>
                  <p className="text-xs text-[#738294]">{SUPPORT_CONFIG.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-4.5 w-4.5 text-[#0D7377] shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-[#172B3A] dark:text-slate-100">Support Hours</p>
                  <p className="text-xs text-[#738294]">{SUPPORT_CONFIG.hours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4.5 w-4.5 text-[#0D7377]" />
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Quick Support FAQ
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#4A5D70] dark:text-slate-300">
              <div>
                <p className="font-semibold text-[#172B3A] dark:text-slate-100">
                  Why didn't a background notification fire while my browser was closed?
                </p>
                <p className="mt-1">
                  Browser tabs only execute foreground timers while open. For reliable background alerts when the app is closed, Firebase Cloud Messaging (VAPID) and scheduled Cloud Functions are required.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#172B3A] dark:text-slate-100">
                  How do I export my records?
                </p>
                <p className="mt-1">
                  Visit Reports or Settings &gt; Privacy to download CSV dose/health histories or a full JSON backup anytime.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (user) {
    return <AppLayout>{content}</AppLayout>;
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1319]">
      <PublicNavbar />
      <div className="px-4 py-10 sm:px-6 lg:px-8">{content}</div>
    </div>
  );
}
