import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  CheckSquare,
  Clock,
  Target,
  BookOpen,
  Calendar,
  TrendingUp,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  currentView: string;
  onViewChange: (view: string) => void;
  onToggle: () => void;
}

const navigationItems = [
  { id: 'dashboard', label: 'Dashboard', icon: Home, path: '/dashboard' },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare, path: '/tasks' },
  { id: 'time-tracking', label: 'Time Tracking', icon: Clock, path: '/time-tracking' },
  { id: 'focus', label: 'Focus', icon: Target, path: '/focus' },
  { id: 'habits', label: 'Habits', icon: BookOpen, path: '/habits' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, path: '/calendar' },
  { id: 'goals', label: 'Goals', icon: TrendingUp, path: '/goals' },
  { id: 'analytics', label: 'Analytics', icon: TrendingUp, path: '/analytics' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' }
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  currentView,
  onViewChange,
  onToggle
}) => {
  const location = useLocation();

  return (
    <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <h1>Personal Productivity Toolkit</h1>
        <button
          className="sidebar-toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="sidebar-nav">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <Link
              key={item.id}
              to={item.path}
              className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onViewChange(item.id)}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="sidebar-nav-item-icon" size={18} />
              <span className="sidebar-nav-item-text">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Quick Stats Footer */}
      {!collapsed && (
        <div className="sidebar-footer">
          <div className="quick-stats">
            <div className="quick-stat">
              <span className="stat-label">Today's Tasks</span>
              <span className="stat-value">5/8</span>
            </div>
            <div className="quick-stat">
              <span className="stat-label">Focus Time</span>
              <span className="stat-value">2.5h</span>
            </div>
            <div className="quick-stat">
              <span className="stat-label">Streak</span>
              <span className="stat-value">7 days</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
