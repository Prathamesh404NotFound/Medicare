import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../common/BrandLogo';

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useTranslation();
  const location = useLocation();

  const handleAnchor = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8EDF2] bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0B1319]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7377] rounded-lg"
        >
          <BrandLogo />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5D70] dark:text-slate-300"
        >
          <a
            href="/#product"
            onClick={() => handleAnchor('product')}
            className="whitespace-nowrap shrink-0 hover:text-[#0D7377] dark:hover:text-teal-400 transition-colors"
          >
            Product
          </a>
          <a
            href="/#features"
            onClick={() => handleAnchor('features')}
            className="whitespace-nowrap shrink-0 hover:text-[#0D7377] dark:hover:text-teal-400 transition-colors"
          >
            Modules
          </a>
          <a
            href="/#plans"
            onClick={() => handleAnchor('plans')}
            className="whitespace-nowrap shrink-0 hover:text-[#0D7377] dark:hover:text-teal-400 transition-colors"
          >
            Plans
          </a>
          <Link
            to="/contact"
            className="whitespace-nowrap shrink-0 hover:text-[#0D7377] dark:hover:text-teal-400 transition-colors"
          >
            {t('nav.contact')}
          </Link>
          <Link
            to="/login"
            className="whitespace-nowrap shrink-0 hover:text-[#0D7377] dark:hover:text-teal-400 transition-colors"
          >
            {t('nav.login')}
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/register"
            className="hidden sm:inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0D7377] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.getStarted')}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8EDF2] text-[#172B3A] md:hidden dark:border-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E8EDF2] bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 text-sm font-medium text-[#172B3A] dark:text-slate-200">
            <a href="/#product" onClick={() => handleAnchor('product')} className="py-1.5">
              Product
            </a>
            <a href="/#features" onClick={() => handleAnchor('features')} className="py-1.5">
              Modules
            </a>
            <a href="/#plans" onClick={() => handleAnchor('plans')} className="py-1.5">
              Plans
            </a>
            <Link to="/contact" onClick={() => setMobileOpen(false)} className="py-1.5">
              {t('nav.contact')}
            </Link>
            <Link to="/login" onClick={() => setMobileOpen(false)} className="py-1.5">
              {t('nav.login')}
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0D7377] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {t('nav.getStarted')}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
