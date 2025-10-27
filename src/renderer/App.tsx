import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppProvider } from './contexts/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { Dashboard } from './pages/Dashboard';
import { TasksPage } from './pages/TasksPage';
import { TimeTrackingPage } from './pages/TimeTrackingPage';
import { FocusPage } from './pages/FocusPage';
import { HabitsPage } from './pages/HabitsPage';
import { NotesPage } from './pages/NotesPage';
import { CalendarPage } from './pages/CalendarPage';
import { GoalsPage } from './pages/GoalsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { QuickAddModal } from './components/modals/QuickAddModal';
import { KeyboardShortcuts } from './components/KeyboardShortcuts';
import { NotificationCenter } from './components/NotificationCenter';
import { SearchOverlay } from './components/SearchOverlay';
import { VoiceAssistant } from './components/VoiceAssistant';
import './styles/App.css';

declare global {
  interface Window {
    electronAPI: {
      task: any;
      time: any;
      focus: any;
      habit: any;
      note: any;
      calendar: any;
      goal: any;
      project: any;
      analytics: any;
      ai: any;
      backup: any;
      plugin: any;
      app: any;
    };
  }
}

export const App: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentView, setCurrentView] = useState('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [voiceAssistantOpen, setVoiceAssistantOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [appData, setAppData] = useState({
    tasks: [],
    habits: [],
    goals: [],
    notes: [],
    projects: [],
    calendarEvents: [],
    timeSessions: [],
    focusSessions: []
  });

  // Load initial data
  useEffect(() => {
    loadAppData();
  }, []);

  const loadAppData = useCallback(async () => {
    try {
      const [tasks, habits, goals, notes, projects, calendarEvents] = await Promise.all([
        window.electronAPI.task.getAll(),
        window.electronAPI.habit.getAll(),
        window.electronAPI.goal.getAll(),
        window.electronAPI.note.getAll(),
        window.electronAPI.project.getAll(),
        window.electronAPI.calendar.getEvents({ start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) })
      ]);

      setAppData({
        tasks: tasks || [],
        habits: habits || [],
        goals: goals || [],
        notes: notes || [],
        projects: projects || [],
        calendarEvents: calendarEvents || [],
        timeSessions: [],
        focusSessions: []
      });
    } catch (error) {
      console.error('Failed to load app data:', error);
    }
  }, []);

  const handleQuickAdd = useCallback((type: string, data: any) => {
    switch (type) {
      case 'task':
        window.electronAPI.task.create(data);
        break;
      case 'note':
        window.electronAPI.note.create(data);
        break;
      case 'habit':
        window.electronAPI.habit.create(data);
        break;
      case 'goal':
        window.electronAPI.goal.create(data);
        break;
      case 'event':
        window.electronAPI.calendar.createEvent(data);
        break;
    }
    loadAppData();
    setQuickAddOpen(false);
  }, [loadAppData]);

  const handleSearch = useCallback((query: string) => {
    // Implement search logic
    console.log('Searching for:', query);
  }, []);

  const handleVoiceCommand = useCallback((command: string, params: any) => {
    // Implement voice command processing
    console.log('Voice command:', command, params);
  }, []);

  const addNotification = useCallback((notification: any) => {
    setNotifications(prev => [...prev, { ...notification, id: Date.now() }]);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'k':
            e.preventDefault();
            setSearchOpen(true);
            break;
          case 'n':
            e.preventDefault();
            setQuickAddOpen(true);
            break;
          case '/':
            e.preventDefault();
            setVoiceAssistantOpen(true);
            break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <ThemeProvider>
      <AppProvider value={{ appData, loadAppData, addNotification }}>
        <Router>
          <div className="app">
            <Sidebar
              collapsed={sidebarCollapsed}
              currentView={currentView}
              onViewChange={setCurrentView}
              onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            />

            <div className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
              <Header
                onQuickAdd={() => setQuickAddOpen(true)}
                onSearch={() => setSearchOpen(true)}
                onVoiceAssistant={() => setVoiceAssistantOpen(true)}
              />

              <main className="page-content">
                <Routes>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/time-tracking" element={<TimeTrackingPage />} />
                  <Route path="/focus" element={<FocusPage />} />
                  <Route path="/habits" element={<HabitsPage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/goals" element={<GoalsPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Routes>
              </main>
            </div>

            {/* Modals and Overlays */}
            <QuickAddModal
              isOpen={quickAddOpen}
              onClose={() => setQuickAddOpen(false)}
              onSubmit={handleQuickAdd}
            />

            <SearchOverlay
              isOpen={searchOpen}
              onClose={() => setSearchOpen(false)}
              onSearch={handleSearch}
            />

            <VoiceAssistant
              isOpen={voiceAssistantOpen}
              onClose={() => setVoiceAssistantOpen(false)}
              onCommand={handleVoiceCommand}
            />

            <NotificationCenter
              notifications={notifications}
              onDismiss={(id) => setNotifications(prev => prev.filter(n => n.id !== id))}
            />

            <KeyboardShortcuts />
          </div>
        </Router>
      </AppProvider>
    </ThemeProvider>
  );
};
