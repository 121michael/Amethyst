import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', message = 'No records match your current filters.', action }) {
  return (
    <div className="state-box">
      <Inbox size={36} color="#8b5cf6" />
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  );
}
