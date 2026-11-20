export const PERMISSIONS = {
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

export const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'test-lead', label: 'Test lead' },
  { value: 'tester', label: 'Tester' },
  { value: 'read-only', label: 'Read only' },
];

export function can(role, permission) {
  return Boolean(role && PERMISSIONS[role]?.includes(permission));
}
