import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Filter,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  CheckSquare,
  Square,
  Calendar,
  Clock,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Minus
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { Task, Priority, TaskStatus } from '../types';

interface TaskFilters {
  status: TaskStatus[];
  priority: Priority[];
  tags: string[];
  search: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export const TasksPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filters, setFilters] = useState<TaskFilters>({
    status: [],
    priority: [],
    tags: [],
    search: ''
  });
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt'>('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    setTasks(appData.tasks);
  }, [appData.tasks]);

  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks.filter(task => {
      // Status filter
      if (filters.status.length > 0 && !filters.status.includes(task.status)) {
        return false;
      }

      // Priority filter
      if (filters.priority.length > 0 && !filters.priority.includes(task.priority)) {
        return false;
      }

      // Tags filter
      if (filters.tags.length > 0 && !filters.tags.some(tag => task.tags.includes(tag))) {
        return false;
      }

      // Search filter
      if (filters.search && !task.title.toLowerCase().includes(filters.search.toLowerCase()) &&
          !task.description?.toLowerCase().includes(filters.search.toLowerCase())) {
        return false;
      }

      // Date range filter
      if (filters.dateRange) {
        const taskDate = task.dueDate ? new Date(task.dueDate) : null;
        if (!taskDate || taskDate < filters.dateRange.start || taskDate > filters.dateRange.end) {
          return false;
        }
      }

      return true;
    });

    // Sort tasks
    filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'dueDate':
          const aDate = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
          const bDate = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
          comparison = aDate - bDate;
          break;
        case 'priority':
          const priorityOrder = { critical: 4, urgent: 3, high: 2, medium: 1, low: 0 };
          comparison = priorityOrder[b.priority] - priorityOrder[a.priority];
          break;
        case 'createdAt':
          comparison = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [tasks, filters, sortBy, sortOrder]);

  const handleTaskComplete = async (taskId: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      if (task) {
        await window.electronAPI.task.update(taskId, {
          status: task.status === 'done' ? 'todo' : 'done',
          completedAt: task.status === 'done' ? undefined : new Date()
        });
        loadAppData();
      }
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleBulkComplete = async () => {
    try {
      await Promise.all(selectedTasks.map(taskId =>
        window.electronAPI.task.update(taskId, { status: 'done', completedAt: new Date() })
      ));
      setSelectedTasks([]);
      loadAppData();
    } catch (error) {
      console.error('Failed to bulk update tasks:', error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await window.electronAPI.task.delete(taskId);
        loadAppData();
      } catch (error) {
        console.error('Failed to delete task:', error);
      }
    }
  };

  const handleBulkDelete = async () => {
    if (window.confirm(`Are you sure you want to delete ${selectedTasks.length} tasks?`)) {
      try {
        await Promise.all(selectedTasks.map(taskId => window.electronAPI.task.delete(taskId)));
        setSelectedTasks([]);
        loadAppData();
      } catch (error) {
        console.error('Failed to bulk delete tasks:', error);
      }
    }
  };

  const getPriorityIcon = (priority: Priority) => {
    switch (priority) {
      case 'critical':
        return <AlertCircle size={16} className="priority-critical" />;
      case 'urgent':
        return <ArrowUp size={16} className="priority-urgent" />;
      case 'high':
        return <ArrowUp size={16} className="priority-high" />;
      case 'medium':
        return <Minus size={16} className="priority-medium" />;
      case 'low':
        return <ArrowDown size={16} className="priority-low" />;
      default:
        return <Minus size={16} className="priority-medium" />;
    }
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case 'done':
        return 'status-done';
      case 'in_progress':
        return 'status-in-progress';
      case 'review':
        return 'status-review';
      case 'blocked':
        return 'status-blocked';
      default:
        return 'status-todo';
    }
  };

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTasks(prev =>
      prev.includes(taskId)
        ? prev.filter(id => id !== taskId)
        : [...prev, taskId]
    );
  };

  const toggleAllTasks = () => {
    if (selectedTasks.length === filteredAndSortedTasks.length) {
      setSelectedTasks([]);
    } else {
      setSelectedTasks(filteredAndSortedTasks.map(task => task.id));
    }
  };

  return (
    <div className="page tasks-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            Manage and track your tasks with advanced filtering and organization.
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-outline"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={16} />
            Filters
          </button>
          <button className="btn btn-primary">
            <Plus size={16} />
            New Task
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="content-card filters-panel">
          <div className="filters-grid">
            <div className="filter-group">
              <label>Search</label>
              <div className="search-input">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                />
              </div>
            </div>

            <div className="filter-group">
              <label>Status</label>
              <div className="filter-options">
                {(['todo', 'in_progress', 'review', 'done', 'cancelled', 'blocked'] as TaskStatus[]).map(status => (
                  <label key={status} className="filter-option">
                    <input
                      type="checkbox"
                      checked={filters.status.includes(status)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFilters(prev => ({ ...prev, status: [...prev.status, status] }));
                        } else {
                          setFilters(prev => ({ ...prev, status: prev.status.filter(s => s !== status) }));
                        }
                      }}
                    />
                    <span>{status.replace('_', ' ')}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-group">
              <label>Priority</label>
              <div className="filter-options">
                {(['low', 'medium', 'high', 'urgent', 'critical'] as Priority[]).map(priority => (
                  <label key={priority} className="filter-option">
                    <input
                      type="checkbox"
                      checked={filters.priority.includes(priority)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFilters(prev => ({ ...prev, priority: [...prev.priority, priority] }));
                        } else {
                          setFilters(prev => ({ ...prev, priority: prev.priority.filter(p => p !== priority) }));
                        }
                      }}
                    />
                    <span>{priority}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selectedTasks.length > 0 && (
        <div className="content-card bulk-actions">
          <div className="bulk-actions-content">
            <span>{selectedTasks.length} tasks selected</span>
            <div className="bulk-buttons">
              <button className="btn btn-sm btn-success" onClick={handleBulkComplete}>
                <CheckSquare size={14} />
                Mark Complete
              </button>
              <button className="btn btn-sm btn-danger" onClick={handleBulkDelete}>
                <Trash2 size={14} />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tasks Table */}
      <div className="content-card tasks-table-container">
        <div className="table-header">
          <div className="table-header-left">
            <input
              type="checkbox"
              checked={selectedTasks.length === filteredAndSortedTasks.length && filteredAndSortedTasks.length > 0}
              onChange={toggleAllTasks}
            />
            <span className="task-count">
              {filteredAndSortedTasks.length} tasks
            </span>
          </div>
          <div className="table-header-right">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="sort-select"
            >
              <option value="dueDate">Due Date</option>
              <option value="priority">Priority</option>
              <option value="createdAt">Created</option>
            </select>
            <button
              className="sort-direction-btn"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              {sortOrder === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
            </button>
          </div>
        </div>

        <div className="tasks-table">
          {filteredAndSortedTasks.length > 0 ? (
            filteredAndSortedTasks.map((task) => (
              <div key={task.id} className={`task-row ${getStatusColor(task.status)}`}>
                <div className="task-select">
                  <input
                    type="checkbox"
                    checked={selectedTasks.includes(task.id)}
                    onChange={() => toggleTaskSelection(task.id)}
                  />
                </div>

                <div className="task-main">
                  <div className="task-title-section">
                    <button
                      className="task-complete-btn"
                      onClick={() => handleTaskComplete(task.id)}
                    >
                      {task.status === 'done' ? <CheckSquare size={18} /> : <Square size={18} />}
                    </button>
                    <div className="task-title-content">
                      <h3 className={`task-title ${task.status === 'done' ? 'completed' : ''}`}>
                        {task.title}
                      </h3>
                      {task.description && (
                        <p className="task-description">{task.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="task-meta">
                    <div className="task-meta-item">
                      {getPriorityIcon(task.priority)}
                      <span>{task.priority}</span>
                    </div>

                    {task.dueDate && (
                      <div className="task-meta-item">
                        <Calendar size={14} />
                        <span>{new Date(task.dueDate).toLocaleDateString()}</span>
                      </div>
                    )}

                    {task.estimatedDuration && (
                      <div className="task-meta-item">
                        <Clock size={14} />
                        <span>{task.estimatedDuration}min</span>
                      </div>
                    )}

                    {task.tags.length > 0 && (
                      <div className="task-tags">
                        {task.tags.slice(0, 3).map(tag => (
                          <span key={tag} className="task-tag">{tag}</span>
                        ))}
                        {task.tags.length > 3 && (
                          <span className="task-tag more">+{task.tags.length - 3}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="task-actions">
                  <button className="task-action-btn">
                    <Edit size={14} />
                  </button>
                  <button
                    className="task-action-btn delete"
                    onClick={() => handleDeleteTask(task.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                  <button className="task-action-btn">
                    <MoreVertical size={14} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <CheckSquare className="empty-state-icon" />
              <div className="empty-state-title">No tasks found</div>
              <div className="empty-state-description">
                {filters.search || filters.status.length > 0 || filters.priority.length > 0
                  ? 'Try adjusting your filters to see more tasks.'
                  : 'Create your first task to get started with productivity tracking.'
                }
              </div>
              <button className="empty-state-action">
                <Plus size={16} />
                Create Task
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
