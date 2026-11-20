import { useEffect, useState } from 'react';
import { executionsApi } from '../../api/executions';
import { usersApi } from '../../api/users';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import Modal from '../common/Modal';
import Field from '../common/Field';
import Button from '../common/Button';
import { getErrorMessage } from '../../utils/errors';

export default function AssignDialog({ open, onClose, testCaseIds = [], onAssigned }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data: assignable } = useApi(() => usersApi.assignable(), [], { enabled: open });
  const [assignedTo, setAssignedTo] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setAssignedTo(user?.role === 'tester' ? String(user.id) : '');
    setError('');
  }, [open, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!assignedTo) {
      setError('Choose a tester');
      return;
    }
    setSaving(true);
    try {
      const result = await executionsApi.assign({
        testCaseIds,
        assignedTo: Number(assignedTo),
      });
      toast.push(`${result.created} execution${result.created === 1 ? '' : 's'} assigned`);
      onAssigned?.(result);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign test cases"
      description={`Create pending executions for ${testCaseIds.length} test case${testCaseIds.length === 1 ? '' : 's'}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={saving} type="submit">
            Assign
          </Button>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Field label="Assign to" htmlFor="assignee" required>
          <select id="assignee" value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}>
            <option value="">Choose a team member…</option>
            {(assignable || []).map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} · {candidate.role}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </Modal>
  );
}
