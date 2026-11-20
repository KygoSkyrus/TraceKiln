import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Users, ListChecks, Layers3 } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { projectsApi } from '../api/projects';

import PageHeader from '../components/layout/PageHeader';
import SearchInput from '../components/common/SearchInput';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { SkeletonCards } from '../components/common/Loading';
import Pagination from '../components/common/Pagination';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import { formatDate } from '../utils/formatters';

export default function ProjectsPage() {
  const permissions = usePermissions();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedQ = useDebounce(q, 300);

  const { data, loading, error, refresh } = useApi(
    () => projectsApi.list({ page, limit: 12, status: status || undefined, q: debouncedQ || undefined, sortBy: 'name' }),
    [page, status, debouncedQ]
  );

  const handleSearch = useCallback(
    (value) => {
      setQ(value);
      setPage(1);
    },
    []
  );

  const projects = data?.data || [];

  return (
    <div className="page">
      <PageHeader
        title="Projects"
        subtitle="Every test case, suite and execution is scoped to a project."
        actions={
          permissions.canManageProjects ? (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              New project
            </Button>
          ) : null
        }
      />

      <div className="toolbar">
        <SearchInput value={q} onChange={handleSearch} placeholder="Search projects…" />
        <select
          className="toolbar-select"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="on_hold">On hold</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loading ? <SkeletonCards count={6} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            permissions.canManageProjects
              ? 'Create a project to start organising test cases.'
              : 'You are not a member of any project yet. Ask an administrator to add you.'
          }
          action={
            permissions.canManageProjects ? (
              <Button icon={Plus} onClick={() => setCreateOpen(true)}>
                New project
              </Button>
            ) : null
          }
        />
      ) : null}

      <div className="project-grid">
        {projects.map((project) => (
          <Link to={`/projects/${project.id}`} className="card project-card" key={project.id}>
            <div className="project-card-top">
              <div className="project-icon">
                <FolderKanban size={18} />
              </div>
              <Badge value={project.status} dot />
            </div>
            <div className="project-card-body">
              <h3>{project.name}</h3>
              <p>{project.description || 'No description yet.'}</p>
            </div>
            <div className="project-card-stats">
              <span>
                <ListChecks size={14} /> {project.test_case_count || 0} cases
              </span>
              <span>
                <Layers3 size={14} /> {project.suite_count || 0} suites
              </span>
              <span>
                <Users size={14} /> {project.member_count || 0} members
              </span>
            </div>
            <div className="project-card-footer">
              <span>v{project.version}</span>
              <span>{formatDate(project.updated_at)}</span>
            </div>
          </Link>
        ))}
      </div>

      {data?.meta && !loading ? <Pagination meta={data.meta} onPage={setPage} label="projects" /> : null}

      <ProjectFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => refresh()}
      />
    </div>
  );
}
