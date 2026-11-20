import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, Layers3, ListChecks, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { projectsApi } from '../api/projects';
import { usersApi } from '../api/users';
import { useApi } from '../hooks/useApi';
import { usePermissions } from '../hooks/usePermissions';
import { useProject } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import ErrorState from '../components/common/ErrorState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { PageLoader } from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import { formatDate } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const toast = useToast();
  const { setCurrentProject, refreshProjects } = useProject();
  const { data: project, loading, error, refresh } = useApi(() => projectsApi.get(id), [id]);
  const { data: assignable } = useApi(() => usersApi.assignable(), [], { enabled: permissions.canManageProjects });

  const [editOpen, setEditOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState('');
  const [adding, setAdding] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const candidates = useMemo(() => {
    const memberIds = new Set((project?.members || []).map((member) => String(member.id)));
    return (assignable || []).filter((user) => !memberIds.has(String(user.id)));
  }, [assignable, project]);

  const openWorkspace = useCallback(
    (path) => {
      setCurrentProject(id);
      navigate(path);
    },
    [id, navigate, setCurrentProject]
  );

  const handleAddMember = async () => {
    if (!selectedUser) return;
    setAdding(true);
    try {
      await projectsApi.addMember(id, Number(selectedUser));
      setSelectedUser('');
      refresh();
      toast.push('Member added to the project');
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemoving(true);
    try {
      await projectsApi.removeMember(id, memberToRemove.id);
      toast.push('Member removed');
      setMemberToRemove(null);
      refresh();
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <PageLoader label="Loading project…" />;
  if (error) return <ErrorState error={error} onRetry={refresh} />;
  if (!project) return <ErrorState error={new Error('Project not found')} />;

  return (
    <div className="page">
      <PageHeader
        title={project.name}
        subtitle={project.description || 'No description provided.'}
        backTo="/projects"
        backLabel="All projects"
        actions={
          permissions.canManageProjects ? (
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Edit project
            </Button>
          ) : null
        }
      />

      <div className="detail-hero">
        <div className="detail-hero-badges">
          <Badge value={project.status} dot />
          <span className="muted-chip">Version {project.version}</span>
          <span className="muted-chip">
            <CalendarDays size={13} /> Created {formatDate(project.created_at)}
          </span>
        </div>
        <div className="detail-hero-stats">
          <button type="button" className="mini-stat" onClick={() => openWorkspace('/testcases')}>
            <ListChecks size={17} />
            <span>
              <strong>{project.test_case_count || 0}</strong> test cases
            </span>
          </button>
          <button type="button" className="mini-stat" onClick={() => openWorkspace('/suites')}>
            <Layers3 size={17} />
            <span>
              <strong>{project.member_count || 0}</strong> members
            </span>
          </button>
          <div className="mini-stat static">
            <Users size={17} />
            <span>
              Created by <strong>{project.created_by_name || 'unknown'}</strong>
            </span>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Members</h2>
            <p className="card-subtitle">Membership controls who can see and work in this project.</p>
          </div>
        </div>

        {permissions.canManageProjects ? (
          <div className="inline-form">
            <select
              value={selectedUser}
              onChange={(event) => setSelectedUser(event.target.value)}
              aria-label="Select a user to add"
            >
              <option value="">Add a team member…</option>
              {candidates.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.email} ({user.role})
                </option>
              ))}
            </select>
            <Button icon={UserPlus} onClick={handleAddMember} loading={adding} disabled={!selectedUser}>
              Add member
            </Button>
          </div>
        ) : null}

        {project.members?.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                  {permissions.canManageProjects ? <th className="align-right">Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {project.members.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar name={member.name} size="sm" />
                        <span>{member.name}</span>
                        {!member.is_active ? <Badge value="inactive" /> : null}
                      </div>
                    </td>
                    <td className="text-muted">{member.email}</td>
                    <td>
                      <Badge value={member.role} />
                    </td>
                    <td className="text-muted">{formatDate(member.joined_at)}</td>
                    {permissions.canManageProjects ? (
                      <td className="align-right">
                        <button
                          type="button"
                          className="icon-button icon-button-danger"
                          onClick={() => setMemberToRemove(member)}
                          aria-label={`Remove ${member.name}`}
                          title="Remove member"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No members yet" description="Add teammates so they can access this project." />
        )}
      </section>

      {permissions.canManageTestCases ? (
        <div className="quick-actions">
          <Button variant="secondary" icon={Plus} onClick={() => openWorkspace('/testcases/new')}>
            New test case
          </Button>
          <Button variant="secondary" icon={Layers3} onClick={() => openWorkspace('/suites')}>
            View suites
          </Button>
        </div>
      ) : null}

      <ProjectFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        onSaved={() => {
          refresh();
          refreshProjects();
        }}
      />

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove member"
        message={`Remove ${memberToRemove?.name} from ${project.name}? They will lose access to this project.`}
        confirmLabel="Remove member"
        onConfirm={handleRemoveMember}
        onCancel={() => setMemberToRemove(null)}
        loading={removing}
      />
    </div>
  );
}
