import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTheme } from '../../contexts/ThemeContext';
import { chartTheme, STATUS_COLORS } from './chartTheme';

export default function StatusPie({ summary }) {
  const { theme } = useTheme();
  const themed = chartTheme(theme);
  const data = [
    { name: 'Passed', key: 'passed', value: summary?.passed || 0 },
    { name: 'Failed', key: 'failed', value: summary?.failed || 0 },
    { name: 'Blocked', key: 'blocked', value: summary?.blocked || 0 },
    { name: 'Skipped', key: 'skipped', value: summary?.skipped || 0 },
    { name: 'Pending', key: 'pending', value: summary?.pending || 0 },
  ].filter((entry) => entry.value > 0);

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={58}
          outerRadius={92}
          paddingAngle={3}
          stroke="none"
        >
          {data.map((entry) => (
            <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
          ))}
        </Pie>
        <Tooltip contentStyle={themed.tooltip} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ color: themed.axis, fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
