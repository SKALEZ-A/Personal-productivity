import React from 'react';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info, Trash2 } from 'lucide-react';
import { NotificationItem } from '../contexts/NotificationContext';
import './NotificationPanel.css';

interface NotificationPanelProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  onClose,
  onRemove,
  onClearAll,
}) => {
  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircle size={20} className="notification-icon success" />;
      case 'error':
        return <AlertCircle size={20} className="notification-icon error" />;
      case 'warning':
        return <AlertTriangle size={20} className="notification-icon warning" />;
      case 'info':
      default:
        return <Info size={20} className="notification-icon info" />;
    }
  };

  const formatTime = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="notification-panel">
      <div className="notification-header">
        <h3>Notifications</h3>
        <div className="notification-actions">
          {notifications.length > 0 && (
            <button
              className="clear-all-btn"
              onClick={onClearAll}
              title="Clear all notifications"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button className="close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="notification-list">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <Info size={32} />
            <p>No notifications</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <div key={notification.id} className={`notification-item ${notification.type}`}>
              <div className="notification-content">
                {getIcon(notification.type)}
                <div className="notification-text">
                  <div className="notification-title">{notification.title}</div>
                  <div className="notification-message">{notification.message}</div>
                  <div className="notification-time">{formatTime(notification.timestamp)}</div>
                </div>
                <button
                  className="notification-remove"
                  onClick={() => onRemove(notification.id)}
                  title="Remove notification"
                >
                  <X size={14} />
                </button>
              </div>
              {notification.action && (
                <div className="notification-actions">
                  <button
                    className="notification-action-btn"
                    onClick={notification.action.onClick}
                  >
                    {notification.action.label}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationPanel;
