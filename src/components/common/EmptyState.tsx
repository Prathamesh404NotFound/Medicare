import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5DFE8] bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/50 dark:text-teal-400">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-display font-semibold text-[#172B3A] dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#738294] dark:text-slate-400">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[40px] rounded-lg bg-[#0D7377] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
