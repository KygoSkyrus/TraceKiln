import { LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useProject } from '../../contexts/ProjectContext';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import ProjectSwitcher from './ProjectSwitcher';

export default function Header({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { refreshProjects } = useProject();

  const handleLogout = () => {
    logout();
    refreshProjects();
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <button type="button" className="icon-button menu-button" onClick={onMenuClick} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <ProjectSwitcher />
      </div>
      <div className="header-right">
        <button
          type="button"
          className="icon-button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="header-user">
          <Avatar name={user?.name} />
          <div className="header-user-meta">
            <span className="header-user-name">{user?.name}</span>
            <Badge value={user?.role} />
          </div>
        </div>
        <button type="button" className="icon-button" onClick={handleLogout} aria-label="Log out" title="Log out">
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
