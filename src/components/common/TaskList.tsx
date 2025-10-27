import React, { useState } from 'react';
import { CheckSquare, Square, Clock, Flag, MoreVertical, Edit, Trash2, Calendar, Tag } from 'lucide-react';
import { Task, Priority } from '../../types';
import './TaskList.css';

interface TaskListProps {
  tasks: Task[];
  showCompleted?: boolean;
  maxItems?: number;
  onTaskClick?: (task: Task) => void;
  onTaskComplete?: (taskId: string) => void;
  onTaskEdit?: (taskId: string) => void;
  onTaskDelete?: (taskId: string) => void;
  className?: string;
}

const TaskList: React.FC<TaskListProps> = ({
  tasks,
  showCompleted = true,
  maxItems,
  onTaskClick,
  onTaskComplete,
  onTaskEdit,
  onTaskDelete,
  className = ''
}) => {
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());

  const filteredTasks = tasks
    .filter(task => showCompleted || task.status !== 'done')
    .slice(0, maxItems);

  const toggleTaskExpansion = (taskId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  const getPriorityColor = (priority: Priority): string => {
    switch (priority) {
      case 'critical': return 'var(--danger-color)';
      case 'urgent': return 'var(--danger-color)';
      case 'high': return '#f59e0b';
      case 'medium': return 'var(--primary-color)';
      case 'low': return 'var(--text-secondary)';
      default: return 'var(--text-secondary)';
    }
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'done': return 'var(--success-color)';
      case 'in_progress': return 'var(--primary-color)';
      case 'review': return '#f59e0b';
      case 'blocked': return 'var(--danger-color)';
      default: return 'var(--text-secondary)';
    }
  };

  const formatDueDate = (date: Date): string => {
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)} days`;
    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return 'Due tomorrow';
    if (diffDays < 7) return `Due in ${diffDays} days`;
    return date.toLocaleDateString();
  };

  if (filteredTasks.length === 0) {
    return (
      <div className={`task-list-empty ${className}`}>
        <CheckSquare size={48} />
        <h4>No tasks found</h4>
        <p>Create your first task to get started</p>
      </div>
    );
  }

  return (
    <div className={`task-list ${className}`}>
      {filteredTasks.map((task) => {
        const isExpanded = expandedTasks.has(task.id);
        const hasSubtasks = task.subtasks.length > 0;
        const completedSubtasks = task.subtasks.filter(st => st.completed).length;

        return (
          <div
            key={task.id}
            className={`task-item ${task.status === 'done' ? 'completed' : ''} ${isExpanded ? 'expanded' : ''}`}
          >
            <div className="task-header">
              <div className="task-main">
                <button
                  className="task-checkbox"
                  onClick={() => onTaskComplete?.(task.id)}
                >
                  {task.status === 'done' ? (
                    <CheckSquare size={20} className="checked" />
                  ) : (
                    <Square size={20} />
                  )}
                </button>

                <div className="task-content" onClick={() => onTaskClick?.(task)}>
                  <div className="task-title-row">
                    <h4 className={`task-title ${task.status === 'done' ? 'completed' : ''}`}>
                      {task.title}
                    </h4>
                    <div className="task-indicators">
                      {task.priority !== 'low' && (
                        <Flag
                          size={14}
                          style={{ color: getPriorityColor(task.priority) }}
                        />
                      )}
                      {task.dueDate && (
                        <div className={`due-date ${new Date(task.dueDate) < new Date() ? 'overdue' : ''}`}>
                          <Calendar size={14} />
                        </div>
                      )}
                      {hasSubtasks && (
                        <span className="subtask-count">
                          {completedSubtasks}/{task.subtasks.length}
                        </span>
                      )}
                    </div>
                  </div>

                  {task.description && (
                    <p className="task-description">
                      {isExpanded ? task.description : task.description.substring(0, 100) + (task.description.length > 100 ? '...' : '')}
                    </p>
                  )}

                  <div className="task-meta">
                    <div className="task-tags">
                      {task.tags.slice(0, 3).map((tag, index) => (
                        <span key={index} className="task-tag">
                          <Tag size={12} />
                          {tag}
                        </span>
                      ))}
                      {task.tags.length > 3 && (
                        <span className="task-tag more">+{task.tags.length - 3}</span>
                      )}
                    </div>

                    {task.dueDate && (
                      <span className="task-due-date">
                        {formatDueDate(task.dueDate)}
                      </span>
                    )}

                    {task.estimatedDuration && (
                      <span className="task-duration">
                        <Clock size={12} />
                        {task.estimatedDuration}m
                      </span>
                    )}

                    <span
                      className="task-status"
                      style={{ color: getStatusColor(task.status) }}
                    >
                      {task.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="task-actions">
                {hasSubtasks && (
                  <button
                    className="task-action-btn"
                    onClick={() => toggleTaskExpansion(task.id)}
                  >
                    {isExpanded ? '−' : '+'}
                  </button>
                )}

                <div className="task-menu">
                  <button className="task-menu-btn">
                    <MoreVertical size={16} />
                  </button>
                  <div className="task-menu-dropdown">
                    <button
                      className="menu-item"
                      onClick={() => onTaskEdit?.(task.id)}
                    >
                      <Edit size={14} />
                      Edit
                    </button>
                    <button
                      className="menu-item delete"
                      onClick={() => onTaskDelete?.(task.id)}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {isExpanded && hasSubtasks && (
              <div className="task-subtasks">
                {task.subtasks.map((subtask) => (
                  <div key={subtask.id} className="subtask-item">
                    <button className="subtask-checkbox">
                      {subtask.completed ? (
                        <CheckSquare size={16} className="checked" />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                    <span className={`subtask-title ${subtask.completed ? 'completed' : ''}`}>
                      {subtask.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default TaskList;
