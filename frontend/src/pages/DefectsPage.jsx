import { useState } from 'react';
import { Bug, Filter, Plus } from 'lucide-react';
import { defectsApi } from '../api/defects';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useProjectScope } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import SearchInput from '../components/common/SearchInput';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Field from '../components/common/Field';
import Modal from '../components/common/Modal';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { SkeletonRows } from '../components/common/Loading';
import DefectFormModal from '../components/execution/DefectFormModal';
import { formatDateTime } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed', 'reopened'];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];

export default function DefectsPage() {
  const permissions = usePermissions();
  const toast = useToast();
  const { projectId, currentProject, isAllProjects } = useProjectScope();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editForm, setEditForm] = useState({ status: '', severity: '' });
  const [saving, setSaving] = useState(false);
  const debouncedQ = useDebounce(q, 300);

  const { data, loading, error, refresh } = useApi(
    () =>
      defectsApi.list({
        projectId,
        page,
        limit: 20,
        status: status || undefined,
        severity: severity || undefined,
        q: debouncedQ || undefined,
        sortBy: 'created_at',
        order: 'desc',
      }),
    [projectId, page, status, severity, debouncedQ]
  );

  const defects = data?.data || [];
  const filtersActive = Boolean(q || status || severity);

  const openDefect = (defect) => {
    setSelected(defect);
    setEditForm({ status: defect.status, severity: defect.severity });
  };

  const saveDefect = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await defectsApi.update(selected.id, editForm);
      toast.push('Defect updated');
      setSelected({ ...selected, ...updated });
      refresh();
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNew = () => {
    if (!projectId) {
      toast.push('Select a specific project before raising a defect', 'warning');
      return;
    }
    setCreateOpen(true);
  };

  return (
    <div className="page">
      <PageHeader
        title="Defects"
        subtitle={
          isAllProjects
            ? 'Defects across every project.'
            : currentProject
              ? `Defects logged in ${currentProject.name}.`
              : 'Choose a project to see its defects.'
        }
        actions={
          permissions.canCreateDefects ? (
            <Button icon={Plus} onClick={handleNew}>
              New defect
            </Button>
          ) : null
        }
      />

      <div className="toolbar toolbar-wrap">
        <span className="toolbar-label">
          <Filter size={14} /> Filters
        </span>
        <SearchInput
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
          placeholder="Search defects…"
        />
        <select
          className="toolbar-select"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by defect status"
        >
          <option value="">All statuses</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {value.replace('_', ' ')}
            </option>
          ))}
        </select>
        <select
          className="toolbar-select"
          value={severity}
          onChange={(event) => {
            setSeverity(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by severity"
        >
          <option value="">All severities</option>
          {SEVERITIES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>

      {loading ? <SkeletonRows rows={6} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && defects.length === 0 ? (
        <EmptyState
          icon={Bug}
          title={filtersActive ? 'No defects match these filters' : 'No defects logged'}
          description={
            permissions.canCreateDefects
              ? 'Raise a defect from a failed execution, or log one directly against this project.'
              : 'Defects raised by the team will appear here.'
          }
          action={
            permissions.canCreateDefects ? (
              <Button icon={Plus} onClick={handleNew}>
                New defect
              </Button>
            ) : null
          }
        />
      ) : null}

      {defects.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Defect</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Test case</th>
                <th>Reported by</th>
                <th>Created</th>
                <th className="align-right">Open</th>
              </tr>
            </thead>
            <tbody>
              {defects.map((defect) => (
                <tr key={defect.id} className="clickable-row" onClick={() => openDefect(defect)}>
                  <td>
                    <span className="table-link">{defect.title}</span>
                    <div className="table-subtext">
                      #{defect.id}
                      {isAllProjects ? ` · ${defect.project_name}` : ''}
                    </div>
                  </td>
                  <td>
                    <Badge value={defect.severity} dot />
                  </td>
                  <td>
                    <Badge value={defect.status} />
                  </td>
                  <td className="text-muted">{defect.test_case_title || '—'}</td>
                  <td className="text-muted">{defect.reported_by_name || '—'}</td>
                  <td className="text-muted">{formatDateTime(defect.created_at)}</td>
                  <td className="align-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(event) => {
                        event.stopPropagation();
                        openDefect(defect);
                      }}
                    >
                      Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {data?.meta && !loading ? <Pagination meta={data.meta} onPage={setPage} label="defects" /> : null}

      <DefectFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projectId={projectId}
        onCreated={() => refresh()}
      />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Defect'}
        description={selected ? `Defect #${selected.id} · ${selected.project_name}` : undefined}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)} disabled={saving}>
              Close
            </Button>
            {permissions.canCreateDefects ? (
              <Button onClick={saveDefect} loading={saving}>
                Save changes
              </Button>
            ) : null}
          </>
        }
      >
        {selected ? (
          <div className="form-stack">
            <div className="badge-row">
              <Badge value={selected.severity} dot />
              <Badge value={selected.status} />
              <span className="text-muted small">
                Reported by {selected.reported_by_name || 'unknown'} · {formatDateTime(selected.created_at)}
              </span>
            </div>
            <div>
              <span className="eyebrow">Description</span>
              <p className="pre-wrap">{selected.description || 'No description provided.'}</p>
            </div>
            <div className="two-col-text">
              <div>
                <h3>Linked test case</h3>
                <p>{selected.test_case_title || 'Not linked'}</p>
              </div>
              <div>
                <h3>Linked execution</h3>
                <p>{selected.execution_id ? `Execution #${selected.execution_id}` : 'Not linked'}</p>
              </div>
            </div>
            {permissions.canCreateDefects ? (
              <div className="form-row">
                <Field label="Severity" htmlFor="defect-edit-severity">
                  <select
                    id="defect-edit-severity"
                    value={editForm.severity}
                    onChange={(event) => setEditForm((current) => ({ ...current, severity: event.target.value }))}
                  >
                    {SEVERITIES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Status" htmlFor="defect-edit-status">
                  <select
                    id="defect-edit-status"
                    value={editForm.status}
                    onChange={(event) => setEditForm((current) => ({ ...current, status: event.target.value }))}
                  >
                    {STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
