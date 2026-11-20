import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Filter, PlayCircle, RotateCcw } from 'lucide-react';
import { executionsApi } from '../api/executions';
import { useApi } from '../hooks/useApi';
import { useProjectScope } from '../contexts/ProjectContext';
import { usePermissions } from '../hooks/usePermissions';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/common/Button';
import Pagination from '../components/common/Pagination';
import ErrorState from '../components/common/ErrorState';
import { SkeletonRows } from '../components/common/Loading';
import ExecutionTable from '../components/execution/ExecutionTable';

const EMPTY_FILTERS = { status: '', assigned: false, from: '', to: '', sortBy: 'created_at' };

export default function ExecutionsPage() {
  const permissions = usePermissions();
  const { projectId, currentProject, isAllProjects, loading: projectLoading } = useProjectScope();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const { data, loading, error, refresh } = useApi(
    () =>
      executionsApi.list({
        projectId,
        page,
        limit: 25,
        status: filters.status || undefined,
        assignedTo: filters.assigned ? 'me' : undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        sortBy: filters.sortBy,
        order: 'desc',
      }),
    [projectId, page, filters.status, filters.assigned, filters.from, filters.to, filters.sortBy]
  );

  const rows = data?.data || [];
  const filtersActive =
    filters.status || filters.assigned || filters.from || filters.to || filters.sortBy !== 'created_at';

  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return (
    <div className="page">
      <PageHeader
        title="Executions"
        subtitle={
          isAllProjects
            ? 'Every execution across all projects.'
            : currentProject
              ? `Execution activity in ${currentProject.name}.`
              : 'Choose a project to inspect its executions.'
        }
        actions={
          <Link className="btn btn-secondary" to="/my-assignments">
            <PlayCircle size={16} /> My assignments
          </Link>
        }
      />

      <div className="toolbar toolbar-wrap">
        <span className="toolbar-label">
          <Filter size={14} /> Filters
        </span>
        <select
          className="toolbar-select"
          value={filters.status}
          onChange={(event) => update('status', event.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="pass">Pass</option>
          <option value="fail">Fail</option>
          <option value="blocked">Blocked</option>
          <option value="skipped">Skipped</option>
        </select>
        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={filters.assigned}
            onChange={(event) => update('assigned', event.target.checked)}
          />
          Assigned to me
        </label>
        <label className="toolbar-date">
          <span>From</span>
          <input type="date" value={filters.from} onChange={(event) => update('from', event.target.value)} />
        </label>
        <label className="toolbar-date">
          <span>To</span>
          <input type="date" value={filters.to} onChange={(event) => update('to', event.target.value)} />
        </label>
        <select
          className="toolbar-select"
          value={filters.sortBy}
          onChange={(event) => update('sortBy', event.target.value)}
          aria-label="Sort executions"
        >
          <option value="created_at">Newest created</option>
          <option value="executed_at">Recently executed</option>
          <option value="status">Status</option>
        </select>
        {filtersActive ? (
          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            onClick={() => {
              setFilters(EMPTY_FILTERS);
              setPage(1);
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {!filtersActive ? (
        <p className="view-hint">
          Tip: use <Link to="/my-assignments">My assignments</Link> to focus on pending work assigned to you.
        </p>
      ) : null}

      {projectLoading || loading ? <SkeletonRows rows={8} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error ? (
        <ExecutionTable
          rows={rows}
          showProject={isAllProjects}
          emptyTitle={filtersActive ? 'No executions match these filters' : 'No executions yet'}
          emptyDescription={
            permissions.canExecute
              ? 'Run a suite or ask a lead to assign test cases to see work here.'
              : 'Executions recorded by the team will appear here.'
          }
        />
      ) : null}

      {data?.meta && !loading ? <Pagination meta={data.meta} onPage={setPage} label="executions" /> : null}
    </div>
  );
}
