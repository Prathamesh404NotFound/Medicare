import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function MedicalDisclaimer({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-[#E8EDF2] bg-[#F1F6F9] text-[#4A5D70] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs leading-relaxed'
      }`}
    >
      <ShieldAlert className="h-4 w-4 shrink-0 text-[#0D7377] dark:text-teal-400 mt-0.5" aria-hidden="true" />
      <p>{t('common.medicalDisclaimer')}</p>
    </div>
  );
}
