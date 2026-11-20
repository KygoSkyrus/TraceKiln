import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bug,
  CheckCircle2,
  ClipboardList,
  Gauge,
  PlayCircle,
  Target,
} from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { executionsApi } from '../api/executions';



import { useApi } from '../hooks/useApi';
import { useProjectScope } from '../contexts/ProjectContext';
import { usePermissions } from '../hooks/usePermissions';
import PageHeader from '../components/layout/PageHeader';
import StatCard from '../components/common/StatCard';
import Badge from '../components/common/Badge';
import ErrorState from '../components/common/ErrorState';
import EmptyState from '../components/common/EmptyState';
import ProgressBar from '../components/common/ProgressBar';
import ChartCard from '../components/charts/ChartCard';
import StatusPie from '../components/charts/StatusPie';
import TrendLine from '../components/charts/TrendLine';
import PriorityBar from '../components/charts/PriorityBar';
import { SkeletonCards, SkeletonChart, SkeletonRows } from '../components/common/Loading';
import { formatDateTime } from '../utils/formatters';

export default function DashboardPage() {
  const permissions = usePermissions();
  const { projectId, currentProject, isAllProjects, loading: projectLoading } = useProjectScope();

  const summary = useApi(() => analyticsApi.summary({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const trends = useApi(() => analyticsApi.trends({ projectId, days: 30 }), [projectId], {
    enabled: !projectLoading,
  });
  const breakdown = useApi(() => analyticsApi.byPriority({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const testers = useApi(() => analyticsApi.byTester({ projectId }), [projectId], {
    enabled: !projectLoading && permissions.canViewAnalytics,
  });
  const progress = useApi(() => executionsApi.progress({ projectId }), [projectId], {
    enabled: !projectLoading,
  });
  const recent = useApi(
    () => executionsApi.list({ projectId, limit: 8, sortBy: 'created_at', order: 'desc' }),
    [projectId],
    { enabled: !projectLoading }
  );

  const stats = summary.data;
  const trendData = trends.data || [];
  const priorityData = breakdown.data?.priorities || [];
  const testersData = useMemo(() => testers.data || [], [testers.data]);
  const recentRows = recent.data?.data || [];
  const completion = progress.data?.completion || 0;

  const busiestTester = useMemo(
    () => [...testersData].sort((a, b) => b.completed - a.completed)[0],
    [testersData]
  );

  const hasTrend = trendData.some((row) => row.total > 0);
  const hasPriority = priorityData.some((row) => row.total > 0);
  const hasStatus = Boolean(
    stats && (stats.passed || stats.failed || stats.blocked || stats.skipped || stats.pending)
  );

  return (
    <div className="page">
      <PageHeader
        title={isAllProjects ? 'Quality overview' : currentProject ? currentProject.name : 'Dashboard'}
        subtitle={
          isAllProjects
            ? 'Across every project you can see.'
            : 'Pass rates, execution progress and defects for the selected project.'
        }
        actions={
          permissions.canExecute ? (
            <Link className="btn btn-primary" to="/my-assignments">
              <ClipboardList size={16} /> My assignments
            </Link>
          ) : (
            <Link className="btn btn-secondary" to="/analytics">
              <BarChart3 size={16} /> Full analytics
            </Link>
          )
        }
      />

      {summary.loading || projectLoading ? <SkeletonCards count={4} /> : null}
      {summary.error ? <ErrorState error={summary.error} onRetry={summary.refresh} /> : null}

      {stats ? (
        <div className="stat-grid">
          <StatCard
            label="Pass rate"
            value={`${stats.pass_rate}%`}
            hint={`${stats.passed} passed of ${stats.executed} executed`}
            icon={CheckCircle2}
            tone="pass"
          />
          <StatCard
            label="Execution progress"
            value={`${completion}%`}
            hint={`${stats.executed} complete · ${stats.pending} pending`}
            icon={Activity}
            tone="accent"
          />
          <StatCard
            label="Coverage"
            value={`${stats.coverage}%`}
            hint={`${stats.covered_test_cases} of ${stats.total_test_cases} test cases executed`}
            icon={Target}
            tone="info"
          />
          <StatCard
            label="Open defects"
            value={stats.open_defects}
            hint={`${stats.total_defects} defects logged in total`}
            icon={Bug}
            tone={stats.open_defects > 0 ? 'fail' : 'default'}
          />
        </div>
      ) : null}

      <div className="dashboard-grid">
        <ChartCard
          title="Execution trend"
          subtitle="Passed vs failed executions, last 30 days."
          isEmpty={!trends.loading && !hasTrend}
          emptyLabel="No executions in this period"
        >
          {trends.loading ? <SkeletonChart /> : <TrendLine data={trendData} />}
        </ChartCard>

        <ChartCard
          title="Results breakdown"
          subtitle="Where every execution currently stands."
          isEmpty={!summary.loading && !hasStatus}
          emptyLabel="No execution results yet"
        >
          {summary.loading ? <SkeletonChart /> : <StatusPie summary={stats} />}
        </ChartCard>
      </div>

      <div className="dashboard-grid">
        <ChartCard
          title="Executions by priority"
          subtitle="Pass, fail and blocked counts per priority."
          isEmpty={!breakdown.loading && !hasPriority}
          emptyLabel="No execution data by priority"
        >
          {breakdown.loading ? <SkeletonChart /> : <PriorityBar data={priorityData} dataKey="priority" />}
        </ChartCard>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Progress by tester</h2>
              <p className="card-subtitle">Completion of assigned work in this scope.</p>
            </div>
            <Link className="text-link" to="/analytics">
              Details
            </Link>
          </div>

          {testers.loading ? <SkeletonRows rows={4} /> : null}
          {!testers.loading && testersData.length === 0 ? (
            <EmptyState
              icon={Gauge}
              title="No assignments yet"
              description="Assign executions to testers to see progress here."
            />
          ) : null}
          <ul className="tester-progress-list">
            {testersData.slice(0, 5).map((tester) => (
              <li key={tester.id}>
                <div className="tester-progress-head">
                  <div>
                    <strong>{tester.name}</strong>
                    <Badge value={tester.role} />
                  </div>
                  <span className="text-muted small">
                    {tester.completed}/{tester.assigned}
                  </span>
                </div>
                <ProgressBar value={tester.progress} tone="accent" />
              </li>
            ))}
          </ul>
          {busiestTester ? (
            <p className="card-footnote">
              Most completed work: <strong>{busiestTester.name}</strong> ({busiestTester.completed} executions,{' '}
              {busiestTester.passRate}% pass rate).
            </p>
          ) : null}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent executions</h2>
            <p className="card-subtitle">The latest work recorded in this scope.</p>
          </div>
          <Link className="text-link" to="/executions">
            View all
          </Link>
        </div>

        {recent.loading ? <SkeletonRows rows={4} /> : null}
        {recent.error ? <ErrorState error={recent.error} onRetry={recent.refresh} /> : null}
        {!recent.loading && !recent.error && recentRows.length === 0 ? (
          <EmptyState
            icon={PlayCircle}
            title="No executions yet"
            description="Run a suite or assign test cases to get started."
            action={
              permissions.canManageTestCases ? (
                <Link className="btn btn-secondary btn-sm" to="/suites">
                  Go to suites
                </Link>
              ) : null
            }
          />
        ) : null}
        {recentRows.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test case</th>
                  <th>Status</th>
                  <th>Assigned to</th>
                  <th>Updated</th>
                  <th className="align-right">Open</th>
                </tr>
              </thead>
              <tbody>
                {recentRows.map((execution) => (
                  <tr key={execution.id}>
                    <td>
                      <Link className="table-link" to={`/executions/${execution.id}`}>
                        {execution.test_case_title}
                      </Link>
                      <div className="table-subtext">{execution.suite_name || 'Ad hoc execution'}</div>
                    </td>
                    <td>
                      <Badge value={execution.status} dot />
                    </td>
                    <td>{execution.assigned_to_name || <span className="text-muted">Unassigned</span>}</td>
                    <td className="text-muted">{formatDateTime(execution.executed_at || execution.created_at)}</td>
                    <td className="align-right">
                      <Link className="btn btn-secondary btn-sm" to={`/executions/${execution.id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
