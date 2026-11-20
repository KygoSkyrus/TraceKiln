import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers3, Plus } from 'lucide-react';
import { suitesApi } from '../api/suites';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useProjectScope } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import SearchInput from '../components/common/SearchInput';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Pagination from '../components/common/Pagination';
import { SkeletonCards } from '../components/common/Loading';
import SuiteFormModal from '../components/suites/SuiteFormModal';
import { formatDate } from '../utils/formatters';

export default function SuitesPage() {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const toast = useToast();
  const { projectId, currentProject, isAllProjects } = useProjectScope();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedQ = useDebounce(q, 300);

  const { data, loading, error, refresh } = useApi(
    () => suitesApi.list({ projectId, q: debouncedQ || undefined, page, limit: 12, sortBy: 'created_at', order: 'desc' }),
    [projectId, debouncedQ, page]
  );

  const suites = data?.data || [];

  const handleNew = useCallback(() => {
    if (!projectId) {
      toast.push('Select a specific project before creating a suite', 'warning');
      return;
    }
    setCreateOpen(true);
  }, [projectId, toast]);

  return (
    <div className="page">
      <PageHeader
        title="Test suites"
        subtitle={
          isAllProjects
            ? 'Suites across every project.'
            : currentProject
              ? `Runnable collections in ${currentProject.name}.`
              : 'Choose a project to see its suites.'
        }
        actions={
          permissions.canManageTestCases ? (
            <Button icon={Plus} onClick={handleNew}>
              New suite
            </Button>
          ) : null
        }
      />

      <div className="toolbar">
        <SearchInput value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search suites…" />
      </div>

      {loading ? <SkeletonCards count={6} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && suites.length === 0 ? (
        <EmptyState
          icon={Layers3}
          title="No suites found"
          description={
            permissions.canManageTestCases
              ? 'Create a suite and start adding test cases to it.'
              : 'No suites have been created in this project yet.'
          }
          action={
            permissions.canManageTestCases ? (
              <Button icon={Plus} onClick={handleNew}>
                New suite
              </Button>
            ) : null
          }
        />
      ) : null}

      <div className="suite-grid">
        {suites.map((suite) => (
          <Link to={`/suites/${suite.id}`} className="card suite-card" key={suite.id}>
            <div className="suite-card-top">
              <div className="project-icon">
                <Layers3 size={18} />
              </div>
              <span className="muted-chip">{suite.case_count || 0} cases</span>
            </div>
            <div className="suite-card-body">
              <h3>{suite.name}</h3>
              <p>{suite.description || 'No description yet.'}</p>
            </div>
            <div className="suite-card-footer">
              <span>{suite.project_name || (isAllProjects ? `Project ${suite.project_id}` : currentProject?.name)}</span>
              <span>{formatDate(suite.updated_at)}</span>
            </div>
          </Link>
        ))}
      </div>

      {data?.meta && !loading ? <Pagination meta={data.meta} onPage={setPage} label="suites" /> : null}

      <SuiteFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projectId={projectId}
        onSaved={(suite) => {
          refresh();
          if (!isAllProjects) navigate(`/suites/${suite.id}`);
        }}
      />
    </div>
  );
}
