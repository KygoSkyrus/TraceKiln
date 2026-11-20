import { FolderKanban } from 'lucide-react';
import { useProject } from '../../contexts/ProjectContext';
import { useAuth } from '../../contexts/AuthContext';

export default function ProjectSwitcher() {
  const { projects, currentProjectId, setCurrentProject, loading } = useProject();
  const { user } = useAuth();

  return (
    <label className="project-switcher">
      <FolderKanban size={15} aria-hidden="true" />
      <span className="sr-only">Current project</span>
      <select
        value={currentProjectId}
        onChange={(event) => setCurrentProject(event.target.value)}
        disabled={loading || projects.length === 0}
        aria-label="Current project"
      >
        {user?.role === 'admin' ? <option value="all">All projects</option> : null}
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
        {projects.length === 0 ? <option value="">No projects</option> : null}
      </select>
    </label>
  );
}
