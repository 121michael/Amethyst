export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-violet-200 bg-white/70 p-8 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-amethyst-200 border-t-amethyst-600" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description = 'There is nothing to display yet.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-violet-200 bg-white p-10 text-center">
      <h3 className="font-display text-lg font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

export function ErrorState({
  message = 'Something went wrong while loading data.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
      <p className="text-sm font-medium text-rose-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function StatusBadge({
  status,
}: {
  status: string;
}) {
  const normalized = status.toUpperCase();
  const styles: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    OPERATIONAL: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    SUCCESS: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    SYNCED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    ONLINE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
    WARNING: 'bg-amber-50 text-amber-700 ring-amber-200',
    IN_PROGRESS: 'bg-sky-50 text-sky-700 ring-sky-200',
    CONFIRMED: 'bg-sky-50 text-sky-700 ring-sky-200',
    SCHEDULED: 'bg-sky-50 text-sky-700 ring-sky-200',
    READY: 'bg-sky-50 text-sky-700 ring-sky-200',
    SUSPENDED: 'bg-orange-50 text-orange-700 ring-orange-200',
    REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200',
    FAILED: 'bg-rose-50 text-rose-700 ring-rose-200',
    BLOCKED: 'bg-rose-50 text-rose-700 ring-rose-200',
    CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-200',
    ARCHIVED: 'bg-slate-100 text-slate-600 ring-slate-200',
    NO_SHOW: 'bg-orange-50 text-orange-700 ring-orange-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[normalized] || 'bg-slate-100 text-slate-600 ring-slate-200'
      }`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  );
}
