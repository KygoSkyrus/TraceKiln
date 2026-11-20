import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, X } from 'lucide-react';
import { testCasesApi } from '../api/testcases';
import { useApi } from '../hooks/useApi';
import { useProjectScope } from '../contexts/ProjectContext';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import Field from '../components/common/Field';
import Button from '../components/common/Button';
import TagInput from '../components/testcases/TagInput';
import StepsEditor from '../components/testcases/StepsEditor';
import { PageLoader } from '../components/common/Loading';
import ErrorState from '../components/common/ErrorState';
import { fieldErrorsFromApi, getErrorMessage } from '../utils/errors';

const EMPTY_FORM = {
  title: '',
  description: '',
  priority: 'medium',
  type: 'functional',
  preconditions: '',
  postconditions: '',
  tags: [],
  steps: [{ action: '', expectedResult: '' }],
};

export default function TestCaseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const permissions = usePermissions();
  const { projectId, currentProject, isAllProjects, loading: projectLoading } = useProjectScope();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: existing, loading: loadingCase, error: loadError, refresh } = useApi(
    () => testCasesApi.get(id),
    [id],
    { enabled: isEdit }
  );

  useEffect(() => {
    if (!existing) return;
    setForm({
      title: existing.title || '',
      description: existing.description || '',
      priority: existing.priority || 'medium',
      type: existing.type || 'functional',
      preconditions: existing.preconditions || '',
      postconditions: existing.postconditions || '',
      tags: existing.tags || [],
      steps:
        existing.steps?.length > 0
          ? existing.steps.map((step) => ({ action: step.action, expectedResult: step.expected_result }))
          : [{ action: '', expectedResult: '' }],
    });
  }, [existing]);

  const update = useCallback((field) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }, []);

  const validate = useCallback(() => {
    const next = {};
    if (form.title.trim().length < 3) next.title = 'Title must be at least 3 characters';
    if (form.title.trim().length > 200) next.title = 'Title must be at most 200 characters';
    if (form.steps.length === 0) next.steps = 'Add at least one step';
    form.steps.forEach((step, index) => {
      if (!step.action.trim()) next[`steps.${index}.action`] = 'Action is required';
      if (!step.expectedResult.trim()) next[`steps.${index}.expectedResult`] = 'Expected result is required';
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [form]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');
    if (!validate()) return;
    if (!isEdit && (projectLoading || !projectId)) {
      setApiError('Select a specific project before creating a test case');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        type: form.type,
        preconditions: form.preconditions.trim(),
        postconditions: form.postconditions.trim(),
        tags: form.tags,
        steps: form.steps.map((step) => ({ action: step.action.trim(), expectedResult: step.expectedResult.trim() })),
      };
      const saved = isEdit
        ? await testCasesApi.update(id, payload)
        : await testCasesApi.create({ ...payload, projectId });
      toast.push(isEdit ? 'Test case updated' : 'Test case created');
      navigate(`/testcases/${saved.id}`);
    } catch (error) {
      setErrors(fieldErrorsFromApi(error));
      setApiError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const backTo = useMemo(() => (isEdit ? `/testcases/${id}` : '/testcases'), [isEdit, id]);

  if (loadingCase) return <PageLoader label="Loading test case…" />;
  if (loadError) return <ErrorState error={loadError} onRetry={refresh} />;

  return (
    <div className="page">
      <PageHeader
        title={isEdit ? 'Edit test case' : 'New test case'}
        subtitle={
          isEdit
            ? 'Update the details and steps. Analytics will refresh automatically.'
            : `Add a reusable case${currentProject ? ` to ${currentProject.name}` : ''}.`
        }
        backTo={backTo}
        backLabel={isEdit ? 'Back to test case' : 'Test cases'}
      />

      {!isEdit && isAllProjects ? (
        <div className="alert alert-warning">
          “All projects” is selected. Choose a specific project in the header before creating a test case.
        </div>
      ) : null}

      <form className="detail-layout" onSubmit={handleSubmit} noValidate>
        <div className="detail-main">
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Details</h2>
            </div>
            {apiError ? <div className="alert alert-error">{apiError}</div> : null}
            <div className="form-stack">
              <Field label="Title" htmlFor="tc-title" error={errors.title} required>
                <input
                  id="tc-title"
                  value={form.title}
                  onChange={update('title')}
                  maxLength={200}
                  placeholder="User can sign in with valid credentials"
                />
              </Field>
              <Field label="Description" htmlFor="tc-description" error={errors.description}>
                <textarea
                  id="tc-description"
                  rows={4}
                  value={form.description}
                  onChange={update('description')}
                  placeholder="What does this test prove?"
                />
              </Field>
              <div className="form-row">
                <Field label="Priority" htmlFor="tc-priority" error={errors.priority}>
                  <select id="tc-priority" value={form.priority} onChange={update('priority')}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </Field>
                <Field label="Type" htmlFor="tc-type" error={errors.type}>
                  <select id="tc-type" value={form.type} onChange={update('type')}>
                    <option value="functional">Functional</option>
                    <option value="integration">Integration</option>
                    <option value="regression">Regression</option>
                    <option value="smoke">Smoke</option>
                    <option value="ui">UI</option>
                    <option value="api">API</option>
                  </select>
                </Field>
              </div>
              <div className="form-row">
                <Field label="Preconditions" htmlFor="tc-preconditions" error={errors.preconditions}>
                  <textarea
                    id="tc-preconditions"
                    rows={3}
                    value={form.preconditions}
                    onChange={update('preconditions')}
                    placeholder="What must be true before the test starts?"
                  />
                </Field>
                <Field label="Postconditions" htmlFor="tc-postconditions" error={errors.postconditions}>
                  <textarea
                    id="tc-postconditions"
                    rows={3}
                    value={form.postconditions}
                    onChange={update('postconditions')}
                    placeholder="What should be true afterwards?"
                  />
                </Field>
              </div>
              <Field label="Tags" htmlFor="tc-tags" hint="Up to 20 tags, each 30 characters or fewer.">
                <TagInput value={form.tags} onChange={(tags) => setForm((current) => ({ ...current, tags }))} />
              </Field>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Steps</h2>
                <p className="card-subtitle">Clear actions and expected results make execution unambiguous.</p>
              </div>
            </div>
            {errors.steps ? <div className="alert alert-error">{errors.steps}</div> : null}
            <StepsEditor steps={form.steps} onChange={(steps) => setForm((current) => ({ ...current, steps }))} />
            {Object.entries(errors)
              .filter(([key]) => key.startsWith('steps.'))
              .slice(0, 3)
              .map(([key, message]) => (
                <p className="field-message error" key={key}>
                  {message}
                </p>
              ))}
          </section>
        </div>

        <aside className="detail-sidebar">
          <section className="card">
            <h2 className="card-title">Save</h2>
            <p className="text-muted small">
              {isEdit
                ? 'Changes are recorded immediately. Execution history is never modified.'
                : 'The case is created in the currently selected project.'}
            </p>
            <div className="sidebar-actions">
              <Button
                type="submit"
                icon={Save}
                loading={saving}
                className="btn-block"
                disabled={projectLoading || !permissions.canManageTestCases}
              >
                {isEdit ? 'Save changes' : 'Create test case'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                icon={X}
                className="btn-block"
                onClick={() => navigate(backTo)}
                disabled={saving}
              >
                Cancel
              </Button>
            </div>
          </section>
          <section className="card">
            <h2 className="card-title">Project</h2>
            <p className="detail-sidebar-value">{existing?.project_name || currentProject?.name || '—'}</p>
            <p className="text-muted small">Test cases belong to exactly one project.</p>
          </section>
        </aside>
      </form>
    </div>
  );
}
