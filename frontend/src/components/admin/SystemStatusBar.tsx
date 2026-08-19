interface SystemStatusBarProps {
  message: string;
  channelsMessage: string;
}

export default function SystemStatusBar({ message, channelsMessage }: SystemStatusBarProps) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-violet-100 bg-white/80 px-4 py-3 text-sm shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 font-medium text-emerald-700">
        <span className="inline-block h-2.5 w-2.5 animate-pulse-soft rounded-full bg-emerald-500" />
        {message}
      </div>
      <div className="text-slate-500">{channelsMessage}</div>
    </div>
  );
}
