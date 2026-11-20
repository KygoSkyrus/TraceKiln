import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDownUp,
  Download,
  ListChecks,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { testCasesApi } from '../api/testcases';
import { suitesApi } from '../api/suites';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useProjectScope } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import SearchInput from '../components/common/SearchInput';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Pagination from '../components/common/Pagination';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AssignDialog from '../components/execution/AssignDialog';
import { SkeletonRows } from '../components/common/Loading';
import { formatDate } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

const PAGE_SIZE = 50;

export default function TestCasesPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const toast = useToast();
  const { projectId, currentProject, isAllProjects, loading: projectLoading } = useProjectScope();

  const [q, setQ] = useState('');
  const [priority, setPriority] = useState('');
  const [type, setType] = useState('');
  const [tags, setTags] = useState('');
  const [suiteId, setSuiteId] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkPriority, setBulkPriority] = useState('medium');
  const [bulkSuite, setBulkSuite] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const debouncedQ = useDebounce(q, 300);
  const scrollRef = useRef(null);

  const { data, loading, error, refresh } = useApi(
    () =>
      testCasesApi.list({
        projectId,
        page,
        limit: PAGE_SIZE,
        q: debouncedQ || undefined,
        priority: priority || undefined,
        type: type || undefined,
        tags: tags || undefined,
        suiteId: suiteId || undefined,
        sortBy,
        order,
      }),
    [projectId, page, debouncedQ, priority, type, tags, suiteId, sortBy, order]
  );

  const { data: suitesResponse } = useApi(
    () => suitesApi.list({ projectId, limit: 100, sortBy: 'name', order: 'asc' }),
    [projectId]
  );

  const rows = useMemo(() => data?.data || [], [data]);
  const suites = suitesResponse?.data || [];
  const meta = data?.meta;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 64,
    overscan: 8,
  });

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [page, debouncedQ, priority, type, tags, suiteId, sortBy, order]);

  useEffect(() => {
    setSelected(new Set());
  }, [page, projectId]);

  const resetPage = useCallback(() => setPage(1), []);

  const finishMutation = useCallback(
    (message) => {
      toast.push(message);
      setSelected(new Set());
      refresh();
    },
    [refresh, toast]
  );

  const toggleSelect = useCallback((id) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.id));

  const toggleAll = useCallback(() => {
    setSelected((current) => {
      if (rows.every((row) => current.has(row.id))) {
        const next = new Set(current);
        rows.forEach((row) => next.delete(row.id));
        return next;
      }
      return new Set([...current, ...rows.map((row) => row.id)]);
    });
  }, [rows]);

  const handleBulkPriority = async () => {
    try {
      await testCasesApi.bulk({ action: 'updatePriority', ids: [...selected], priority: bulkPriority });
      finishMutation('Priority updated');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    }
  };

  const handleBulkSuite = async () => {
    if (!bulkSuite) {
      toast.push('Choose a suite first', 'warning');
      return;
    }
    try {
      await testCasesApi.bulk({ action: 'assignToSuite', ids: [...selected], suiteId: Number(bulkSuite) });
      finishMutation('Test cases added to the suite');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    try {
      if (confirm.ids.length === 1) await testCasesApi.remove(confirm.ids[0]);
      else await testCasesApi.bulk({ action: 'delete', ids: confirm.ids });
      setConfirm(null);
      finishMutation(confirm.ids.length === 1 ? 'Test case deleted' : `${confirm.ids.length} test cases deleted`);
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    if (!projectId) {
      toast.push('Choose a specific project to export', 'warning');
      return;
    }
    try {
      await testCasesApi.exportCsv({
        projectId,
        q: debouncedQ || undefined,
        priority: priority || undefined,
        type: type || undefined,
        tags: tags || undefined,
        suiteId: suiteId || undefined,
      });
      toast.push('CSV exported');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    }
  };

  const handleNew = () => {
    if (!projectId) {
      toast.push('Select a specific project first', 'warning');
      return;
    }
    navigate('/testcases/new');
  };

  if (projectLoading) return <SkeletonRows rows={8} />;

  return (
    <div className="page">
      <PageHeader
        title="Test cases"
        subtitle={
          isAllProjects
            ? 'Showing test cases across every project.'
            : currentProject
              ? `Reusable cases in ${currentProject.name}.`
              : 'Select a project to see its test cases.'
        }
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={handleExport} disabled={!projectId}>
              Export CSV
            </Button>
            {permissions.canManageTestCases ? (
              <Button icon={Plus} onClick={handleNew}>
                New test case
              </Button>
            ) : null}
          </>
        }
      />

      <div className="toolbar toolbar-wrap">
        <SearchInput value={q} onChange={(value) => { setQ(value); resetPage(); }} placeholder="Search title or description…" />
        <select
          className="toolbar-select"
          value={priority}
          onChange={(event) => { setPriority(event.target.value); resetPage(); }}
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          className="toolbar-select"
          value={type}
          onChange={(event) => { setType(event.target.value); resetPage(); }}
          aria-label="Filter by type"
        >
          <option value="">All types</option>
          <option value="functional">Functional</option>
          <option value="integration">Integration</option>
          <option value="regression">Regression</option>
          <option value="smoke">Smoke</option>
          <option value="ui">UI</option>
          <option value="api">API</option>
        </select>
        <select
          className="toolbar-select"
          value={suiteId}
          onChange={(event) => { setSuiteId(event.target.value); resetPage(); }}
          aria-label="Filter by suite"
        >
          <option value="">All suites</option>
          {suites.map((suite) => (
            <option key={suite.id} value={suite.id}>
              {suite.name}
            </option>
          ))}
        </select>
        <input
          className="toolbar-input"
          value={tags}
          onChange={(event) => { setTags(event.target.value); resetPage(); }}
          placeholder="Tag (e.g. auth)"
          aria-label="Filter by tag"
        />
        <label className="toolbar-select-group">
          <SlidersHorizontal size={14} />
          <select
            className="toolbar-select"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            aria-label="Sort by"
          >
            <option value="created_at">Newest</option>
            <option value="updated_at">Recently updated</option>
            <option value="title">Title</option>
            <option value="priority">Priority</option>
            <option value="type">Type</option>
          </select>
        </label>
        <button
          type="button"
          className="icon-button"
          onClick={() => setOrder((current) => (current === 'asc' ? 'desc' : 'asc'))}
          title={order === 'asc' ? 'Ascending' : 'Descending'}
          aria-label="Toggle sort order"
        >
          <ArrowDownUp size={16} />
        </button>
      </div>

      {selected.size > 0 && permissions.canManageTestCases ? (
        <div className="bulk-toolbar">
          <strong>{selected.size} selected</strong>
          <div className="bulk-actions">
            <select value={bulkPriority} onChange={(event) => setBulkPriority(event.target.value)} aria-label="Bulk priority">
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <Button size="sm" variant="secondary" onClick={handleBulkPriority}>
              Set priority
            </Button>
            <select value={bulkSuite} onChange={(event) => setBulkSuite(event.target.value)} aria-label="Bulk suite">
              <option value="">Choose suite…</option>
              {suites.map((suite) => (
                <option key={suite.id} value={suite.id}>
                  {suite.name}
                </option>
              ))}
            </select>
            <Button size="sm" variant="secondary" onClick={handleBulkSuite} disabled={!bulkSuite}>
              Add to suite
            </Button>
            {permissions.canAssignTests ? (
              <Button size="sm" variant="secondary" icon={UserCheck} onClick={() => setAssignOpen(true)}>
                Assign
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="danger"
              icon={Trash2}
              onClick={() => setConfirm({ ids: [...selected], title: `${selected.size} test cases` })}
            >
              Delete
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? <SkeletonRows rows={8} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && rows.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={q || priority || type || tags || suiteId ? 'No test cases match your filters' : 'No test cases yet'}
          description={
            permissions.canManageTestCases
              ? 'Create a test case, or adjust the filters to find existing work.'
              : 'Ask a test lead to add test cases to this project.'
          }
          action={
            permissions.canManageTestCases ? (
              <Button icon={Plus} onClick={handleNew}>
                New test case
              </Button>
            ) : null
          }
        />
      ) : null}

      {rows.length > 0 && !loading && !error ? (
        <div className="tc-table-scroll" ref={scrollRef}>
          <div className="tc-table">
            <div className="tc-grid tc-table-head">
              <div className="tc-cell-check">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all visible test cases"
                />
              </div>
              <div>Test case</div>
              <div>Priority</div>
              <div>Type</div>
              <div>Tags</div>
              <div>Last result</div>
              <div>Updated</div>
              <div className="align-right">Actions</div>
            </div>
            <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const testCase = rows[virtualRow.index];
                return (
                  <div
                    key={testCase.id}
                    className={`tc-grid tc-row ${selected.has(testCase.id) ? 'tc-row-selected' : ''}`}
                    style={{ transform: `translateY(${virtualRow.start}px)`, height: `${virtualRow.size}px` }}
                    onClick={() => navigate(`/testcases/${testCase.id}`)}
                  >
                    <div className="tc-cell-check" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(testCase.id)}
                        onChange={() => toggleSelect(testCase.id)}
                        aria-label={`Select ${testCase.title}`}
                      />
                    </div>
                    <div className="tc-title-cell">
                      <span className="tc-title">{testCase.title}</span>
                      <span className="tc-meta">
                        #{testCase.id} · {testCase.step_count} steps
                        {isAllProjects ? ` · ${testCase.project_name || `Project ${testCase.project_id}`}` : ''}
                      </span>
                    </div>
                    <div>
                      <Badge value={testCase.priority} dot />
                    </div>
                    <div>
                      <Badge value={testCase.type} />
                    </div>
                    <div className="tc-tags">
                      {(testCase.tags || []).slice(0, 2).map((tag) => (
                        <span className="tag tag-sm" key={tag}>
                          {tag}
                        </span>
                      ))}
                      {(testCase.tags || []).length > 2 ? (
                        <span className="tag-count">+{testCase.tags.length - 2}</span>
                      ) : null}
                      {(testCase.tags || []).length === 0 ? <span className="text-muted">—</span> : null}
                    </div>
                    <div>
                      <Badge value={testCase.last_status || 'not_run'} />
                    </div>
                    <div className="text-muted tc-updated">{formatDate(testCase.updated_at)}</div>
                    <div className="tc-row-actions" onClick={(event) => event.stopPropagation()}>
                      {permissions.canManageTestCases ? (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => navigate(`/testcases/${testCase.id}/edit`)}
                            aria-label={`Edit ${testCase.title}`}
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button-danger"
                            onClick={() => setConfirm({ ids: [testCase.id], title: testCase.title })}
                            aria-label={`Delete ${testCase.title}`}
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {meta && !loading ? <Pagination meta={meta} onPage={setPage} label="test cases" /> : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Delete test cases"
        message={`Delete ${confirm?.title}? Steps, suite memberships and execution history for these cases will be removed. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setConfirm(null)}
        loading={deleting}
      />

      <AssignDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        testCaseIds={[...selected]}
        onAssigned={() => {
          setSelected(new Set());
        }}
      />
    </div>
  );
}
