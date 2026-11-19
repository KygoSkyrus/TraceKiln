/* Single source of truth for the RBAC matrix. The API enforces it; the UI mirrors it. */
const PERMISSIONS = {
  admin: [
    'manageUsers',
    'manageProjects',
    'viewProjects',
    'manageTestCases',
    'viewTestCases',
    'assignTests',
    'executeTests',
    'createDefects',
    'viewAnalytics',
  ],
  'test-lead': [
    'manageProjects',
    'viewProjects',
    'manageTestCases',
    'viewTestCases',
    'assignTests',
    'executeTests',
    'createDefects',
    'viewAnalytics',
  ],
  tester: ['viewProjects', 'viewTestCases', 'executeTests', 'createDefects', 'viewAnalytics'],
  'read-only': ['viewProjects', 'viewTestCases', 'viewAnalytics'],
};

const ROLES = ['admin', 'test-lead', 'tester', 'read-only'];

function roleHasPermission(role, permission) {
  return Boolean(PERMISSIONS[role] && PERMISSIONS[role].includes(permission));
}

module.exports = { PERMISSIONS, ROLES, roleHasPermission };
