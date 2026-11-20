import { describe, expect, it } from 'vitest';
import { formatBytes, initials, titleCase, toDateInput } from '../utils/formatters';

describe('formatters', () => {
  it('formats bytes across units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('builds initials from the first two words', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('Grace Hopper Murray')).toBe('GH');
    expect(initials('')).toBe('');
  });

  it('turns enum values into readable labels', () => {
    expect(titleCase('test-lead')).toBe('Test Lead');
    expect(titleCase('in_progress')).toBe('In Progress');
    expect(titleCase('critical')).toBe('Critical');
  });

  it('converts timestamps for date inputs', () => {
    expect(toDateInput('2026-03-04T10:30:00.000Z')).toBe('2026-03-04');
    expect(toDateInput(null)).toBe('');
  });
});
