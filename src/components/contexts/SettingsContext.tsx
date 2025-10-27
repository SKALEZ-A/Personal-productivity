import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppSettings, KeyboardShortcut } from '../../types';

interface SettingsContextType {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => void;
  resetToDefaults: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const defaultSettings: AppSettings = {
  theme: 'auto',
  language: 'en',
  timezone: 'UTC',
  notifications: {
    enabled: true,
    taskReminders: true,
    focusSessionAlerts: true,
    habitReminders: true,
    goalMilestones: true,
    soundEnabled: true,
    desktopNotifications: true,
  },
  focus: {
    defaultMode: 'pomodoro',
    defaultDuration: 25,
    breakDuration: 5,
    longBreakDuration: 15,
    sessionsUntilLongBreak: 4,
    distractionTracking: true,
    websiteBlocking: false,
    appBlocking: false,
  },
  backup: {
    autoBackup: true,
    backupFrequency: 'weekly',
    backupLocation: '',
    maxBackups: 10,
    encryptBackups: false,
  },
  integrations: {
    googleCalendar: false,
    outlookCalendar: false,
    slack: false,
    trello: false,
    notion: false,
    evernote: false,
  },
  shortcuts: [
    { id: 'quick-add', name: 'Quick Add Task', keys: ['CommandOrControl', 'Shift', 'T'], action: 'showQuickAdd', enabled: true },
    { id: 'focus-mode', name: 'Start Focus Session', keys: ['CommandOrControl', 'Shift', 'F'], action: 'startFocus', enabled: true },
    { id: 'quick-note', name: 'Quick Note', keys: ['CommandOrControl', 'Shift', 'N'], action: 'showQuickNote', enabled: true },
  ],
  ai: {
    enabled: true,
    suggestions: true,
    prioritization: true,
    insights: true,
    automation: false,
    privacyLevel: 'balanced',
  },
};

interface SettingsProviderProps {
  children: ReactNode;
}

export const SettingsProvider: React.FC<SettingsProviderProps> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);

  useEffect(() => {
    const savedSettings = localStorage.getItem('app-settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings({ ...defaultSettings, ...parsed });
      } catch (error) {
        console.error('Failed to parse saved settings:', error);
      }
    }
  }, []);

  const updateSettings = (updates: Partial<AppSettings>) => {
    const newSettings = { ...settings, ...updates };
    setSettings(newSettings);
    localStorage.setItem('app-settings', JSON.stringify(newSettings));
  };

  const resetToDefaults = () => {
    setSettings(defaultSettings);
    localStorage.setItem('app-settings', JSON.stringify(defaultSettings));
  };

  return (
    <SettingsContext.Provider value={{
      settings,
      updateSettings,
      resetToDefaults,
    }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = (): SettingsContextType => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
