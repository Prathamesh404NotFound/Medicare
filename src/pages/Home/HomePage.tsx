import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Lock,
  Pill,
  Play,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { BrandLogo } from '../../components/common/BrandLogo';
import { MedicalDisclaimer } from '../../components/common/MedicalDisclaimer';
import { SUPPORT_CONFIG } from '../../constants/assets';
import { useAuth } from '../../context/AuthContext';

type PreviewTab = 'schedule' | 'analytics' | 'vitals' | 'caregivers';

export function HomePage() {
  const { loginDemo } = useAuth();
  const navigate = useNavigate();

  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTab>('schedule');
  const [previewTaken, setPreviewTaken] = useState<Record<string, boolean>>({
    vitd: true,
    para: false,
    calc: false,
  });
  const [previewRange, setPreviewRange] = useState<'7d' | '30d'>('7d');
  const [previewPerms, setPreviewPerms] = useState({
    viewSchedule: true,
    viewDoseStatus: true,
    receiveMissedAlerts: true,
    maskMedicineNames: true,
  });
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleStartDemo = (targetRoute = '/dashboard') => {
    loginDemo();
    navigate(targetRoute);
  };

  const sampleDoses = [
    { id: 'vitd', name: 'Vitamin D', form: '1 capsule · After breakfast', time: '08:00', stock: '24 left' },
    { id: 'para', name: 'Paracetamol', form: '1 tablet · After lunch', time: '14:00', stock: '4 left · Low' },
    { id: 'calc', name: 'Calcium', form: '1 tablet · After dinner', time: '21:00', stock: '18 left' },
  ];

  const takenCount = Object.values(previewTaken).filter(Boolean).length;
  const liveAdherencePct = Math.round(((17 + takenCount) / 20) * 100);

  const modules = [
    {
      index: '01',
      title: 'Smart Medicine Reminders',
      route: '/reminders',
      icon: BellRing,
      goal: 'Eliminate missed afternoon or evening doses without noisy alert fatigue.',
      mechanism:
        'Chronological Morning, Afternoon, Evening, and Night buckets paired with configurable snooze windows (10m / 15m / 30m), Web Audio chimes, and Speech Synthesis voice prompts.',
      outcome: 'Browser notifications and audio prompts across English, Hindi, and Marathi.',
      specs: [
        { label: 'Channels', value: 'In-app modal · Web Audio · Speech Synthesis · Desktop Push' },
        { label: 'Snooze presets', value: '5, 10, 15, or 30 minutes' },
        { label: 'Grace window', value: 'Configurable 30–120 min before Missed status' },
      ],
    },
    {
      index: '02',
      title: 'Regimen & Inventory Tracking',
      route: '/medicines',
      icon: Pill,
      goal: 'Keep multi-medicine schedules, meal timing, and stock thresholds organized in one ledger.',
      mechanism:
        'Supports daily multi-time, interval (every N hours), selected weekday, and custom schedules with automatic refill decrement and expiry warnings.',
      outcome: 'Low-stock alerts trigger before supplies run out, with one-click restocking.',
      specs: [
        { label: 'Schedule types', value: 'Daily · Interval (hrs) · Weekly · Selected weekdays' },
        { label: 'History rule', value: 'Schedule edits only affect today forward; past logs stay intact' },
        { label: 'Inventory alerts', value: 'Configurable low-stock threshold + 30-day expiry window' },
      ],
    },
    {
      index: '03',
      title: 'Prescription Vault',
      route: '/prescriptions',
      icon: FileText,
      goal: 'Reference doctor instructions and uploaded scripts alongside active regimens.',
      mechanism:
        'User-scoped document storage supporting PDF, JPG, and PNG uploads with a built-in zoomable viewer, doctor metadata, and manual dosage notes.',
      outcome: 'Instant clinic-ready retrieval and download without mixing accounts.',
      specs: [
        { label: 'Supported formats', value: 'PDF · JPG · JPEG · PNG' },
        { label: 'Viewer controls', value: '50%–200% zoom · Direct download · Confirmed delete' },
        { label: 'Scope', value: 'Strictly isolated per authenticated account ID' },
      ],
    },
    {
      index: '04',
      title: 'Health Vitals Monitoring',
      route: '/health',
      icon: Activity,
      goal: 'Track blood pressure, blood sugar, and weight measurements alongside adherence trends.',
      mechanism:
        'Structured measurement forms (systolic/diastolic, fasting/post-meal context, kg/lb) charted over 7-day, 30-day, 3-month, 6-month, and 1-year ranges.',
      outcome: 'Clear chronological records ready for CSV export before appointments.',
      specs: [
        { label: 'Metrics tracked', value: 'Blood Pressure (mmHg) · Blood Sugar (mg/dL, mmol/L) · Weight' },
        { label: 'Chart windows', value: '7d · 30d · 3m · 6m · 1y' },
        { label: 'Boundary', value: 'Personal logging only; non-diagnostic display' },
      ],
    },
    {
      index: '05',
      title: 'Caregiver Access Controls',
      route: '/caregivers',
      icon: Users,
      goal: 'Share missed-dose awareness with family members without exposing sensitive medicine names.',
      mechanism:
        'Invite-code authorization with granular per-permission switches, real-time access preview, audit log entries, and instant revocation.',
      outcome: 'Caregivers see only the exact scope you approve, revocable in one click.',
      specs: [
        { label: 'Permission scopes', value: 'Schedule · Dose Status · Missed Alerts · Reports' },
        { label: 'Privacy safeguard', value: 'Optional medicine-name masking in missed-dose alerts' },
        { label: 'Governance', value: 'Timestamped permission audit log + instant revoke' },
      ],
    },
    {
      index: '06',
      title: 'Adherence Reports & Insights',
      route: '/reports',
      icon: BarChart3,
      goal: 'Turn daily dose logs into verifiable weekly and monthly adherence summaries.',
      mechanism:
        'Deterministic adherence formula (Taken / Eligible × 100), calendar grid, medicine-wise breakdown, CSV/Print export, and optional Gemini 4 Carbon schedule analysis.',
      outcome: 'Quantifiable consistency metrics and structured questions for clinic visits.',
      specs: [
        { label: 'Calculation', value: 'Taken ÷ Eligible past/due doses (excludes future upcoming)' },
        { label: 'Exports', value: 'CSV spreadsheet · Print-formatted PDF summary · JSON backup' },
        { label: 'AI Analyzer', value: 'Optional server-side Gemini 4 Carbon schedule insights' },
      ],
    },
  ];

  const activeModule = modules[activeModuleIndex];

  const faqs = [
    {
      q: 'Does MediCare recommend dosages or replace my doctor?',
      a: 'No. MediCare is a personal schedule, reminder, and record-keeping workspace. It never recommends dosages, diagnoses conditions, or replaces professional medical advice.',
    },
    {
      q: 'Can I explore the full workspace before creating an account?',
      a: 'Yes. Launch Live Demo opens the complete workspace with isolated fictional sample records across Dashboard, Medicines, Reminders, Prescriptions, Health Records, Reports, and Caregivers.',
    },
    {
      q: 'How do caregiver permissions protect privacy?',
      a: 'Every permission is toggled individually (schedule, status, missed alerts, reports). Medicine names are hidden from missed-dose alerts by default unless you explicitly enable sharing them, and access can be revoked anytime.',
    },
    {
      q: 'What happens to past dose history if I edit a medicine schedule?',
      a: 'Past dose records remain preserved as logged. Schedule updates apply only from today forward so historical adherence reports remain accurate.',
    },
  ];

  const analyticsWeekly = [
    { day: 'Thu', pct: 100 },
    { day: 'Fri', pct: 67 },
    { day: 'Sat', pct: 100 },
    { day: 'Sun', pct: 100 },
    { day: 'Mon', pct: 67 },
    { day: 'Tue', pct: 100 },
    { day: 'Wed', pct: Math.round((takenCount / 3) * 100) },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#172B3A] dark:bg-[#0B1319] dark:text-slate-100">
      <PublicNavbar />

      {/* Section 1: Product-Led SaaS Hero + Interactive Live Workspace Console */}
      <section id="product" className="border-b border-[#E8EDF2] bg-white pt-10 pb-14 sm:pt-14 sm:pb-18 dark:border-slate-800 dark:bg-[#0B1319]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-medium tracking-wide text-[#738294] dark:text-slate-400">
              Medication Scheduling <span aria-hidden="true">·</span> Adherence Analytics <span aria-hidden="true">·</span> Caregiver Permissions
            </p>
            <h1
              style={{ textWrap: 'balance', fontSize: 'clamp(2.1rem, 3.8vw, 3.25rem)' }}
              className="mt-3 font-display font-bold leading-[1.12] tracking-tight text-[#172B3A] dark:text-slate-50"
            >
              Take Control of Your Health, One Reminder at a Time.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#4A5D70] dark:text-slate-300">
              Manage your medicines, stay on schedule, track your health, and keep your loved ones informed with MediCare.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0D7377] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => handleStartDemo('/dashboard')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#DCE4EC] bg-white px-5 py-2.5 text-sm font-semibold text-[#172B3A] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Play className="h-3.5 w-3.5 text-[#0D7377] dark:text-teal-400" aria-hidden="true" />
                <span>Try Demo Mode</span>
              </button>
              <a
                href="#features"
                className="inline-flex min-h-[44px] items-center justify-center px-3 py-2.5 text-sm font-medium text-[#4A5D70] hover:text-[#0D7377] whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-teal-400"
              >
                Explore Features
              </a>
            </div>
          </div>

          {/* Interactive SaaS Product Console Frame */}
          <div className="mt-10 overflow-hidden rounded-xl border border-[#DCE4EC] bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {/* Console Chrome Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EDF2] bg-[#F7F9FC] px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-3 text-xs text-[#4A5D70] dark:text-slate-300">
                <span className="font-display font-semibold text-[#172B3A] dark:text-slate-100">
                  MediCare Workspace
                </span>
                <span aria-hidden="true">/</span>
                <span className="font-mono text-[#738294] dark:text-slate-400">
                  Interactive Sandbox Preview
                </span>
              </div>

              <div className="flex items-center gap-4">
                <span className="hidden sm:inline font-mono text-xs text-[#738294] tabular-nums dark:text-slate-400">
                  7-Day Adherence: <strong className="text-[#0D7377] dark:text-teal-400">{liveAdherencePct}%</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleStartDemo('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0D7377] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open Full Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Console Body: Left Rail + Interactive View */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <aside className="border-b border-[#E8EDF2] bg-[#F7F9FC]/60 p-3 lg:col-span-3 lg:border-b-0 lg:border-r lg:p-4 dark:border-slate-800 dark:bg-slate-950/30">
                <p className="px-2.5 pb-2 text-xs font-medium text-[#738294] dark:text-slate-400">
                  Workspace Views
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
                  {(
                    [
                      { id: 'schedule', label: 'Daily Schedule', icon: Clock },
                      { id: 'analytics', label: 'Adherence Reports', icon: BarChart3 },
                      { id: 'vitals', label: 'Vitals Ledger', icon: Activity },
                      { id: 'caregivers', label: 'Caregiver Access', icon: Users },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activePreviewTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePreviewTab(tab.id)}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-white text-[#0D7377] border border-[#DCE4EC] dark:bg-slate-900 dark:text-teal-400 dark:border-slate-700'
                            : 'text-[#4A5D70] hover:bg-white/70 hover:text-[#172B3A] dark:text-slate-400 dark:hover:bg-slate-900/60 dark:hover:text-slate-200'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 hidden border-t border-[#E8EDF2] pt-4 lg:block dark:border-slate-800">
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-[#738294] dark:text-slate-400">Active Regimens</dt>
                      <dd className="font-mono font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">3</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#738294] dark:text-slate-400">Logged Today</dt>
                      <dd className="font-mono font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">{takenCount} / 3</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#738294] dark:text-slate-400">Low Stock Alerts</dt>
                      <dd className="font-mono font-semibold text-amber-700 tabular-nums dark:text-amber-400">1</dd>
                    </div>
                  </dl>
                </div>
              </aside>

              <div className="p-5 sm:p-6 lg:col-span-9">
                {activePreviewTab === 'schedule' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                          Today&apos;s Dose Queue
                        </h2>
                        <p className="text-xs text-[#738294] dark:text-slate-400">
                          Click any action below to update adherence metrics in real time
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#0D7377] tabular-nums dark:text-teal-400">
                        {takenCount}/3 Taken · {liveAdherencePct}% Weekly
                      </span>
                    </div>

                    <div className="mt-2 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                      {sampleDoses.map((item) => {
                        const taken = previewTaken[item.id];
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <span className="font-mono text-xs font-semibold text-[#0D7377] tabular-nums w-12 shrink-0 dark:text-teal-400">
                                {item.time}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#738294] dark:text-slate-400">
                                  {item.form} <span aria-hidden="true">·</span> {item.stock}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span
                                className={`text-xs font-medium ${
                                  taken
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-[#738294] dark:text-slate-400'
                                }`}
                              >
                                {taken ? 'Logged Taken' : 'Scheduled'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewTaken((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                                }
                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                  taken
                                    ? 'border border-[#DCE4EC] bg-[#F7F9FC] text-[#172B3A] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                    : 'bg-[#0D7377] text-white hover:bg-[#0A5C5F]'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{taken ? 'Undo' : 'Mark Taken'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activePreviewTab === 'analytics' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                          Adherence Consistency
                        </h2>
                        <p className="text-xs text-[#738294] dark:text-slate-400">
                          Calculated strictly from eligible past &amp; due doses
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] p-0.5 dark:border-slate-700 dark:bg-slate-800">
                        {(['7d', '30d'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setPreviewRange(r)}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                              previewRange === r
                                ? 'bg-white text-[#172B3A] shadow-xs dark:bg-slate-900 dark:text-slate-100'
                                : 'text-[#738294] hover:text-[#172B3A] dark:text-slate-400'
                            }`}
                          >
                            {r === '7d' ? 'Weekly (7d)' : 'Monthly (30d)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-7 items-end gap-2 h-32 border-b border-[#E8EDF2] pb-3 dark:border-slate-800">
                      {analyticsWeekly.map((d) => {
                        const val = previewRange === '30d' ? Math.min(100, d.pct + 4) : d.pct;
                        return (
                          <div key={d.day} className="flex h-full flex-col items-center justify-end gap-1.5">
                            <span className="font-mono text-[11px] text-[#738294] tabular-nums">{val}%</span>
                            <div
                              className="w-full max-w-[34px] rounded-t-md bg-[#0D7377] transition-all"
                              style={{ height: `${Math.max(12, Math.round(val * 0.72))}%` }}
                            />
                            <span className="text-[11px] font-medium text-[#4A5D70] dark:text-slate-400">{d.day}</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
                      <div>
                        <p className="text-[#738294]">Vitamin D</p>
                        <p className="mt-0.5 font-mono font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">
                          100% (7/7)
                        </p>
                      </div>
                      <div>
                        <p className="text-[#738294]">Paracetamol</p>
                        <p className="mt-0.5 font-mono font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">
                          {previewTaken.para ? '86% (6/7)' : '71% (5/7)'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#738294]">Calcium</p>
                        <p className="mt-0.5 font-mono font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">
                          100% (6/6)
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activePreviewTab === 'vitals' && (
                  <div>
                    <div className="flex items-center justify-between gap-3 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                          Personal Health Measurements
                        </h2>
                        <p className="text-xs text-[#738294] dark:text-slate-400">
                          User-recorded readings (informational ledger, non-diagnostic)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartDemo('/health')}
                        className="text-xs font-semibold text-[#0D7377] hover:underline whitespace-nowrap shrink-0 dark:text-teal-400"
                      >
                        Log Reading in Demo →
                      </button>
                    </div>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E8EDF2] text-[#738294] dark:border-slate-800">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Metric</th>
                            <th className="py-2.5 pr-4 font-medium">Latest Value</th>
                            <th className="py-2.5 pr-4 font-medium">Context</th>
                            <th className="py-2.5 text-right font-medium">Recorded</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-[#172B3A] dark:text-slate-100">Blood Pressure</td>
                            <td className="py-3 pr-4 font-mono tabular-nums">120/79 mmHg</td>
                            <td className="py-3 pr-4 text-[#738294]">Morning seated check</td>
                            <td className="py-3 text-right font-mono text-[#738294] tabular-nums">Dec 16, 08:20</td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-[#172B3A] dark:text-slate-100">Blood Sugar</td>
                            <td className="py-3 pr-4 font-mono tabular-nums">128 mg/dL</td>
                            <td className="py-3 pr-4 text-[#738294]">After meal</td>
                            <td className="py-3 text-right font-mono text-[#738294] tabular-nums">Dec 15, 13:15</td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-[#172B3A] dark:text-slate-100">Body Weight</td>
                            <td className="py-3 pr-4 font-mono tabular-nums">71.9 kg</td>
                            <td className="py-3 pr-4 text-[#738294]">Weekly check-in</td>
                            <td className="py-3 text-right font-mono text-[#738294] tabular-nums">Dec 16, 07:30</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activePreviewTab === 'caregivers' && (
                  <div>
                    <div className="flex items-center justify-between gap-3 border-b border-[#E8EDF2] pb-4 dark:border-slate-800">
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                          Caregiver Access Matrix — Ananya Jadhav
                        </h2>
                        <p className="text-xs text-[#738294] dark:text-slate-400">
                          Toggle permissions to preview what the caregiver receives
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartDemo('/caregivers')}
                        className="text-xs font-semibold text-[#0D7377] hover:underline whitespace-nowrap shrink-0 dark:text-teal-400"
                      >
                        Manage Access →
                      </button>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {(
                        [
                          { key: 'viewSchedule', label: 'View permitted schedule' },
                          { key: 'viewDoseStatus', label: 'View dose completion status' },
                          { key: 'receiveMissedAlerts', label: 'Receive missed-dose alerts' },
                          { key: 'maskMedicineNames', label: 'Mask medicine names in alerts' },
                        ] as const
                      ).map((perm) => (
                        <label
                          key={perm.key}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2.5 text-xs font-medium text-[#172B3A] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200"
                        >
                          <span>{perm.label}</span>
                          <input
                            type="checkbox"
                            checked={previewPerms[perm.key]}
                            onChange={(e) =>
                              setPreviewPerms((p) => ({ ...p, [perm.key]: e.target.checked }))
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#0D7377]"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-4 rounded-lg border border-[#E8EDF2] bg-white px-4 py-3 text-xs text-[#4A5D70] dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                      <span className="font-semibold text-[#172B3A] dark:text-slate-100">Caregiver Alert Payload: </span>
                      {previewPerms.receiveMissedAlerts
                        ? previewPerms.maskMedicineNames
                          ? '"A scheduled afternoon dose (14:00) was marked missed." (Medicine name hidden)'
                          : '"Paracetamol (14:00) was marked missed."'
                        : 'Missed-dose notifications disabled for this caregiver.'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Platform Modules Workbench */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl dark:text-slate-50">
              Platform Modules &amp; Workflows
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4A5D70] sm:text-base dark:text-slate-300">
              Inspect each workspace capability, data integrity rule, and supported export format.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Module Selector List */}
            <div className="space-y-2 lg:col-span-5">
              {modules.map((mod, idx) => {
                const Icon = mod.icon;
                const isSelected = activeModuleIndex === idx;
                return (
                  <button
                    key={mod.index}
                    type="button"
                    onClick={() => setActiveModuleIndex(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0D7377] bg-white dark:border-teal-500 dark:bg-slate-900'
                        : 'border-[#E8EDF2] bg-white/70 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#0D7377] tabular-nums dark:text-teal-400">
                        {mod.index}.
                      </span>
                      <Icon className="h-4 w-4 shrink-0 text-[#4A5D70] dark:text-slate-400" aria-hidden="true" />
                      <span className="truncate font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                        {mod.title}
                      </span>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-opacity ${
                        isSelected ? 'text-[#0D7377] opacity-100 dark:text-teal-400' : 'opacity-30'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {/* Active Module Specification Panel */}
            <div className="rounded-xl border border-[#E8EDF2] bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EDF2] pb-5 dark:border-slate-800">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0D7377] dark:text-teal-400">
                    Module {activeModule.index}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#172B3A] dark:text-slate-100">
                    {activeModule.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartDemo(activeModule.route)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open in Demo</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-[#738294] dark:text-slate-400">User Goal</p>
                    <p className="mt-1 text-sm leading-relaxed text-[#172B3A] dark:text-slate-200">
                      {activeModule.goal}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#738294] dark:text-slate-400">Expected Outcome</p>
                    <p className="mt-1 text-sm leading-relaxed text-[#172B3A] dark:text-slate-200">
                      {activeModule.outcome}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                  <p className="text-xs font-semibold text-[#738294] dark:text-slate-400">Interface Mechanism</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#4A5D70] dark:text-slate-300">
                    {activeModule.mechanism}
                  </p>
                </div>

                <div className="border-t border-[#E8EDF2] pt-4 dark:border-slate-800">
                  <dl className="divide-y divide-[#E8EDF2] text-xs dark:divide-slate-800">
                    {activeModule.specs.map((spec) => (
                      <div key={spec.label} className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center">
                        <dt className="font-medium text-[#738294] dark:text-slate-400">{spec.label}</dt>
                        <dd className="font-mono font-medium text-[#172B3A] dark:text-slate-200">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Workspace Modes, Plans & Architecture Specifications */}
      <section id="plans" className="border-t border-[#E8EDF2] bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl dark:text-slate-50">
              Workspace Deployment &amp; Plans
            </h2>
            <p className="mt-2.5 text-sm text-[#4A5D70] sm:text-base dark:text-slate-300">
              Start immediately with zero account friction, or run a private user-scoped workspace.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Tier 1 */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-6 dark:border-slate-800 dark:bg-slate-950/40">
              <div>
                <p className="text-xs font-semibold text-[#738294] dark:text-slate-400">For Instant Evaluation</p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#172B3A] dark:text-slate-100">
                  Demo Sandbox
                </h3>
                <p className="mt-3 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-50">
                  $0 <span className="font-sans text-xs font-normal text-[#738294]">/ no sign-up required</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-[#4A5D70] dark:text-slate-300">
                  <li>Pre-loaded 3-medicine routine &amp; 14-day history</li>
                  <li>Interactive reminders, vitals, and sample prescriptions</li>
                  <li>Isolated storage that never mixes with personal accounts</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleStartDemo('/dashboard')}
                className="mt-6 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-[#DCE4EC] bg-white px-4 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                Launch Demo Sandbox
              </button>
            </div>

            {/* Tier 2 */}
            <div className="flex flex-col justify-between rounded-xl border border-[#0D7377] bg-white p-6 dark:border-teal-500 dark:bg-slate-900">
              <div>
                <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-400">For Personal &amp; Daily Routine</p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#172B3A] dark:text-slate-100">
                  Personal Workspace
                </h3>
                <p className="mt-3 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-50">
                  Free <span className="font-sans text-xs font-normal text-[#738294]">/ private browser account</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-[#4A5D70] dark:text-slate-300">
                  <li>Unlimited medicines, schedules, and prescription uploads</li>
                  <li>Salted SHA-256 account hashing &amp; user-scoped data keys</li>
                  <li>CSV, JSON backup, and printable clinic adherence reports</li>
                </ul>
              </div>
              <Link
                to="/register"
                className="mt-6 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap"
              >
                Create Personal Workspace
              </Link>
            </div>

            {/* Tier 3 */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-6 dark:border-slate-800 dark:bg-slate-950/40">
              <div>
                <p className="text-xs font-semibold text-[#738294] dark:text-slate-400">For Connected Cloud &amp; AI</p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#172B3A] dark:text-slate-100">
                  Connected Stack
                </h3>
                <p className="mt-3 font-mono text-2xl font-bold text-[#172B3A] tabular-nums dark:text-slate-50">
                  BYO Keys <span className="font-sans text-xs font-normal text-[#738294]">/ optional cloud config</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-[#4A5D70] dark:text-slate-300">
                  <li>Gemini 4 Carbon server-side schedule &amp; adherence analyzer</li>
                  <li>Optional Firebase Firestore, Storage &amp; FCM background push</li>
                  <li>Granular caregiver access controls with audit logging</li>
                </ul>
              </div>
              <Link
                to="/contact"
                className="mt-6 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-[#DCE4EC] bg-white px-4 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                Documentation &amp; Support
              </Link>
            </div>
          </div>

          {/* Technical Capabilities Matrix */}
          <div className="mt-10 overflow-x-auto rounded-xl border border-[#E8EDF2] dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8EDF2] bg-[#F7F9FC] text-[#738294] dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 font-semibold">Platform Guarantee</th>
                  <th className="px-4 py-3 font-semibold">Implementation Detail</th>
                  <th className="px-4 py-3 font-semibold">Verification Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2] bg-white dark:divide-slate-800 dark:bg-slate-900">
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#172B3A] dark:text-slate-100">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#0D7377] dark:text-teal-400" aria-hidden="true" />
                      History Integrity
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#4A5D70] dark:text-slate-300">
                    Schedule updates protect past logged dates from overwrite or recalculation.
                  </td>
                  <td className="px-4 py-3 font-mono text-[#738294]">Deterministic per-day logs</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#172B3A] dark:text-slate-100">
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-4 w-4 text-[#0D7377] dark:text-teal-400" aria-hidden="true" />
                      Caregiver Privacy Boundaries
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#4A5D70] dark:text-slate-300">
                    4 independent permission toggles, medicine-name masking, and instant revoke.
                  </td>
                  <td className="px-4 py-3 font-mono text-[#738294]">Audit log tracked</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#172B3A] dark:text-slate-100">
                    <span className="inline-flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#0D7377] dark:text-teal-400" aria-hidden="true" />
                      Full Data Portability
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#4A5D70] dark:text-slate-300">
                    Export dose history, vitals, and full account state anytime in CSV, Print/PDF, or JSON.
                  </td>
                  <td className="px-4 py-3 font-mono text-[#738294]">EN · HI · MR localized</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 4: Concise FAQ & Medical Safety Boundary */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#172B3A] dark:text-slate-50">
            Frequently Asked Questions
          </h2>
          <div className="mt-6 space-y-2.5">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[#E8EDF2] bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-semibold text-[#172B3A] dark:text-slate-100"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#738294] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#E8EDF2] px-5 py-3.5 text-sm leading-relaxed text-[#4A5D70] dark:border-slate-800 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-8">
            <MedicalDisclaimer />
          </div>
        </div>
      </section>

      {/* Quiet SaaS Footer */}
      <footer className="border-t border-[#E8EDF2] bg-white py-8 dark:border-slate-800 dark:bg-[#0B1319]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-1.5 text-xs text-[#738294] dark:text-slate-400">
              {SUPPORT_CONFIG.email} · {SUPPORT_CONFIG.hours}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#4A5D70] dark:text-slate-400">
            <Link to="/login" className="hover:text-[#0D7377] whitespace-nowrap">Sign In</Link>
            <Link to="/register" className="hover:text-[#0D7377] whitespace-nowrap">Create Workspace</Link>
            <Link to="/contact" className="hover:text-[#0D7377] whitespace-nowrap">Support &amp; FAQ</Link>
            <span className="whitespace-nowrap">© {new Date().getFullYear()} MediCare</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
