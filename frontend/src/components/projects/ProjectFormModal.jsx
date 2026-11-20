import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Field from '../common/Field';
import Button from '../common/Button';
import { projectsApi } from '../../api/projects';
import { useToast } from '../../contexts/ToastContext';
import { useProject } from '../../contexts/ProjectContext';
import { fieldErrorsFromApi, getErrorMessage } from '../../utils/errors';

const EMPTY = { name: '', description: '', version: '1.0.0', status: 'active' };

export default function ProjectFormModal({ open, onClose, project, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const { refreshProjects } = useProject();

  useEffect(() => {
    if (!open) return;
    setForm(
      project
        ? {
            name: project.name || '',
            description: project.description || '',
            version: project.version || '1.0.0',
            status: project.status || 'active',
          }
        : EMPTY
    );
    setErrors({});
    setApiError('');
  }, [open, project]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      setErrors({ name: 'Project name must be at least 2 characters' });
      return;
    }
    setSaving(true);
    setApiError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        version: form.version.trim() || '1.0.0',
        status: form.status,
      };
      const saved = project ? await projectsApi.update(project.id, payload) : await projectsApi.create(payload);
      await refreshProjects();
      toast.push(project ? 'Project updated' : 'Project created');
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setErrors(fieldErrorsFromApi(error));
      setApiError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit project' : 'New project'}
      description="Projects group test cases, suites and executions."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={saving} type="submit">
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {apiError ? <div className="alert alert-error">{apiError}</div> : null}
        <Field label="Name" htmlFor="project-name" error={errors.name} required>
          <input id="project-name" value={form.name} onChange={update('name')} placeholder="Commerce Platform" />
        </Field>
        <Field label="Description" htmlFor="project-description" error={errors.description}>
          <textarea
            id="project-description"
            rows={4}
            value={form.description}
            onChange={update('description')}
            placeholder="What does this project cover?"
          />
        </Field>
        <div className="form-row">
          <Field label="Version" htmlFor="project-version" error={errors.version}>
            <input id="project-version" value={form.version} onChange={update('version')} placeholder="1.0.0" />
          </Field>
          <Field label="Status" htmlFor="project-status" error={errors.status}>
            <select id="project-status" value={form.status} onChange={update('status')}>
              <option value="active">Active</option>
              <option value="on_hold">On hold</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}
