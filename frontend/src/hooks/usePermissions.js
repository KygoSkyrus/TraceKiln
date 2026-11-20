import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { can as canForRole } from '../utils/permissions';

export function usePermissions(roleOverride) {
  const { user } = useAuth();
  const role = roleOverride || user?.role;
  return useMemo(
    () => ({
      role,
      can: (permission) => canForRole(role, permission),
      canManageUsers: canForRole(role, 'manageUsers'),
      canManageProjects: canForRole(role, 'manageProjects'),
      canViewProjects: canForRole(role, 'viewProjects'),
      canManageTestCases: canForRole(role, 'manageTestCases'),
      canViewTestCases: canForRole(role, 'viewTestCases'),
      canAssignTests: canForRole(role, 'assignTests'),
      canExecute: canForRole(role, 'executeTests'),
      canCreateDefects: canForRole(role, 'createDefects'),
      canViewAnalytics: canForRole(role, 'viewAnalytics'),
    }),
    [role]
  );
}
