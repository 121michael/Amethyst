import { AlertTriangle } from 'lucide-react';

export default function ErrorState({ title = 'Something went wrong', message = 'Unable to load data from the Amethyst API.', onRetry }) {
  return (
    <div className="state-box">
      <AlertTriangle size={36} color="#dc2626" />
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
