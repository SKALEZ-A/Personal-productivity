import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TaskProgressWidget, HabitTrackerWidget, GoalProgressWidget, TimeTrackerWidget, CalendarWidget, QuickActionsWidget, WeatherWidget, NewsFeedWidget, PomodoroWidget } from './InteractiveWidgets';
import { AdvancedChart, InteractiveDashboard } from './AdvancedCharts';
import { Task, Project, Habit, Goal, AnalyticsData } from '../../types';

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: 'productivity' | 'analytics' | 'overview' | 'custom';
  widgets: DashboardWidget[];
  layout: {
    columns: number;
    gap: number;
    responsive: boolean;
  };
  theme: 'light' | 'dark' | 'auto';
  isPublic: boolean;
  tags: string[];
}

export interface DashboardWidget {
  id: string;
  type: string;
  title: string;
  config: any;
  position: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  dataSource?: {
    type: 'api' | 'local' | 'realtime';
    endpoint?: string;
    refreshInterval?: number;
  };
  permissions?: string[];
  visible: boolean;
}

export interface DashboardInstance {
  id: string;
  templateId?: string;
  name: string;
  description: string;
  widgets: DashboardWidget[];
  layout: DashboardTemplate['layout'];
  theme: DashboardTemplate['theme'];
  ownerId: string;
  isPublic: boolean;
  collaborators: string[];
  createdAt: Date;
  updatedAt: Date;
  lastViewed?: Date;
}

export interface DashboardSystemProps {
  userId: string;
  initialDashboard?: DashboardInstance;
  templates?: DashboardTemplate[];
  dataSources?: Record<string, any>;
  onDashboardChange?: (dashboard: DashboardInstance) => void;
  onWidgetUpdate?: (widgetId: string, data: any) => void;
  editable?: boolean;
  realTime?: boolean;
}

// Predefined Dashboard Templates
export const DASHBOARD_TEMPLATES: DashboardTemplate[] = [
  {
    id: 'productivity-overview',
    name: 'Productivity Overview',
    description: 'Complete productivity dashboard with tasks, habits, goals, and time tracking',
    category: 'productivity',
    widgets: [
      {
        id: 'task-progress-1',
        type: 'task-progress',
        title: 'Task Progress',
        config: { filter: 'all' },
        position: { x: 0, y: 0, width: 6, height: 4 },
        visible: true
      },
      {
        id: 'habit-tracker-1',
        type: 'habit-tracker',
        title: 'Habit Tracker',
        config: {},
        position: { x: 6, y: 0, width: 6, height: 4 },
        visible: true
      },
      {
        id: 'goal-progress-1',
        type: 'goal-progress',
        title: 'Goal Progress',
        config: {},
        position: { x: 0, y: 4, width: 8, height: 3 },
        visible: true
      },
      {
        id: 'time-tracker-1',
        type: 'time-tracker',
        title: 'Time Tracker',
        config: {},
        position: { x: 8, y: 4, width: 4, height: 3 },
        visible: true
      },
      {
        id: 'quick-actions-1',
        type: 'quick-actions',
        title: 'Quick Actions',
        config: {},
        position: { x: 0, y: 7, width: 12, height: 2 },
        visible: true
      }
    ],
    layout: { columns: 12, gap: 16, responsive: true },
    theme: 'auto',
    isPublic: true,
    tags: ['productivity', 'tasks', 'habits', 'goals']
  },
  {
    id: 'analytics-dashboard',
    name: 'Analytics Dashboard',
    description: 'Comprehensive analytics with charts and data visualization',
    category: 'analytics',
    widgets: [
      {
        id: 'productivity-chart-1',
        type: 'productivity-chart',
        title: 'Productivity Trends',
        config: {
          type: 'line',
          data: [],
          metrics: ['tasks_completed', 'hours_logged', 'goals_achieved']
        },
        position: { x: 0, y: 0, width: 8, height: 4 },
        visible: true
      },
      {
        id: 'task-distribution-1',
        type: 'task-distribution',
        title: 'Task Distribution',
        config: { type: 'doughnut' },
        position: { x: 8, y: 0, width: 4, height: 4 },
        visible: true
      },
      {
        id: 'time-tracking-chart-1',
        type: 'time-tracking-chart',
        title: 'Time Tracking',
        config: { type: 'bar' },
        position: { x: 0, y: 4, width: 6, height: 4 },
        visible: true
      },
      {
        id: 'goal-progress-chart-1',
        type: 'goal-progress-chart',
        title: 'Goal Progress',
        config: { type: 'bar' },
        position: { x: 6, y: 4, width: 6, height: 4 },
        visible: true
      }
    ],
    layout: { columns: 12, gap: 16, responsive: true },
    theme: 'light',
    isPublic: true,
    tags: ['analytics', 'charts', 'metrics']
  },
  {
    id: 'daily-overview',
    name: 'Daily Overview',
    description: 'Essential widgets for daily productivity and planning',
    category: 'overview',
    widgets: [
      {
        id: 'calendar-1',
        type: 'calendar',
        title: 'Calendar',
        config: {},
        position: { x: 0, y: 0, width: 8, height: 5 },
        visible: true
      },
      {
        id: 'pomodoro-1',
        type: 'pomodoro',
        title: 'Pomodoro Timer',
        config: {},
        position: { x: 8, y: 0, width: 4, height: 3 },
        visible: true
      },
      {
        id: 'task-progress-2',
        type: 'task-progress',
        title: 'Today\'s Tasks',
        config: { filter: 'pending' },
        position: { x: 0, y: 5, width: 6, height: 3 },
        visible: true
      },
      {
        id: 'quick-actions-2',
        type: 'quick-actions',
        title: 'Quick Actions',
        config: {},
        position: { x: 6, y: 5, width: 6, height: 3 },
        visible: true
      },
      {
        id: 'weather-1',
        type: 'weather',
        title: 'Weather',
        config: {},
        position: { x: 8, y: 3, width: 4, height: 2 },
        visible: true
      }
    ],
    layout: { columns: 12, gap: 12, responsive: true },
    theme: 'auto',
    isPublic: true,
    tags: ['daily', 'calendar', 'timer', 'weather']
  }
];

export const DashboardSystem: React.FC<DashboardSystemProps> = ({
  userId,
  initialDashboard,
  templates = DASHBOARD_TEMPLATES,
  dataSources = {},
  onDashboardChange,
  onWidgetUpdate,
  editable = false,
  realTime = false
}) => {
  const [currentDashboard, setCurrentDashboard] = useState<DashboardInstance>(
    initialDashboard || createDefaultDashboard(userId)
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<DashboardTemplate | null>(null);
  const [widgetData, setWidgetData] = useState<Record<string, any>>({});
  const refreshIntervals = useRef<Map<string, NodeJS.Timeout>>(new Map());

  useEffect(() => {
    if (initialDashboard) {
      setCurrentDashboard(initialDashboard);
    }
  }, [initialDashboard]);

  useEffect(() => {
    // Set up data refresh intervals for widgets
    currentDashboard.widgets.forEach(widget => {
      if (widget.dataSource?.refreshInterval) {
        const interval = setInterval(() => {
          refreshWidgetData(widget.id);
        }, widget.dataSource.refreshInterval);

        refreshIntervals.current.set(widget.id, interval);
      }
    });

    return () => {
      refreshIntervals.current.forEach(interval => clearInterval(interval));
      refreshIntervals.current.clear();
    };
  }, [currentDashboard.widgets]);

  const createDefaultDashboard = (ownerId: string): DashboardInstance => {
    return {
      id: `dashboard_${Date.now()}`,
      name: 'My Dashboard',
      description: 'Personal productivity dashboard',
      widgets: [],
      layout: { columns: 12, gap: 16, responsive: true },
      theme: 'auto',
      ownerId,
      isPublic: false,
      collaborators: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
  };

  const refreshWidgetData = async (widgetId: string) => {
    const widget = currentDashboard.widgets.find(w => w.id === widgetId);
    if (!widget?.dataSource) return;

    try {
      let data;
      if (widget.dataSource.type === 'api' && widget.dataSource.endpoint) {
        // Fetch from API
        const response = await fetch(widget.dataSource.endpoint);
        data = await response.json();
      } else if (widget.dataSource.type === 'local') {
        // Get from local data sources
        data = dataSources[widgetId] || {};
      }

      if (data) {
        setWidgetData(prev => ({ ...prev, [widgetId]: data }));
        onWidgetUpdate?.(widgetId, data);
      }
    } catch (error) {
      console.error(`Failed to refresh data for widget ${widgetId}:`, error);
    }
  };

  const addWidget = (widget: Omit<DashboardWidget, 'id'>) => {
    const newWidget: DashboardWidget = {
      ...widget,
      id: `widget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    const updatedDashboard = {
      ...currentDashboard,
      widgets: [...currentDashboard.widgets, newWidget],
      updatedAt: new Date()
    };

    setCurrentDashboard(updatedDashboard);
    onDashboardChange?.(updatedDashboard);
  };

  const updateWidget = (widgetId: string, updates: Partial<DashboardWidget>) => {
    const updatedDashboard = {
      ...currentDashboard,
      widgets: currentDashboard.widgets.map(widget =>
        widget.id === widgetId ? { ...widget, ...updates } : widget
      ),
      updatedAt: new Date()
    };

    setCurrentDashboard(updatedDashboard);
    onDashboardChange?.(updatedDashboard);
  };

  const removeWidget = (widgetId: string) => {
    const updatedDashboard = {
      ...currentDashboard,
      widgets: currentDashboard.widgets.filter(widget => widget.id !== widgetId),
      updatedAt: new Date()
    };

    setCurrentDashboard(updatedDashboard);
    onDashboardChange?.(updatedDashboard);

    // Clear refresh interval
    const interval = refreshIntervals.current.get(widgetId);
    if (interval) {
      clearInterval(interval);
      refreshIntervals.current.delete(widgetId);
    }
  };

  const applyTemplate = (template: DashboardTemplate) => {
    const dashboardFromTemplate: DashboardInstance = {
      ...currentDashboard,
      templateId: template.id,
      name: template.name,
      description: template.description,
      widgets: template.widgets.map(widget => ({
        ...widget,
        id: `widget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      })),
      layout: template.layout,
      theme: template.theme,
      updatedAt: new Date()
    };

    setCurrentDashboard(dashboardFromTemplate);
    setSelectedTemplate(null);
    onDashboardChange?.(dashboardFromTemplate);
  };

  const renderWidget = (widget: DashboardWidget) => {
    const data = widgetData[widget.id] || dataSources[widget.id];
    const widgetProps = {
      config: { ...widget.config, title: widget.title },
      data,
      onUpdate: (config: any) => updateWidget(widget.id, { config }),
      onDataChange: (data: any) => onWidgetUpdate?.(widget.id, data),
      isEditing: isEditMode
    };

    const style = {
      gridColumn: `${widget.position.x + 1} / span ${widget.position.width}`,
      gridRow: `${widget.position.y + 1} / span ${widget.position.height}`,
      display: widget.visible ? 'block' : 'none'
    };

    switch (widget.type) {
      case 'task-progress':
        return (
          <div key={widget.id} style={style}>
            <TaskProgressWidget {...widgetProps} />
          </div>
        );

      case 'habit-tracker':
        return (
          <div key={widget.id} style={style}>
            <HabitTrackerWidget {...widgetProps} />
          </div>
        );

      case 'goal-progress':
        return (
          <div key={widget.id} style={style}>
            <GoalProgressWidget {...widgetProps} />
          </div>
        );

      case 'time-tracker':
        return (
          <div key={widget.id} style={style}>
            <TimeTrackerWidget {...widgetProps} />
          </div>
        );

      case 'calendar':
        return (
          <div key={widget.id} style={style}>
            <CalendarWidget {...widgetProps} />
          </div>
        );

      case 'quick-actions':
        return (
          <div key={widget.id} style={style}>
            <QuickActionsWidget {...widgetProps} />
          </div>
        );

      case 'weather':
        return (
          <div key={widget.id} style={style}>
            <WeatherWidget {...widgetProps} />
          </div>
        );

      case 'news-feed':
        return (
          <div key={widget.id} style={style}>
            <NewsFeedWidget {...widgetProps} />
          </div>
        );

      case 'pomodoro':
        return (
          <div key={widget.id} style={style}>
            <PomodoroWidget {...widgetProps} />
          </div>
        );

      case 'productivity-chart':
      case 'task-distribution':
      case 'time-tracking-chart':
      case 'goal-progress-chart':
        return (
          <div key={widget.id} style={style}>
            <AdvancedChart
              config={{ ...widget.config, title: widget.title }}
              onClick={(event, elements) => {
                // Handle chart interactions
              }}
            />
          </div>
        );

      default:
        return (
          <div key={widget.id} style={style} className="unknown-widget">
            <div>Unknown widget type: {widget.type}</div>
          </div>
        );
    }
  };

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${currentDashboard.layout.columns}, 1fr)`,
    gap: `${currentDashboard.layout.gap}px`,
    padding: '20px',
    minHeight: '100vh',
    backgroundColor: currentDashboard.theme === 'dark' ? '#1a1a1a' : '#f5f5f5'
  };

  return (
    <div className="dashboard-system">
      <div className="dashboard-header">
        <div className="dashboard-info">
          <h1>{currentDashboard.name}</h1>
          <p>{currentDashboard.description}</p>
        </div>

        <div className="dashboard-controls">
          {editable && (
            <>
              <button
                onClick={() => setIsEditMode(!isEditMode)}
                className={isEditMode ? 'active' : ''}
              >
                {isEditMode ? 'Save Layout' : 'Edit Dashboard'}
              </button>

              <button onClick={() => setSelectedTemplate(templates[0] || null)}>
                Apply Template
              </button>

              <button onClick={() => addWidget({
                type: 'task-progress',
                title: 'New Widget',
                config: {},
                position: { x: 0, y: 0, width: 4, height: 3 },
                visible: true
              })}>
                Add Widget
              </button>
            </>
          )}

          <select
            value={currentDashboard.theme}
            onChange={(e) => {
              const updatedDashboard = {
                ...currentDashboard,
                theme: e.target.value as DashboardInstance['theme'],
                updatedAt: new Date()
              };
              setCurrentDashboard(updatedDashboard);
              onDashboardChange?.(updatedDashboard);
            }}
          >
            <option value="auto">Auto Theme</option>
            <option value="light">Light Theme</option>
            <option value="dark">Dark Theme</option>
          </select>
        </div>
      </div>

      {selectedTemplate && (
        <div className="template-selector">
          <h3>Choose a Template</h3>
          <div className="templates-grid">
            {templates.map(template => (
              <div
                key={template.id}
                className="template-card"
                onClick={() => applyTemplate(template)}
              >
                <h4>{template.name}</h4>
                <p>{template.description}</p>
                <div className="template-tags">
                  {template.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => setSelectedTemplate(null)}>Cancel</button>
        </div>
      )}

      <div className="dashboard-content" style={gridStyle}>
        {currentDashboard.widgets.map(renderWidget)}

        {isEditMode && currentDashboard.widgets.length === 0 && (
          <div className="empty-dashboard">
            <h2>Welcome to your Dashboard!</h2>
            <p>Get started by applying a template or adding your first widget.</p>
            <button onClick={() => setSelectedTemplate(templates[0] || null)}>
              Apply Template
            </button>
          </div>
        )}
      </div>

      {isEditMode && (
        <div className="edit-overlay">
          <div className="edit-instructions">
            <h3>Edit Mode</h3>
            <p>Drag widgets to reposition them, click the X to remove widgets, or use the controls above to add new ones.</p>
          </div>
        </div>
      )}
    </div>
  );
};

// Widget Factory for Dynamic Widget Creation
export class WidgetFactory {
  static createWidget(type: string, config: any): DashboardWidget {
    const baseWidget: Omit<DashboardWidget, 'id' | 'position'> = {
      type,
      title: this.getDefaultTitle(type),
      config: { ...this.getDefaultConfig(type), ...config },
      visible: true
    };

    return {
      ...baseWidget,
      id: `widget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      position: this.getDefaultPosition(type)
    };
  }

  private static getDefaultTitle(type: string): string {
    const titles: Record<string, string> = {
      'task-progress': 'Task Progress',
      'habit-tracker': 'Habit Tracker',
      'goal-progress': 'Goal Progress',
      'time-tracker': 'Time Tracker',
      'calendar': 'Calendar',
      'quick-actions': 'Quick Actions',
      'weather': 'Weather',
      'news-feed': 'News Feed',
      'pomodoro': 'Pomodoro Timer',
      'productivity-chart': 'Productivity Chart',
      'task-distribution': 'Task Distribution',
      'time-tracking-chart': 'Time Tracking',
      'goal-progress-chart': 'Goal Progress'
    };

    return titles[type] || 'New Widget';
  }

  private static getDefaultConfig(type: string): any {
    const configs: Record<string, any> = {
      'task-progress': { filter: 'all' },
      'habit-tracker': {},
      'goal-progress': {},
      'time-tracker': {},
      'calendar': {},
      'quick-actions': {},
      'weather': {},
      'news-feed': {},
      'pomodoro': {},
      'productivity-chart': {
        type: 'line',
        data: [],
        metrics: ['tasks_completed', 'hours_logged']
      },
      'task-distribution': { type: 'doughnut' },
      'time-tracking-chart': { type: 'bar' },
      'goal-progress-chart': { type: 'bar' }
    };

    return configs[type] || {};
  }

  private static getDefaultPosition(type: string): DashboardWidget['position'] {
    const positions: Record<string, DashboardWidget['position']> = {
      'task-progress': { x: 0, y: 0, width: 6, height: 4 },
      'habit-tracker': { x: 6, y: 0, width: 6, height: 4 },
      'goal-progress': { x: 0, y: 4, width: 8, height: 3 },
      'time-tracker': { x: 8, y: 4, width: 4, height: 3 },
      'calendar': { x: 0, y: 0, width: 8, height: 5 },
      'quick-actions': { x: 0, y: 7, width: 12, height: 2 },
      'weather': { x: 8, y: 3, width: 4, height: 2 },
      'news-feed': { x: 8, y: 5, width: 4, height: 4 },
      'pomodoro': { x: 8, y: 0, width: 4, height: 3 },
      'productivity-chart': { x: 0, y: 0, width: 8, height: 4 },
      'task-distribution': { x: 8, y: 0, width: 4, height: 4 },
      'time-tracking-chart': { x: 0, y: 4, width: 6, height: 4 },
      'goal-progress-chart': { x: 6, y: 4, width: 6, height: 4 }
    };

    return positions[type] || { x: 0, y: 0, width: 4, height: 3 };
  }
}

// Dashboard Analytics Component
export const DashboardAnalytics: React.FC<{
  dashboard: DashboardInstance;
  analyticsData: AnalyticsData;
}> = ({ dashboard, analyticsData }) => {
  const [metrics, setMetrics] = useState({
    totalWidgets: dashboard.widgets.length,
    visibleWidgets: dashboard.widgets.filter(w => w.visible).length,
    avgWidgetSize: 0,
    layoutEfficiency: 0,
    interactionRate: 0
  });

  useEffect(() => {
    // Calculate dashboard metrics
    const totalArea = dashboard.layout.columns * 10; // Assuming 10 rows max
    const usedArea = dashboard.widgets.reduce((sum, widget) =>
      sum + (widget.position.width * widget.position.height), 0
    );

    const avgWidgetSize = usedArea / dashboard.widgets.length;
    const layoutEfficiency = (usedArea / totalArea) * 100;

    setMetrics(prev => ({
      ...prev,
      avgWidgetSize: Math.round(avgWidgetSize * 100) / 100,
      layoutEfficiency: Math.round(layoutEfficiency)
    }));
  }, [dashboard]);

  return (
    <div className="dashboard-analytics">
      <h3>Dashboard Analytics</h3>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-value">{metrics.totalWidgets}</div>
          <div className="metric-label">Total Widgets</div>
        </div>

        <div className="metric-card">
          <div className="metric-value">{metrics.visibleWidgets}</div>
          <div className="metric-label">Visible Widgets</div>
        </div>

        <div className="metric-card">
          <div className="metric-value">{metrics.avgWidgetSize}</div>
          <div className="metric-label">Avg Widget Size</div>
        </div>

        <div className="metric-card">
          <div className="metric-value">{metrics.layoutEfficiency}%</div>
          <div className="metric-label">Layout Efficiency</div>
        </div>
      </div>

      <div className="widget-breakdown">
        <h4>Widget Types</h4>
        {Object.entries(
          dashboard.widgets.reduce((acc, widget) => {
            acc[widget.type] = (acc[widget.type] || 0) + 1;
            return acc;
          }, {} as Record<string, number>)
        ).map(([type, count]) => (
          <div key={type} className="widget-type-stat">
            <span className="type-name">{type}</span>
            <span className="type-count">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
