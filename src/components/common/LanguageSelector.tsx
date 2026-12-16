import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../../i18n';
import type { LanguageCode } from '../../types';

interface LanguageSelectorProps {
  onChangeLanguage?: (lang: LanguageCode) => void;
  compact?: boolean;
}

export function LanguageSelector({ onChangeLanguage, compact = false }: LanguageSelectorProps) {
  const { i18n } = useTranslation();
  const current = (i18n.language || 'en') as LanguageCode;

  const handleChange = (val: string) => {
    const lang = (val === 'hi' || val === 'mr' ? val : 'en') as LanguageCode;
    setAppLanguage(lang);
    onChangeLanguage?.(lang);
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <Globe className="h-4 w-4 text-[#738294] dark:text-slate-400 shrink-0" aria-hidden="true" />
      <label htmlFor="medicare-lang-select" className="sr-only">
        Select Language
      </label>
      <select
        id="medicare-lang-select"
        value={current}
        onChange={(e) => handleChange(e.target.value)}
        aria-label="Select Language"
        className={`rounded-lg border border-[#E8EDF2] bg-white text-sm font-medium text-[#172B3A] focus:outline-none focus:ring-2 focus:ring-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 ${
          compact ? 'px-2 py-1 text-xs' : 'px-3 py-1.5'
        }`}
      >
        <option value="en">English</option>
        <option value="hi">हिन्दी (Hindi)</option>
        <option value="mr">मराठी (Marathi)</option>
      </select>
    </div>
  );
}
