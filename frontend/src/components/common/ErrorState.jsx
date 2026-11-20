import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button';
import { getErrorMessage } from '../../utils/errors';

export default function ErrorState({ error, onRetry, title = 'Could not load data' }) {
  return (
    <div className="error-state">
      <div className="error-state-icon">
        <AlertTriangle size={22} />
      </div>
      <div>
        <h3>{title}</h3>
        <p>{getErrorMessage(error)}</p>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
