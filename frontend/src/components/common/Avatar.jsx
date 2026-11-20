import { initials } from '../../utils/formatters';

export default function Avatar({ name, size = 'md' }) {
  return (
    <span className={`avatar avatar-${size}`} title={name} aria-hidden="true">
      {initials(name || '?')}
    </span>
  );
}
