import { titleCase } from '../../utils/formatters';

const VARIANTS = new Set([
  'pass',
  'fail',
  'blocked',
  'skipped',
  'pending',
  'low',
  'medium',
  'high',
  'critical',
  'active',
  'on_hold',
  'archived',
  'open',
  'in_progress',
  'resolved',
  'closed',
  'reopened',
  'admin',
  'test-lead',
  'tester',
  'read-only',
]);

export default function Badge({ value, dot = false, className = '' }) {
  if (!value) return <span className="badge badge-neutral">—</span>;
  const key = String(value).toLowerCase();
  const variant = VARIANTS.has(key) ? key : 'neutral';
  return (
    <span className={`badge badge-${variant} ${className}`.trim()}>
      {dot ? <span className="badge-dot" aria-hidden="true" /> : null}
      {titleCase(key)}
    </span>
  );
}
