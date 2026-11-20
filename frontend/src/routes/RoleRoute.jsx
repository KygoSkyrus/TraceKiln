import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { PageLoader } from '../components/common/Loading';

/**
* hides routes from roles that lack a capability, the API still enforce the
 * same rule, so manually entering the URL cannot bypass it
 */
export default function RoleRoute({ permission, roles, children }) {
  const { loading } = useAuth();
  const permissions = usePermissions();

  if (loading) return <PageLoader label="Checking your access…" />;

  const allowedByRole = roles ? roles.includes(permissions.role) : true;
  const allowedByPermission = permission ? permissions.can(permission) : true;

  if (!allowedByRole || !allowedByPermission) return <Navigate to="/forbidden" replace />;
  return children;
}
