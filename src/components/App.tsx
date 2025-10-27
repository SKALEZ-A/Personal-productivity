import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { SettingsProvider } from './contexts/SettingsContext';
import Sidebar from './layout/Sidebar';
import Header from './layout/Header';
import Dashboard from './pages/Dashboard';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import HabitsPage from './pages/HabitsPage';
import GoalsPage from './pages/GoalsPage';
import ProjectsPage from './pages/ProjectsPage';
import NotesPage from './pages/NotesPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';
import PluginsPage from './pages/PluginsPage';
import WorkflowPage from './pages/WorkflowPage';
import TemplatesPage from './pages/TemplatesPage';
import IntegrationsPage from './pages/IntegrationsPage';
import './styles/global.css';
import './styles/themes.css';

const App: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <ThemeProvider>
      <NotificationProvider>
        <SettingsProvider>
          <Router>
            <div className="app">
              <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
              <div className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
                <Header onMenuClick={() => setSidebarCollapsed(!sidebarCollapsed)} />
                <main className="page-content">
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/tasks" element={<TasksPage />} />
                    <Route path="/calendar" element={<CalendarPage />} />
                    <Route path="/habits" element={<HabitsPage />} />
                    <Route path="/goals" element={<GoalsPage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/notes" element={<NotesPage />} />
                    <Route path="/analytics" element={<AnalyticsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/plugins" element={<PluginsPage />} />
                    <Route path="/workflows" element={<WorkflowPage />} />
                    <Route path="/templates" element={<TemplatesPage />} />
                    <Route path="/integrations" element={<IntegrationsPage />} />
                  </Routes>
                </main>
              </div>
            </div>
          </Router>
        </SettingsProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
};

export default App;
