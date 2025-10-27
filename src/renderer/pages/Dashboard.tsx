import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Clock,
  Target,
  TrendingUp,
  Calendar,
  BookOpen,
  Plus,
  Play,
  Pause,
  BarChart3,
  Award,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: string;
  icon: React.ComponentType<any>;
  color: string;
  onClick?: () => void;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, change, icon: Icon, color, onClick }) => (
  <div className={`content-card metric-card ${onClick ? 'clickable' : ''}`} onClick={onClick}>
    <div className="metric-header">
      <div className="metric-icon" style={{ backgroundColor: `${color}20`, color }}>
        <Icon size={20} />
      </div>
      <div className="metric-info">
        <h3 className="metric-title">{title}</h3>
        <div className="metric-value">{value}</div>
        {change && (
          <div className={`metric-change ${change.startsWith('+') ? 'positive' : change.startsWith('-') ? 'negative' : ''}`}>
            {change}
          </div>
        )}
      </div>
    </div>
  </div>
);

interface TaskItemProps {
  task: any;
  onComplete: (id: string) => void;
  onEdit: (id: string) => void;
}

const TaskItem: React.FC<TaskItemProps> = ({ task, onComplete, onEdit }) => (
  <div className="task-item" onClick={() => onEdit(task.id)}>
    <div className="task-checkbox">
      <input
        type="checkbox"
        checked={task.status === 'done'}
        onChange={(e) => {
          e.stopPropagation();
          onComplete(task.id);
        }}
      />
    </div>
    <div className="task-content">
      <div className={`task-title ${task.status === 'done' ? 'completed' : ''}`}>
        {task.title}
      </div>
      {task.description && (
        <div className="task-description">{task.description}</div>
      )}
      <div className="task-meta">
        <span className={`task-priority priority-${task.priority}`}>
          {task.priority}
        </span>
        {task.dueDate && (
          <span className="task-due-date">
            Due: {new Date(task.dueDate).toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  </div>
);

interface HabitItemProps {
  habit: any;
  onComplete: (id: string) => void;
}

const HabitItem: React.FC<HabitItemProps> = ({ habit, onComplete }) => (
  <div className="habit-item">
    <div className="habit-info">
      <div className="habit-title">{habit.title}</div>
      <div className="habit-streak">
        🔥 {habit.currentStreak} day streak
      </div>
    </div>
    <button
      className="habit-complete-btn"
      onClick={() => onComplete(habit.id)}
      disabled={habit.completedToday}
    >
      {habit.completedToday ? <CheckCircle2 size={16} /> : <Plus size={16} />}
    </button>
  </div>
);

export const Dashboard: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [timeTracking, setTimeTracking] = useState({
    isActive: false,
    currentTask: null as any,
    todayTime: 0,
    weekTime: 0
  });

  // Mock data for demonstration - in real app this would come from services
  const metrics = [
    {
      title: 'Tasks Completed',
      value: '24',
      change: '+12%',
      icon: CheckSquare,
      color: '#28a745'
    },
    {
      title: 'Focus Time',
      value: '8.5h',
      change: '+2.1h',
      icon: Clock,
      color: '#007bff'
    },
    {
      title: 'Goals Progress',
      value: '73%',
      change: '+5%',
      icon: Target,
      color: '#ffc107'
    },
    {
      title: 'Productivity Score',
      value: '87',
      change: '+3',
      icon: TrendingUp,
      color: '#6f42c1'
    }
  ];

  const recentTasks = appData.tasks.slice(0, 5);
  const todayHabits = appData.habits.filter(habit => {
    // Mock logic - in real app check if due today
    return habit.active;
  }).slice(0, 5);

  const upcomingEvents = appData.calendarEvents
    .filter(event => new Date(event.startTime) > new Date())
    .slice(0, 5);

  const handleTaskComplete = async (taskId: string) => {
    try {
      const task = appData.tasks.find(t => t.id === taskId);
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

  const handleHabitComplete = async (habitId: string) => {
    try {
      await window.electronAPI.habit.complete(habitId);
      loadAppData();
    } catch (error) {
      console.error('Failed to complete habit:', error);
    }
  };

  const startFocusSession = async () => {
    try {
      await window.electronAPI.focus.start('pomodoro', 25);
    } catch (error) {
      console.error('Failed to start focus session:', error);
    }
  };

  const startTimeTracking = async () => {
    if (recentTasks.length > 0) {
      try {
        await window.electronAPI.time.start(recentTasks[0].id);
        setTimeTracking(prev => ({ ...prev, isActive: true, currentTask: recentTasks[0] }));
      } catch (error) {
        console.error('Failed to start time tracking:', error);
      }
    }
  };

  const stopTimeTracking = async () => {
    try {
      await window.electronAPI.time.stop();
      setTimeTracking(prev => ({ ...prev, isActive: false, currentTask: null }));
    } catch (error) {
      console.error('Failed to stop time tracking:', error);
    }
  };

  return (
    <div className="page dashboard">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Welcome back! Here's your productivity overview for today.
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-primary"
            onClick={startFocusSession}
          >
            <Play size={16} />
            Start Focus Session
          </button>
          <button
            className={`btn ${timeTracking.isActive ? 'btn-danger' : 'btn-secondary'}`}
            onClick={timeTracking.isActive ? stopTimeTracking : startTimeTracking}
          >
            {timeTracking.isActive ? <Pause size={16} /> : <Play size={16} />}
            {timeTracking.isActive ? 'Stop Tracking' : 'Start Tracking'}
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="content-grid metrics-grid">
        {metrics.map((metric, index) => (
          <MetricCard key={index} {...metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="dashboard-grid">
        {/* Today's Tasks */}
        <div className="content-card tasks-section">
          <div className="content-card-header">
            <h2 className="content-card-title">Today's Tasks</h2>
            <button className="btn btn-sm btn-outline">
              <Plus size={14} />
              Add Task
            </button>
          </div>
          <div className="tasks-list">
            {recentTasks.length > 0 ? (
              recentTasks.map((task: any) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onComplete={handleTaskComplete}
                  onEdit={(id) => console.log('Edit task:', id)}
                />
              ))
            ) : (
              <div className="empty-state">
                <CheckSquare className="empty-state-icon" />
                <div className="empty-state-title">No tasks for today</div>
                <div className="empty-state-description">
                  Great job staying on top of your tasks! Add a new task to keep the momentum going.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Daily Habits */}
        <div className="content-card habits-section">
          <div className="content-card-header">
            <h2 className="content-card-title">Daily Habits</h2>
            <div className="habit-stats">
              <Award size={16} />
              <span>3/5 completed</span>
            </div>
          </div>
          <div className="habits-list">
            {todayHabits.length > 0 ? (
              todayHabits.map((habit: any) => (
                <HabitItem
                  key={habit.id}
                  habit={{ ...habit, completedToday: false }} // Mock completion status
                  onComplete={handleHabitComplete}
                />
              ))
            ) : (
              <div className="empty-state">
                <BookOpen className="empty-state-icon" />
                <div className="empty-state-title">No habits set up</div>
                <div className="empty-state-description">
                  Build positive habits to boost your productivity. Start with something simple like drinking water.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="content-card events-section">
          <div className="content-card-header">
            <h2 className="content-card-title">Upcoming Events</h2>
            <button className="btn btn-sm btn-outline">
              <Plus size={14} />
              Add Event
            </button>
          </div>
          <div className="events-list">
            {upcomingEvents.length > 0 ? (
              upcomingEvents.map((event: any) => (
                <div key={event.id} className="event-item">
                  <div className="event-time">
                    {new Date(event.startTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                  <div className="event-content">
                    <div className="event-title">{event.title}</div>
                    {event.location && (
                      <div className="event-location">{event.location}</div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <Calendar className="empty-state-icon" />
                <div className="empty-state-title">No upcoming events</div>
                <div className="empty-state-description">
                  Your calendar is clear. Schedule some focused work time or important meetings.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Stats & Insights */}
        <div className="content-card insights-section">
          <div className="content-card-header">
            <h2 className="content-card-title">Quick Insights</h2>
            <BarChart3 size={16} />
          </div>
          <div className="insights-list">
            <div className="insight-item positive">
              <TrendingUp size={16} />
              <span>You're 15% more productive than last week</span>
            </div>
            <div className="insight-item positive">
              <CheckCircle2 size={16} />
              <span>Completed 3 out of 5 weekly goals</span>
            </div>
            <div className="insight-item warning">
              <AlertCircle size={16} />
              <span>2 tasks are approaching their due dates</span>
            </div>
            <div className="insight-item info">
              <Target size={16} />
              <span>Best focus time: 10 AM - 12 PM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
