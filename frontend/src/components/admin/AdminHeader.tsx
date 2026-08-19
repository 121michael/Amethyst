import { format } from 'date-fns';
import { ShieldCheck } from 'lucide-react';
import { MobileMenuButton } from './AdminSidebar';
import SystemStatusBar from './SystemStatusBar';

interface AdminHeaderProps {
  title: string;
  onOpenSidebar: () => void;
  onSecurityAudit: () => void;
  systemMessage?: string;
  channelsMessage?: string;
}

export default function AdminHeader({
  title,
  onOpenSidebar,
  onSecurityAudit,
  systemMessage,
  channelsMessage,
}: AdminHeaderProps) {
  const today = format(new Date(), 'EEEE, MMMM d, yyyy');

  return (
    <header className="animate-fade-in space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <MobileMenuButton onClick={onOpenSidebar} />
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{today}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSecurityAudit}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-amethyst-500/25 transition hover:brightness-110"
        >
          <ShieldCheck size={16} />
          Run Security Audit
        </button>
      </div>
      <SystemStatusBar
        message={systemMessage || 'Core Infrastructure Online'}
        channelsMessage={channelsMessage || 'Active Operations Terminals: — Live Channels'}
      />
    </header>
  );
}
