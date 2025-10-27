import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Calendar, Download, Filter } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const AnalyticsPage: React.FC = () => {
  const { appData } = useApp();
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'year'>('month');
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    // Mock analytics data - in real app this would come from the analytics service
    setAnalytics({
      totalTasks: 156,
      completedTasks: 134,
      completionRate: 86,
      totalFocusTime: 1240, // minutes
      averageSessionLength: 45,
      productivityScore: 82,
      weeklyTrend: [
        { week: 'Week 1', tasks: 32, time: 280 },
        { week: 'Week 2', tasks: 38, time: 320 },
        { week: 'Week 3', tasks: 35, time: 310 },
        { week: 'Week 4', tasks: 29, time: 330 }
      ]
    });
  }, [timeRange]);

  const exportData = () => {
    // Mock export functionality
    console.log('Exporting analytics data...');
  };

  return (
    <div className="page analytics-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Track your productivity patterns and gain insights.</p>
        </div>
        <div className="page-actions">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="time-range-select"
          >
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
          </select>
          <button className="btn btn-outline" onClick={exportData}>
            <Download size={16} />
            Export
          </button>
        </div>
      </div>

      {analytics && (
        <>
          {/* Key Metrics */}
          <div className="content-grid metrics-grid">
            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon">
                  <BarChart3 className="text-primary" size={24} />
                </div>
                <div className="metric-info">
                  <h3 className="metric-title">Total Tasks</h3>
                  <div className="metric-value">{analytics.totalTasks}</div>
                  <div className="metric-change positive">+12%</div>
                </div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon">
                  <TrendingUp className="text-success" size={24} />
                </div>
                <div className="metric-info">
                  <h3 className="metric-title">Completion Rate</h3>
                  <div className="metric-value">{analytics.completionRate}%</div>
                  <div className="metric-change positive">+5%</div>
                </div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon">
                  <Calendar className="text-info" size={24} />
                </div>
                <div className="metric-info">
                  <h3 className="metric-title">Focus Time</h3>
                  <div className="metric-value">{Math.round(analytics.totalFocusTime / 60)}h</div>
                  <div className="metric-change positive">+2.5h</div>
                </div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon">
                  <BarChart3 className="text-warning" size={24} />
                </div>
                <div className="metric-info">
                  <h3 className="metric-title">Productivity Score</h3>
                  <div className="metric-value">{analytics.productivityScore}</div>
                  <div className="metric-change positive">+8</div>
                </div>
              </div>
            </div>
          </div>

          {/* Charts and Trends */}
          <div className="analytics-charts">
            <div className="content-card chart-card">
              <div className="chart-header">
                <h3>Weekly Performance</h3>
              </div>
              <div className="chart-placeholder">
                {/* Chart would be implemented with Chart.js or similar */}
                <div className="mock-chart">
                  {analytics.weeklyTrend.map((week: any, index: number) => (
                    <div key={index} className="chart-bar">
                      <div
                        className="bar-fill"
                        style={{ height: `${(week.tasks / 40) * 100}%` }}
                      ></div>
                      <span className="bar-label">{week.week}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="content-card insights-card">
              <div className="chart-header">
                <h3>Key Insights</h3>
              </div>
              <div className="insights-list">
                <div className="insight-item positive">
                  <TrendingUp size={16} />
                  <div>
                    <strong>Peak Performance:</strong> Your most productive hours are 9 AM - 11 AM
                  </div>
                </div>
                <div className="insight-item info">
                  <BarChart3 size={16} />
                  <div>
                    <strong>Task Completion:</strong> You complete 86% of started tasks
                  </div>
                </div>
                <div className="insight-item warning">
                  <Calendar size={16} />
                  <div>
                    <strong>Focus Sessions:</strong> Consider longer sessions for complex tasks
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
