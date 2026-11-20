import { useEffect, useMemo, useState } from 'react';
import { testCasesApi } from '../../api/testcases';
import { suitesApi } from '../../api/suites';
import { useDebounce } from '../../hooks/useDebounce';
import { useApi } from '../../hooks/useApi';
import Modal from '../common/Modal';
import Button from '../common/Button';
import SearchInput from '../common/SearchInput';
import Badge from '../common/Badge';
import EmptyState from '../common/EmptyState';
import { SkeletonRows } from '../common/Loading';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/errors';

export default function AddCasesModal({ open, onClose, suite, onSaved }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [saving, setSaving] = useState(false);
  const debouncedQ = useDebounce(q, 300);

  const { data, loading } = useApi(
    () => testCasesApi.list({ projectId: suite?.project_id, q: debouncedQ || undefined, limit: 100 }),
    [suite?.project_id, debouncedQ],
    { enabled: open && Boolean(suite) }
  );

  const existingIds = useMemo(() => new Set((suite?.cases || []).map((item) => item.id)), [suite]);

  useEffect(() => {
    if (open) {
      setQ('');
      setSelected(new Set());
    }
  }, [open]);

  const candidates = (data?.data || []).filter((testCase) => !existingIds.has(testCase.id));

  const toggle = (id) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdd = async () => {
    if (selected.size === 0) return;
    setSaving(true);
    try {
      await suitesApi.addCases(suite.id, [...selected]);
      toast.push(`${selected.size} test case${selected.size === 1 ? '' : 's'} added to the suite`);
      onSaved?.();
      onClose();
    } catch (error) {
      toast.push(getErrorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add test cases"
      description="Only test cases from the suite's project can be added."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleAdd} loading={saving} disabled={selected.size === 0}>
            Add {selected.size || ''} selected
          </Button>
        </>
      }
    >
      <div className="form-stack">
        <SearchInput value={q} onChange={setQ} placeholder="Search test cases…" />
        {loading ? <SkeletonRows rows={4} /> : null}
        {!loading && candidates.length === 0 ? (
          <EmptyState
            title="No matching test cases"
            description="Every case in this project may already be in the suite, or the search has no matches."
          />
        ) : null}
        <div className="picker-list">
          {candidates.map((testCase) => (
            <label className={`picker-row ${selected.has(testCase.id) ? 'picker-row-selected' : ''}`} key={testCase.id}>
              <input type="checkbox" checked={selected.has(testCase.id)} onChange={() => toggle(testCase.id)} />
              <div className="picker-copy">
                <span className="picker-title">{testCase.title}</span>
                <span className="picker-meta">
                  #{testCase.id} · {testCase.step_count} steps
                </span>
              </div>
              <Badge value={testCase.priority} dot />
              <Badge value={testCase.type} />
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
