import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Chart as ChartJS, registerables } from 'chart.js';
import { Line, Bar, Doughnut, Radar, Scatter, Bubble, PolarArea } from 'react-chartjs-2';
import { ChartData, ChartOptions } from 'chart.js';

// Register Chart.js components
ChartJS.register(...registerables);

export interface ChartConfiguration {
  id: string;
  type: 'line' | 'bar' | 'doughnut' | 'radar' | 'scatter' | 'bubble' | 'polarArea';
  title: string;
  data: ChartData<any>;
  options?: ChartOptions<any>;
  responsive?: boolean;
  maintainAspectRatio?: boolean;
  aspectRatio?: number;
  plugins?: any[];
  animations?: boolean;
  interaction?: {
    mode: 'point' | 'nearest' | 'single' | 'label' | 'index' | 'dataset' | 'x' | 'y';
    intersect: boolean;
  };
}

export interface AdvancedChartProps {
  config: ChartConfiguration;
  width?: number;
  height?: number;
  className?: string;
  onClick?: (event: any, elements: any[]) => void;
  onHover?: (event: any, elements: any[]) => void;
  exportable?: boolean;
  editable?: boolean;
  realTime?: boolean;
  theme?: 'light' | 'dark' | 'auto';
}

export const AdvancedChart: React.FC<AdvancedChartProps> = ({
  config,
  width,
  height,
  className = '',
  onClick,
  onHover,
  exportable = false,
  editable = false,
  realTime = false,
  theme = 'auto'
}) => {
  const chartRef = useRef<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [currentConfig, setCurrentConfig] = useState(config);

  useEffect(() => {
    setCurrentConfig(config);
  }, [config]);

  const chartOptions = useMemo(() => {
    const baseOptions: ChartOptions<any> = {
      responsive: config.responsive ?? true,
      maintainAspectRatio: config.maintainAspectRatio ?? false,
      aspectRatio: config.aspectRatio ?? 2,
      plugins: {
        title: {
          display: !!config.title,
          text: config.title,
          font: {
            size: 16,
            weight: 'bold'
          }
        },
        legend: {
          display: true,
          position: 'top' as const
        },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          titleColor: '#fff',
          bodyColor: '#fff',
          borderColor: '#fff',
          borderWidth: 1
        }
      },
      animation: config.animations ?? true,
      interaction: config.interaction ?? {
        mode: 'nearest',
        intersect: false
      },
      onClick,
      onHover,
      ...config.options
    };

    return baseOptions;
  }, [config, onClick, onHover]);

  const renderChart = () => {
    const props = {
      ref: chartRef,
      data: currentConfig.data,
      options: chartOptions,
      width,
      height
    };

    switch (currentConfig.type) {
      case 'line':
        return <Line {...props} />;
      case 'bar':
        return <Bar {...props} />;
      case 'doughnut':
        return <Doughnut {...props} />;
      case 'radar':
        return <Radar {...props} />;
      case 'scatter':
        return <Scatter {...props} />;
      case 'bubble':
        return <Bubble {...props} />;
      case 'polarArea':
        return <PolarArea {...props} />;
      default:
        return <div>Unsupported chart type</div>;
    }
  };

  const exportChart = async (format: 'png' | 'jpeg' | 'svg' | 'pdf' = 'png') => {
    if (!chartRef.current) return null;

    const canvas = chartRef.current.canvas;
    if (!canvas) return null;

    if (format === 'png' || format === 'jpeg') {
      return canvas.toDataURL(`image/${format}`);
    }

    // For SVG and PDF, we'd need additional libraries
    // This is a placeholder for future implementation
    return null;
  };

  const updateChartData = (newData: Partial<ChartData<any>>) => {
    setCurrentConfig(prev => ({
      ...prev,
      data: { ...prev.data, ...newData }
    }));
  };

  if (realTime) {
    // Real-time data updates would be handled here
    // This could involve WebSocket connections or periodic API calls
  }

  return (
    <div className={`advanced-chart ${className}`}>
      {editable && (
        <div className="chart-controls">
          <button onClick={() => setIsEditing(!isEditing)}>
            {isEditing ? 'Save' : 'Edit'}
          </button>
          {exportable && (
            <div className="export-controls">
              <button onClick={() => exportChart('png')}>Export PNG</button>
              <button onClick={() => exportChart('jpeg')}>Export JPEG</button>
            </div>
          )}
        </div>
      )}

      <div className="chart-container">
        {renderChart()}
      </div>

      {isEditing && (
        <ChartEditor
          config={currentConfig}
          onChange={setCurrentConfig}
          onClose={() => setIsEditing(false)}
        />
      )}
    </div>
  );
};

// Chart Editor Component
interface ChartEditorProps {
  config: ChartConfiguration;
  onChange: (config: ChartConfiguration) => void;
  onClose: () => void;
}

const ChartEditor: React.FC<ChartEditorProps> = ({ config, onChange, onClose }) => {
  const [editConfig, setEditConfig] = useState(config);

  const handleSave = () => {
    onChange(editConfig);
    onClose();
  };

  return (
    <div className="chart-editor">
      <div className="editor-header">
        <h3>Edit Chart</h3>
        <button onClick={onClose}>×</button>
      </div>

      <div className="editor-content">
        <div className="form-group">
          <label>Title:</label>
          <input
            type="text"
            value={editConfig.title}
            onChange={(e) => setEditConfig(prev => ({ ...prev, title: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label>Chart Type:</label>
          <select
            value={editConfig.type}
            onChange={(e) => setEditConfig(prev => ({
              ...prev,
              type: e.target.value as ChartConfiguration['type']
            }))}
          >
            <option value="line">Line</option>
            <option value="bar">Bar</option>
            <option value="doughnut">Doughnut</option>
            <option value="radar">Radar</option>
            <option value="scatter">Scatter</option>
            <option value="bubble">Bubble</option>
            <option value="polarArea">Polar Area</option>
          </select>
        </div>

        {/* Additional configuration options would go here */}
      </div>

      <div className="editor-footer">
        <button onClick={handleSave}>Save Changes</button>
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
};

// Specialized Chart Components
export const ProductivityChart: React.FC<Omit<AdvancedChartProps, 'config'> & {
  data: any[];
  metrics: string[];
}> = ({ data, metrics, ...props }) => {
  const config: ChartConfiguration = useMemo(() => ({
    id: 'productivity-chart',
    type: 'line',
    title: 'Productivity Metrics',
    data: {
      labels: data.map(d => d.date),
      datasets: metrics.map((metric, index) => ({
        label: metric,
        data: data.map(d => d[metric]),
        borderColor: `hsl(${(index * 360) / metrics.length}, 70%, 50%)`,
        backgroundColor: `hsl(${(index * 360) / metrics.length}, 70%, 50%, 0.1)`,
        tension: 0.4,
        fill: true
      }))
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: 'rgba(0, 0, 0, 0.1)'
          }
        },
        x: {
          grid: {
            color: 'rgba(0, 0, 0, 0.1)'
          }
        }
      }
    }
  }), [data, metrics]);

  return <AdvancedChart config={config} {...props} />;
};

export const TaskDistributionChart: React.FC<Omit<AdvancedChartProps, 'config'> & {
  tasks: any[];
}> = ({ tasks, ...props }) => {
  const distribution = useMemo(() => {
    const statusCounts = tasks.reduce((acc, task) => {
      acc[task.status] = (acc[task.status] || 0) + 1;
      return acc;
    }, {});

    return {
      labels: Object.keys(statusCounts),
      datasets: [{
        data: Object.values(statusCounts),
        backgroundColor: [
          '#FF6384',
          '#36A2EB',
          '#FFCE56',
          '#4BC0C0',
          '#9966FF',
          '#FF9F40'
        ]
      }]
    };
  }, [tasks]);

  const config: ChartConfiguration = {
    id: 'task-distribution',
    type: 'doughnut',
    title: 'Task Distribution by Status',
    data: distribution,
    options: {
      plugins: {
        legend: {
          position: 'right'
        }
      }
    }
  };

  return <AdvancedChart config={config} {...props} />;
};

export const TimeTrackingChart: React.FC<Omit<AdvancedChartProps, 'config'> & {
  sessions: any[];
}> = ({ sessions, ...props }) => {
  const timeData = useMemo(() => {
    const dailyTotals = sessions.reduce((acc, session) => {
      const date = new Date(session.startTime).toDateString();
      acc[date] = (acc[date] || 0) + session.duration;
      return acc;
    }, {});

    return {
      labels: Object.keys(dailyTotals),
      datasets: [{
        label: 'Hours Worked',
        data: Object.values(dailyTotals).map(minutes => minutes / 60),
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
        borderColor: 'rgba(75, 192, 192, 1)',
        borderWidth: 1
      }]
    };
  }, [sessions]);

  const config: ChartConfiguration = {
    id: 'time-tracking',
    type: 'bar',
    title: 'Daily Time Tracking',
    data: timeData,
    options: {
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: 'Hours'
          }
        }
      }
    }
  };

  return <AdvancedChart config={config} {...props} />;
};

export const GoalProgressChart: React.FC<Omit<AdvancedChartProps, 'config'> & {
  goals: any[];
}> = ({ goals, ...props }) => {
  const progressData = useMemo(() => ({
    labels: goals.map(goal => goal.title),
    datasets: [{
      label: 'Progress',
      data: goals.map(goal => (goal.currentValue / goal.targetValue) * 100),
      backgroundColor: goals.map((_, index) =>
        `hsl(${(index * 360) / goals.length}, 70%, 50%)`
      ),
      borderWidth: 1
    }]
  }), [goals]);

  const config: ChartConfiguration = {
    id: 'goal-progress',
    type: 'bar',
    title: 'Goal Progress',
    data: progressData,
    options: {
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          title: {
            display: true,
            text: 'Progress (%)'
          }
        }
      }
    }
  };

  return <AdvancedChart config={config} {...props} />;
};

export const HabitStreakChart: React.FC<Omit<AdvancedChartProps, 'config'> & {
  habits: any[];
}> = ({ habits, ...props }) => {
  const streakData = useMemo(() => ({
    labels: habits.map(habit => habit.name),
    datasets: [{
      label: 'Current Streak',
      data: habits.map(habit => habit.currentStreak),
      backgroundColor: 'rgba(255, 99, 132, 0.6)',
      borderColor: 'rgba(255, 99, 132, 1)',
      borderWidth: 1
    }, {
      label: 'Longest Streak',
      data: habits.map(habit => habit.longestStreak),
      backgroundColor: 'rgba(54, 162, 235, 0.6)',
      borderColor: 'rgba(54, 162, 235, 1)',
      borderWidth: 1
    }]
  }), [habits]);

  const config: ChartConfiguration = {
    id: 'habit-streaks',
    type: 'radar',
    title: 'Habit Streaks',
    data: streakData
  };

  return <AdvancedChart config={config} {...props} />;
};

// Interactive Dashboard Components
export interface DashboardWidget {
  id: string;
  type: 'chart' | 'metric' | 'list' | 'calendar' | 'timeline';
  title: string;
  position: { x: number; y: number; width: number; height: number };
  config: any;
  refreshInterval?: number;
  permissions?: string[];
}

export interface DashboardLayout {
  id: string;
  name: string;
  description: string;
  widgets: DashboardWidget[];
  theme: string;
  isPublic: boolean;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export const InteractiveDashboard: React.FC<{
  layout: DashboardLayout;
  onWidgetUpdate?: (widgetId: string, config: any) => void;
  onLayoutChange?: (layout: DashboardLayout) => void;
  editable?: boolean;
  realTime?: boolean;
}> = ({ layout, onWidgetUpdate, onLayoutChange, editable = false, realTime = false }) => {
  const [currentLayout, setCurrentLayout] = useState(layout);
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    setCurrentLayout(layout);
  }, [layout]);

  const handleWidgetUpdate = (widgetId: string, newConfig: any) => {
    const updatedLayout = {
      ...currentLayout,
      widgets: currentLayout.widgets.map(widget =>
        widget.id === widgetId ? { ...widget, config: newConfig } : widget
      ),
      updatedAt: new Date()
    };

    setCurrentLayout(updatedLayout);
    onWidgetUpdate?.(widgetId, newConfig);
    onLayoutChange?.(updatedLayout);
  };

  const renderWidget = (widget: DashboardWidget) => {
    const style = {
      position: 'absolute' as const,
      left: `${widget.position.x}px`,
      top: `${widget.position.y}px`,
      width: `${widget.position.width}px`,
      height: `${widget.position.height}px`,
      border: isEditMode ? '2px dashed #ccc' : 'none',
      borderRadius: '8px',
      backgroundColor: 'white',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
      padding: '16px',
      overflow: 'hidden'
    };

    switch (widget.type) {
      case 'chart':
        return (
          <div key={widget.id} style={style}>
            <AdvancedChart
              config={widget.config}
              onClick={(event, elements) => {
                // Handle chart interactions
                console.log('Chart clicked:', event, elements);
              }}
            />
          </div>
        );

      case 'metric':
        return (
          <div key={widget.id} style={style}>
            <MetricWidget
              title={widget.title}
              value={widget.config.value}
              change={widget.config.change}
              trend={widget.config.trend}
              icon={widget.config.icon}
            />
          </div>
        );

      case 'list':
        return (
          <div key={widget.id} style={style}>
            <ListWidget
              title={widget.title}
              items={widget.config.items}
              maxItems={widget.config.maxItems}
            />
          </div>
        );

      default:
        return (
          <div key={widget.id} style={style}>
            <div>Unsupported widget type: {widget.type}</div>
          </div>
        );
    }
  };

  return (
    <div className="interactive-dashboard">
      <div className="dashboard-header">
        <h2>{currentLayout.name}</h2>
        {editable && (
          <button onClick={() => setIsEditMode(!isEditMode)}>
            {isEditMode ? 'Save Layout' : 'Edit Layout'}
          </button>
        )}
      </div>

      <div className="dashboard-content" style={{ position: 'relative', height: '100vh' }}>
        {currentLayout.widgets.map(renderWidget)}
      </div>
    </div>
  );
};

// Metric Widget Component
const MetricWidget: React.FC<{
  title: string;
  value: number | string;
  change?: number;
  trend?: 'up' | 'down' | 'stable';
  icon?: string;
}> = ({ title, value, change, trend, icon }) => (
  <div className="metric-widget">
    <div className="metric-header">
      {icon && <span className="metric-icon">{icon}</span>}
      <h3>{title}</h3>
    </div>
    <div className="metric-value">{value}</div>
    {change !== undefined && (
      <div className={`metric-change ${trend}`}>
        <span className="change-value">
          {trend === 'up' ? '+' : trend === 'down' ? '-' : ''}{Math.abs(change)}%
        </span>
        <span className="change-indicator">
          {trend === 'up' ? '↗' : trend === 'down' ? '↘' : '→'}
        </span>
      </div>
    )}
  </div>
);

// List Widget Component
const ListWidget: React.FC<{
  title: string;
  items: any[];
  maxItems?: number;
}> = ({ title, items, maxItems = 5 }) => (
  <div className="list-widget">
    <h3>{title}</h3>
    <ul>
      {items.slice(0, maxItems).map((item, index) => (
        <li key={index}>
          <span className="item-title">{item.title}</span>
          {item.subtitle && <span className="item-subtitle">{item.subtitle}</span>}
        </li>
      ))}
      {items.length > maxItems && (
        <li className="show-more">
          +{items.length - maxItems} more items
        </li>
      )}
    </ul>
  </div>
);

// Data Table Component
export interface DataTableColumn {
  key: string;
  title: string;
  sortable?: boolean;
  filterable?: boolean;
  width?: number;
  render?: (value: any, record: any) => React.ReactNode;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  data: any[];
  pagination?: {
    pageSize: number;
    current: number;
    total: number;
    onChange: (page: number) => void;
  };
  sorting?: {
    sortBy: string;
    sortOrder: 'asc' | 'desc';
    onSort: (key: string) => void;
  };
  filtering?: {
    filters: Record<string, any>;
    onFilter: (filters: Record<string, any>) => void;
  };
  selectable?: boolean;
  onSelectionChange?: (selectedRows: any[]) => void;
  loading?: boolean;
  emptyText?: string;
}

export const DataTable: React.FC<DataTableProps> = ({
  columns,
  data,
  pagination,
  sorting,
  filtering,
  selectable = false,
  onSelectionChange,
  loading = false,
  emptyText = 'No data available'
}) => {
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(pagination?.current || 1);

  const handleRowSelect = (rowId: string, selected: boolean) => {
    const newSelection = new Set(selectedRows);
    if (selected) {
      newSelection.add(rowId);
    } else {
      newSelection.delete(rowId);
    }
    setSelectedRows(newSelection);
    onSelectionChange?.(Array.from(newSelection).map(id =>
      data.find(row => row.id === id)
    ));
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      const allIds = new Set(data.map(row => row.id));
      setSelectedRows(allIds);
      onSelectionChange?.(data);
    } else {
      setSelectedRows(new Set());
      onSelectionChange?.([]);
    }
  };

  const handleSort = (key: string) => {
    sorting?.onSort(key);
  };

  const renderCell = (column: DataTableColumn, record: any) => {
    const value = record[column.key];
    return column.render ? column.render(value, record) : value;
  };

  if (loading) {
    return <div className="data-table-loading">Loading...</div>;
  }

  if (data.length === 0) {
    return <div className="data-table-empty">{emptyText}</div>;
  }

  return (
    <div className="data-table">
      <table>
        <thead>
          <tr>
            {selectable && (
              <th className="selection-column">
                <input
                  type="checkbox"
                  checked={selectedRows.size === data.length}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                />
              </th>
            )}
            {columns.map(column => (
              <th
                key={column.key}
                style={{ width: column.width }}
                className={column.sortable ? 'sortable' : ''}
                onClick={() => column.sortable && handleSort(column.key)}
              >
                {column.title}
                {sorting?.sortBy === column.key && (
                  <span className="sort-indicator">
                    {sorting.sortOrder === 'asc' ? '↑' : '↓'}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((record, index) => (
            <tr key={record.id || index}>
              {selectable && (
                <td className="selection-column">
                  <input
                    type="checkbox"
                    checked={selectedRows.has(record.id)}
                    onChange={(e) => handleRowSelect(record.id, e.target.checked)}
                  />
                </td>
              )}
              {columns.map(column => (
                <td key={column.key}>
                  {renderCell(column, record)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {pagination && (
        <div className="pagination">
          <button
            disabled={currentPage === 1}
            onClick={() => {
              setCurrentPage(currentPage - 1);
              pagination.onChange(currentPage - 1);
            }}
          >
            Previous
          </button>
          <span>
            Page {currentPage} of {Math.ceil(pagination.total / pagination.pageSize)}
          </span>
          <button
            disabled={currentPage === Math.ceil(pagination.total / pagination.pageSize)}
            onClick={() => {
              setCurrentPage(currentPage + 1);
              pagination.onChange(currentPage + 1);
            }}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
