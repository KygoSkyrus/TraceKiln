import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function ForbiddenPage() {
  return (
    <div className="centered-page">
      <div className="card centered-card">
        <div className="empty-state-icon">
          <ShieldAlert size={24} />
        </div>
        <h1>Access denied</h1>
        <p className="text-muted">
          Your role does not have permission to view this page. If you think this is a mistake, ask an administrator to
          review your role.
        </p>
        <Link className="btn btn-primary" to="/">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
