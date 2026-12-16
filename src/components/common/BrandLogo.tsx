import { HeartPulse } from 'lucide-react';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconSize = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-7 w-7' : 'h-6 w-6';
  const boxSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`${boxSize} inline-flex items-center justify-center rounded-lg bg-[#0D7377] text-white shrink-0`}
        aria-hidden="true"
      >
        <HeartPulse className={iconSize} strokeWidth={2.2} />
      </span>
      <span className={`${textSize} font-display font-bold tracking-tight text-[#172B3A] dark:text-slate-100`}>
        MediCare
      </span>
    </span>
  );
}
