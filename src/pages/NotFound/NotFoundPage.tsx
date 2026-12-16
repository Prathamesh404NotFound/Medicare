import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 text-center dark:bg-[#0B1319]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
        <Compass className="h-7 w-7" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-bold text-[#172B3A] dark:text-slate-100">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#738294] dark:text-slate-400">
        The MediCare route you requested does not exist or has been moved.
      </p>
      <Link
        to={user ? '/dashboard' : '/'}
        className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0D7377] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{user ? 'Return to Dashboard' : 'Return to Sign In'}</span>
      </Link>
    </div>
  );
}
