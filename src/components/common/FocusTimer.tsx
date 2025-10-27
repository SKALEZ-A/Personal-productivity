import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, RotateCcw, Settings } from 'lucide-react';
import './FocusTimer.css';

interface FocusTimerProps {
  isActive: boolean;
  mode: 'focus' | 'break';
  duration?: number; // in minutes
  onComplete: () => void;
  onPause: () => void;
  onResume: () => void;
  onSettingsClick?: () => void;
}

const FocusTimer: React.FC<FocusTimerProps> = ({
  isActive,
  mode,
  duration = 25,
  onComplete,
  onPause,
  onResume,
  onSettingsClick
}) => {
  const [timeLeft, setTimeLeft] = useState(duration * 60); // in seconds
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setTimeLeft(duration * 60);
  }, [duration, mode]);

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            setIsRunning(false);
            onComplete();
            return 0;
          }
          return prev - 1;
        });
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
  }, [isRunning, timeLeft, onComplete]);

  const startTimer = () => {
    setIsRunning(true);
    onResume();
  };

  const pauseTimer = () => {
    setIsRunning(false);
    onPause();
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(duration * 60);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgress = (): number => {
    return ((duration * 60 - timeLeft) / (duration * 60)) * 100;
  };

  const getModeConfig = () => {
    switch (mode) {
      case 'focus':
        return {
          title: 'Focus Session',
          color: 'var(--primary-color)',
          bgColor: 'rgba(59, 130, 246, 0.1)',
          description: 'Stay focused and productive'
        };
      case 'break':
        return {
          title: 'Break Time',
          color: 'var(--success-color)',
          bgColor: 'rgba(34, 197, 94, 0.1)',
          description: 'Take a well-deserved break'
        };
      default:
        return {
          title: 'Timer',
          color: 'var(--text-secondary)',
          bgColor: 'var(--hover-bg)',
          description: 'Custom timer session'
        };
    }
  };

  const config = getModeConfig();

  return (
    <div className={`focus-timer ${mode} ${isRunning ? 'running' : ''}`}>
      <div className="timer-display">
        <div
          className="timer-circle"
          style={{
            background: `conic-gradient(${config.color} ${getProgress()}%, ${config.bgColor} ${getProgress()}%)`
          }}
        >
          <div className="timer-inner">
            <div className="timer-time">{formatTime(timeLeft)}</div>
            <div className="timer-mode">{config.title}</div>
            <div className="timer-description">{config.description}</div>
          </div>
        </div>
      </div>

      <div className="timer-controls">
        {!isRunning ? (
          <button
            className="timer-btn start"
            onClick={startTimer}
            disabled={timeLeft === 0}
          >
            <Play size={20} />
            Start
          </button>
        ) : (
          <button
            className="timer-btn pause"
            onClick={pauseTimer}
          >
            <Pause size={20} />
            Pause
          </button>
        )}

        <button
          className="timer-btn reset"
          onClick={resetTimer}
        >
          <RotateCcw size={20} />
          Reset
        </button>

        {onSettingsClick && (
          <button
            className="timer-btn settings"
            onClick={onSettingsClick}
          >
            <Settings size={20} />
          </button>
        )}
      </div>

      <div className="timer-progress">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{
              width: `${getProgress()}%`,
              backgroundColor: config.color
            }}
          />
        </div>
        <div className="progress-text">
          {Math.round(getProgress())}% complete
        </div>
      </div>
    </div>
  );
};

export default FocusTimer;
