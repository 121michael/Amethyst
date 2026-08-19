import { Loader2 } from 'lucide-react';

export default function LoadingState({ message = 'Loading…' }) {
  return (
    <div className="state-box">
      <div className="spinner" aria-hidden />
      <h3>{message}</h3>
      <p>Please wait while Amethyst retrieves live system data.</p>
    </div>
  );
}

export function InlineLoader({ label = 'Loading' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Loader2 size={16} className="spin-icon" style={{ animation: 'spin 0.8s linear infinite' }} />
      {label}
    </span>
  );
}
