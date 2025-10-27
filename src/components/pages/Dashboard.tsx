import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  CheckSquare,
  Target,
  TrendingUp,
  BarChart3,
  Plus,
  Search,
  Filter,
  MoreVertical,
  Play,
  Pause,
  Square,
  Settings,
  Bell,
  User,
  Zap,
  Timer
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useSettings } from '../contexts/SettingsContext';
import StatsCard from '../common/StatsCard';
import TaskList from '../common/TaskList';
import RecentActivity from '../common/RecentActivity';
import FocusTimer from '../common/FocusTimer';
import QuickActions from '../common/QuickActions';
import ProductivityChart from '../common/ProductivityChart';
import GoalProgress from '../common/GoalProgress';
import UpcomingEvents from '../common/UpcomingEvents';
import HabitTracker from '../common/HabitTracker';
import './Dashboard.css';

const Dashboard: React.FC = () => {
  const { addNotification } = useNotifications();
  const { settings } = useSettings();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeTimer, setActiveTimer] = useState<'focus' | 'break' | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Mock data - in real app, this would come from services
  const stats = {
    todayTasks: 8,
    completedToday: 5,
    focusTime: 145, // minutes
    currentStreak: 7,
    weeklyGoal: 35,
    weeklyProgress: 28,
    activeGoals: 3,
    upcomingEvents: 4
  };

  const handleQuickAction = (action: string) => {
    switch (action) {
      case 'new-task':
        addNotification({
          type: 'info',
          title: 'Quick Add',
          message: 'Task creation modal would open here'
        });
        break;
      case 'start-focus':
        setActiveTimer('focus');
        addNotification({
          type: 'success',
          title: 'Focus Session Started',
          message: '25-minute focus session has begun'
        });
        break;
      case 'log-habit':
        addNotification({
          type: 'success',
          title: 'Habit Logged',
          message: 'Daily habit has been completed!'
        });
        break;
    }
  };

  const handleTimerComplete = () => {
    setActiveTimer(null);
    addNotification({
      type: 'success',
      title: 'Session Complete!',
      message: 'Great work! Take a short break before continuing.'
    });
  };

  return (
    <div className="dashboard">
      {/* Header Section */}
      <div className="dashboard-header">
        <div className="welcome-section">
          <h1>Good {currentTime.getHours() < 12 ? 'morning' : currentTime.getHours() < 18 ? 'afternoon' : 'evening'}!</h1>
          <p className="current-time">{currentTime.toLocaleTimeString()}</p>
          <p className="motivational-quote">
            "The key to success is not working harder, but working smarter."
          </p>
        </div>

        <div className="header-actions">
          <button className="action-btn primary">
            <Plus size={18} />
            Quick Add
          </button>
          <button className="action-btn secondary">
            <Search size={18} />
            Search
          </button>
          <button className="action-btn secondary">
            <Filter size={18} />
            Filter
          </button>
          <button className="action-btn secondary">
            <Settings size={18} />
            Settings
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <StatsCard
          title="Today's Tasks"
          value={`${stats.completedToday}/${stats.todayTasks}`}
          icon={CheckSquare}
          trend={{ value: 12, isPositive: true }}
          color="primary"
        />
        <StatsCard
          title="Focus Time"
          value={`${Math.floor(stats.focusTime / 60)}h ${stats.focusTime % 60}m`}
          icon={Timer}
          trend={{ value: 8, isPositive: true }}
          color="success"
        />
        <StatsCard
          title="Current Streak"
          value={`${stats.currentStreak} days`}
          icon={Zap}
          trend={{ value: 2, isPositive: true }}
          color="warning"
        />
        <StatsCard
          title="Weekly Goal"
          value={`${stats.weeklyProgress}/${stats.weeklyGoal}h`}
          icon={Target}
          trend={{ value: -5, isPositive: false }}
          color="info"
        />
      </div>

      {/* Main Content Grid */}
      <div className="dashboard-grid">
        {/* Left Column */}
        <div className="dashboard-column">
          {/* Focus Timer */}
          <div className="dashboard-card focus-timer-card">
            <div className="card-header">
              <h3><Timer size={20} /> Focus Timer</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <MoreVertical size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <FocusTimer
                isActive={activeTimer !== null}
                mode={activeTimer || 'focus'}
                onComplete={handleTimerComplete}
                onPause={() => setActiveTimer(null)}
                onResume={() => setActiveTimer('focus')}
              />
            </div>
          </div>

          {/* Today's Tasks */}
          <div className="dashboard-card tasks-card">
            <div className="card-header">
              <h3><CheckSquare size={20} /> Today's Tasks</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <Plus size={16} />
                </button>
                <button className="card-action-btn">
                  <Filter size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <TaskList
                tasks={[]} // Would be populated from service
                showCompleted={false}
                maxItems={5}
                onTaskClick={(task) => console.log('Task clicked:', task)}
                onTaskComplete={(taskId) => console.log('Task completed:', taskId)}
              />
            </div>
          </div>

          {/* Habit Tracker */}
          <div className="dashboard-card habits-card">
            <div className="card-header">
              <h3><Target size={20} /> Daily Habits</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <HabitTracker
                habits={[]} // Would be populated from service
                onHabitComplete={(habitId) => console.log('Habit completed:', habitId)}
              />
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="dashboard-column">
          {/* Productivity Chart */}
          <div className="dashboard-card chart-card">
            <div className="card-header">
              <h3><TrendingUp size={20} /> Productivity Trends</h3>
              <div className="card-actions">
                <select className="period-selector">
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="quarter">This Quarter</option>
                </select>
              </div>
            </div>
            <div className="card-content">
              <ProductivityChart
                data={[]} // Would be populated from analytics service
                period="week"
              />
            </div>
          </div>

          {/* Goal Progress */}
          <div className="dashboard-card goals-card">
            <div className="card-header">
              <h3><Target size={20} /> Active Goals</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <GoalProgress
                goals={[]} // Would be populated from service
                onGoalClick={(goal) => console.log('Goal clicked:', goal)}
              />
            </div>
          </div>

          {/* Upcoming Events */}
          <div className="dashboard-card events-card">
            <div className="card-header">
              <h3><Calendar size={20} /> Upcoming Events</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <UpcomingEvents
                events={[]} // Would be populated from service
                maxItems={4}
                onEventClick={(event) => console.log('Event clicked:', event)}
              />
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="dashboard-bottom">
          {/* Recent Activity */}
          <div className="dashboard-card activity-card">
            <div className="card-header">
              <h3><BarChart3 size={20} /> Recent Activity</h3>
              <div className="card-actions">
                <button className="card-action-btn">
                  <MoreVertical size={16} />
                </button>
              </div>
            </div>
            <div className="card-content">
              <RecentActivity
                activities={[]} // Would be populated from service
                maxItems={10}
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div className="dashboard-card quick-actions-card">
            <div className="card-header">
              <h3>Quick Actions</h3>
            </div>
            <div className="card-content">
              <QuickActions
                actions={[
                  { id: 'new-task', label: 'New Task', icon: 'Plus', color: 'primary' },
                  { id: 'start-focus', label: 'Start Focus', icon: 'Play', color: 'success' },
                  { id: 'log-habit', label: 'Log Habit', icon: 'CheckSquare', color: 'warning' },
                  { id: 'schedule-event', label: 'Schedule Event', icon: 'Calendar', color: 'info' },
                  { id: 'create-note', label: 'Quick Note', icon: 'FileText', color: 'secondary' },
                  { id: 'view-analytics', label: 'View Analytics', icon: 'BarChart3', color: 'secondary' }
                ]}
                onActionClick={handleQuickAction}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
