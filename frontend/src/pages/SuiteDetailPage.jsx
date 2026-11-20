import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Layers3, Pencil, Play, Plus, Trash2, XCircle } from 'lucide-react';
import { suitesApi } from '../api/suites';
import { usersApi } from '../api/users';
import { useApi } from '../hooks/useApi';
import { usePermissions } from '../hooks/usePermissions';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import Field from '../components/common/Field';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { PageLoader } from '../components/common/Loading';
import ProgressBar from '../components/common/ProgressBar';
import SuiteFormModal from '../components/suites/SuiteFormModal';
import AddCasesModal from '../components/suites/AddCasesModal';
import { formatDateTime } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

const REPORT_SEGMENTS = [
  { key: 'pass', label: 'Passed' },
  { key: 'fail', label: 'Failed' },
  { key: 'blocked', label: 'Blocked' },
  { key: 'skipped', label: 'Skipped' },
  { key: 'not_run', label: 'Not run' },
];

export default function SuiteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { user } = useAuth();
  const toast = useToast();

  const { data, loading, error, refresh } = useApi(async () => {
    const [suite, report] = await Promise.all([suitesApi.get(id), suitesApi.report(id)]);
    return { suite, report };
  }, [id]);

  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [caseToRemove, setCaseToRemove] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [running, setRunning] = useState(false);
  const [assignedTo, setAssignedTo] = useState('');
  const [runError, setRunError] = useState('');

  const { data: assignable } = useApi(() => usersApi.assignable(), [], {
    enabled: runOpen && permissions.canAssignTests,
  });

  useEffect(() => {
    if (runOpen) {
      setAssignedTo(permissions.canAssignTests ? '' : String(user?.id || ''));
      setRunError('');
    }
  }, [runOpen, permissions.canAssignTests, user]);

  const suite = data?.suite;
  const report = data?.report;

  const reportSegments = useMemo(() => {
    if (!suite) return [];
    const notRun = Math.max(0, (suite.case_count || 0) - (report?.cases?.length || 0));
    const totals = {
      pass: report?.totals?.pass || 0,
      fail: report?.totals?.fail || 0,
      blocked: report?.totals?.blocked || 0,
      skipped: report?.totals?.skipped || 0,
      not_run: notRun,
    };
    return REPORT_SEGMENTS.map((segment) => ({
      ...segment,
      value: totals[segment.key],
      percent: suite.case_count ? (totals[segment.key] / suite.case_count) * 100 : 0,
    }));
  }, [report, suite]);

  const handleRun = async () => {
    setRunning(true);
    setRunError('');
    try {
      const result = await suitesApi.execute(id, permissions.canAssignTests && assignedTo ? Number(assignedTo) : undefined);
      toast.push(`Run started with ${result.created} pending execution${result.created === 1 ? '' : 's'}`);
      setRunOpen(false);
      navigate(`/runs/${result.runId}`);
    } catch (err) {
      setRunError(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const handleRemoveCase = async () => {
    if (!caseToRemove) return;
    setDeleting(true);
    try {
      await suitesApi.removeCase(id, caseToRemove.id);
      toast.push('Test case removed from suite');
      setCaseToRemove(null);
      refresh();
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await suitesApi.remove(id);
      toast.push('Suite deleted');
      navigate('/suites');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
      setDeleting(false);
    }
  };

  const openRun = useCallback(() => {
    if (!suite?.case_count) {
      toast.push('Add test cases before running the suite', 'warning');
      return;
    }
    setRunOpen(true);
  }, [suite, toast]);

  if (loading) return <PageLoader label="Loading suite…" />;
  if (error) return <ErrorState error={error} onRetry={refresh} />;
  if (!suite || !report) return <ErrorState error={new Error('Suite not found')} />;

  return (
    <div className="page">
      <PageHeader
        title={suite.name}
        subtitle={`${suite.project_name} · ${suite.case_count} test case${suite.case_count === 1 ? '' : 's'}`}
        backTo="/suites"
        backLabel="Test suites"
        actions={
          <>
            {permissions.canManageTestCases ? (
              <>
                <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                  Edit
                </Button>
                <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                  Delete
                </Button>
              </>
            ) : null}
            {permissions.canExecute ? (
              <Button icon={Play} onClick={openRun}>
                Run suite
              </Button>
            ) : null}
          </>
        }
      />

      <div className="detail-layout">
        <div className="detail-main">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Cases</h2>
                <p className="card-subtitle">{suite.description || 'No description provided.'}</p>
              </div>
              {permissions.canManageTestCases ? (
                <Button variant="secondary" size="sm" icon={Plus} onClick={() => setAddOpen(true)}>
                  Add cases
                </Button>
              ) : null}
            </div>

            {suite.cases?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="col-narrow">#</th>
                      <th>Test case</th>
                      <th>Priority</th>
                      <th>Type</th>
                      <th>Last result</th>
                      <th>Last run</th>
                      {permissions.canManageTestCases ? <th className="align-right">Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {suite.cases.map((testCase, index) => (
                      <tr key={testCase.id}>
                        <td className="text-muted">{index + 1}</td>
                        <td>
                          <Link className="table-link" to={`/testcases/${testCase.id}`}>
                            {testCase.title}
                          </Link>
                          <div className="table-subtext">{testCase.step_count} steps</div>
                        </td>
                        <td>
                          <Badge value={testCase.priority} dot />
                        </td>
                        <td>
                          <Badge value={testCase.type} />
                        </td>
                        <td>
                          <Badge value={testCase.last_status || 'not_run'} />
                        </td>
                        <td className="text-muted">{testCase.last_executed_at ? formatDateTime(testCase.last_executed_at) : '—'}</td>
                        {permissions.canManageTestCases ? (
                          <td className="align-right">
                            <button
                              type="button"
                              className="icon-button icon-button-danger"
                              onClick={() => setCaseToRemove(testCase)}
                              aria-label={`Remove ${testCase.title} from suite`}
                              title="Remove from suite"
                            >
                              <XCircle size={16} />
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={Layers3}
                title="This suite is empty"
                description="Add test cases to make the suite runnable."
                action={
                  permissions.canManageTestCases ? (
                    <Button icon={Plus} onClick={() => setAddOpen(true)}>
                      Add cases
                    </Button>
                  ) : null
                }
              />
            )}
          </section>
        </div>

        <aside className="detail-sidebar">
          <section className="card report-card">
            <h2 className="card-title">Latest report</h2>
            <div className="pass-rate">
              <span className="pass-rate-value">{report.passRate}%</span>
              <span className="pass-rate-label">pass rate</span>
            </div>
            <div className="status-bar" aria-label="Status distribution">
              {reportSegments.map((segment) => (
                <span
                  key={segment.key}
                  className={`status-bar-segment segment-${segment.key}`}
                  style={{ width: `${segment.percent}%` }}
                  title={`${segment.label}: ${segment.value}`}
                />
              ))}
            </div>
            <ul className="report-legend">
              {reportSegments.map((segment) => (
                <li key={segment.key}>
                  <span className={`legend-dot segment-${segment.key}`} />
                  <span>{segment.label}</span>
                  <strong>{segment.value}</strong>
                </li>
              ))}
            </ul>
            <p className="text-muted small">
              Last run: {report.lastRun ? formatDateTime(report.lastRun) : 'never'}
            </p>
          </section>

          <section className="card">
            <h2 className="card-title">Run a suite</h2>
            <p className="text-muted small">
              Creates a pending execution for every case using one shared run id, so progress is easy to track.
            </p>
            {permissions.canExecute ? (
              <Button icon={Play} className="btn-block" onClick={openRun} disabled={!suite.case_count}>
                Start run
              </Button>
            ) : (
              <p className="text-muted small">Your role cannot execute tests.</p>
            )}
          </section>
        </aside>
      </div>

      <SuiteFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        suite={suite}
        projectId={suite.project_id}
        onSaved={refresh}
      />
      <AddCasesModal open={addOpen} onClose={() => setAddOpen(false)} suite={suite} onSaved={refresh} />

      <Modal
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title="Start suite run"
        description={`${suite.case_count} pending execution${suite.case_count === 1 ? '' : 's'} will be created.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRunOpen(false)} disabled={running}>
              Cancel
            </Button>
            <Button icon={Play} onClick={handleRun} loading={running}>
              Start run
            </Button>
          </>
        }
      >
        <div className="form-stack">
          {runError ? <div className="alert alert-error">{runError}</div> : null}
          {permissions.canAssignTests ? (
            <Field label="Assign run to" htmlFor="run-assignee" hint="Leave empty to leave executions unassigned.">
              <select id="run-assignee" value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}>
                <option value="">Unassigned</option>
                {(assignable || []).map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name} · {candidate.role}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="text-muted">The run will be assigned to you.</p>
          )}
          <ProgressBar value={0} label="Progress" />
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete suite"
        message={`Delete “${suite.name}”? Suite mappings are removed, but the test cases themselves are kept.`}
        confirmLabel="Delete suite"
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
        loading={deleting}
      />
      <ConfirmDialog
        open={Boolean(caseToRemove)}
        title="Remove test case"
        message={`Remove “${caseToRemove?.title}” from this suite? The test case is not deleted.`}
        confirmLabel="Remove"
        onConfirm={handleRemoveCase}
        onCancel={() => setCaseToRemove(null)}
        loading={deleting}
      />
    </div>
  );
}
