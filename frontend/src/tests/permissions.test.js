import { describe, expect, it } from 'vitest';
import { can, PERMISSIONS } from '../utils/permissions';

describe('RBAC permission map', () => {
  it('gives admins every capability', () => {
    expect(can('admin', 'manageUsers')).toBe(true);
    expect(can('admin', 'manageTestCases')).toBe(true);
    expect(can('admin', 'executeTests')).toBe(true);
  });

  it('prevents testers from managing test cases or users', () => {
    expect(can('tester', 'viewTestCases')).toBe(true);
    expect(can('tester', 'executeTests')).toBe(true);
    expect(can('tester', 'manageTestCases')).toBe(false);
    expect(can('tester', 'manageUsers')).toBe(false);
    expect(can('tester', 'assignTests')).toBe(false);
  });

  it('allows leads to manage cases and projects but not users', () => {
    expect(can('test-lead', 'manageTestCases')).toBe(true);
    expect(can('test-lead', 'manageProjects')).toBe(true);
    expect(can('test-lead', 'assignTests')).toBe(true);
    expect(can('test-lead', 'manageUsers')).toBe(false);
  });

  it('makes read-only users view-only', () => {
    expect(can('read-only', 'viewProjects')).toBe(true);
    expect(can('read-only', 'executeTests')).toBe(false);
    expect(can('read-only', 'createDefects')).toBe(false);
    expect(can('read-only', 'viewAnalytics')).toBe(true);
  });

  it('returns false for unknown roles or permissions', () => {
    expect(can('ghost', 'viewProjects')).toBe(false);
    expect(can('admin', 'launchMissiles')).toBe(false);
    expect(can(undefined, 'viewProjects')).toBe(false);
  });

  it('mirrors the backend matrix keys', () => {
    expect(Object.keys(PERMISSIONS).sort()).toEqual(['admin', 'read-only', 'test-lead', 'tester']);
  });
});
