import { useId } from 'react';

// Change the app's name here; it is used everywhere.
export const APP_NAME = 'Nexora';

export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${id})`} />
      {/* stylised "N" made of three connected blocks */}
      <path d="M12 28V12l16 16V12" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28" cy="12" r="2.6" fill="#fff" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <div className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>{APP_NAME}</div>
        <div className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${light ? 'text-indigo-200' : 'text-indigo-500'}`}>
          ERP Suite
        </div>
      </div>
    </div>
  );
}
