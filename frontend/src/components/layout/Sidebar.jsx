import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bug,
  ClipboardList,
  FolderKanban,
  FlaskConical,
  LayoutDashboard,
  Layers3,
  ListChecks,
  PlayCircle,
  Users,
  X,
} from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, permission: 'viewAnalytics' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, permission: 'viewProjects' },
  { to: '/testcases', label: 'Test cases', icon: ListChecks, permission: 'viewTestCases' },
  { to: '/suites', label: 'Test suites', icon: Layers3, permission: 'viewTestCases' },
  { to: '/executions', label: 'Executions', icon: PlayCircle, permission: 'viewTestCases' },
  { to: '/my-assignments', label: 'My assignments', icon: ClipboardList, permission: 'executeTests' },
  { to: '/defects', label: 'Defects', icon: Bug, permission: 'viewTestCases' },
  { to: '/users', label: 'Users', icon: Users, permission: 'manageUsers' },
];

export default function Sidebar({ open, onClose }) {
  const permissions = usePermissions();

  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark">
          <FlaskConical size={20} />
        </div>
        <div>
          <div className="brand-name">TraceKiln</div>
          <div className="brand-subtitle">Quality workspace</div>
        </div>
        <button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation">
          <X size={18} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <span className="sidebar-section-label">Workspace</span>
        {NAV_ITEMS.filter((item) => !item.permission || permissions.can(item.permission)).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <p>TraceKiln v1.0</p>
        <span>Plan · Execute · Measure</span>
      </div>
    </aside>
  );
}
