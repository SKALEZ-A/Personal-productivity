import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Filter, SortAsc, SortDesc, Grid, List, Calendar, Tag, Flag, Clock, CheckCircle2, Circle, AlertCircle, X } from 'lucide-react';
import { Task, Priority, TaskStatus } from '../../types';
import TaskList from '../common/TaskList';
import StatsCard from '../common/StatsCard';
import './TasksPage.css';

interface TasksPageProps {
  tasks: Task[];
  onTaskCreate?: () => void;
  onTaskEdit?: (taskId: string) => void;
  onTaskDelete?: (taskId: string) => void;
  onTaskComplete?: (taskId: string) => void;
  onTaskClick?: (task: Task) => void;
}

type ViewMode = 'list' | 'grid' | 'calendar';
type SortField = 'createdAt' | 'updatedAt' | 'dueDate' | 'priority' | 'title';
type SortDirection = 'asc' | 'desc';

const TasksPage: React.FC<TasksPageProps> = ({
  tasks,
  onTaskCreate,
  onTaskEdit,
  onTaskDelete,
  onTaskComplete,
  onTaskClick
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<TaskStatus | 'all'>('all');
  const [selectedPriority, setSelectedPriority] = useState<Priority | 'all'>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showFilters, setShowFilters] = useState(false);

  // Calculate statistics
  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'done').length;
    const inProgress = tasks.filter(t => t.status === 'in_progress').length;
    const overdue = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done').length;
    const highPriority = tasks.filter(t => t.priority === 'high' || t.priority === 'critical').length;

    return { total, completed, inProgress, overdue, highPriority };
  }, [tasks]);

  // Filter and sort tasks
  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks.filter(task => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          task.title.toLowerCase().includes(query) ||
          task.description?.toLowerCase().includes(query) ||
          task.tags.some(tag => tag.toLowerCase().includes(query));

        if (!matchesSearch) return false;
      }

      // Status filter
      if (selectedStatus !== 'all' && task.status !== selectedStatus) {
        return false;
      }

      // Priority filter
      if (selectedPriority !== 'all' && task.priority !== selectedPriority) {
        return false;
      }

      // Tags filter
      if (selectedTags.length > 0) {
        const hasMatchingTag = selectedTags.some(tag =>
          task.tags.includes(tag)
        );
        if (!hasMatchingTag) return false;
      }

      return true;
    });

    // Sort tasks
    filtered.sort((a, b) => {
      let aValue: any = a[sortField];
      let bValue: any = b[sortField];

      // Handle special cases
      if (sortField === 'priority') {
        const priorityOrder = { critical: 4, urgent: 3, high: 2, medium: 1, low: 0 };
        aValue = priorityOrder[a.priority];
        bValue = priorityOrder[b.priority];
      }

      if (sortField === 'dueDate') {
        aValue = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        bValue = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [tasks, searchQuery, selectedStatus, selectedPriority, selectedTags, sortField, sortDirection]);

  // Get available tags
  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    tasks.forEach(task => {
      task.tags.forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [tasks]);

  const handleTagToggle = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag)
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedStatus('all');
    setSelectedPriority('all');
    setSelectedTags([]);
    setSortField('createdAt');
    setSortDirection('desc');
  };

  const getPriorityColor = (priority: Priority): string => {
    switch (priority) {
      case 'critical': return '#dc2626';
      case 'urgent': return '#ea580c';
      case 'high': return '#d97706';
      case 'medium': return '#7c3aed';
      case 'low': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getStatusIcon = (status: TaskStatus) => {
    switch (status) {
      case 'done': return <CheckCircle2 size={16} className="status-icon done" />;
      case 'in_progress': return <Clock size={16} className="status-icon in-progress" />;
      case 'review': return <AlertCircle size={16} className="status-icon review" />;
      case 'blocked': return <X size={16} className="status-icon blocked" />;
      default: return <Circle size={16} className="status-icon todo" />;
    }
  };

  return (
    <div className="tasks-page">
      <div className="tasks-header">
        <div className="header-content">
          <h1>Tasks</h1>
          <p>Manage and track your tasks efficiently</p>
        </div>
        <button className="create-task-btn" onClick={onTaskCreate}>
          <Plus size={16} />
          New Task
        </button>
      </div>

      <div className="tasks-stats">
        <StatsCard
          title="Total Tasks"
          value={stats.total}
          icon={<CheckCircle2 />}
          trend={{ value: 12, isPositive: true }}
        />
        <StatsCard
          title="Completed"
          value={stats.completed}
          icon={<CheckCircle2 />}
          color="success"
          trend={{ value: 8, isPositive: true }}
        />
        <StatsCard
          title="In Progress"
          value={stats.inProgress}
          icon={<Clock />}
          color="primary"
        />
        <StatsCard
          title="Overdue"
          value={stats.overdue}
          icon={<AlertCircle />}
          color="danger"
          trend={{ value: stats.overdue, isPositive: false }}
        />
        <StatsCard
          title="High Priority"
          value={stats.highPriority}
          icon={<Flag />}
          color="warning"
        />
      </div>

      <div className="tasks-controls">
        <div className="search-bar">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="view-controls">
          <button
            className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <List size={16} />
          </button>
          <button
            className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            <Grid size={16} />
          </button>
          <button
            className={`view-btn ${viewMode === 'calendar' ? 'active' : ''}`}
            onClick={() => setViewMode('calendar')}
          >
            <Calendar size={16} />
          </button>
        </div>

        <div className="sort-controls">
          <select
            value={sortField}
            onChange={(e) => setSortField(e.target.value as SortField)}
          >
            <option value="createdAt">Created Date</option>
            <option value="updatedAt">Updated Date</option>
            <option value="dueDate">Due Date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
          </select>
          <button
            className="sort-direction-btn"
            onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
          >
            {sortDirection === 'asc' ? <SortAsc size={16} /> : <SortDesc size={16} />}
          </button>
        </div>

        <button
          className={`filter-btn ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter size={16} />
          Filters
          {(selectedStatus !== 'all' || selectedPriority !== 'all' || selectedTags.length > 0) && (
            <span className="filter-count">
              {(selectedStatus !== 'all' ? 1 : 0) + (selectedPriority !== 'all' ? 1 : 0) + selectedTags.length}
            </span>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="filters-panel">
          <div className="filter-group">
            <label>Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as TaskStatus | 'all')}
            >
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="review">Review</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Priority</label>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value as Priority | 'all')}
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Tags</label>
            <div className="tags-filter">
              {availableTags.map(tag => (
                <button
                  key={tag}
                  className={`tag-filter ${selectedTags.includes(tag) ? 'active' : ''}`}
                  onClick={() => handleTagToggle(tag)}
                >
                  <Tag size={12} />
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-actions">
            <button className="clear-filters-btn" onClick={clearFilters}>
              Clear All
            </button>
          </div>
        </div>
      )}

      <div className="tasks-content">
        {filteredAndSortedTasks.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={64} />
            <h3>No tasks found</h3>
            <p>
              {searchQuery || selectedStatus !== 'all' || selectedPriority !== 'all' || selectedTags.length > 0
                ? 'Try adjusting your filters or search query'
                : 'Create your first task to get started'
              }
            </p>
            {(!searchQuery && selectedStatus === 'all' && selectedPriority === 'all' && selectedTags.length === 0) && (
              <button className="create-first-task-btn" onClick={onTaskCreate}>
                <Plus size={16} />
                Create Task
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="tasks-summary">
              <span className="result-count">
                {filteredAndSortedTasks.length} of {tasks.length} tasks
              </span>
              {filteredAndSortedTasks.length !== tasks.length && (
                <button className="clear-search-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>

            {viewMode === 'list' && (
              <TaskList
                tasks={filteredAndSortedTasks}
                onTaskClick={onTaskClick}
                onTaskComplete={onTaskComplete}
                onTaskEdit={onTaskEdit}
                onTaskDelete={onTaskDelete}
              />
            )}

            {viewMode === 'grid' && (
              <div className="tasks-grid">
                {filteredAndSortedTasks.map(task => (
                  <div key={task.id} className="task-card" onClick={() => onTaskClick?.(task)}>
                    <div className="task-card-header">
                      <div className="task-status">
                        {getStatusIcon(task.status)}
                      </div>
                      <div className="task-priority">
                        <Flag size={14} style={{ color: getPriorityColor(task.priority) }} />
                      </div>
                    </div>

                    <h4 className="task-card-title">{task.title}</h4>

                    {task.description && (
                      <p className="task-card-description">
                        {task.description.length > 100
                          ? task.description.substring(0, 100) + '...'
                          : task.description
                        }
                      </p>
                    )}

                    <div className="task-card-meta">
                      {task.dueDate && (
                        <div className="task-due-date">
                          <Calendar size={12} />
                          {new Date(task.dueDate).toLocaleDateString()}
                        </div>
                      )}

                      <div className="task-tags">
                        {task.tags.slice(0, 2).map(tag => (
                          <span key={tag} className="task-tag">
                            {tag}
                          </span>
                        ))}
                        {task.tags.length > 2 && (
                          <span className="task-tag more">+{task.tags.length - 2}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {viewMode === 'calendar' && (
              <div className="tasks-calendar">
                {/* Calendar view would be implemented here */}
                <div className="calendar-placeholder">
                  <Calendar size={48} />
                  <h4>Calendar View</h4>
                  <p>Calendar view coming soon...</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TasksPage;
