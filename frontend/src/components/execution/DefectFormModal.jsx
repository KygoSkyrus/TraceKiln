import { useEffect, useState } from 'react';
import { Bug } from 'lucide-react';
import Modal from '../common/Modal';
import Field from '../common/Field';
import Button from '../common/Button';
import { defectsApi } from '../../api/defects';
import { useToast } from '../../contexts/ToastContext';
import { fieldErrorsFromApi, getErrorMessage } from '../../utils/errors';

export default function DefectFormModal({
  open,
  onClose,
  projectId,
  executionId,
  testCaseId,
  defaultTitle = '',
  onCreated,
}) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', description: '', severity: 'high' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      title: defaultTitle,
      description: executionId
        ? 'The execution failed. Steps to reproduce and actual behaviour are described below.\n\nExpected:\nActual:'
        : '',
      severity: 'high',
    });
    setErrors({});
    setApiError('');
  }, [open, defaultTitle, executionId]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.title.trim().length < 5) {
      setErrors({ title: 'Give the defect a title of at least 5 characters' });
      return;
    }
    if (!projectId) {
      setApiError('Choose a specific project before creating a defect');
      return;
    }
    setSaving(true);
    setApiError('');
    try {
      const defect = await defectsApi.create({
        projectId,
        executionId,
        testCaseId,
        title: form.title.trim(),
        description: form.description.trim(),
        severity: form.severity,
      });
      toast.push('Defect created');
      onCreated?.(defect);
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
      title="Create defect"
      description={executionId ? 'Linked to this failed execution.' : 'Report a defect for the current project.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button icon={Bug} onClick={handleSubmit} loading={saving} type="submit">
            Create defect
          </Button>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {apiError ? <div className="alert alert-error">{apiError}</div> : null}
        <Field label="Title" htmlFor="defect-title" error={errors.title} required>
          <input
            id="defect-title"
            value={form.title}
            onChange={update('title')}
            maxLength={240}
            placeholder="Payment failure leaves cart in a broken state"
          />
        </Field>
        <Field label="Severity" htmlFor="defect-severity" error={errors.severity}>
          <select id="defect-severity" value={form.severity} onChange={update('severity')}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </Field>
        <Field label="Description" htmlFor="defect-description" error={errors.description}>
          <textarea
            id="defect-description"
            rows={6}
            value={form.description}
            onChange={update('description')}
            placeholder="Steps to reproduce, expected and actual behaviour."
          />
        </Field>
      </form>
    </Modal>
  );
}
