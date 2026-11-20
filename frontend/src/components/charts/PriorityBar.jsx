import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../contexts/ThemeContext';
import { chartTheme } from './chartTheme';
import { titleCase } from '../../utils/formatters';

export default function PriorityBar({ data, dataKey = 'priority' }) {
  const { theme } = useTheme();
  const themed = chartTheme(theme);

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -16, bottom: 0 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke={themed.grid} vertical={false} />
        <XAxis
          dataKey={dataKey}
          tickFormatter={(value) => titleCase(value)}
          tick={{ fill: themed.axis, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis allowDecimals={false} tick={{ fill: themed.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={themed.tooltip}
          labelFormatter={(value) => titleCase(value)}
          cursor={{ fill: theme === 'dark' ? 'rgba(148,163,184,0.08)' : 'rgba(100,116,139,0.06)' }}
        />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ color: themed.axis, fontSize: 12 }} />
        <Bar dataKey="passed" name="Passed" fill="#16a34a" radius={[4, 4, 0, 0]} maxBarSize={38} />
        <Bar dataKey="failed" name="Failed" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={38} />
        <Bar dataKey="blocked" name="Blocked" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={38} />
      </BarChart>
    </ResponsiveContainer>
  );
}
