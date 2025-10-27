import React, { useState } from 'react';
import {
  Plus,
  Search,
  Mic,
  Bell,
  User,
  Settings,
  Moon,
  Sun,
  Monitor
} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

interface HeaderProps {
  onQuickAdd: () => void;
  onSearch: () => void;
  onVoiceAssistant: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onQuickAdd,
  onSearch,
  onVoiceAssistant
}) => {
  const { theme, actualTheme, setTheme } = useTheme();
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const getThemeIcon = () => {
    switch (theme) {
      case 'light':
        return <Sun size={16} />;
      case 'dark':
        return <Moon size={16} />;
      case 'auto':
        return <Monitor size={16} />;
      default:
        return <Monitor size={16} />;
    }
  };

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'auto') => {
    setTheme(newTheme);
    setShowThemeMenu(false);
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="header-search">
          <button
            className="header-action-btn"
            onClick={onSearch}
            title="Search (Ctrl+K)"
          >
            <Search size={18} />
          </button>
        </div>
      </div>

      <div className="header-right">
        <div className="header-actions">
          <button
            className="header-action-btn"
            onClick={onQuickAdd}
            title="Quick Add (Ctrl+N)"
          >
            <Plus size={18} />
          </button>

          <button
            className="header-action-btn"
            onClick={onVoiceAssistant}
            title="Voice Assistant (Ctrl+/)"
          >
            <Mic size={18} />
          </button>

          {/* Theme Toggle */}
          <div className="theme-toggle-container">
            <button
              className="header-action-btn"
              onClick={() => setShowThemeMenu(!showThemeMenu)}
              title="Change theme"
            >
              {getThemeIcon()}
            </button>

            {showThemeMenu && (
              <div className="theme-menu">
                <button
                  className={`theme-option ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => handleThemeChange('light')}
                >
                  <Sun size={16} />
                  <span>Light</span>
                </button>
                <button
                  className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => handleThemeChange('dark')}
                >
                  <Moon size={16} />
                  <span>Dark</span>
                </button>
                <button
                  className={`theme-option ${theme === 'auto' ? 'active' : ''}`}
                  onClick={() => handleThemeChange('auto')}
                >
                  <Monitor size={16} />
                  <span>Auto</span>
                </button>
              </div>
            )}
          </div>

          {/* Notifications */}
          <button
            className="header-action-btn notification-btn"
            title="Notifications"
          >
            <Bell size={18} />
            <span className="notification-badge">3</span>
          </button>

          {/* User Menu */}
          <div className="user-menu-container">
            <button
              className="header-action-btn user-btn"
              onClick={() => setShowUserMenu(!showUserMenu)}
              title="User menu"
            >
              <User size={18} />
            </button>

            {showUserMenu && (
              <div className="user-menu">
                <div className="user-info">
                  <div className="user-avatar">
                    <User size={24} />
                  </div>
                  <div className="user-details">
                    <div className="user-name">Productivity User</div>
                    <div className="user-email">user@productivity.app</div>
                  </div>
                </div>
                <div className="menu-divider"></div>
                <button className="menu-item">
                  <Settings size={16} />
                  <span>Settings</span>
                </button>
                <button className="menu-item">
                  <span>Help & Support</span>
                </button>
                <div className="menu-divider"></div>
                <button className="menu-item logout">
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Overlay for menus */}
      {(showThemeMenu || showUserMenu) && (
        <div
          className="menu-overlay"
          onClick={() => {
            setShowThemeMenu(false);
            setShowUserMenu(false);
          }}
        />
      )}
    </header>
  );
};
