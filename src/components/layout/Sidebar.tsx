import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  CheckSquare,
  Calendar,
  Target,
  FolderOpen,
  FileText,
  BarChart3,
  Settings,
  Zap,
  Workflow,
  FileTemplate,
  Link,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Bell,
  User,
  Moon,
  Sun,
  Monitor
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useSettings } from '../contexts/SettingsContext';
import './Sidebar.css';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const { theme, setTheme, actualTheme } = useTheme();
  const { settings } = useSettings();

  const navigationItems = [
    { path: '/', icon: Home, label: 'Dashboard', badge: null },
    { path: '/tasks', icon: CheckSquare, label: 'Tasks', badge: null },
    { path: '/calendar', icon: Calendar, label: 'Calendar', badge: null },
    { path: '/habits', icon: Target, label: 'Habits', badge: null },
    { path: '/goals', icon: Target, label: 'Goals', badge: null },
    { path: '/projects', icon: FolderOpen, label: 'Projects', badge: null },
    { path: '/notes', icon: FileText, label: 'Notes', badge: null },
    { path: '/analytics', icon: BarChart3, label: 'Analytics', badge: null },
    { path: '/workflows', icon: Workflow, label: 'Workflows', badge: null },
    { path: '/templates', icon: FileTemplate, label: 'Templates', badge: null },
    { path: '/integrations', icon: Link, label: 'Integrations', badge: null },
    { path: '/plugins', icon: Zap, label: 'Plugins', badge: null },
    { path: '/settings', icon: Settings, label: 'Settings', badge: null },
  ];

  const getThemeIcon = () => {
    switch (theme) {
      case 'light': return Sun;
      case 'dark': return Moon;
      default: return Monitor;
    }
  };

  const cycleTheme = () => {
    const themes: Array<'light' | 'dark' | 'auto'> = ['light', 'dark', 'auto'];
    const currentIndex = themes.indexOf(theme);
    const nextIndex = (currentIndex + 1) % themes.length;
    setTheme(themes[nextIndex]);
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="logo">
          {!collapsed && <span className="logo-text">Productivity Toolkit</span>}
        </div>
        <button className="toggle-btn" onClick={onToggle}>
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      <div className="sidebar-content">
        <nav className="navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={20} />
                {!collapsed && <span className="nav-label">{item.label}</span>}
                {item.badge && !collapsed && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="quick-actions">
            {!collapsed && <h4>Quick Actions</h4>}
            <div className="action-buttons">
              <button className="action-btn" title={collapsed ? "Quick Add" : undefined}>
                <Plus size={18} />
                {!collapsed && <span>Add Task</span>}
              </button>
              <button className="action-btn" title={collapsed ? "Search" : undefined}>
                <Search size={18} />
                {!collapsed && <span>Search</span>}
              </button>
              <button className="action-btn" title={collapsed ? "Notifications" : undefined}>
                <Bell size={18} />
                {!collapsed && <span>Notifications</span>}
              </button>
            </div>
          </div>

          <div className="user-section">
            <div className="user-info">
              <div className="user-avatar">
                <User size={20} />
              </div>
              {!collapsed && (
                <div className="user-details">
                  <span className="user-name">User</span>
                  <span className="user-status">Online</span>
                </div>
              )}
            </div>

            <button
              className="theme-toggle"
              onClick={cycleTheme}
              title={collapsed ? `Theme: ${theme}` : undefined}
            >
              {React.createElement(getThemeIcon(), { size: 18 })}
              {!collapsed && <span>{theme === 'auto' ? 'Auto' : theme.charAt(0).toUpperCase() + theme.slice(1)}</span>}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
