export const STATUS_COLORS = {
  passed: '#16a34a',
  failed: '#dc2626',
  blocked: '#f59e0b',
  skipped: '#64748b',
  pending: '#8b5cf6',
};

export const PRIORITY_COLORS = {
  critical: '#dc2626',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
};

export function chartTheme(theme) {
  const dark = theme === 'dark';
  return {
    axis: dark ? '#94a3b8' : '#64748b',
    grid: dark ? '#293241' : '#e2e8f0',
    tooltip: {
      backgroundColor: dark ? '#111827' : '#ffffff',
      border: `1px solid ${dark ? '#293241' : '#e2e8f0'}`,
      borderRadius: 10,
      color: dark ? '#e5e7eb' : '#0f172a',
      boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
      fontSize: 12,
    },
  };
}
