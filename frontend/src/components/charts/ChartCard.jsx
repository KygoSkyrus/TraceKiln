import EmptyState from '../common/EmptyState';
import { BarChart3 } from 'lucide-react';

export default function ChartCard({ title, subtitle, actions, children, isEmpty, emptyLabel = 'No data yet' }) {
  return (
    <section className="card chart-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle ? <p className="card-subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="card-actions">{actions}</div> : null}
      </div>
      <div className="chart-body">
        {isEmpty ? (
          <EmptyState icon={BarChart3} title={emptyLabel} description="Run some tests to populate this chart." />
        ) : (
          children
        )}
      </div>
    </section>
  );
}
