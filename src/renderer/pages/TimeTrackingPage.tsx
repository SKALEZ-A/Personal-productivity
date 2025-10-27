import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Square,
  Clock,
  Calendar,
  TrendingUp,
  BarChart3,
  Timer,
  Target,
  Zap,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const TimeTrackingPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [isTracking, setIsTracking] = useState(false);
  const [currentTask, setCurrentTask] = useState<any>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [description, setDescription] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month'>('week');
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    loadAnalytics();
  }, [selectedPeriod]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTracking) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTracking]);

  const loadAnalytics = async () => {
    try {
      const stats = await window.electronAPI.time.getStats(selectedPeriod);
      setAnalytics(stats);
    } catch (error) {
      console.error('Failed to load time analytics:', error);
    }
  };

  const startTracking = async (task?: any) => {
    try {
      const session = await window.electronAPI.time.start(task?.id, description);
      setCurrentTask(task || { title: 'General Work', id: null });
      setIsTracking(true);
      setElapsedTime(0);
    } catch (error) {
      console.error('Failed to start tracking:', error);
    }
  };

  const stopTracking = async () => {
    try {
      await window.electronAPI.time.stop();
      setIsTracking(false);
      setCurrentTask(null);
      setElapsedTime(0);
      setDescription('');
      loadAnalytics();
      loadAppData();
    } catch (error) {
      console.error('Failed to stop tracking:', error);
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const getProductivityColor = (score: number) => {
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-danger';
  };

  return (
    <div className="page time-tracking-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Time Tracking</h1>
          <p className="page-subtitle">
            Track your time, analyze productivity patterns, and optimize your work sessions.
          </p>
        </div>
      </div>

      <div className="time-tracking-grid">
        {/* Current Session */}
        <div className="content-card current-session">
          <div className="content-card-header">
            <h2 className="content-card-title">Current Session</h2>
          </div>

          {isTracking ? (
            <div className="active-session">
              <div className="session-timer">
                <div className="timer-display">{formatTime(elapsedTime)}</div>
                <div className="session-info">
                  <h3>{currentTask?.title || 'General Work'}</h3>
                  <p>Started at {new Date(Date.now() - elapsedTime * 1000).toLocaleTimeString()}</p>
                </div>
              </div>

              <div className="session-controls">
                <button className="btn btn-danger" onClick={stopTracking}>
                  <Square size={16} />
                  Stop
                </button>
              </div>
            </div>
          ) : (
            <div className="session-setup">
              <div className="quick-start">
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => startTracking()}
                >
                  <Play size={20} />
                  Start Tracking
                </button>
                <p>Begin a general work session</p>
              </div>

              <div className="task-selection">
                <h4>Or track time for a specific task:</h4>
                <div className="task-list">
                  {appData.tasks.slice(0, 5).map((task: any) => (
                    <div key={task.id} className="task-item" onClick={() => startTracking(task)}>
                      <span className="task-title">{task.title}</span>
                      <button className="btn btn-sm btn-outline">
                        <Play size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="description-input">
                <label>Description (optional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What are you working on?"
                />
              </div>
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div className="content-card quick-stats">
          <div className="content-card-header">
            <h2 className="content-card-title">Quick Stats</h2>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as any)}
              className="period-select"
            >
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
          </div>

          {analytics && (
            <div className="stats-grid">
              <div className="stat-item">
                <div className="stat-icon">
                  <Clock className="text-primary" size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{formatDuration(analytics.totalMinutes)}</div>
                  <div className="stat-label">Total Time</div>
                </div>
              </div>

              <div className="stat-item">
                <div className="stat-icon">
                  <Target className="text-success" size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{analytics.totalSessions}</div>
                  <div className="stat-label">Sessions</div>
                </div>
              </div>

              <div className="stat-item">
                <div className="stat-icon">
                  <Zap className={`text-primary ${getProductivityColor(75)}`} size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">75%</div>
                  <div className="stat-label">Productivity</div>
                </div>
              </div>

              <div className="stat-item">
                <div className="stat-icon">
                  <TrendingUp className="text-info" size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{formatDuration(analytics.averageSessionLength)}</div>
                  <div className="stat-label">Avg Session</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Time Distribution */}
        <div className="content-card time-distribution">
          <div className="content-card-header">
            <h2 className="content-card-title">Time Distribution</h2>
            <BarChart3 size={16} />
          </div>

          <div className="distribution-chart">
            {/* Mock chart - in real app would use Chart.js */}
            <div className="day-bars">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
                <div key={day} className="day-bar">
                  <div
                    className="bar"
                    style={{ height: `${Math.random() * 100}%` }}
                  ></div>
                  <span className="day-label">{day}</span>
                  <span className="time-label">{Math.floor(Math.random() * 8) + 1}h</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="content-card recent-sessions">
          <div className="content-card-header">
            <h2 className="content-card-title">Recent Sessions</h2>
            <button className="btn btn-sm btn-outline">
              View All
            </button>
          </div>

          <div className="sessions-list">
            {/* Mock data - in real app would come from API */}
            {[
              { id: 1, task: 'Project Planning', duration: 45, date: 'Today', time: '10:30 AM' },
              { id: 2, task: 'Code Review', duration: 30, date: 'Today', time: '9:00 AM' },
              { id: 3, task: 'Bug Fixing', duration: 90, date: 'Yesterday', time: '2:00 PM' },
              { id: 4, task: 'Documentation', duration: 60, date: 'Yesterday', time: '11:00 AM' }
            ].map((session) => (
              <div key={session.id} className="session-item">
                <div className="session-info">
                  <div className="session-task">{session.task}</div>
                  <div className="session-meta">
                    <span>{session.date} at {session.time}</span>
                    <span>•</span>
                    <span>{session.duration} min</span>
                  </div>
                </div>
                <div className="session-duration">
                  <Clock size={14} />
                  <span>{formatDuration(session.duration)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Productivity Insights */}
        <div className="content-card productivity-insights">
          <div className="content-card-header">
            <h2 className="content-card-title">Productivity Insights</h2>
            <Target size={16} />
          </div>

          <div className="insights-list">
            <div className="insight-item positive">
              <TrendingUp size={16} />
              <div>
                <strong>Peak Performance:</strong> Your most productive hours are 9-11 AM
              </div>
            </div>

            <div className="insight-item info">
              <Timer size={16} />
              <div>
                <strong>Optimal Session:</strong> 45-minute sessions yield best results
              </div>
            </div>

            <div className="insight-item warning">
              <AlertCircle size={16} />
              <div>
                <strong>Distraction Alert:</strong> Consider shorter sessions to maintain focus
              </div>
            </div>
          </div>
        </div>

        {/* Goals Progress */}
        <div className="content-card goals-progress">
          <div className="content-card-header">
            <h2 className="content-card-title">Time Goals</h2>
          </div>

          <div className="goals-list">
            <div className="goal-item">
              <div className="goal-info">
                <div className="goal-title">Daily Focus Time</div>
                <div className="goal-progress">
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: '75%' }}></div>
                  </div>
                  <span className="progress-text">6h / 8h</span>
                </div>
              </div>
            </div>

            <div className="goal-item">
              <div className="goal-info">
                <div className="goal-title">Weekly Productivity</div>
                <div className="goal-progress">
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: '85%' }}></div>
                  </div>
                  <span className="progress-text">34h / 40h</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
