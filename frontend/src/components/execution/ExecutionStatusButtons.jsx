import { memo } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, MinusCircle } from 'lucide-react';

export const RESULT_OPTIONS = [
  { value: 'pass', label: 'Pass', icon: CheckCircle2, tone: 'pass' },
  { value: 'fail', label: 'Fail', icon: AlertTriangle, tone: 'fail' },
  { value: 'blocked', label: 'Blocked', icon: MinusCircle, tone: 'blocked' },
  { value: 'skipped', label: 'Skipped', icon: Clock3, tone: 'skipped' },
];

function ExecutionStatusButtons({ currentStatus, onSelect, disabled, pendingStatus }) {
  return (
    <div className="status-buttons">
      {RESULT_OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = currentStatus === option.value;
        return (
          <button
            key={option.value}
            type="button"
            className={`status-button status-button-${option.tone} ${active ? 'active' : ''}`}
            onClick={() => onSelect(option.value)}
            disabled={disabled || Boolean(pendingStatus)}
            aria-pressed={active}
          >
            {pendingStatus === option.value ? (
              <span className="spinner spinner-sm" aria-hidden="true" />
            ) : (
              <Icon size={16} />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default memo(ExecutionStatusButtons);
