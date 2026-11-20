import { Link, useNavigate } from 'react-router-dom';
import Badge from '../common/Badge';
import EmptyState from '../common/EmptyState';
import { PlayCircle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';

export default function ExecutionTable({ rows, showProject = false, emptyTitle = 'No executions found', emptyDescription }) {
  const navigate = useNavigate();

  if (!rows?.length) {
    return <EmptyState icon={PlayCircle} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="table-wrap">
      <table className="data-table execution-table">
        <thead>
          <tr>
            <th>Test case</th>
            <th>Status</th>
            <th>Assigned to</th>
            <th>Executed</th>
            <th>Suite / run</th>
            <th>Created</th>
            <th className="align-right">Open</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((execution) => (
            <tr
              key={execution.id}
              className="clickable-row"
              onClick={() => navigate(`/executions/${execution.id}`)}
            >
              <td>
                <Link
                  className="table-link"
                  to={`/executions/${execution.id}`}
                  onClick={(event) => event.stopPropagation()}
                >
                  {execution.test_case_title}
                </Link>
                <div className="table-subtext">
                  #{execution.id}
                  {showProject ? ` · project ${execution.project_id}` : ''}
                  {` · ${execution.test_case_type || ''}`}
                </div>
              </td>
              <td>
                <Badge value={execution.status} dot />
              </td>
              <td>{execution.assigned_to_name || <span className="text-muted">Unassigned</span>}</td>
              <td>
                <div>{execution.executed_at ? formatDateTime(execution.executed_at) : '—'}</div>
                <div className="table-subtext">{execution.executed_by_name || ''}</div>
              </td>
              <td>
                <div>{execution.suite_name || <span className="text-muted">Ad hoc</span>}</div>
                {execution.run_id ? (
                  <Link
                    className="table-subtext table-link"
                    to={`/runs/${execution.run_id}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    View run
                  </Link>
                ) : null}
              </td>
              <td className="text-muted">{formatDateTime(execution.created_at)}</td>
              <td className="align-right">
                <button type="button" className="btn btn-secondary btn-sm">
                  Open
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
