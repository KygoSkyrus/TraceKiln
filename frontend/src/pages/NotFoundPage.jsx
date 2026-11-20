import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="centered-page">
      <div className="card centered-card">
        <div className="empty-state-icon">
          <Compass size={24} />
        </div>
        <h1>Page not found</h1>
        <p className="text-muted">The page you are looking for does not exist or has moved.</p>
        <Link className="btn btn-primary" to="/">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
