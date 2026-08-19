import { useState } from 'react';

export function ConfirmationModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
  loading = false,
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={loading}>{cancelLabel}</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={loading}>
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FormModal({ open, title, children, onClose, onSubmit, submitLabel = 'Save', loading }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{title}</h3>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}>
          {children}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : submitLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LoadingState({ label = 'Loading command center data…' }) {
  return <div className="loading-state card">{label}</div>;
}

export function EmptyState({ label = 'No records found.' }) {
  return <div className="empty-state">{label}</div>;
}

export function ErrorState({ label = 'Something went wrong.', onRetry }) {
  return (
    <div className="error-state card">
      <p>{label}</p>
      {onRetry && <button className="btn btn-primary" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  let cls = 'badge-neutral';
  if (['operational', 'active', 'success', 'completed', 'paid', 'synced', 'online'].includes(s)) cls = 'badge-success';
  else if (['pending', 'warning', 'partial', 'blocked', 'no_show'].includes(s)) cls = 'badge-warning';
  else if (['failed', 'error', 'rejected', 'cancelled', 'suspended', 'archived'].includes(s)) cls = 'badge-error';
  else if (['info', 'scheduled', 'checked_in', 'in_progress', 'waiting'].includes(s)) cls = 'badge-info';
  return <span className={`badge ${cls}`}>{status}</span>;
}

export function useConfirm() {
  const [state, setState] = useState({ open: false });
  const confirm = (opts) => new Promise((resolve) => {
    setState({
      open: true,
      ...opts,
      onConfirm: () => { setState((s) => ({ ...s, open: false })); resolve(true); },
      onCancel: () => { setState((s) => ({ ...s, open: false })); resolve(false); },
    });
  });
  const modal = (
    <ConfirmationModal
      open={state.open}
      title={state.title}
      message={state.message}
      confirmLabel={state.confirmLabel}
      danger={state.danger}
      onConfirm={state.onConfirm}
      onCancel={state.onCancel}
    />
  );
  return { confirm, modal };
}
