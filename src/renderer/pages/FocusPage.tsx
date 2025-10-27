import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Square,
  Settings,
  Target,
  Clock,
  TrendingUp,
  BarChart3,
  Timer,
  Coffee,
  Zap,
  Brain,
  Focus
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const FocusPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [activeSession, setActiveSession] = useState<any>(null);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [currentMode, setCurrentMode] = useState<'pomodoro' | 'deep_work' | 'flow' | 'quick_focus'>('pomodoro');
  const [pomodoroSettings, setPomodoroSettings] = useState({
    workDuration: 25,
    shortBreak: 5,
    longBreak: 15,
    sessionsUntilLongBreak: 4
  });
  const [sessionCount, setSessionCount] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  const focusModes = [
    {
      id: 'pomodoro',
      name: 'Pomodoro',
      description: '25 min work + 5 min break',
      icon: Timer,
      duration: pomodoroSettings.workDuration,
      color: 'bg-red-500'
    },
    {
      id: 'deep_work',
      name: 'Deep Work',
      description: '90 minutes of focused work',
      icon: Brain,
      duration: 90,
      color: 'bg-blue-500'
    },
    {
      id: 'flow',
      name: 'Flow State',
      description: '2 hours for creative work',
      icon: Zap,
      duration: 120,
      color: 'bg-purple-500'
    },
    {
      id: 'quick_focus',
      name: 'Quick Focus',
      description: '15 minutes of intense focus',
      icon: Target,
      duration: 15,
      color: 'bg-green-500'
    }
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleSessionComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, timeRemaining]);

  const startSession = async (mode: string) => {
    const modeConfig = focusModes.find(m => m.id === mode);
    if (!modeConfig) return;

    try {
      const session = await window.electronAPI.focus.start(mode, modeConfig.duration);
      setActiveSession(session);
      setTimeRemaining(modeConfig.duration * 60);
      setIsRunning(true);
      setCurrentMode(mode as any);
    } catch (error) {
      console.error('Failed to start focus session:', error);
    }
  };

  const pauseSession = () => {
    setIsRunning(false);
  };

  const resumeSession = () => {
    setIsRunning(true);
  };

  const stopSession = async () => {
    try {
      await window.electronAPI.focus.stop();
      setActiveSession(null);
      setTimeRemaining(0);
      setIsRunning(false);
    } catch (error) {
      console.error('Failed to stop focus session:', error);
    }
  };

  const handleSessionComplete = async () => {
    setIsRunning(false);

    // Handle Pomodoro completion
    if (currentMode === 'pomodoro') {
      setSessionCount(prev => prev + 1);

      const isLongBreak = sessionCount % pomodoroSettings.sessionsUntilLongBreak === 0;
      const breakDuration = isLongBreak ? pomodoroSettings.longBreak : pomodoroSettings.shortBreak;

      // Show break notification
      new Notification('Focus Session Complete!', {
        body: `Time for a ${breakDuration} minute ${isLongBreak ? 'long ' : ''}break!`
      });

      // Auto-start break timer
      setTimeout(() => {
        setTimeRemaining(breakDuration * 60);
        setIsRunning(true);
      }, 1000);
    }

    await stopSession();
    loadAppData();
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    const modeConfig = focusModes.find(m => m.id === currentMode);
    if (!modeConfig) return 0;
    const totalSeconds = modeConfig.duration * 60;
    return ((totalSeconds - timeRemaining) / totalSeconds) * 100;
  };

  const updatePomodoroSettings = async (settings: typeof pomodoroSettings) => {
    setPomodoroSettings(settings);
    try {
      await window.electronAPI.focus.updateSettings(settings);
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  };

  return (
    <div className="page focus-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Focus Modes</h1>
          <p className="page-subtitle">
            Choose your focus mode and eliminate distractions to maximize productivity.
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-outline"
            onClick={() => setShowSettings(!showSettings)}
          >
            <Settings size={16} />
            Settings
          </button>
        </div>
      </div>

      <div className="focus-grid">
        {/* Active Session */}
        {activeSession && (
          <div className="content-card active-session-card">
            <div className="session-display">
              <div className="timer-circle">
                <svg className="progress-ring" width="200" height="200">
                  <circle
                    className="progress-ring-circle-bg"
                    stroke="#e6e6e6"
                    strokeWidth="8"
                    fill="transparent"
                    r="90"
                    cx="100"
                    cy="100"
                  />
                  <circle
                    className="progress-ring-circle"
                    stroke="#007bff"
                    strokeWidth="8"
                    fill="transparent"
                    r="90"
                    cx="100"
                    cy="100"
                    strokeDasharray={`${2 * Math.PI * 90}`}
                    strokeDashoffset={`${2 * Math.PI * 90 * (1 - getProgressPercentage() / 100)}`}
                    transform="rotate(-90 100 100)"
                  />
                </svg>
                <div className="timer-text">
                  <div className="time-remaining">{formatTime(timeRemaining)}</div>
                  <div className="session-mode">{focusModes.find(m => m.id === currentMode)?.name}</div>
                </div>
              </div>

              <div className="session-controls">
                {isRunning ? (
                  <button className="btn btn-warning btn-lg" onClick={pauseSession}>
                    <Pause size={24} />
                    Pause
                  </button>
                ) : (
                  <button className="btn btn-success btn-lg" onClick={resumeSession}>
                    <Play size={24} />
                    Resume
                  </button>
                )}
                <button className="btn btn-danger btn-lg" onClick={stopSession}>
                  <Square size={24} />
                  Stop
                </button>
              </div>

              <div className="session-stats">
                <div className="stat">
                  <span className="stat-label">Session</span>
                  <span className="stat-value">{sessionCount + 1}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Completed</span>
                  <span className="stat-value">{sessionCount}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Progress</span>
                  <span className="stat-value">{Math.round(getProgressPercentage())}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Focus Mode Selection */}
        {!activeSession && (
          <div className="content-card focus-modes">
            <div className="content-card-header">
              <h2 className="content-card-title">Choose Focus Mode</h2>
            </div>

            <div className="modes-grid">
              {focusModes.map((mode) => {
                const Icon = mode.icon;
                return (
                  <div
                    key={mode.id}
                    className="mode-card"
                    onClick={() => startSession(mode.id)}
                  >
                    <div className="mode-icon">
                      <Icon size={32} />
                    </div>
                    <div className="mode-info">
                      <h3 className="mode-name">{mode.name}</h3>
                      <p className="mode-description">{mode.description}</p>
                      <div className="mode-duration">
                        <Clock size={14} />
                        <span>{mode.duration} minutes</span>
                      </div>
                    </div>
                    <button className="mode-start-btn">
                      <Play size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pomodoro Settings */}
        {showSettings && (
          <div className="content-card pomodoro-settings">
            <div className="content-card-header">
              <h2 className="content-card-title">Pomodoro Settings</h2>
            </div>

            <div className="settings-form">
              <div className="form-group">
                <label>Work Duration (minutes)</label>
                <input
                  type="number"
                  value={pomodoroSettings.workDuration}
                  onChange={(e) => setPomodoroSettings(prev => ({
                    ...prev,
                    workDuration: parseInt(e.target.value) || 25
                  }))}
                  min="1"
                  max="120"
                />
              </div>

              <div className="form-group">
                <label>Short Break (minutes)</label>
                <input
                  type="number"
                  value={pomodoroSettings.shortBreak}
                  onChange={(e) => setPomodoroSettings(prev => ({
                    ...prev,
                    shortBreak: parseInt(e.target.value) || 5
                  }))}
                  min="1"
                  max="30"
                />
              </div>

              <div className="form-group">
                <label>Long Break (minutes)</label>
                <input
                  type="number"
                  value={pomodoroSettings.longBreak}
                  onChange={(e) => setPomodoroSettings(prev => ({
                    ...prev,
                    longBreak: parseInt(e.target.value) || 15
                  }))}
                  min="1"
                  max="60"
                />
              </div>

              <div className="form-group">
                <label>Sessions Until Long Break</label>
                <input
                  type="number"
                  value={pomodoroSettings.sessionsUntilLongBreak}
                  onChange={(e) => setPomodoroSettings(prev => ({
                    ...prev,
                    sessionsUntilLongBreak: parseInt(e.target.value) || 4
                  }))}
                  min="1"
                  max="10"
                />
              </div>

              <button
                className="btn btn-primary"
                onClick={() => {
                  updatePomodoroSettings(pomodoroSettings);
                  setShowSettings(false);
                }}
              >
                Save Settings
              </button>
            </div>
          </div>
        )}

        {/* Focus Statistics */}
        <div className="content-card focus-stats">
          <div className="content-card-header">
            <h2 className="content-card-title">Focus Statistics</h2>
            <BarChart3 size={16} />
          </div>

          <div className="stats-overview">
            <div className="stat-card">
              <div className="stat-icon">
                <Target className="text-success" size={24} />
              </div>
              <div className="stat-content">
                <div className="stat-value">24</div>
                <div className="stat-label">Sessions This Week</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <Clock className="text-primary" size={24} />
              </div>
              <div className="stat-content">
                <div className="stat-value">18.5h</div>
                <div className="stat-label">Total Focus Time</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <TrendingUp className="text-info" size={24} />
              </div>
              <div className="stat-content">
                <div className="stat-value">85%</div>
                <div className="stat-label">Completion Rate</div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="content-card recent-focus-sessions">
          <div className="content-card-header">
            <h2 className="content-card-title">Recent Sessions</h2>
          </div>

          <div className="sessions-list">
            {[
              { id: 1, mode: 'Pomodoro', duration: 25, completed: true, date: 'Today', distractions: 0 },
              { id: 2, mode: 'Deep Work', duration: 90, completed: true, date: 'Yesterday', distractions: 2 },
              { id: 3, mode: 'Flow State', duration: 120, completed: false, date: '2 days ago', distractions: 5 },
              { id: 4, mode: 'Quick Focus', duration: 15, completed: true, date: '3 days ago', distractions: 0 }
            ].map((session) => (
              <div key={session.id} className="session-item">
                <div className="session-icon">
                  {session.mode === 'Pomodoro' && <Timer size={20} />}
                  {session.mode === 'Deep Work' && <Brain size={20} />}
                  {session.mode === 'Flow State' && <Zap size={20} />}
                  {session.mode === 'Quick Focus' && <Target size={20} />}
                </div>
                <div className="session-details">
                  <div className="session-title">{session.mode}</div>
                  <div className="session-meta">
                    <span>{session.date}</span>
                    <span>•</span>
                    <span>{session.duration} min</span>
                    {session.distractions > 0 && (
                      <>
                        <span>•</span>
                        <span className="distractions">{session.distractions} distractions</span>
                      </>
                    )}
                  </div>
                </div>
                <div className={`session-status ${session.completed ? 'completed' : 'incomplete'}`}>
                  {session.completed ? <Focus size={16} /> : <Square size={16} />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Focus Tips */}
        <div className="content-card focus-tips">
          <div className="content-card-header">
            <h2 className="content-card-title">Focus Tips</h2>
            <Coffee size={16} />
          </div>

          <div className="tips-list">
            <div className="tip-item">
              <div className="tip-icon">🎯</div>
              <div className="tip-content">
                <h4>Single Task Focus</h4>
                <p>Work on one task at a time. Multitasking reduces productivity by up to 40%.</p>
              </div>
            </div>

            <div className="tip-item">
              <div className="tip-icon">🚫</div>
              <div className="tip-content">
                <h4>Minimize Distractions</h4>
                <p>Close unnecessary tabs, put your phone on silent, and inform others of your focus time.</p>
              </div>
            </div>

            <div className="tip-item">
              <div className="tip-icon">⏰</div>
              <div className="tip-content">
                <h4>Time Blocking</h4>
                <p>Schedule specific times for different types of work to maintain consistent focus.</p>
              </div>
            </div>

            <div className="tip-item">
              <div className="tip-icon">💧</div>
              <div className="tip-content">
                <h4>Background Audio</h4>
                <p>Use white noise, instrumental music, or nature sounds to drown out distractions.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
