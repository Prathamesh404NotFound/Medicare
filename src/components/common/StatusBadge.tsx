import {
  AlertCircle,
  AlarmClock,
  CheckCircle2,
  Clock,
  PauseCircle,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DoseStatus, MedicineStatus } from '../../types';

export function DoseStatusIndicator({ status }: { status: DoseStatus }) {
  const { t } = useTranslation();
  const config: Record<DoseStatus, { icon: typeof Clock; color: string; label: string }> = {
    taken: {
      icon: CheckCircle2,
      color: 'text-emerald-700 dark:text-emerald-400',
      label: t('status.taken'),
    },
    due: {
      icon: Clock,
      color: 'text-[#0D7377] dark:text-teal-400',
      label: t('status.due'),
    },
    upcoming: {
      icon: Clock,
      color: 'text-[#738294] dark:text-slate-400',
      label: t('status.upcoming'),
    },
    snoozed: {
      icon: AlarmClock,
      color: 'text-amber-700 dark:text-amber-400',
      label: t('status.snoozed'),
    },
    missed: {
      icon: AlertCircle,
      color: 'text-red-700 dark:text-red-400',
      label: t('status.missed'),
    },
    skipped: {
      icon: SkipForward,
      color: 'text-slate-600 dark:text-slate-400',
      label: t('status.skipped'),
    },
  };

  const { icon: Icon, color, label } = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function MedicineStatusIndicator({ status }: { status: MedicineStatus }) {
  const { t } = useTranslation();
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('status.active')}</span>
      </span>
    );
  }
  if (status === 'paused') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
        <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('status.paused')}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#738294] dark:text-slate-400">
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t('status.completed')}</span>
    </span>
  );
}
