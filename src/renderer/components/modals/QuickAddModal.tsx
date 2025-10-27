import React, { useState } from 'react';
import { X, Plus, Calendar, Target, BookOpen, Clock } from 'lucide-react';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (type: string, data: any) => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onSubmit
}) => {
  const [activeTab, setActiveTab] = useState('task');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    tags: '',
    duration: '',
    frequency: 'daily',
    targetValue: '',
    unit: ''
  });

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const data: any = {
      title: formData.title,
      description: formData.description
    };

    switch (activeTab) {
      case 'task':
        data.priority = formData.priority;
        data.dueDate = formData.dueDate ? new Date(formData.dueDate) : undefined;
        data.tags = formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag);
        data.estimatedDuration = formData.duration ? parseInt(formData.duration) : undefined;
        break;

      case 'habit':
        data.frequency = formData.frequency;
        data.targetCount = 1; // Default for quick add
        break;

      case 'goal':
        data.type = 'numeric';
        data.targetValue = parseFloat(formData.targetValue) || 100;
        data.unit = formData.unit;
        data.startDate = new Date();
        data.targetDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
        break;

      case 'event':
        data.startTime = formData.dueDate ? new Date(formData.dueDate) : new Date();
        data.endTime = new Date(data.startTime.getTime() + 60 * 60 * 1000); // 1 hour
        data.allDay = false;
        break;

      case 'note':
        // Notes just need title and content
        break;
    }

    onSubmit(activeTab, data);

    // Reset form
    setFormData({
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      tags: '',
      duration: '',
      frequency: 'daily',
      targetValue: '',
      unit: ''
    });
  };

  const tabs = [
    { id: 'task', label: 'Task', icon: Plus },
    { id: 'habit', label: 'Habit', icon: BookOpen },
    { id: 'goal', label: 'Goal', icon: Target },
    { id: 'event', label: 'Event', icon: Calendar },
    { id: 'note', label: 'Note', icon: BookOpen }
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Quick Add</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Tab Navigation */}
          <div className="tabs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`tab ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="quick-add-form">
            <div className="form-group">
              <label htmlFor="title">Title *</label>
              <input
                id="title"
                type="text"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter title..."
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter description..."
                rows={3}
              />
            </div>

            {/* Task-specific fields */}
            {activeTab === 'task' && (
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="priority">Priority</label>
                    <select
                      id="priority"
                      value={formData.priority}
                      onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="duration">Duration (min)</label>
                    <input
                      id="duration"
                      type="number"
                      value={formData.duration}
                      onChange={(e) => setFormData(prev => ({ ...prev, duration: e.target.value }))}
                      placeholder="30"
                      min="1"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="dueDate">Due Date</label>
                    <input
                      id="dueDate"
                      type="datetime-local"
                      value={formData.dueDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="tags">Tags</label>
                    <input
                      id="tags"
                      type="text"
                      value={formData.tags}
                      onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                      placeholder="work, urgent, personal"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Habit-specific fields */}
            {activeTab === 'habit' && (
              <div className="form-group">
                <label htmlFor="frequency">Frequency</label>
                <select
                  id="frequency"
                  value={formData.frequency}
                  onChange={(e) => setFormData(prev => ({ ...prev, frequency: e.target.value }))}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            )}

            {/* Goal-specific fields */}
            {activeTab === 'goal' && (
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="targetValue">Target Value</label>
                  <input
                    id="targetValue"
                    type="number"
                    value={formData.targetValue}
                    onChange={(e) => setFormData(prev => ({ ...prev, targetValue: e.target.value }))}
                    placeholder="100"
                    min="1"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="unit">Unit</label>
                  <input
                    id="unit"
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                    placeholder="hours, tasks, pages"
                  />
                </div>
              </div>
            )}

            {/* Event-specific fields */}
            {activeTab === 'event' && (
              <div className="form-group">
                <label htmlFor="eventDate">Date & Time</label>
                <input
                  id="eventDate"
                  type="datetime-local"
                  value={formData.dueDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                />
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!formData.title.trim()}>
                Add {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
