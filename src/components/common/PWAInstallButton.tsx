import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'primary' | 'sidebar';
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  label = 'Install App',
}) => {
  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'primary'
      ? 'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#0D7377] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap'
      : variant === 'sidebar'
        ? 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#0D7377] bg-[#E6F4F6]/60 hover:bg-[#E6F4F6] transition-colors dark:bg-teal-950/40 dark:text-teal-300 dark:hover:bg-teal-950/70'
        : 'inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#DCE4EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400 dark:hover:text-teal-300';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install MediCare web app"
        className={buttonClasses}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{isIOS ? 'Install on iOS' : label}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EDF2] bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
                  <Smartphone className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold text-[#172B3A] dark:text-slate-100"
                  >
                    {isIOS ? 'Install MediCare on iPhone / iPad' : 'Install MediCare as an App'}
                  </h3>
                  <p className="text-xs text-[#738294] dark:text-slate-400">
                    Run MediCare in its own standalone window with offline caching.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#4A5D70] dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <Share className="h-4 w-4 shrink-0 text-[#0D7377] mt-0.5" aria-hidden="true" />
                  <span>
                    1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D7377] mt-0.5" aria-hidden="true" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then confirm <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#4A5D70] dark:text-slate-300">
                {isEmbedded && (
                  <li className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    Browser install prompts require opening MediCare directly in its own browser tab rather than inside an embedded frame.
                  </li>
                )}
                <li>
                  1. Open MediCare directly in Chrome, Edge, or Android Chrome using the standalone app URL.
                </li>
                <li>
                  2. Click the <strong>Install</strong> icon in the address bar (or open the browser menu <strong>⋮ → Cast, save, and share → Install MediCare</strong>).
                </li>
                <li>
                  3. Confirm <strong>Install</strong> to launch MediCare as a standalone desktop or mobile app.
                </li>
              </ol>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[38px] rounded-lg bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
