import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2, UserCheck } from 'lucide-react';
import { testCasesApi } from '../api/testcases';
import { useApi } from '../hooks/useApi';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AssignDialog from '../components/execution/AssignDialog';
import { PageLoader } from '../components/common/Loading';
import ErrorState from '../components/common/ErrorState';
import { formatDateTime } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

export default function TestCaseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const toast = useToast();
  const { data: testCase, loading, error, refresh } = useApi(() => testCasesApi.get(id), [id]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    try {
      await testCasesApi.remove(id);
      toast.push('Test case deleted');
      navigate('/testcases');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
      setDeleting(false);
    }
  }, [id, navigate, toast]);

  if (loading) return <PageLoader label="Loading test case…" />;
  if (error) return <ErrorState error={error} onRetry={refresh} />;
  if (!testCase) return <ErrorState error={new Error('Test case not found')} />;

  return (
    <div className="page">
      <PageHeader
        title={testCase.title}
        subtitle={`Test case #${testCase.id} · ${testCase.project_name}`}
        backTo="/testcases"
        backLabel="Test cases"
        actions={
          <>
            {permissions.canAssignTests ? (
              <Button variant="secondary" icon={UserCheck} onClick={() => setAssignOpen(true)}>
                Assign
              </Button>
            ) : null}
            {permissions.canManageTestCases ? (
              <>
                <Button variant="secondary" icon={Pencil} onClick={() => navigate(`/testcases/${id}/edit`)}>
                  Edit
                </Button>
                <Button variant="danger" icon={Trash2} onClick={() => setConfirmOpen(true)}>
                  Delete
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="detail-layout">
        <div className="detail-main">
          <section className="card">
            <div className="badge-row">
              <Badge value={testCase.priority} dot />
              <Badge value={testCase.type} />
              <Badge value={testCase.last_status || 'not_run'} />
              {(testCase.tags || []).map((tag) => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
            <p className="detail-description">{testCase.description || 'No description provided.'}</p>

            <div className="two-col-text">
              <div>
                <h3>Preconditions</h3>
                <p>{testCase.preconditions || 'None recorded.'}</p>
              </div>
              <div>
                <h3>Postconditions</h3>
                <p>{testCase.postconditions || 'None recorded.'}</p>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Steps</h2>
                <p className="card-subtitle">{testCase.steps?.length || 0} steps in this test case.</p>
              </div>
            </div>
            {testCase.steps?.length ? (
              <ol className="steps-list">
                {testCase.steps.map((step) => (
                  <li key={step.id} className="step-item">
                    <span className="step-number">{step.step_number}</span>
                    <div className="step-content">
                      <div>
                        <span className="step-label">Action</span>
                        <p>{step.action}</p>
                      </div>
                      <div>
                        <span className="step-label">Expected result</span>
                        <p>{step.expected_result}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted">No steps recorded.</p>
            )}
          </section>
        </div>

        <aside className="detail-sidebar">
          <section className="card">
            <h2 className="card-title">Overview</h2>
            <dl className="meta-list">
              <div>
                <dt>Project</dt>
                <dd>
                  <Link to={`/projects/${testCase.project_id}`}>{testCase.project_name}</Link>
                </dd>
              </div>
              <div>
                <dt>Created by</dt>
                <dd>{testCase.created_by_name}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDateTime(testCase.created_at)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatDateTime(testCase.updated_at)}</dd>
              </div>
              <div>
                <dt>Executions</dt>
                <dd>{testCase.execution_count || 0}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete test case"
        message="Delete this test case and its steps? Suite memberships and execution history will also be removed. This cannot be undone."
        confirmLabel="Delete test case"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
        loading={deleting}
      />
      <AssignDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        testCaseIds={[Number(id)]}
        onAssigned={() => refresh()}
      />
    </div>
  );
}
