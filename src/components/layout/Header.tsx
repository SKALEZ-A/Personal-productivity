import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Search,
  Bell,
  User,
  Settings,
  LogOut,
  Moon,
  Sun,
  Monitor,
  Plus,
  Filter,
  SortAsc,
  Download,
  Upload,
  RefreshCw
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useSettings } from '../contexts/SettingsContext';
import NotificationPanel from '../common/NotificationPanel';
import QuickAddModal from '../modals/QuickAddModal';
import SearchModal from '../modals/SearchModal';
import './Header.css';

interface HeaderProps {
  onMenuClick: () => void;
}

const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { theme, setTheme } = useTheme();
  const { notifications, clearAll, removeNotification } = useNotifications();
  const { settings } = useSettings();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSearch(true);
    }
  };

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

  const unreadCount = notifications.filter(n => n.type === 'info' || n.type === 'warning' || n.type === 'error').length;

  return (
    <>
      <header className="header">
        <div className="header-left">
          <button className="menu-btn" onClick={onMenuClick}>
            <Menu size={20} />
          </button>

          <div className="search-container">
            <form onSubmit={handleSearchSubmit}>
              <div className="search-input-wrapper">
                <Search size={16} className="search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search tasks, notes, projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-input"
                />
                <button type="button" className="search-filter-btn">
                  <Filter size={14} />
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="header-center">
          <div className="breadcrumb">
            <span className="breadcrumb-item">Dashboard</span>
          </div>
        </div>

        <div className="header-right">
          <button
            className="header-btn"
            onClick={() => setShowQuickAdd(true)}
            title="Quick Add"
          >
            <Plus size={18} />
          </button>

          <button
            className="header-btn"
            onClick={cycleTheme}
            title={`Theme: ${theme}`}
          >
            {React.createElement(getThemeIcon(), { size: 18 })}
          </button>

          <div className="notification-container" ref={notificationRef}>
            <button
              className={`header-btn notification-btn ${unreadCount > 0 ? 'has-unread' : ''}`}
              onClick={() => setShowNotifications(!showNotifications)}
              title="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="notification-badge">{unreadCount}</span>
              )}
            </button>

            {showNotifications && (
              <NotificationPanel
                notifications={notifications}
                onClose={() => setShowNotifications(false)}
                onRemove={removeNotification}
                onClearAll={clearAll}
              />
            )}
          </div>

          <div className="user-menu-container" ref={userMenuRef}>
            <button
              className="user-btn"
              onClick={() => setShowUserMenu(!showUserMenu)}
            >
              <div className="user-avatar">
                <User size={20} />
              </div>
            </button>

            {showUserMenu && (
              <div className="user-dropdown">
                <div className="user-info">
                  <div className="user-avatar">
                    <User size={24} />
                  </div>
                  <div className="user-details">
                    <span className="user-name">User</span>
                    <span className="user-email">user@example.com</span>
                  </div>
                </div>

                <div className="dropdown-divider" />

                <button className="dropdown-item">
                  <Settings size={16} />
                  <span>Settings</span>
                </button>

                <button className="dropdown-item">
                  <Download size={16} />
                  <span>Export Data</span>
                </button>

                <button className="dropdown-item">
                  <Upload size={16} />
                  <span>Import Data</span>
                </button>

                <button className="dropdown-item">
                  <RefreshCw size={16} />
                  <span>Sync</span>
                </button>

                <div className="dropdown-divider" />

                <button className="dropdown-item logout">
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showQuickAdd && (
        <QuickAddModal
          onClose={() => setShowQuickAdd(false)}
          onSave={(data) => {
            console.log('Quick add:', data);
            setShowQuickAdd(false);
          }}
        />
      )}

      {showSearch && (
        <SearchModal
          initialQuery={searchQuery}
          onClose={() => setShowSearch(false)}
        />
      )}
    </>
  );
};

export default Header;
