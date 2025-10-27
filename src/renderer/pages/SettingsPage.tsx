import React, { useState } from 'react';
import { User, Bell, Shield, Palette, Database, Keyboard, Zap } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('general');

  const tabs = [
    { id: 'general', label: 'General', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'focus', label: 'Focus', icon: Zap },
    { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
    { id: 'data', label: 'Data & Privacy', icon: Database },
    { id: 'security', label: 'Security', icon: Shield }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'general':
        return (
          <div className="settings-section">
            <h3>General Settings</h3>
            <div className="settings-group">
              <div className="setting-item">
                <label>Display Name</label>
                <input type="text" defaultValue="Productivity User" />
              </div>
              <div className="setting-item">
                <label>Email</label>
                <input type="email" defaultValue="user@productivity.app" />
              </div>
              <div className="setting-item">
                <label>Timezone</label>
                <select defaultValue="America/New_York">
                  <option value="America/New_York">Eastern Time</option>
                  <option value="America/Chicago">Central Time</option>
                  <option value="America/Denver">Mountain Time</option>
                  <option value="America/Los_Angeles">Pacific Time</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="settings-section">
            <h3>Notification Preferences</h3>
            <div className="settings-group">
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" defaultChecked />
                  Task reminders
                </label>
              </div>
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" defaultChecked />
                  Focus session alerts
                </label>
              </div>
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" defaultChecked />
                  Habit notifications
                </label>
              </div>
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" />
                  Goal milestone notifications
                </label>
              </div>
            </div>
          </div>
        );

      case 'appearance':
        return (
          <div className="settings-section">
            <h3>Appearance Settings</h3>
            <div className="settings-group">
              <div className="setting-item">
                <label>Theme</label>
                <div className="theme-options">
                  <button
                    className={`theme-btn ${theme === 'light' ? 'active' : ''}`}
                    onClick={() => setTheme('light')}
                  >
                    Light
                  </button>
                  <button
                    className={`theme-btn ${theme === 'dark' ? 'active' : ''}`}
                    onClick={() => setTheme('dark')}
                  >
                    Dark
                  </button>
                  <button
                    className={`theme-btn ${theme === 'auto' ? 'active' : ''}`}
                    onClick={() => setTheme('auto')}
                  >
                    Auto
                  </button>
                </div>
              </div>
              <div className="setting-item">
                <label>Language</label>
                <select defaultValue="en">
                  <option value="en">English</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                  <option value="de">Deutsch</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 'focus':
        return (
          <div className="settings-section">
            <h3>Focus Mode Settings</h3>
            <div className="settings-group">
              <div className="setting-item">
                <label>Default Focus Duration (minutes)</label>
                <input type="number" defaultValue="25" min="5" max="120" />
              </div>
              <div className="setting-item">
                <label>Short Break Duration (minutes)</label>
                <input type="number" defaultValue="5" min="1" max="30" />
              </div>
              <div className="setting-item">
                <label>Long Break Duration (minutes)</label>
                <input type="number" defaultValue="15" min="5" max="60" />
              </div>
              <div className="setting-item">
                <label>Sessions Until Long Break</label>
                <input type="number" defaultValue="4" min="1" max="10" />
              </div>
            </div>
          </div>
        );

      case 'shortcuts':
        return (
          <div className="settings-section">
            <h3>Keyboard Shortcuts</h3>
            <div className="shortcuts-list">
              <div className="shortcut-item">
                <span className="shortcut-keys">Ctrl + K</span>
                <span className="shortcut-description">Open search</span>
              </div>
              <div className="shortcut-item">
                <span className="shortcut-keys">Ctrl + N</span>
                <span className="shortcut-description">Quick add</span>
              </div>
              <div className="shortcut-item">
                <span className="shortcut-keys">Ctrl + /</span>
                <span className="shortcut-description">Voice assistant</span>
              </div>
              <div className="shortcut-item">
                <span className="shortcut-keys">Ctrl + T</span>
                <span className="shortcut-description">Start time tracking</span>
              </div>
            </div>
          </div>
        );

      case 'data':
        return (
          <div className="settings-section">
            <h3>Data Management</h3>
            <div className="settings-group">
              <div className="data-actions">
                <button className="btn btn-outline">Export Data</button>
                <button className="btn btn-outline">Import Data</button>
                <button className="btn btn-outline">Create Backup</button>
                <button className="btn btn-danger">Clear All Data</button>
              </div>
            </div>
          </div>
        );

      case 'security':
        return (
          <div className="settings-section">
            <h3>Security Settings</h3>
            <div className="settings-group">
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" defaultChecked />
                  Enable biometric authentication
                </label>
              </div>
              <div className="setting-item checkbox">
                <label>
                  <input type="checkbox" />
                  Require password for sensitive operations
                </label>
              </div>
              <div className="setting-item">
                <label>Session Timeout (minutes)</label>
                <input type="number" defaultValue="30" min="5" max="120" />
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="page settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Customize your productivity toolkit experience.</p>
        </div>
      </div>

      <div className="settings-container">
        <div className="settings-sidebar">
          <nav className="settings-nav">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`settings-nav-item ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon size={18} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="settings-content">
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
};
