import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { projectsApi } from '../api/projects';
import { useAuth } from './AuthContext';
import { storage } from '../utils/storage';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [currentProjectId, setCurrentProjectIdState] = useState(() => storage.getProject() || '');
  const [loading, setLoading] = useState(true);

  const setCurrentProject = useCallback((id) => {
    const value = String(id);
    storage.setProject(value);
    setCurrentProjectIdState(value);
  }, []);

  const refreshProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      setLoading(false);
      return [];
    }
    setLoading(true);
    try {
      const response = await projectsApi.list({ limit: 100, sortBy: 'name', order: 'asc' });
      const list = response.data || [];
      setProjects(list);
      const stored = storage.getProject();
      const allAllowed = user.role === 'admin' && stored === 'all';
      const storedMatch = list.find((project) => String(project.id) === String(stored));
      const chosen = allAllowed ? 'all' : storedMatch ? String(storedMatch.id) : list[0] ? String(list[0].id) : '';
      if (chosen) {
        storage.setProject(chosen);
        setCurrentProjectIdState(chosen);
      } else {
        setCurrentProjectIdState('');
      }
      return list;
    } catch {
      setProjects([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const currentProject = useMemo(
    () => projects.find((project) => String(project.id) === String(currentProjectId)) || null,
    [projects, currentProjectId]
  );

  const isAllProjects = currentProjectId === 'all' && user?.role === 'admin';

  const value = useMemo(
    () => ({
      projects,
      currentProjectId,
      currentProject,
      isAllProjects,
      loading,
      setCurrentProject,
      refreshProjects,
    }),
    [projects, currentProjectId, currentProject, isAllProjects, loading, setCurrentProject, refreshProjects]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used inside ProjectProvider');
  return context;
}

export function useProjectScope() {
  const { currentProject, currentProjectId, isAllProjects, loading } = useProject();
  const projectId = isAllProjects ? undefined : currentProject?.id;
  return { projectId, currentProject, currentProjectId, isAllProjects, loading };
}
