import { useState } from 'react';
import { BarChart3, Bug, CheckCircle2, Gauge, Target } from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { useApi } from '../hooks/useApi';
import { useProjectScope } from '../contexts/ProjectContext';
import PageHeader from '../components/layout/PageHeader';
import StatCard from '../components/common/StatCard';
import Badge from '../components/common/Badge';
import ProgressBar from '../components/common/ProgressBar';
import ErrorState from '../components/common/ErrorState';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCards, SkeletonChart, SkeletonRows } from '../components/common/Loading';
import ChartCard from '../components/charts/ChartCard';
import StatusPie from '../components/charts/StatusPie';
import TrendLine from '../components/charts/TrendLine';
import PriorityBar from '../components/charts/PriorityBar';

export default function AnalyticsPage() {
  const { projectId, currentProject, isAllProjects, loading: projectLoading } = useProjectScope();
  const [days, setDays] = useState(30);

  const summary = useApi(() => analyticsApi.summary({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const trends = useApi(() => analyticsApi.trends({ projectId, days }), [projectId, days], {
    enabled: !projectLoading,
  });
  const breakdown = useApi(() => analyticsApi.byPriority({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const testers = useApi(() => analyticsApi.byTester({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const defects = useApi(() => analyticsApi.defects({ projectId }), [projectId], {
    enabled: !projectLoading,
  });

  const stats = summary.data;
  const trendData = trends.data || [];
  const priorities = breakdown.data?.priorities || [];
  const types = breakdown.data?.types || [];
  const testerRows = testers.data || [];
  const defectStats = defects.data;

  const hasTrend = trendData.some((row) => row.total > 0);
  const hasPriorities = priorities.some((row) => row.total > 0);
  const hasTypes = types.some((row) => row.total > 0);
  const hasStatus = Boolean(
    stats && (stats.passed || stats.failed || stats.blocked || stats.skipped || stats.pending)
  );

  return (
    <div className="page">
      <PageHeader
        title="Analytics"
        subtitle={
          isAllProjects
            ? 'Quality metrics across every project you can access.'
            : currentProject
              ? `Quality metrics for ${currentProject.name}.`
              : 'Select a project to view analytics.'
        }
        actions={
          <label className="toolbar-select-group">
            <BarChart3 size={15} />
            <select
              className="toolbar-select"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              aria-label="Trend window"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </label>
        }
      />

      {summary.loading || projectLoading ? <SkeletonCards count={4} /> : null}
      {summary.error ? <ErrorState error={summary.error} onRetry={summary.refresh} /> : null}

      {stats ? (
        <div className="stat-grid">
          <StatCard
            label="Pass rate"
            value={`${stats.pass_rate}%`}
            hint={`${stats.passed} passed / ${stats.executed} executed`}
            icon={CheckCircle2}
            tone="pass"
          />
          <StatCard
            label="Coverage"
            value={`${stats.coverage}%`}
            hint={`${stats.covered_test_cases} of ${stats.total_test_cases} cases covered`}
            icon={Target}
            tone="info"
          />
          <StatCard
            label="Executions"
            value={stats.total_executions}
            hint={`${stats.pending} still pending`}
            icon={Gauge}
            tone="accent"
          />
          <StatCard
            label="Defects"
            value={stats.total_defects}
            hint={`${stats.open_defects} open · density ${defectStats?.density?.per100Executions ?? 0} per 100 runs`}
            icon={Bug}
            tone={stats.open_defects > 0 ? 'fail' : 'default'}
          />
        </div>
      ) : null}

      <div className="dashboard-grid">
        <ChartCard
          title="Execution trend"
          subtitle={`Passed, failed and blocked over the last ${days} days.`}
          isEmpty={!trends.loading && !hasTrend}
          emptyLabel="No executions in this window"
        >
          {trends.loading ? <SkeletonChart /> : <TrendLine data={trendData} />}
        </ChartCard>

        <ChartCard
          title="Result distribution"
          subtitle="All executions in the current scope."
          isEmpty={!summary.loading && !hasStatus}
          emptyLabel="No results to chart yet"
        >
          {summary.loading ? <SkeletonChart /> : <StatusPie summary={stats} />}
        </ChartCard>
      </div>

      <div className="dashboard-grid">
        <ChartCard
          title="Results by priority"
          subtitle="Which priorities are failing most often?"
          isEmpty={!breakdown.loading && !hasPriorities}
          emptyLabel="No execution data by priority"
        >
          {breakdown.loading ? <SkeletonChart /> : <PriorityBar data={priorities} dataKey="priority" />}
        </ChartCard>

        <ChartCard
          title="Results by test type"
          subtitle="Where quality is strongest across test types."
          isEmpty={!breakdown.loading && !hasTypes}
          emptyLabel="No execution data by type"
        >
          {breakdown.loading ? <SkeletonChart /> : <PriorityBar data={types} dataKey="type" />}
        </ChartCard>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Tester progress</h2>
            <p className="card-subtitle">Assignments, completion and pass rates per tester.</p>
          </div>
        </div>
        {testers.loading ? <SkeletonRows rows={4} /> : null}
        {!testers.loading && testerRows.length === 0 ? (
          <EmptyState
            title="No assigned executions"
            description="Once work is assigned to testers, progress will appear here."
          />
        ) : null}
        {testerRows.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tester</th>
                  <th>Role</th>
                  <th>Assigned</th>
                  <th>Completed</th>
                  <th>Pending</th>
                  <th>Pass rate</th>
                  <th className="col-progress">Progress</th>
                </tr>
              </thead>
              <tbody>
                {testerRows.map((tester) => (
                  <tr key={tester.id}>
                    <td>{tester.name}</td>
                    <td>
                      <Badge value={tester.role} />
                    </td>
                    <td>{tester.assigned}</td>
                    <td>{tester.completed}</td>
                    <td>{tester.pending}</td>
                    <td>{tester.passRate}%</td>
                    <td className="col-progress">
                      <ProgressBar value={tester.progress} tone="accent" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Defect analytics</h2>
            <p className="card-subtitle">Severity and lifecycle distribution.</p>
          </div>
          {defectStats ? (
            <span className="muted-chip">
              {defectStats.open} open / {defectStats.total} total
            </span>
          ) : null}
        </div>

        {defects.loading ? <SkeletonRows rows={2} /> : null}
        {defects.error ? <ErrorState error={defects.error} onRetry={defects.refresh} /> : null}

        {defectStats ? (
          <div className="defect-analytics">
            <div>
              <span className="eyebrow">By severity</span>
              <ul className="count-list">
                {(defectStats.bySeverity || []).map((row) => (
                  <li key={row.severity}>
                    <Badge value={row.severity} dot />
                    <span className="count-bar">
                      <span
                        className={`count-bar-fill severity-${row.severity}`}
                        style={{
                          width: `${
                            defectStats.total > 0 ? Math.max(4, (row.count / defectStats.total) * 100) : 0
                          }%`,
                        }}
                      />
                    </span>
                    <strong>{row.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="eyebrow">By status</span>
              <ul className="count-list">
                {(defectStats.byStatus || []).map((row) => (
                  <li key={row.status}>
                    <Badge value={row.status} />
                    <span className="count-bar">
                      <span
                        className="count-bar-fill severity-medium"
                        style={{
                          width: `${
                            defectStats.total > 0 ? Math.max(4, (row.count / defectStats.total) * 100) : 0
                          }%`,
                        }}
                      />
                    </span>
                    <strong>{row.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="density-grid">
              <div>
                <span className="stat-card-label">Defects per test case</span>
                <strong>{defectStats.density?.perTestCase ?? 0}</strong>
                <span className="text-muted small">{defectStats.density?.testCases ?? 0} test cases</span>
              </div>
              <div>
                <span className="stat-card-label">Defects per 100 executions</span>
                <strong>{defectStats.density?.per100Executions ?? 0}</strong>
                <span className="text-muted small">{defectStats.density?.executions ?? 0} executions</span>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
