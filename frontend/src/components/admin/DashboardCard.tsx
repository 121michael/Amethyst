import type { LucideIcon } from 'lucide-react';
import clsx from 'clsx';

interface DashboardCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  accent?: 'purple' | 'green' | 'blue' | 'amber' | 'rose' | 'slate';
  subtitle?: string;
  className?: string;
}

const accents = {
  purple: 'bg-amethyst-50 text-amethyst-700',
  green: 'bg-emerald-50 text-emerald-700',
  blue: 'bg-sky-50 text-sky-700',
  amber: 'bg-amber-50 text-amber-700',
  rose: 'bg-rose-50 text-rose-700',
  slate: 'bg-slate-100 text-slate-700',
};

export default function DashboardCard({
  title,
  value,
  icon: Icon,
  accent = 'purple',
  subtitle,
  className,
}: DashboardCardProps) {
  return (
    <div
      className={clsx(
        'animate-fade-up rounded-2xl border border-violet-100/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className={clsx('rounded-xl p-3', accents[accent])}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}
