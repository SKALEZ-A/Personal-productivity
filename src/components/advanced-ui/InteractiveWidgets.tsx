import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Task, Project, Habit, Goal, AnalyticsData } from '../../types';

export interface WidgetConfig {
  id: string;
  type: string;
  title: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  settings: Record<string, any>;
  refreshInterval?: number;
  permissions?: string[];
  dataSource?: string;
}

export interface InteractiveWidgetProps {
  config: WidgetConfig;
  data?: any;
  onUpdate?: (config: WidgetConfig) => void;
  onDataChange?: (data: any) => void;
  isEditing?: boolean;
  theme?: 'light' | 'dark' | 'auto';
}

// Task Progress Widget
export const TaskProgressWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data,
  onUpdate,
  isEditing = false
}) => {
  const [tasks, setTasks] = useState<Task[]>(data?.tasks || []);
  const [filter, setFilter] = useState(config.settings?.filter || 'all');

  useEffect(() => {
    if (data?.tasks) {
      setTasks(data.tasks);
    }
  }, [data]);

  const filteredTasks = tasks.filter(task => {
    switch (filter) {
      case 'completed': return task.completed;
      case 'pending': return !task.completed;
      case 'overdue': return new Date(task.dueDate) < new Date() && !task.completed;
      default: return true;
    }
  });

  const completionRate = tasks.length > 0 ? (tasks.filter(t => t.completed).length / tasks.length) * 100 : 0;

  return (
    <div className="task-progress-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          disabled={!isEditing}
        >
          <option value="all">All Tasks</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      <div className="widget-content">
        <div className="progress-summary">
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${completionRate}%` }}
            />
          </div>
          <span className="progress-text">
            {Math.round(completionRate)}% Complete ({tasks.filter(t => t.completed).length}/{tasks.length})
          </span>
        </div>

        <div className="task-list">
          {filteredTasks.slice(0, 5).map(task => (
            <div key={task.id} className={`task-item ${task.completed ? 'completed' : ''}`}>
              <input
                type="checkbox"
                checked={task.completed}
                onChange={() => {
                  // Handle task completion toggle
                  const updatedTask = { ...task, completed: !task.completed };
                  // Update task in parent component
                }}
              />
              <span className="task-title">{task.title}</span>
              {task.priority && <span className={`priority ${task.priority}`}>{task.priority}</span>}
            </div>
          ))}
          {filteredTasks.length > 5 && (
            <div className="show-more">+{filteredTasks.length - 5} more tasks</div>
          )}
        </div>
      </div>
    </div>
  );
};

// Habit Tracker Widget
export const HabitTrackerWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data,
  onUpdate
}) => {
  const [habits, setHabits] = useState<Habit[]>(data?.habits || []);
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    if (data?.habits) {
      setHabits(data.habits);
    }
  }, [data]);

  const getHabitStatus = (habit: Habit, date: Date) => {
    // Check if habit was completed on this date
    const completions = habit.completions || [];
    return completions.some(completion =>
      new Date(completion.date).toDateString() === date.toDateString()
    );
  };

  const toggleHabit = (habitId: string, date: Date) => {
    // Toggle habit completion for the date
    setHabits(prevHabits =>
      prevHabits.map(habit => {
        if (habit.id === habitId) {
          const completions = habit.completions || [];
          const dateStr = date.toISOString().split('T')[0];
          const existingCompletion = completions.find(c => c.date === dateStr);

          if (existingCompletion) {
            // Remove completion
            return {
              ...habit,
              completions: completions.filter(c => c.date !== dateStr)
            };
          } else {
            // Add completion
            return {
              ...habit,
              completions: [...completions, { date: dateStr, timestamp: new Date() }]
            };
          }
        }
        return habit;
      })
    );
  };

  const getCurrentWeek = () => {
    const week = [];
    const startOfWeek = new Date(selectedDate);
    startOfWeek.setDate(selectedDate.getDate() - selectedDate.getDay());

    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      week.push(day);
    }

    return week;
  };

  return (
    <div className="habit-tracker-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
        <div className="date-navigation">
          <button onClick={() => setSelectedDate(new Date(selectedDate.getTime() - 7 * 24 * 60 * 60 * 1000))}>
            ‹
          </button>
          <span>{selectedDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
          <button onClick={() => setSelectedDate(new Date(selectedDate.getTime() + 7 * 24 * 60 * 60 * 1000))}>
            ›
          </button>
        </div>
      </div>

      <div className="widget-content">
        <div className="habit-grid">
          <div className="habit-header">
            <div className="habit-name">Habit</div>
            {getCurrentWeek().map((day, index) => (
              <div key={index} className="day-header">
                {day.toLocaleDateString('en-US', { weekday: 'short' })}
                <br />
                <span className="day-number">{day.getDate()}</span>
              </div>
            ))}
          </div>

          {habits.map(habit => (
            <div key={habit.id} className="habit-row">
              <div className="habit-name">{habit.name}</div>
              {getCurrentWeek().map((day, index) => (
                <div
                  key={index}
                  className={`habit-cell ${getHabitStatus(habit, day) ? 'completed' : 'pending'}`}
                  onClick={() => toggleHabit(habit.id, day)}
                >
                  {getHabitStatus(habit, day) ? '✓' : '○'}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Goal Progress Widget
export const GoalProgressWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data,
  onUpdate
}) => {
  const [goals, setGoals] = useState<Goal[]>(data?.goals || []);

  useEffect(() => {
    if (data?.goals) {
      setGoals(data.goals);
    }
  }, [data]);

  const getProgressPercentage = (goal: Goal) => {
    if (goal.targetValue === 0) return 0;
    return Math.min((goal.currentValue / goal.targetValue) * 100, 100);
  };

  const getTimeRemaining = (goal: Goal) => {
    const now = new Date();
    const deadline = new Date(goal.deadline);
    const diffTime = deadline.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'Overdue';
    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return '1 day left';
    return `${diffDays} days left`;
  };

  return (
    <div className="goal-progress-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
      </div>

      <div className="widget-content">
        {goals.map(goal => {
          const progress = getProgressPercentage(goal);
          const timeRemaining = getTimeRemaining(goal);

          return (
            <div key={goal.id} className="goal-item">
              <div className="goal-info">
                <h4>{goal.title}</h4>
                <span className="goal-category">{goal.category}</span>
              </div>

              <div className="goal-progress">
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="progress-text">
                  <span>{Math.round(progress)}%</span>
                  <span className="progress-values">
                    {goal.currentValue} / {goal.targetValue}
                  </span>
                </div>
              </div>

              <div className="goal-meta">
                <span className={`time-remaining ${timeRemaining.includes('Overdue') ? 'overdue' : ''}`}>
                  {timeRemaining}
                </span>
                {goal.priority && <span className={`priority ${goal.priority}`}>{goal.priority}</span>}
              </div>
            </div>
          );
        })}

        {goals.length === 0 && (
          <div className="no-goals">No active goals</div>
        )}
      </div>
    </div>
  );
};

// Time Tracker Widget
export const TimeTrackerWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data,
  onUpdate
}) => {
  const [isTracking, setIsTracking] = useState(false);
  const [currentSession, setCurrentSession] = useState<any>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (data?.currentSession) {
      setCurrentSession(data.currentSession);
      setIsTracking(true);
    }
  }, [data]);

  useEffect(() => {
    if (isTracking && currentSession) {
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        const startTime = new Date(currentSession.startTime).getTime();
        setElapsedTime(now - startTime);
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isTracking, currentSession]);

  const formatTime = (milliseconds: number) => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    return `${hours.toString().padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  };

  const startTracking = (taskId?: string, description?: string) => {
    const session = {
      id: Date.now().toString(),
      taskId,
      description: description || 'Time tracking session',
      startTime: new Date(),
      isActive: true
    };

    setCurrentSession(session);
    setIsTracking(true);
  };

  const stopTracking = () => {
    if (currentSession) {
      const endTime = new Date();
      const duration = endTime.getTime() - new Date(currentSession.startTime).getTime();

      // Save the session
      const completedSession = {
        ...currentSession,
        endTime,
        duration
      };

      // Reset state
      setCurrentSession(null);
      setIsTracking(false);
      setElapsedTime(0);
    }
  };

  return (
    <div className="time-tracker-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
      </div>

      <div className="widget-content">
        <div className="timer-display">
          <div className="time">{formatTime(elapsedTime)}</div>
          {currentSession && (
            <div className="session-info">
              <span className="description">{currentSession.description}</span>
            </div>
          )}
        </div>

        <div className="timer-controls">
          {!isTracking ? (
            <button
              className="start-btn"
              onClick={() => startTracking()}
            >
              Start Tracking
            </button>
          ) : (
            <button
              className="stop-btn"
              onClick={stopTracking}
            >
              Stop Tracking
            </button>
          )}
        </div>

        {currentSession && (
          <div className="quick-actions">
            <input
              type="text"
              placeholder="What are you working on?"
              value={currentSession.description}
              onChange={(e) => setCurrentSession(prev => ({ ...prev, description: e.target.value }))}
            />
          </div>
        )}
      </div>
    </div>
  );
};

// Calendar Widget
export const CalendarWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data,
  onUpdate
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [events, setEvents] = useState(data?.events || []);

  useEffect(() => {
    if (data?.events) {
      setEvents(data.events);
    }
  }, [data]);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  };

  const getEventsForDate = (date: Date) => {
    return events.filter(event => {
      const eventDate = new Date(event.date);
      return eventDate.toDateString() === date.toDateString();
    });
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prevDate => {
      const newDate = new Date(prevDate);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const days = getDaysInMonth(currentDate);
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="calendar-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
        <div className="calendar-navigation">
          <button onClick={() => navigateMonth('prev')}>‹</button>
          <span>
            {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={() => navigateMonth('next')}>›</button>
        </div>
      </div>

      <div className="widget-content">
        <div className="calendar-grid">
          <div className="weekdays">
            {weekDays.map(day => (
              <div key={day} className="weekday">{day}</div>
            ))}
          </div>

          <div className="days">
            {days.map((day, index) => (
              <div
                key={index}
                className={`day ${day ? 'active' : 'inactive'} ${
                  selectedDate && day && selectedDate.toDateString() === day.toDateString() ? 'selected' : ''
                }`}
                onClick={() => day && setSelectedDate(day)}
              >
                {day && (
                  <>
                    <span className="day-number">{day.getDate()}</span>
                    <div className="day-events">
                      {getEventsForDate(day).slice(0, 2).map((event, eventIndex) => (
                        <div key={eventIndex} className="event-dot" style={{ backgroundColor: event.color }} />
                      ))}
                      {getEventsForDate(day).length > 2 && (
                        <span className="more-events">+{getEventsForDate(day).length - 2}</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {selectedDate && (
          <div className="selected-date-events">
            <h4>Events for {selectedDate.toLocaleDateString()}</h4>
            <div className="events-list">
              {getEventsForDate(selectedDate).map((event, index) => (
                <div key={index} className="event-item">
                  <div className="event-color" style={{ backgroundColor: event.color }} />
                  <div className="event-details">
                    <span className="event-title">{event.title}</span>
                    <span className="event-time">{event.time}</span>
                  </div>
                </div>
              ))}
              {getEventsForDate(selectedDate).length === 0 && (
                <div className="no-events">No events scheduled</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Quick Actions Widget
export const QuickActionsWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  onDataChange
}) => {
  const actions = config.settings?.actions || [
    { id: 'new-task', label: 'New Task', icon: '📝', action: 'create-task' },
    { id: 'start-timer', label: 'Start Timer', icon: '⏱️', action: 'start-timer' },
    { id: 'log-habit', label: 'Log Habit', icon: '✅', action: 'log-habit' },
    { id: 'add-note', label: 'Add Note', icon: '📓', action: 'add-note' },
    { id: 'schedule-meeting', label: 'Schedule Meeting', icon: '📅', action: 'schedule-meeting' },
    { id: 'create-goal', label: 'Create Goal', icon: '🎯', action: 'create-goal' }
  ];

  const handleAction = (actionId: string) => {
    onDataChange?.({ type: 'quick-action', actionId });
  };

  return (
    <div className="quick-actions-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
      </div>

      <div className="widget-content">
        <div className="actions-grid">
          {actions.map(action => (
            <button
              key={action.id}
              className="action-btn"
              onClick={() => handleAction(action.id)}
            >
              <span className="action-icon">{action.icon}</span>
              <span className="action-label">{action.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// Weather Widget
export const WeatherWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data
}) => {
  const [weather, setWeather] = useState(data?.weather || null);

  useEffect(() => {
    if (data?.weather) {
      setWeather(data.weather);
    }
  }, [data]);

  if (!weather) {
    return (
      <div className="weather-widget widget">
        <div className="widget-header">
          <h3>{config.title}</h3>
        </div>
        <div className="widget-content">
          <div className="loading">Loading weather...</div>
        </div>
      </div>
    );
  }

  const getWeatherIcon = (condition: string) => {
    const icons: Record<string, string> = {
      'clear': '☀️',
      'cloudy': '☁️',
      'rainy': '🌧️',
      'snowy': '❄️',
      'stormy': '⛈️',
      'windy': '💨'
    };
    return icons[condition.toLowerCase()] || '🌤️';
  };

  return (
    <div className="weather-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
      </div>

      <div className="widget-content">
        <div className="weather-main">
          <div className="weather-icon">{getWeatherIcon(weather.condition)}</div>
          <div className="weather-temp">
            <span className="temp">{Math.round(weather.temperature)}°</span>
            <span className="unit">C</span>
          </div>
        </div>

        <div className="weather-details">
          <div className="weather-condition">{weather.condition}</div>
          <div className="weather-location">{weather.location}</div>
          <div className="weather-meta">
            <span>Feels like {Math.round(weather.feelsLike)}°</span>
            <span>Humidity {weather.humidity}%</span>
          </div>
        </div>

        <div className="weather-forecast">
          {weather.forecast?.slice(0, 3).map((day: any, index: number) => (
            <div key={index} className="forecast-day">
              <span className="day-name">{day.day}</span>
              <span className="day-icon">{getWeatherIcon(day.condition)}</span>
              <span className="day-temp">{Math.round(day.temperature)}°</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// News Feed Widget
export const NewsFeedWidget: React.FC<InteractiveWidgetProps> = ({
  config,
  data
}) => {
  const [news, setNews] = useState(data?.news || []);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (data?.news) {
      setNews(data.news);
    }
  }, [data]);

  useEffect(() => {
    if (news.length > 1) {
      const interval = setInterval(() => {
        setCurrentIndex(prev => (prev + 1) % news.length);
      }, 10000); // Rotate every 10 seconds

      return () => clearInterval(interval);
    }
  }, [news.length]);

  if (news.length === 0) {
    return (
      <div className="news-widget widget">
        <div className="widget-header">
          <h3>{config.title}</h3>
        </div>
        <div className="widget-content">
          <div className="no-news">No news available</div>
        </div>
      </div>
    );
  }

  const currentNews = news[currentIndex];

  return (
    <div className="news-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
        {news.length > 1 && (
          <div className="news-indicators">
            {news.map((_, index) => (
              <span
                key={index}
                className={`indicator ${index === currentIndex ? 'active' : ''}`}
                onClick={() => setCurrentIndex(index)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="widget-content">
        <div className="news-item">
          <h4 className="news-title">{currentNews.title}</h4>
          <p className="news-summary">{currentNews.summary}</p>
          <div className="news-meta">
            <span className="news-source">{currentNews.source}</span>
            <span className="news-time">{currentNews.timeAgo}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Pomodoro Timer Widget
export const PomodoroWidget: React.FC<InteractiveWidgetProps> = ({
  config
}) => {
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 minutes in seconds
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, timeLeft]);

  const handleTimerComplete = () => {
    setIsRunning(false);

    if (!isBreak) {
      setCompletedPomodoros(prev => prev + 1);
      // Start break
      setIsBreak(true);
      setTimeLeft(5 * 60); // 5 minute break
    } else {
      // Break complete, start work session
      setIsBreak(false);
      setTimeLeft(25 * 60);
    }

    // Play notification sound (would need audio API)
    // showNotification();
  };

  const startTimer = () => {
    setIsRunning(true);
  };

  const pauseTimer = () => {
    setIsRunning(false);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(isBreak ? 5 * 60 : 25 * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((isBreak ? 5 * 60 : 25 * 60) - timeLeft) / (isBreak ? 5 * 60 : 25 * 60);

  return (
    <div className="pomodoro-widget widget">
      <div className="widget-header">
        <h3>{config.title}</h3>
      </div>

      <div className="widget-content">
        <div className="pomodoro-display">
          <div className="timer-circle">
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r="50"
                stroke="#e6e6e6"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                stroke={isBreak ? '#4CAF50' : '#FF9800'}
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 50}`}
                strokeDashoffset={`${2 * Math.PI * 50 * (1 - progress)}`}
                transform="rotate(-90 60 60)"
              />
            </svg>
            <div className="timer-text">
              <div className="time">{formatTime(timeLeft)}</div>
              <div className="session-type">{isBreak ? 'Break' : 'Focus'}</div>
            </div>
          </div>
        </div>

        <div className="pomodoro-controls">
          {!isRunning ? (
            <button className="start-btn" onClick={startTimer}>
              Start
            </button>
          ) : (
            <button className="pause-btn" onClick={pauseTimer}>
              Pause
            </button>
          )}
          <button className="reset-btn" onClick={resetTimer}>
            Reset
          </button>
        </div>

        <div className="pomodoro-stats">
          <span>Completed: {completedPomodoros}</span>
        </div>
      </div>
    </div>
  );
};
