import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Chart as ChartJS, registerables } from 'chart.js';
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  RadialLinearScale,
  Filler
} from 'chart.js';
import { Line, Bar, Pie, Doughnut, Radar, Scatter, Bubble } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  RadialLinearScale,
  Filler,
  ...registerables
);

export interface DataPoint {
  x: number | string | Date;
  y: number;
  label?: string;
  color?: string;
  size?: number;
  metadata?: any;
}

export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[] | DataPoint[];
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
    fill?: boolean;
    tension?: number;
    pointRadius?: number;
    pointHoverRadius?: number;
  }[];
}

export interface ChartOptions {
  responsive?: boolean;
  maintainAspectRatio?: boolean;
  plugins?: {
    title?: {
      display?: boolean;
      text?: string;
      font?: any;
      padding?: any;
    };
    legend?: {
      display?: boolean;
      position?: 'top' | 'bottom' | 'left' | 'right';
      labels?: any;
    };
    tooltip?: {
      enabled?: boolean;
      mode?: string;
      intersect?: boolean;
      callbacks?: any;
    };
  };
  scales?: any;
  animation?: {
    duration?: number;
    easing?: string;
  };
  interaction?: {
    mode?: string;
    intersect?: boolean;
  };
}

export interface AdvancedChartProps {
  type: 'line' | 'bar' | 'pie' | 'doughnut' | 'radar' | 'scatter' | 'bubble' | 'area' | 'mixed';
  data: ChartData;
  options?: ChartOptions;
  width?: number;
  height?: number;
  className?: string;
  onPointClick?: (point: DataPoint, datasetIndex: number, index: number) => void;
  onLegendClick?: (legendItem: any) => void;
  loading?: boolean;
  error?: string;
  emptyStateMessage?: string;
}

export const AdvancedChart: React.FC<AdvancedChartProps> = ({
  type,
  data,
  options = {},
  width,
  height,
  className = '',
  onPointClick,
  onLegendClick,
  loading = false,
  error,
  emptyStateMessage = 'No data available'
}) => {
  const chartRef = useRef<any>(null);
  const [isEmpty, setIsEmpty] = useState(false);

  useEffect(() => {
    const hasData = data.datasets.some(dataset =>
      Array.isArray(dataset.data) && dataset.data.length > 0
    );
    setIsEmpty(!hasData);
  }, [data]);

  const defaultOptions: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: false,
      },
      legend: {
        display: true,
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 20,
          font: {
            size: 12,
            weight: '500'
          }
        }
      },
      tooltip: {
        enabled: true,
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#fff',
        bodyColor: '#fff',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        cornerRadius: 8,
        displayColors: true,
        callbacks: {
          label: function(context: any) {
            let label = context.dataset.label || '';
            if (label) {
              label += ': ';
            }
            if (context.parsed.y !== null) {
              label += new Intl.NumberFormat().format(context.parsed.y);
            }
            return label;
          }
        }
      }
    },
    animation: {
      duration: 1000,
      easing: 'easeInOutQuart'
    },
    interaction: {
      mode: 'nearest',
      intersect: false
    }
  };

  const mergedOptions = useMemo(() => ({
    ...defaultOptions,
    ...options,
    plugins: {
      ...defaultOptions.plugins,
      ...options.plugins
    }
  }), [options]);

  const handleClick = (event: any) => {
    if (!chartRef.current || !onPointClick) return;

    const chart = chartRef.current;
    const canvasPosition = Chart.helpers.getRelativePosition(event, chart);

    const dataX = chart.scales.x.getValueForPixel(canvasPosition.x);
    const dataY = chart.scales.y.getValueForPixel(canvasPosition.y);

    // Find the closest point
    chart.data.datasets.forEach((dataset: any, datasetIndex: number) => {
      dataset.data.forEach((point: any, index: number) => {
        if (typeof point === 'object' && point.x && point.y) {
          const distance = Math.sqrt(
            Math.pow(point.x - dataX, 2) + Math.pow(point.y - dataY, 2)
          );

          if (distance < 10) { // 10 pixel threshold
            onPointClick(point, datasetIndex, index);
          }
        }
      });
    });
  };

  const renderChart = () => {
    const chartProps = {
      ref: chartRef,
      data,
      options: mergedOptions,
      width,
      height,
      onClick: handleClick
    };

    switch (type) {
      case 'line':
      case 'area':
        return <Line {...chartProps} />;
      case 'bar':
        return <Bar {...chartProps} />;
      case 'pie':
        return <Pie {...chartProps} />;
      case 'doughnut':
        return <Doughnut {...chartProps} />;
      case 'radar':
        return <Radar {...chartProps} />;
      case 'scatter':
        return <Scatter {...chartProps} />;
      case 'bubble':
        return <Bubble {...chartProps} />;
      case 'mixed':
        // For mixed charts, use the first dataset type or default to line
        return <Line {...chartProps} />;
      default:
        return <Line {...chartProps} />;
    }
  };

  if (loading) {
    return (
      <div className={`advanced-chart-loading ${className}`} style={{ width, height }}>
        <div className="chart-loading-spinner">
          <div className="spinner"></div>
          <p>Loading chart data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`advanced-chart-error ${className}`} style={{ width, height }}>
        <div className="chart-error-content">
          <div className="error-icon">⚠️</div>
          <p className="error-message">{error}</p>
          <button className="retry-button" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className={`advanced-chart-empty ${className}`} style={{ width, height }}>
        <div className="chart-empty-content">
          <div className="empty-icon">📊</div>
          <p className="empty-message">{emptyStateMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`advanced-chart-container ${className}`} style={{ width, height }}>
      {renderChart()}
    </div>
  );
};

export interface MetricCardProps {
  title: string;
  value: number | string;
  previousValue?: number;
  format?: 'number' | 'currency' | 'percentage' | 'time';
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: number;
  icon?: React.ReactNode;
  color?: string;
  loading?: boolean;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  previousValue,
  format = 'number',
  trend,
  trendValue,
  icon,
  color = '#3b82f6',
  loading = false,
  onClick
}) => {
  const formatValue = (val: number | string) => {
    if (typeof val === 'string') return val;

    switch (format) {
      case 'currency':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD'
        }).format(val);
      case 'percentage':
        return `${val.toFixed(1)}%`;
      case 'time':
        return `${val}m`; // Assuming minutes
      default:
        return new Intl.NumberFormat().format(val);
    }
  };

  const calculateTrend = () => {
    if (!previousValue || !trendValue) return null;

    const change = ((value as number) - previousValue) / previousValue * 100;
    const isPositive = change > 0;

    return {
      value: Math.abs(change),
      isPositive,
      icon: isPositive ? '↗️' : '↘️',
      color: isPositive ? '#10b981' : '#ef4444'
    };
  };

  const trendData = calculateTrend();

  if (loading) {
    return (
      <div className="metric-card metric-card-loading" onClick={onClick}>
        <div className="metric-card-header">
          <div className="metric-loading-shimmer"></div>
          <div className="metric-loading-shimmer metric-loading-shimmer-small"></div>
        </div>
        <div className="metric-card-body">
          <div className="metric-loading-shimmer metric-loading-shimmer-large"></div>
          <div className="metric-loading-shimmer metric-loading-shimmer-medium"></div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="metric-card"
      style={{ '--accent-color': color } as React.CSSProperties}
      onClick={onClick}
    >
      <div className="metric-card-header">
        <h3 className="metric-title">{title}</h3>
        {icon && <div className="metric-icon">{icon}</div>}
      </div>

      <div className="metric-card-body">
        <div className="metric-value">{formatValue(value)}</div>

        {(trendData || trend) && (
          <div className="metric-trend" style={{ color: trendData?.color }}>
            <span className="trend-icon">
              {trendData?.icon || (trend === 'up' ? '↗️' : trend === 'down' ? '↘️' : '→')}
            </span>
            <span className="trend-value">
              {trendData ? `${trendData.value.toFixed(1)}%` : `${trendValue}%`}
            </span>
            <span className="trend-label">vs last period</span>
          </div>
        )}
      </div>
    </div>
  );
};

export interface DataTableProps {
  columns: {
    key: string;
    title: string;
    sortable?: boolean;
    filterable?: boolean;
    width?: number;
    render?: (value: any, record: any) => React.ReactNode;
  }[];
  data: any[];
  loading?: boolean;
  pagination?: {
    current: number;
    pageSize: number;
    total: number;
    showSizeChanger?: boolean;
    showQuickJumper?: boolean;
    onChange?: (page: number, pageSize: number) => void;
  };
  onRowClick?: (record: any, index: number) => void;
  onSort?: (key: string, order: 'asc' | 'desc') => void;
  onFilter?: (filters: Record<string, any>) => void;
  rowSelection?: {
    selectedRowKeys: string[];
    onChange: (selectedRowKeys: string[]) => void;
    type?: 'checkbox' | 'radio';
  };
  expandable?: {
    expandedRowRender: (record: any) => React.ReactNode;
    expandedRowKeys?: string[];
    onExpand?: (expanded: boolean, record: any) => void;
  };
}

export const DataTable: React.FC<DataTableProps> = ({
  columns,
  data,
  loading = false,
  pagination,
  onRowClick,
  onSort,
  onFilter,
  rowSelection,
  expandable
}) => {
  const [sortConfig, setSortConfig] = useState<{ key: string; order: 'asc' | 'desc' } | null>(null);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const handleSort = (key: string) => {
    const order = sortConfig?.key === key && sortConfig.order === 'asc' ? 'desc' : 'asc';
    setSortConfig({ key, order });
    onSort?.(key, order);
  };

  const handleFilter = (key: string, value: any) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilter?.(newFilters);
  };

  const handleRowSelect = (key: string, checked: boolean) => {
    const newSelected = new Set(selectedRows);
    if (checked) {
      newSelected.add(key);
    } else {
      newSelected.delete(key);
    }
    setSelectedRows(newSelected);
    rowSelection?.onChange(Array.from(newSelected));
  };

  const handleRowExpand = (key: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedRows(newExpanded);
  };

  const renderCell = (column: DataTableProps['columns'][0], record: any, index: number) => {
    const value = record[column.key];

    if (column.render) {
      return column.render(value, record);
    }

    return <span>{value}</span>;
  };

  if (loading) {
    return (
      <div className="data-table-loading">
        <div className="table-loading-shimmer">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="table-row-loading">
              {columns.map((_, j) => (
                <div key={j} className="table-cell-loading"></div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="advanced-data-table">
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              {rowSelection && (
                <th className="selection-column">
                  {rowSelection.type === 'checkbox' && (
                    <input
                      type="checkbox"
                      checked={selectedRows.size === data.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          const allKeys = data.map((_, i) => `row-${i}`);
                          setSelectedRows(new Set(allKeys));
                          rowSelection.onChange(allKeys);
                        } else {
                          setSelectedRows(new Set());
                          rowSelection.onChange([]);
                        }
                      }}
                    />
                  )}
                </th>
              )}
              {expandable && <th className="expand-column"></th>}
              {columns.map(column => (
                <th
                  key={column.key}
                  style={{ width: column.width }}
                  className={column.sortable ? 'sortable' : ''}
                  onClick={() => column.sortable && handleSort(column.key)}
                >
                  <div className="header-content">
                    <span className="header-title">{column.title}</span>
                    {column.sortable && (
                      <span className="sort-icon">
                        {sortConfig?.key === column.key ? (
                          sortConfig.order === 'asc' ? '↑' : '↓'
                        ) : '↕'}
                      </span>
                    )}
                  </div>
                  {column.filterable && (
                    <div className="filter-input">
                      <input
                        type="text"
                        placeholder={`Filter ${column.title}`}
                        onChange={(e) => handleFilter(column.key, e.target.value)}
                      />
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((record, index) => {
              const rowKey = `row-${index}`;
              const isSelected = selectedRows.has(rowKey);
              const isExpanded = expandedRows.has(rowKey);

              return (
                <React.Fragment key={rowKey}>
                  <tr
                    className={`${isSelected ? 'selected' : ''} ${onRowClick ? 'clickable' : ''}`}
                    onClick={() => onRowClick?.(record, index)}
                  >
                    {rowSelection && (
                      <td className="selection-column">
                        <input
                          type={rowSelection.type || 'checkbox'}
                          checked={isSelected}
                          onChange={(e) => handleRowSelect(rowKey, e.target.checked)}
                        />
                      </td>
                    )}
                    {expandable && (
                      <td className="expand-column">
                        <button
                          className="expand-button"
                          onClick={() => handleRowExpand(rowKey)}
                        >
                          {isExpanded ? '▼' : '▶'}
                        </button>
                      </td>
                    )}
                    {columns.map(column => (
                      <td key={column.key}>
                        {renderCell(column, record, index)}
                      </td>
                    ))}
                  </tr>
                  {expandable && isExpanded && (
                    <tr className="expanded-row">
                      <td colSpan={columns.length + (rowSelection ? 1 : 0) + (expandable ? 1 : 0)}>
                        <div className="expanded-content">
                          {expandable.expandedRowRender(record)}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="table-pagination">
          <div className="pagination-info">
            Showing {(pagination.current - 1) * pagination.pageSize + 1} to{' '}
            {Math.min(pagination.current * pagination.pageSize, pagination.total)} of{' '}
            {pagination.total} entries
          </div>

          <div className="pagination-controls">
            <button
              className="pagination-button"
              disabled={pagination.current === 1}
              onClick={() => pagination.onChange?.(pagination.current - 1, pagination.pageSize)}
            >
              Previous
            </button>

            <span className="pagination-current">
              Page {pagination.current} of {Math.ceil(pagination.total / pagination.pageSize)}
            </span>

            <button
              className="pagination-button"
              disabled={pagination.current === Math.ceil(pagination.total / pagination.pageSize)}
              onClick={() => pagination.onChange?.(pagination.current + 1, pagination.pageSize)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export interface DashboardGridProps {
  children: React.ReactNode;
  columns?: number;
  gap?: number;
  responsive?: boolean;
  className?: string;
}

export const DashboardGrid: React.FC<DashboardGridProps> = ({
  children,
  columns = 3,
  gap = 20,
  responsive = true,
  className = ''
}) => {
  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: responsive
      ? `repeat(auto-fit, minmax(300px, 1fr))`
      : `repeat(${columns}, 1fr)`,
    gap: `${gap}px`,
    width: '100%'
  };

  return (
    <div
      className={`dashboard-grid ${className}`}
      style={gridStyle}
    >
      {children}
    </div>
  );
};

export interface HeatmapProps {
  data: number[][];
  xLabels: string[];
  yLabels: string[];
  colors?: string[];
  onCellClick?: (x: number, y: number, value: number) => void;
  tooltipFormatter?: (value: number, x: number, y: number) => string;
}

export const Heatmap: React.FC<HeatmapProps> = ({
  data,
  xLabels,
  yLabels,
  colors = ['#f7fbff', '#08306b'],
  onCellClick,
  tooltipFormatter
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null);

  const getColor = (value: number, min: number, max: number) => {
    if (max === min) return colors[0];

    const ratio = (value - min) / (max - min);
    const colorIndex = Math.floor(ratio * (colors.length - 1));

    return colors[colorIndex];
  };

  const flattenedData = data.flat();
  const minValue = Math.min(...flattenedData);
  const maxValue = Math.max(...flattenedData);

  const cellSize = 40;
  const padding = 60;

  return (
    <div className="heatmap-container">
      <svg
        width={xLabels.length * cellSize + padding}
        height={yLabels.length * cellSize + padding}
        className="heatmap-svg"
      >
        {/* Y-axis labels */}
        {yLabels.map((label, index) => (
          <text
            key={`y-${index}`}
            x={padding - 10}
            y={index * cellSize + padding + cellSize / 2}
            textAnchor="end"
            dominantBaseline="middle"
            className="axis-label"
          >
            {label}
          </text>
        ))}

        {/* X-axis labels */}
        {xLabels.map((label, index) => (
          <text
            key={`x-${index}`}
            x={index * cellSize + padding + cellSize / 2}
            y={padding - 10}
            textAnchor="middle"
            dominantBaseline="hanging"
            className="axis-label"
            transform={`rotate(-45, ${index * cellSize + padding + cellSize / 2}, ${padding - 10})`}
          >
            {label}
          </text>
        ))}

        {/* Heatmap cells */}
        {data.map((row, y) =>
          row.map((value, x) => (
            <rect
              key={`${x}-${y}`}
              x={x * cellSize + padding}
              y={y * cellSize + padding}
              width={cellSize}
              height={cellSize}
              fill={getColor(value, minValue, maxValue)}
              stroke="#fff"
              strokeWidth={1}
              className="heatmap-cell"
              onMouseEnter={() => setHoveredCell({ x, y })}
              onMouseLeave={() => setHoveredCell(null)}
              onClick={() => onCellClick?.(x, y, value)}
            />
          ))
        )}

        {/* Tooltip */}
        {hoveredCell && (
          <g className="heatmap-tooltip">
            <rect
              x={hoveredCell.x * cellSize + padding + cellSize / 2 - 50}
              y={hoveredCell.y * cellSize + padding - 30}
              width={100}
              height={25}
              fill="rgba(0, 0, 0, 0.8)"
              rx={4}
            />
            <text
              x={hoveredCell.x * cellSize + padding + cellSize / 2}
              y={hoveredCell.y * cellSize + padding - 15}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#fff"
              fontSize="12"
            >
              {tooltipFormatter
                ? tooltipFormatter(data[hoveredCell.y][hoveredCell.x], hoveredCell.x, hoveredCell.y)
                : data[hoveredCell.y][hoveredCell.x].toFixed(2)
              }
            </text>
          </g>
        )}
      </svg>

      {/* Color legend */}
      <div className="heatmap-legend">
        <div className="legend-gradient">
          {colors.map((color, index) => (
            <div
              key={index}
              className="legend-color"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <div className="legend-labels">
          <span>{minValue.toFixed(2)}</span>
          <span>{maxValue.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
};

export interface RealTimeChartProps extends Omit<AdvancedChartProps, 'data'> {
  dataStream: () => Promise<ChartData>;
  updateInterval?: number;
  maxDataPoints?: number;
}

export const RealTimeChart: React.FC<RealTimeChartProps> = ({
  dataStream,
  updateInterval = 5000,
  maxDataPoints = 50,
  ...chartProps
}) => {
  const [data, setData] = useState<ChartData>({ labels: [], datasets: [] });
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    const fetchData = async () => {
      try {
        const newData = await dataStream();
        setData(prevData => {
          // Merge new data with existing data, maintaining maxDataPoints
          const mergedLabels = [...prevData.labels, ...newData.labels].slice(-maxDataPoints);
          const mergedDatasets = newData.datasets.map((newDataset, index) => {
            const existingDataset = prevData.datasets[index];
            const mergedData = [
              ...(existingDataset?.data || []),
              ...newDataset.data
            ].slice(-maxDataPoints);

            return {
              ...newDataset,
              data: mergedData
            };
          });

          return {
            labels: mergedLabels,
            datasets: mergedDatasets
          };
        });
      } catch (error) {
        console.error('Failed to fetch real-time data:', error);
      }
    };

    setIsStreaming(true);
    fetchData(); // Initial fetch
    intervalId = setInterval(fetchData, updateInterval);

    return () => {
      setIsStreaming(false);
      clearInterval(intervalId);
    };
  }, [dataStream, updateInterval, maxDataPoints]);

  return (
    <div className="real-time-chart-container">
      <div className="real-time-indicator">
        <div className={`status-indicator ${isStreaming ? 'active' : 'inactive'}`}></div>
        <span>{isStreaming ? 'Live' : 'Disconnected'}</span>
      </div>
      <AdvancedChart
        {...chartProps}
        data={data}
      />
    </div>
  );
};
