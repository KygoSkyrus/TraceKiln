const { escapeFormula, toCsv } = require('../src/utils/csv');
const { sanitizeText, sanitizeTags } = require('../src/utils/sanitize');
const { parsePagination, paginationMeta, parseSort } = require('../src/utils/pagination');
const { roleHasPermission, PERMISSIONS, ROLES } = require('../src/utils/permissions');
const { signToken, verifyToken } = require('../src/config/jwt');

describe('CSV generation', () => {
  it('neutralises spreadsheet formula injection', () => {
    expect(escapeFormula('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeFormula('+1')).toBe("'+1");
    expect(escapeFormula('-2')).toBe("'-2");
    expect(escapeFormula('@cmd')).toBe("'@cmd");
    expect(escapeFormula('plain text')).toBe('plain text');
    expect(escapeFormula(42)).toBe(42);
  });

  it('writes headers and escapes commas and quotes', () => {
    const csv = toCsv(['title', 'notes'], [
      { title: 'Has, comma', notes: 'Says "hello"' },
      { title: '=danger', notes: null },
    ]);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('title,notes');
    expect(lines[1]).toContain('"Has, comma"');
    expect(lines[2]).toContain("'=danger");
    expect(lines[2]).toMatch(/,$/);
  });
});

describe('sanitisation', () => {
  it('strips every HTML tag and trims whitespace', () => {
    expect(sanitizeText('  <b>Hello</b> <img src=x onerror=alert(1)>world  ')).toBe('Hello world');
    expect(sanitizeText('<script>alert(1)</script>Safe')).toBe('Safe');
    expect(sanitizeText(null)).toBe('');
    expect(sanitizeText(42)).toBe('');
  });

  it('truncates to the supplied maximum length', () => {
    expect(sanitizeText('abcdef', 3)).toBe('abc');
  });

  it('normalises tags, removes duplicates and blanks', () => {
    expect(sanitizeTags([' auth ', 'auth', '', 'ui'])).toEqual(['auth', 'ui']);
    expect(sanitizeTags('not-an-array')).toEqual([]);
    expect(sanitizeTags(['x'.repeat(40)])).toEqual(['x'.repeat(30)]);
  });
});

describe('pagination helpers', () => {
  it('applies defaults and caps the page size', () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 20, offset: 0 });
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, offset: 20 });
    expect(parsePagination({ page: '0', limit: '500' })).toEqual({ page: 1, limit: 100, offset: 0 });
    expect(parsePagination({ page: 'abc' })).toEqual({ page: 1, limit: 20, offset: 0 });
  });

  it('computes metadata consistently', () => {
    expect(paginationMeta({ page: 2, limit: 10, total: 25 })).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
    });
    expect(paginationMeta({ page: 3, limit: 10, total: 25 }).hasNext).toBe(false);
    expect(paginationMeta({ page: 1, limit: 0, total: 0 }).totalPages).toBe(0);
  });

  it('falls back to safe sort values', () => {
    expect(parseSort({ sortBy: 'title', order: 'ASC' }, ['title'], 'created_at')).toEqual({
      sortBy: 'title',
      order: 'asc',
    });
    expect(parseSort({ sortBy: 'password' }, ['title'], 'created_at')).toEqual({
      sortBy: 'created_at',
      order: 'desc',
    });
  });
});

describe('RBAC matrix', () => {
  it('defines exactly the four supported roles', () => {
    expect(ROLES).toEqual(['admin', 'test-lead', 'tester', 'read-only']);
    expect(Object.keys(PERMISSIONS).sort()).toEqual([...ROLES].sort());
  });

  it('grants each role the documented capabilities', () => {
    expect(roleHasPermission('admin', 'manageUsers')).toBe(true);
    expect(roleHasPermission('test-lead', 'assignTests')).toBe(true);
    expect(roleHasPermission('test-lead', 'manageUsers')).toBe(false);
    expect(roleHasPermission('tester', 'executeTests')).toBe(true);
    expect(roleHasPermission('tester', 'manageTestCases')).toBe(false);
    expect(roleHasPermission('read-only', 'viewAnalytics')).toBe(true);
    expect(roleHasPermission('read-only', 'createDefects')).toBe(false);
    expect(roleHasPermission('unknown', 'viewProjects')).toBe(false);
    expect(roleHasPermission(undefined, 'viewProjects')).toBe(false);
  });
});

describe('JWT helpers', () => {
  it('round-trips a signed payload', () => {
    const token = signToken({ id: 7, role: 'tester', email: 'a@b.c', name: 'A B' });
    const payload = verifyToken(token);
    expect(payload).toMatchObject({ sub: '7', role: 'tester', email: 'a@b.c' });
  });

  it('rejects a token signed with another secret', () => {
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ sub: '7' }, 'some-other-secret-value');
    expect(() => verifyToken(token)).toThrow();
  });
});
