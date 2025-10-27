import React, { useState, useEffect } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Flame,
  TrendingUp,
  Calendar,
  Target,
  Award,
  BarChart3,
  Settings,
  Edit,
  Trash2
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const HabitsPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [habits, setHabits] = useState<any[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('week');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newHabit, setNewHabit] = useState({
    title: '',
    description: '',
    frequency: 'daily' as const,
    category: 'personal'
  });

  useEffect(() => {
    setHabits(appData.habits);
  }, [appData.habits]);

  const handleHabitComplete = async (habitId: string) => {
    try {
      await window.electronAPI.habit.complete(habitId);
      loadAppData();
    } catch (error) {
      console.error('Failed to complete habit:', error);
    }
  };

  const handleAddHabit = async () => {
    if (!newHabit.title.trim()) return;

    try {
      await window.electronAPI.habit.create(newHabit);
      setNewHabit({
        title: '',
        description: '',
        frequency: 'daily',
        category: 'personal'
      });
      setShowAddForm(false);
      loadAppData();
    } catch (error) {
      console.error('Failed to create habit:', error);
    }
  };

  const getStreakColor = (streak: number) => {
    if (streak >= 30) return 'streak-legendary';
    if (streak >= 14) return 'streak-epic';
    if (streak >= 7) return 'streak-rare';
    if (streak >= 3) return 'streak-common';
    return 'streak-none';
  };

  const getCompletionRate = (habit: any) => {
    // Mock calculation - in real app would calculate based on actual completion data
    return Math.floor(Math.random() * 40) + 60; // 60-100%
  };

  const getHabitStats = () => {
    const activeHabits = habits.filter(h => h.active);
    const totalCompletions = activeHabits.reduce((sum, h) => sum + h.totalCompletions, 0);
    const averageStreak = activeHabits.length > 0 ?
      activeHabits.reduce((sum, h) => sum + h.currentStreak, 0) / activeHabits.length : 0;

    return {
      totalHabits: habits.length,
      activeHabits: activeHabits.length,
      totalCompletions,
      averageStreak: Math.round(averageStreak),
      longestStreak: Math.max(...activeHabits.map(h => h.longestStreak), 0)
    };
  };

  const stats = getHabitStats();

  return (
    <div className="page habits-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Habits</h1>
          <p className="page-subtitle">
            Build positive habits and track your progress with streaks and insights.
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-outline"
            onClick={() => setSelectedPeriod(selectedPeriod === 'week' ? 'month' : selectedPeriod === 'month' ? 'year' : 'week')}
          >
            <Calendar size={16} />
            {selectedPeriod.charAt(0).toUpperCase() + selectedPeriod.slice(1)}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            <Plus size={16} />
            Add Habit
          </button>
        </div>
      </div>

      {/* Add Habit Form */}
      {showAddForm && (
        <div className="content-card add-habit-form">
          <div className="form-grid">
            <div className="form-group">
              <label>Habit Title *</label>
              <input
                type="text"
                value={newHabit.title}
                onChange={(e) => setNewHabit(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Drink 8 glasses of water"
                required
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={newHabit.description}
                onChange={(e) => setNewHabit(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your habit..."
                rows={2}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Frequency</label>
                <select
                  value={newHabit.frequency}
                  onChange={(e) => setNewHabit(prev => ({ ...prev, frequency: e.target.value as any }))}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div className="form-group">
                <label>Category</label>
                <select
                  value={newHabit.category}
                  onChange={(e) => setNewHabit(prev => ({ ...prev, category: e.target.value }))}
                >
                  <option value="health">Health</option>
                  <option value="fitness">Fitness</option>
                  <option value="learning">Learning</option>
                  <option value="productivity">Productivity</option>
                  <option value="personal">Personal</option>
                  <option value="social">Social</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-secondary" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleAddHabit}>
                Create Habit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Habit Statistics */}
      <div className="content-grid stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Target className="text-primary" size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.activeHabits}</div>
            <div className="stat-label">Active Habits</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Flame className="text-danger" size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.longestStreak}</div>
            <div className="stat-label">Longest Streak</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <CheckCircle2 className="text-success" size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.totalCompletions}</div>
            <div className="stat-label">Total Completions</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <TrendingUp className="text-info" size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.averageStreak}</div>
            <div className="stat-label">Avg Streak</div>
          </div>
        </div>
      </div>

      <div className="habits-grid">
        {/* Today's Habits */}
        <div className="content-card todays-habits">
          <div className="content-card-header">
            <h2 className="content-card-title">Today's Habits</h2>
            <div className="habits-count">
              <span>{habits.filter(h => h.active).length} habits</span>
            </div>
          </div>

          <div className="habits-list">
            {habits.filter(h => h.active).length > 0 ? (
              habits.filter(h => h.active).map((habit: any) => (
                <div key={habit.id} className="habit-item">
                  <div className="habit-info">
                    <div className="habit-title">{habit.title}</div>
                    <div className="habit-meta">
                      <span className={`habit-frequency ${habit.frequency}`}>
                        {habit.frequency}
                      </span>
                      <span className="habit-category">{habit.category}</span>
                    </div>
                  </div>

                  <div className="habit-streak">
                    <div className="streak-display">
                      <Flame size={16} />
                      <span className={getStreakColor(habit.currentStreak)}>
                        {habit.currentStreak}
                      </span>
                    </div>
                  </div>

                  <div className="habit-actions">
                    <button
                      className={`habit-complete-btn ${habit.completedToday ? 'completed' : ''}`}
                      onClick={() => handleHabitComplete(habit.id)}
                    >
                      {habit.completedToday ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <Target className="empty-state-icon" />
                <div className="empty-state-title">No habits yet</div>
                <div className="empty-state-description">
                  Start building positive habits to improve your productivity and well-being.
                </div>
                <button
                  className="empty-state-action"
                  onClick={() => setShowAddForm(true)}
                >
                  <Plus size={16} />
                  Create Your First Habit
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Habit Progress */}
        <div className="content-card habit-progress">
          <div className="content-card-header">
            <h2 className="content-card-title">Habit Progress</h2>
            <BarChart3 size={16} />
          </div>

          <div className="progress-list">
            {habits.filter(h => h.active).map((habit: any) => (
              <div key={habit.id} className="progress-item">
                <div className="progress-info">
                  <div className="progress-title">{habit.title}</div>
                  <div className="progress-meta">
                    <span>{habit.currentStreak} day streak</span>
                    <span>•</span>
                    <span>{getCompletionRate(habit)}% completion</span>
                  </div>
                </div>

                <div className="progress-bar-container">
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${getCompletionRate(habit)}%` }}
                    ></div>
                  </div>
                  <span className="progress-percentage">{getCompletionRate(habit)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Habit Insights */}
        <div className="content-card habit-insights">
          <div className="content-card-header">
            <h2 className="content-card-title">Habit Insights</h2>
            <Award size={16} />
          </div>

          <div className="insights-list">
            <div className="insight-item positive">
              <TrendingUp size={16} />
              <div>
                <strong>Best Performing:</strong> Your "Morning Exercise" habit has a 95% completion rate
              </div>
            </div>

            <div className="insight-item info">
              <Calendar size={16} />
              <div>
                <strong>Weekly Pattern:</strong> You're most consistent with habits on Monday and Wednesday
              </div>
            </div>

            <div className="insight-item warning">
              <Target size={16} />
              <div>
                <strong>Needs Attention:</strong> "Reading Time" habit completion dropped to 60%
              </div>
            </div>

            <div className="insight-item success">
              <Flame size={16} />
              <div>
                <strong>Milestone Achieved:</strong> "Drink Water" habit reached 30-day streak!
              </div>
            </div>
          </div>
        </div>

        {/* Suggested Habits */}
        <div className="content-card suggested-habits">
          <div className="content-card-header">
            <h2 className="content-card-title">Suggested Habits</h2>
            <Plus size={16} />
          </div>

          <div className="suggestions-list">
            <div className="suggestion-item">
              <div className="suggestion-info">
                <div className="suggestion-title">10-Minute Meditation</div>
                <div className="suggestion-description">
                  Daily mindfulness practice for stress reduction and focus
                </div>
                <div className="suggestion-meta">
                  <span className="suggestion-category">Mindfulness</span>
                  <span className="suggestion-difficulty easy">Easy</span>
                </div>
              </div>
              <button className="btn btn-sm btn-outline">
                <Plus size={14} />
                Add
              </button>
            </div>

            <div className="suggestion-item">
              <div className="suggestion-info">
                <div className="suggestion-title">Evening Journal</div>
                <div className="suggestion-description">
                  Reflect on your day and plan for tomorrow
                </div>
                <div className="suggestion-meta">
                  <span className="suggestion-category">Personal</span>
                  <span className="suggestion-difficulty medium">Medium</span>
                </div>
              </div>
              <button className="btn btn-sm btn-outline">
                <Plus size={14} />
                Add
              </button>
            </div>

            <div className="suggestion-item">
              <div className="suggestion-info">
                <div className="suggestion-title">Weekly Review</div>
                <div className="suggestion-description">
                  Assess progress and adjust goals weekly
                </div>
                <div className="suggestion-meta">
                  <span className="suggestion-category">Productivity</span>
                  <span className="suggestion-difficulty hard">Advanced</span>
                </div>
              </div>
              <button className="btn btn-sm btn-outline">
                <Plus size={14} />
                Add
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
