import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BrandLogoProps {
  to?: string;
  showTagline?: boolean;
}

export function BrandLogo({ to = '/', showTagline = false }: BrandLogoProps) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-cyan-500/20 text-violet-300 ring-1 ring-violet-500/40">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <span className="text-base font-semibold tracking-tight text-white">ResolveX</span>
        {showTagline && (
          <p className="text-[11px] font-medium tracking-wide text-slate-400">
            Report. Track. Resolve.
          </p>
        )}
      </div>
    </Link>
  );
}
