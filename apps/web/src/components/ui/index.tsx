import { cn, rarityBadgeClass } from '@/lib/utils';

// ── Skeleton ──────────────────────────────────────────────────────────────────
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4 w-full rounded-md', className)} />;
}

// ── Badge ─────────────────────────────────────────────────────────────────────
interface BadgeProps { children: React.ReactNode; variant?: 'default' | 'success' | 'warning' | 'danger' | 'rarity'; rarity?: string; className?: string; }
export function Badge({ children, variant = 'default', rarity, className }: BadgeProps) {
  const base = 'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium';
  const variants: Record<string, string> = {
    default: 'bg-dark-700 text-slate-300 border border-dark-600',
    success: 'bg-green-900/40 text-green-300 border border-green-700/40',
    warning: 'bg-yellow-900/40 text-yellow-300 border border-yellow-700/40',
    danger: 'bg-red-900/40 text-red-300 border border-red-700/40',
    rarity: rarity ? rarityBadgeClass(rarity) : 'badge-rarity-common',
  };
  return <span className={cn(base, variants[variant], className)}>{children}</span>;
}

// ── Button ────────────────────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}
export function Button({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-sand-500/50 disabled:opacity-50 disabled:cursor-not-allowed';
  const variants: Record<string, string> = {
    primary: 'bg-sand-500 text-dark-950 hover:bg-sand-400 active:bg-sand-600',
    secondary: 'border border-dark-600 bg-dark-800 text-slate-200 hover:bg-dark-700 hover:border-dark-500',
    ghost: 'text-slate-400 hover:bg-dark-800 hover:text-slate-200',
    danger: 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20',
  };
  const sizes: Record<string, string> = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-6 text-base',
  };
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={disabled || loading} {...props}>
      {loading && <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>}
      {children}
    </button>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { label?: string; error?: string; }
export function Input({ label, error, className, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs font-medium text-slate-400">{label}</label>}
      <input
        className={cn(
          'rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none transition-colors focus:border-sand-500/50 focus:ring-1 focus:ring-sand-500/30',
          error && 'border-red-500/50',
          className,
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('card-dark p-4', className)}>{children}</div>;
}

// ── Empty state ───────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }: { icon?: any; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      {Icon && <div className="flex h-14 w-14 items-center justify-center rounded-full bg-dark-800"><Icon size={24} className="text-slate-500" /></div>}
      <div>
        <p className="font-medium text-slate-300">{title}</p>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ── Stats card ────────────────────────────────────────────────────────────────
export function StatCard({ label, value, sub, trend }: { label: string; value: string; sub?: string; trend?: 'up' | 'down' | 'neutral' }) {
  return (
    <Card className="flex flex-col gap-1">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-bold text-slate-100">{value}</p>
      {sub && <p className={cn('text-xs', trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-slate-500')}>{sub}</p>}
    </Card>
  );
}
