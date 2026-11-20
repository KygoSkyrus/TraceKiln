import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bug, ChevronLeft } from 'lucide-react';
import { executionsApi } from '../api/executions';
import { useApi } from '../hooks/useApi';
import { usePermissions } from '../hooks/usePermissions';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Field from '../components/common/Field';
import ProgressBar from '../components/common/ProgressBar';
import ErrorState from '../components/common/ErrorState';
import { PageLoader } from '../components/common/Loading';
import ExecutionStatusButtons from '../components/execution/ExecutionStatusButtons';
import ExecutionHistoryPanel from '../components/execution/ExecutionHistoryPanel';
import ExecutionComments from '../components/execution/ExecutionComments';
import AttachmentUploader from '../components/execution/AttachmentUploader';
import DefectFormModal from '../components/execution/DefectFormModal';
import { formatDateTime } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

export default function ExecutionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { user } = useAuth();
  const toast = useToast();

  const { data: execution, loading, error, refresh, setData } = useApi(
    () => executionsApi.get(id),
    [id]
  );
  const [comment, setComment] = useState('');
  const [pendingStatus, setPendingStatus] = useState('');
  const [defectOpen, setDefectOpen] = useState(false);

  const commentExecutionRef = useRef(null);
  useEffect(() => {
    //load the stored comment once per execution so a bg refresh never
    // overwrites text the user is currently typing.
    if (!execution || commentExecutionRef.current === execution.id) return;
    commentExecutionRef.current = execution.id;
    setComment(execution.comment || '');
  }, [execution]);

  const canExecute = permissions.canExecute;
  const isAssignedToOther =
    user?.role === 'tester' && execution?.assigned_to && execution.assigned_to !== user.id;
  const readOnlyResult = !canExecute || Boolean(isAssignedToOther);

  const handleStatus = useCallback(
    async (status) => {
      if (status === execution?.status && !comment.trim()) return;
      setPendingStatus(status);
      try {
        const updated = await executionsApi.updateResult(id, {
          status,
          comment: comment.trim(),
        });
        setData(updated);
        toast.push(`Execution marked ${status}`);
      } catch (err) {
        toast.push(getErrorMessage(err), 'error');
      } finally {
        setPendingStatus('');
      }
    },
    [comment, execution?.status, id, setData, toast]
  );

  const steps = execution?.steps || [];
  const executed = execution && execution.status !== 'pending';

  if (loading) return <PageLoader label="Loading execution…" />;
  if (error) return <ErrorState error={error} onRetry={refresh} />;
  if (!execution) return <ErrorState error={new Error('Execution not found')} />;

  return (
    <div className="page">
      <PageHeader
        title={execution.test_case_title}
        subtitle={`Execution #${execution.id} · ${execution.suite_name || 'Ad hoc run'}`}
        backTo={execution.run_id ? `/runs/${execution.run_id}` : '/executions'}
        backLabel={execution.run_id ? 'Back to run' : 'Executions'}
        actions={
          <>
            <Link className="btn btn-secondary" to={`/testcases/${execution.test_case_id}`}>
              View test case
            </Link>
            {execution.status === 'fail' && permissions.canCreateDefects ? (
              <Button variant="danger" icon={Bug} onClick={() => setDefectOpen(true)}>
                Create defect
              </Button>
            ) : null}
          </>
        }
      />

      <div className="detail-layout">
        <div className="detail-main">
          <section className="card">
            <div className="execution-summary">
              <div>
                <span className="eyebrow">Current result</span>
                <div className="execution-summary-status">
                  <Badge value={execution.status} dot />
                  {execution.status === 'pending' ? (
                    <span className="text-muted small">Waiting for a tester</span>
                  ) : (
                    <span className="text-muted small">{formatDateTime(execution.executed_at)}</span>
                  )}
                </div>
              </div>
              <dl className="inline-meta">
                <div>
                  <dt>Assigned to</dt>
                  <dd>{execution.assigned_to_name || 'Unassigned'}</dd>
                </div>
                <div>
                  <dt>Executed by</dt>
                  <dd>{execution.executed_by_name || '—'}</dd>
                </div>
                <div>
                  <dt>Priority</dt>
                  <dd>
                    <Badge value={execution.test_case_priority} />
                  </dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDateTime(execution.created_at)}</dd>
                </div>
              </dl>
            </div>

            {execution.test_case_description ? (
              <p className="detail-description">{execution.test_case_description}</p>
            ) : null}

            {(execution.preconditions || execution.postconditions) && (
              <div className="two-col-text">
                <div>
                  <h3>Preconditions</h3>
                  <p>{execution.preconditions || 'None recorded.'}</p>
                </div>
                <div>
                  <h3>Postconditions</h3>
                  <p>{execution.postconditions || 'None recorded.'}</p>
                </div>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Steps</h2>
                <p className="card-subtitle">{steps.length} steps to verify.</p>
              </div>
            </div>
            {steps.length === 0 ? (
              <p className="text-muted">This test case has no steps recorded.</p>
            ) : (
              <ol className="steps-list execution-steps">
                {steps.map((step) => (
                  <li key={step.id} className="step-item">
                    <span className="step-number">{step.step_number}</span>
                    <div className="step-content">
                      <div>
                        <span className="step-label">Action</span>
                        <p>{step.action}</p>
                      </div>
                      <div className="expected-block">
                        <span className="step-label">Expected result</span>
                        <p>{step.expected_result}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Record result</h2>
                <p className="card-subtitle">
                  Status changes are written to the append-only history below.
                </p>
              </div>
            </div>

            {isAssignedToOther ? (
              <div className="alert alert-warning">
                This execution is assigned to {execution.assigned_to_name}. Testers can only update their own
                work.
              </div>
            ) : null}

            <Field label="Comment" htmlFor="execution-comment" hint="Optional. Saved with the result and in history.">
              <textarea
                id="execution-comment"
                rows={3}
                maxLength={5000}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="What happened during this run?"
                disabled={readOnlyResult}
              />
            </Field>

            <ExecutionStatusButtons
              currentStatus={execution.status}
              pendingStatus={pendingStatus}
              onSelect={handleStatus}
              disabled={readOnlyResult}
            />

            {executed ? (
              <p className="card-footnote">
                Last updated {formatDateTime(execution.updated_at || execution.executed_at)}.
              </p>
            ) : null}

            {execution.status === 'fail' && permissions.canCreateDefects ? (
              <div className="fail-callout">
                <Bug size={17} />
                <div>
                  <strong>This execution failed.</strong>
                  <p>Raise a defect so the failure is tracked to resolution.</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setDefectOpen(true)}>
                  Create defect
                </Button>
              </div>
            ) : null}
          </section>

          <ExecutionComments executionId={execution.id} canComment={permissions.canExecute} />
        </div>

        <aside className="detail-sidebar">
          <section className="card">
            <h2 className="card-title">Run details</h2>
            <dl className="meta-list">
              <div>
                <dt>Project</dt>
                <dd>
                  <Link to={`/projects/${execution.project_id}`}>Project {execution.project_id}</Link>
                </dd>
              </div>
              <div>
                <dt>Suite</dt>
                <dd>{execution.suite_name || 'Ad hoc'}</dd>
              </div>
              <div>
                <dt>Run id</dt>
                <dd className="mono truncate">{execution.run_id || '—'}</dd>
              </div>
              <div>
                <dt>Attachments</dt>
                <dd>{execution.attachment_count ?? 0}</dd>
              </div>
              <div>
                <dt>Comments</dt>
                <dd>{execution.comment_count ?? 0}</dd>
              </div>
            </dl>
            {execution.run_id ? (
              <Button
                variant="secondary"
                icon={ChevronLeft}
                className="btn-block"
                onClick={() => navigate(`/runs/${execution.run_id}`)}
              >
                Back to run
              </Button>
            ) : null}
          </section>

          <section className="card">
            <h2 className="card-title">Progress</h2>
            <ProgressBar
              value={executed ? 100 : 0}
              tone={execution.status === 'fail' ? 'danger' : 'accent'}
              label="This execution"
            />
            <p className="text-muted small">Pending executions count towards project progress until completed.</p>
          </section>

          <AttachmentUploader
            executionId={execution.id}
            canUpload={permissions.canExecute && !isAssignedToOther}
            onUploaded={refresh}
          />
        </aside>
      </div>

      <ExecutionHistoryPanel executionId={execution.id} />

      <DefectFormModal
        open={defectOpen}
        onClose={() => setDefectOpen(false)}
        projectId={execution.project_id}
        executionId={execution.id}
        testCaseId={execution.test_case_id}
        defaultTitle={`${execution.test_case_title} fails`}
        onCreated={() => {
          toast.push('Defect created and linked to this execution');
          refresh();
        }}
      />
    </div>
  );
}
