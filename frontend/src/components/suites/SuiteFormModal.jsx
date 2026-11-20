import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Field from '../common/Field';
import Button from '../common/Button';
import { suitesApi } from '../../api/suites';
import { useToast } from '../../contexts/ToastContext';
import { fieldErrorsFromApi, getErrorMessage } from '../../utils/errors';

export default function SuiteFormModal({ open, onClose, projectId, suite, onSaved }) {
  const [form, setForm] = useState({ name: '', description: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setForm({ name: suite?.name || '', description: suite?.description || '' });
    setErrors({});
    setApiError('');
  }, [open, suite]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      setErrors({ name: 'Suite name must be at least 2 characters' });
      return;
    }
    setSaving(true);
    setApiError('');
    try {
      const payload = { name: form.name.trim(), description: form.description.trim() };
      const saved = suite
        ? await suitesApi.update(suite.id, payload)
        : await suitesApi.create({ ...payload, projectId });
      toast.push(suite ? 'Suite updated' : 'Suite created');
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
      title={suite ? 'Edit suite' : 'New suite'}
      description="Suites group test cases into a runnable collection."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={saving} type="submit">
            {suite ? 'Save changes' : 'Create suite'}
          </Button>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {apiError ? <div className="alert alert-error">{apiError}</div> : null}
        <Field label="Name" htmlFor="suite-name" error={errors.name} required>
          <input id="suite-name" value={form.name} onChange={update('name')} placeholder="Release 2.3 smoke suite" />
        </Field>
        <Field label="Description" htmlFor="suite-description" error={errors.description}>
          <textarea
            id="suite-description"
            rows={4}
            value={form.description}
            onChange={update('description')}
            placeholder="When should this suite be run?"
          />
        </Field>
      </form>
    </Modal>
  );
}
