import { User, Task, Project } from '../types';
import { format, parseISO } from 'date-fns';

export interface LogEntry {
  id: string;
  timestamp: Date;
  level: 'debug' | 'info' | 'warn' | 'error' | 'critical' | 'trace';
  category: 'system' | 'user' | 'security' | 'performance' | 'business' | 'audit' | 'error';
  message: string;
  details?: Record<string, any>;
  context: {
    userId?: string;
    sessionId?: string;
    requestId?: string;
    component: string;
    operation: string;
    ipAddress?: string;
    userAgent?: string;
  };
  metadata: {
    correlationId?: string;
    traceId?: string;
    spanId?: string;
    tags: string[];
    environment: 'development' | 'staging' | 'production';
    version: string;
    hostname: string;
  };
  stackTrace?: string;
  duration?: number;
  error?: {
    name: string;
    message: string;
    code?: string;
    stack?: string;
  };
}

export interface LogQuery {
  level?: LogEntry['level'][];
  category?: LogEntry['category'][];
  component?: string;
  userId?: string;
  startDate?: Date;
  endDate?: Date;
  searchTerm?: string;
  tags?: string[];
  correlationId?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'timestamp' | 'level' | 'category';
  sortOrder?: 'asc' | 'desc';
}

export interface LogAnalysis {
  summary: {
    totalLogs: number;
    errorRate: number;
    warningRate: number;
    averageResponseTime?: number;
    uniqueUsers: number;
    topComponents: Array<{ component: string; count: number }>;
    topErrors: Array<{ error: string; count: number; lastOccurred: Date }>;
  };
  trends: {
    hourly: Array<{ hour: string; count: number; errors: number }>;
    daily: Array<{ date: string; count: number; errors: number }>;
    weekly: Array<{ week: string; count: number; errors: number }>;
  };
  patterns: {
    frequentSequences: Array<{ sequence: string[]; count: number; impact: 'low' | 'medium' | 'high' }>;
    anomalies: Array<{ description: string; confidence: number; firstSeen: Date; lastSeen: Date }>;
    correlations: Array<{ event1: string; event2: string; correlation: number; significance: number }>;
  };
  recommendations: Array<{
    type: 'performance' | 'reliability' | 'security' | 'maintenance';
    priority: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
    evidence: string[];
    actionItems: string[];
  }>;
}

export interface MonitoringDashboard {
  id: string;
  name: string;
  description: string;
  widgets: MonitoringWidget[];
  refreshInterval: number; // seconds
  permissions: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MonitoringWidget {
  id: string;
  type: 'metric_chart' | 'log_table' | 'error_summary' | 'performance_trend' | 'user_activity' | 'system_health';
  title: string;
  position: { x: number; y: number; width: number; height: number };
  config: {
    dataSource: string;
    filters: LogQuery;
    chartType?: 'line' | 'bar' | 'pie' | 'table';
    timeRange?: { start: Date; end: Date };
    refreshRate?: number;
    aggregation?: 'count' | 'avg' | 'sum' | 'min' | 'max';
    groupBy?: string[];
  };
  alerts?: {
    enabled: boolean;
    conditions: Array<{
      metric: string;
      operator: '>' | '<' | '>=' | '<=' | '==' | '!=';
      value: number;
      severity: 'info' | 'warning' | 'error' | 'critical';
    }>;
  };
}

export interface LogAlert {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  conditions: {
    query: LogQuery;
    threshold: {
      count: number;
      timeWindow: number; // minutes
      operator: '>' | '<' | '>=' | '<=';
    };
  };
  actions: Array<{
    type: 'email' | 'slack' | 'webhook' | 'sms' | 'internal_notification';
    recipients: string[];
    template: string;
    cooldown: number; // minutes between alerts
  }>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  lastTriggered?: Date;
  triggerCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LogRetentionPolicy {
  id: string;
  name: string;
  description: string;
  categories: LogEntry['category'][];
  retentionPeriod: number; // days
  compression: {
    enabled: boolean;
    algorithm: 'gzip' | 'lz4' | 'zstd';
    level: number;
  };
  archiving: {
    enabled: boolean;
    destination: string;
    schedule: 'daily' | 'weekly' | 'monthly';
  };
  cleanup: {
    enabled: boolean;
    batchSize: number;
    schedule: string; // cron expression
  };
  exceptions: {
    criticalEvents: boolean;
    securityEvents: boolean;
    auditEvents: boolean;
  };
}

export interface LogExport {
  id: string;
  name: string;
  description: string;
  query: LogQuery;
  format: 'json' | 'csv' | 'xml' | 'parquet' | 'elasticsearch';
  compression: boolean;
  destination: {
    type: 'file' | 's3' | 'gcs' | 'azure' | 'http';
    path: string;
    credentials?: Record<string, string>;
  };
  schedule?: {
    enabled: boolean;
    frequency: 'hourly' | 'daily' | 'weekly' | 'monthly';
    time: string; // HH:MM format
  };
  retention: number; // days to keep exported files
  lastRun?: Date;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

export class LoggingService {
  private logs: LogEntry[] = [];
  private alerts: LogAlert[] = [];
  private dashboards: MonitoringDashboard[] = [];
  private retentionPolicies: LogRetentionPolicy[] = [];
  private exports: LogExport[] = [];
  private logBuffer: LogEntry[] = [];
  private bufferSize: number = 1000;
  private flushInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.initializeLogging();
    this.startBackgroundTasks();
  }

  // Core Logging Methods
  async log(entry: Omit<LogEntry, 'id' | 'timestamp'>): Promise<void> {
    const logEntry: LogEntry = {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date()
    };

    // Add to buffer for batch processing
    this.logBuffer.push(logEntry);

    // Immediate logging for critical errors
    if (entry.level === 'critical' || entry.level === 'error') {
      await this.processLogEntry(logEntry);
    }

    // Flush buffer if full
    if (this.logBuffer.length >= this.bufferSize) {
      await this.flushLogBuffer();
    }

    // Check alerts
    await this.checkAlerts(logEntry);
  }

  async debug(message: string, context?: Partial<LogEntry['context']>, details?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'debug',
      category: 'system',
      message,
      context: { component: 'application', operation: 'debug', ...context },
      metadata: { tags: [], environment: 'development', version: '1.0.0', hostname: 'localhost' },
      details
    });
  }

  async info(message: string, context?: Partial<LogEntry['context']>, details?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'info',
      category: 'system',
      message,
      context: { component: 'application', operation: 'info', ...context },
      metadata: { tags: [], environment: 'production', version: '1.0.0', hostname: 'localhost' },
      details
    });
  }

  async warn(message: string, context?: Partial<LogEntry['context']>, details?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'warn',
      category: 'system',
      message,
      context: { component: 'application', operation: 'warning', ...context },
      metadata: { tags: ['warning'], environment: 'production', version: '1.0.0', hostname: 'localhost' },
      details
    });
  }

  async error(message: string, error?: Error, context?: Partial<LogEntry['context']>, details?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'error',
      category: 'error',
      message,
      context: { component: 'application', operation: 'error', ...context },
      metadata: { tags: ['error'], environment: 'production', version: '1.0.0', hostname: 'localhost' },
      error: error ? {
        name: error.name,
        message: error.message,
        code: (error as any).code,
        stack: error.stack
      } : undefined,
      stackTrace: error?.stack,
      details
    });
  }

  async critical(message: string, error?: Error, context?: Partial<LogEntry['context']>, details?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'critical',
      category: 'error',
      message,
      context: { component: 'application', operation: 'critical', ...context },
      metadata: { tags: ['critical'], environment: 'production', version: '1.0.0', hostname: 'localhost' },
      error: error ? {
        name: error.name,
        message: error.message,
        code: (error as any).code,
        stack: error.stack
      } : undefined,
      stackTrace: error?.stack,
      details
    });
  }

  // Log Querying and Analysis
  async queryLogs(query: LogQuery): Promise<{ logs: LogEntry[]; total: number; hasMore: boolean }> {
    let filteredLogs = this.logs;

    // Apply filters
    if (query.level && query.level.length > 0) {
      filteredLogs = filteredLogs.filter(log => query.level!.includes(log.level));
    }

    if (query.category && query.category.length > 0) {
      filteredLogs = filteredLogs.filter(log => query.category!.includes(log.category));
    }

    if (query.component) {
      filteredLogs = filteredLogs.filter(log => log.context.component === query.component);
    }

    if (query.userId) {
      filteredLogs = filteredLogs.filter(log => log.context.userId === query.userId);
    }

    if (query.startDate) {
      filteredLogs = filteredLogs.filter(log => log.timestamp >= query.startDate!);
    }

    if (query.endDate) {
      filteredLogs = filteredLogs.filter(log => log.timestamp <= query.endDate!);
    }

    if (query.searchTerm) {
      const searchTerm = query.searchTerm.toLowerCase();
      filteredLogs = filteredLogs.filter(log =>
        log.message.toLowerCase().includes(searchTerm) ||
        JSON.stringify(log.details).toLowerCase().includes(searchTerm)
      );
    }

    if (query.tags && query.tags.length > 0) {
      filteredLogs = filteredLogs.filter(log =>
        query.tags!.some(tag => log.metadata.tags.includes(tag))
      );
    }

    if (query.correlationId) {
      filteredLogs = filteredLogs.filter(log => log.metadata.correlationId === query.correlationId);
    }

    // Apply sorting
    const sortBy = query.sortBy || 'timestamp';
    const sortOrder = query.sortOrder || 'desc';

    filteredLogs.sort((a, b) => {
      let aValue: any = a[sortBy];
      let bValue: any = b[sortBy];

      if (sortBy === 'timestamp') {
        aValue = aValue.getTime();
        bValue = bValue.getTime();
      }

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    // Apply pagination
    const offset = query.offset || 0;
    const limit = query.limit || 100;
    const paginatedLogs = filteredLogs.slice(offset, offset + limit);
    const hasMore = offset + limit < filteredLogs.length;

    return {
      logs: paginatedLogs,
      total: filteredLogs.length,
      hasMore
    };
  }

  async analyzeLogs(query: LogQuery, timeRange: { start: Date; end: Date }): Promise<LogAnalysis> {
    // Get logs for analysis
    const { logs } = await this.queryLogs({ ...query, startDate: timeRange.start, endDate: timeRange.end });

    const analysis: LogAnalysis = {
      summary: this.generateLogSummary(logs),
      trends: this.analyzeLogTrends(logs, timeRange),
      patterns: await this.analyzeLogPatterns(logs),
      recommendations: this.generateLogRecommendations(logs)
    };

    return analysis;
  }

  // Alert Management
  async createAlert(alert: Omit<LogAlert, 'id' | 'lastTriggered' | 'triggerCount' | 'createdAt' | 'updatedAt'>): Promise<LogAlert> {
    const logAlert: LogAlert = {
      ...alert,
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      lastTriggered: undefined,
      triggerCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.alerts.push(logAlert);
    return logAlert;
  }

  async updateAlert(alertId: string, updates: Partial<LogAlert>): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      Object.assign(alert, { ...updates, updatedAt: new Date() });
    }
  }

  async deleteAlert(alertId: string): Promise<void> {
    const index = this.alerts.findIndex(a => a.id === alertId);
    if (index !== -1) {
      this.alerts.splice(index, 1);
    }
  }

  getAlerts(): LogAlert[] {
    return this.alerts;
  }

  // Monitoring Dashboard Management
  async createDashboard(dashboard: Omit<MonitoringDashboard, 'id' | 'createdAt' | 'updatedAt'>): Promise<MonitoringDashboard> {
    const monitoringDashboard: MonitoringDashboard = {
      ...dashboard,
      id: `dashboard_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.dashboards.push(monitoringDashboard);
    return monitoringDashboard;
  }

  async updateDashboard(dashboardId: string, updates: Partial<MonitoringDashboard>): Promise<void> {
    const dashboard = this.dashboards.find(d => d.id === dashboardId);
    if (dashboard) {
      Object.assign(dashboard, { ...updates, updatedAt: new Date() });
    }
  }

  getDashboards(): MonitoringDashboard[] {
    return this.dashboards;
  }

  async getDashboardData(dashboardId: string): Promise<Record<string, any>> {
    const dashboard = this.dashboards.find(d => d.id === dashboardId);
    if (!dashboard) throw new Error('Dashboard not found');

    const data: Record<string, any> = {};

    for (const widget of dashboard.widgets) {
      data[widget.id] = await this.getWidgetData(widget);
    }

    return data;
  }

  // Log Retention and Archiving
  async createRetentionPolicy(policy: Omit<LogRetentionPolicy, 'id'>): Promise<LogRetentionPolicy> {
    const retentionPolicy: LogRetentionPolicy = {
      ...policy,
      id: `policy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.retentionPolicies.push(retentionPolicy);
    return retentionPolicy;
  }

  async applyRetentionPolicies(): Promise<void> {
    for (const policy of this.retentionPolicies) {
      await this.applyRetentionPolicy(policy);
    }
  }

  // Log Export Management
  async createExport(exportConfig: Omit<LogExport, 'id' | 'lastRun' | 'status' | 'createdAt' | 'updatedAt'>): Promise<LogExport> {
    const logExport: LogExport = {
      ...exportConfig,
      id: `export_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      lastRun: undefined,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.exports.push(logExport);
    return logExport;
  }

  async runExport(exportId: string): Promise<void> {
    const exportConfig = this.exports.find(e => e.id === exportId);
    if (!exportConfig) throw new Error('Export configuration not found');

    exportConfig.status = 'running';
    exportConfig.lastRun = new Date();

    try {
      const { logs } = await this.queryLogs(exportConfig.query);
      const formattedData = this.formatExportData(logs, exportConfig.format);

      if (exportConfig.compression) {
        // Apply compression
      }

      await this.saveExportData(formattedData, exportConfig.destination);

      exportConfig.status = 'completed';
    } catch (error) {
      exportConfig.status = 'failed';
      throw error;
    }

    exportConfig.updatedAt = new Date();
  }

  // Performance and Health Monitoring
  async getSystemHealth(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    uptime: number;
    memory: { used: number; total: number; percentage: number };
    logs: { total: number; errors: number; warnings: number; lastHour: number };
    alerts: { active: number; critical: number; last24h: number };
  }> {
    const now = new Date();
    const lastHour = new Date(now.getTime() - 60 * 60 * 1000);
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const recentLogs = this.logs.filter(log => log.timestamp >= lastHour);
    const recentErrors = recentLogs.filter(log => log.level === 'error' || log.level === 'critical');
    const recentWarnings = recentLogs.filter(log => log.level === 'warn');

    const activeAlerts = this.alerts.filter(alert => alert.enabled);
    const criticalAlerts = activeAlerts.filter(alert => alert.severity === 'critical');
    const recentAlerts = this.alerts.filter(alert =>
      alert.lastTriggered && alert.lastTriggered >= last24Hours
    );

    // Simple health determination
    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (recentErrors.length > 10 || criticalAlerts.length > 0) {
      status = 'critical';
    } else if (recentErrors.length > 5 || recentWarnings.length > 20) {
      status = 'warning';
    }

    return {
      status,
      uptime: process.uptime(),
      memory: {
        used: process.memoryUsage().heapUsed,
        total: process.memoryUsage().heapTotal,
        percentage: (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100
      },
      logs: {
        total: this.logs.length,
        errors: this.logs.filter(log => log.level === 'error' || log.level === 'critical').length,
        warnings: this.logs.filter(log => log.level === 'warn').length,
        lastHour: recentLogs.length
      },
      alerts: {
        active: activeAlerts.length,
        critical: criticalAlerts.length,
        last24h: recentAlerts.length
      }
    };
  }

  // Private helper methods
  private async processLogEntry(entry: LogEntry): Promise<void> {
    // Add to main log storage
    this.logs.push(entry);

    // Apply retention policies
    await this.applyRetentionToLog(entry);

    // Maintain log size limit (keep last 10000 logs in memory)
    if (this.logs.length > 10000) {
      this.logs = this.logs.slice(-5000);
    }

    // Additional processing (indexing, external services, etc.)
    await this.processLogEntryAdvanced(entry);
  }

  private async flushLogBuffer(): Promise<void> {
    if (this.logBuffer.length === 0) return;

    const entries = [...this.logBuffer];
    this.logBuffer = [];

    // Process entries in batch
    for (const entry of entries) {
      await this.processLogEntry(entry);
    }
  }

  private async checkAlerts(entry: LogEntry): Promise<void> {
    for (const alert of this.alerts) {
      if (!alert.enabled) continue;

      const timeWindow = new Date(Date.now() - alert.conditions.threshold.timeWindow * 60 * 1000);
      const matchingLogs = this.logs.filter(log =>
        log.timestamp >= timeWindow &&
        this.matchesAlertConditions(log, alert.conditions.query)
      );

      if (this.evaluateThreshold(matchingLogs.length, alert.conditions.threshold)) {
        await this.triggerAlert(alert, matchingLogs);
      }
    }
  }

  private matchesAlertConditions(log: LogEntry, query: LogQuery): boolean {
    if (query.level && !query.level.includes(log.level)) return false;
    if (query.category && !query.category.includes(log.category)) return false;
    if (query.component && log.context.component !== query.component) return false;
    if (query.userId && log.context.userId !== query.userId) return false;
    if (query.searchTerm && !log.message.toLowerCase().includes(query.searchTerm.toLowerCase())) return false;
    if (query.tags && !query.tags.some(tag => log.metadata.tags.includes(tag))) return false;

    return true;
  }

  private evaluateThreshold(actualCount: number, threshold: LogAlert['conditions']['threshold']): boolean {
    switch (threshold.operator) {
      case '>': return actualCount > threshold.count;
      case '<': return actualCount < threshold.count;
      case '>=': return actualCount >= threshold.count;
      case '<=': return actualCount <= threshold.count;
      default: return false;
    }
  }

  private async triggerAlert(alert: LogAlert, matchingLogs: LogEntry[]): Promise<void> {
    alert.lastTriggered = new Date();
    alert.triggerCount++;

    // Execute alert actions
    for (const action of alert.actions) {
      await this.executeAlertAction(action, alert, matchingLogs);
    }
  }

  private async executeAlertAction(action: LogAlert['actions'][0], alert: LogAlert, logs: LogEntry[]): Promise<void> {
    const message = this.formatAlertMessage(action.template, alert, logs);

    switch (action.type) {
      case 'email':
        await this.sendEmailAlert(action.recipients, alert.name, message);
        break;
      case 'slack':
        await this.sendSlackAlert(action.recipients[0], alert.name, message);
        break;
      case 'webhook':
        await this.sendWebhookAlert(action.recipients[0], { alert: alert.name, message, logs });
        break;
      case 'internal_notification':
        // Create internal notification
        break;
    }
  }

  private formatAlertMessage(template: string, alert: LogAlert, logs: LogEntry[]): string {
    return template
      .replace('{{alertName}}', alert.name)
      .replace('{{severity}}', alert.severity)
      .replace('{{logCount}}', logs.length.toString())
      .replace('{{timeWindow}}', alert.conditions.threshold.timeWindow.toString());
  }

  private generateLogSummary(logs: LogEntry[]): LogAnalysis['summary'] {
    const errorLogs = logs.filter(log => log.level === 'error' || log.level === 'critical');
    const warningLogs = logs.filter(log => log.level === 'warn');

    const componentCounts = this.countBy(logs, log => log.context.component);
    const topComponents = Object.entries(componentCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([component, count]) => ({ component, count }));

    const errorCounts = this.countBy(errorLogs, log => log.error?.message || log.message);
    const topErrors = Object.entries(errorCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([error, count]) => ({
        error,
        count,
        lastOccurred: logs.find(log => (log.error?.message || log.message) === error)?.timestamp || new Date()
      }));

    const uniqueUsers = new Set(logs.map(log => log.context.userId).filter(Boolean)).size;

    return {
      totalLogs: logs.length,
      errorRate: (errorLogs.length / logs.length) * 100,
      warningRate: (warningLogs.length / logs.length) * 100,
      uniqueUsers,
      topComponents,
      topErrors
    };
  }

  private analyzeLogTrends(logs: LogEntry[], timeRange: { start: Date; end: Date }): LogAnalysis['trends'] {
    const hourly: Record<string, { count: number; errors: number }> = {};
    const daily: Record<string, { count: number; errors: number }> = {};
    const weekly: Record<string, { count: number; errors: number }> = {};

    logs.forEach(log => {
      const hour = format(log.timestamp, 'yyyy-MM-dd-HH');
      const day = format(log.timestamp, 'yyyy-MM-dd');
      const week = format(log.timestamp, 'yyyy-\'W\'ww');

      // Hourly
      if (!hourly[hour]) hourly[hour] = { count: 0, errors: 0 };
      hourly[hour].count++;
      if (log.level === 'error' || log.level === 'critical') hourly[hour].errors++;

      // Daily
      if (!daily[day]) daily[day] = { count: 0, errors: 0 };
      daily[day].count++;
      if (log.level === 'error' || log.level === 'critical') daily[day].errors++;

      // Weekly
      if (!weekly[week]) weekly[week] = { count: 0, errors: 0 };
      weekly[week].count++;
      if (log.level === 'error' || log.level === 'critical') weekly[week].errors++;
    });

    return {
      hourly: Object.entries(hourly).map(([hour, data]) => ({ hour, ...data })),
      daily: Object.entries(daily).map(([date, data]) => ({ date, ...data })),
      weekly: Object.entries(weekly).map(([week, data]) => ({ week, ...data }))
    };
  }

  private async analyzeLogPatterns(logs: LogEntry[]): Promise<LogAnalysis['patterns']> {
    // Simple pattern analysis (in a real implementation, this would be more sophisticated)
    const sequences = this.findFrequentSequences(logs);
    const anomalies = await this.detectAnomalies(logs);
    const correlations = this.findCorrelations(logs);

    return {
      frequentSequences: sequences,
      anomalies,
      correlations
    };
  }

  private generateLogRecommendations(logs: LogEntry[]): LogAnalysis['recommendations'] {
    const recommendations = [];

    const errorRate = logs.filter(log => log.level === 'error' || log.level === 'critical').length / logs.length;

    if (errorRate > 0.1) {
      recommendations.push({
        type: 'reliability',
        priority: 'critical',
        title: 'High Error Rate Detected',
        description: 'Error rate exceeds 10%. Immediate investigation required.',
        evidence: [`Error rate: ${(errorRate * 100).toFixed(2)}%`],
        actionItems: [
          'Review recent error logs',
          'Check system health',
          'Implement error handling improvements',
          'Set up error monitoring alerts'
        ]
      });
    }

    const slowResponses = logs.filter(log => log.duration && log.duration > 5000);
    if (slowResponses.length > logs.length * 0.05) {
      recommendations.push({
        type: 'performance',
        priority: 'high',
        title: 'Performance Issues Detected',
        description: 'Multiple slow operations detected',
        evidence: [`${slowResponses.length} slow operations found`],
        actionItems: [
          'Profile slow operations',
          'Optimize database queries',
          'Implement caching',
          'Review system resources'
        ]
      });
    }

    return recommendations;
  }

  private async getWidgetData(widget: MonitoringWidget): Promise<any> {
    // Generate widget data based on configuration
    switch (widget.type) {
      case 'metric_chart':
        return await this.queryLogs(widget.config.filters);
      case 'log_table':
        const result = await this.queryLogs(widget.config.filters);
        return result.logs;
      case 'error_summary':
        const errors = await this.queryLogs({
          ...widget.config.filters,
          level: ['error', 'critical']
        });
        return this.generateLogSummary(errors.logs);
      default:
        return {};
    }
  }

  private async applyRetentionPolicy(policy: LogRetentionPolicy): Promise<void> {
    const cutoffDate = new Date(Date.now() - policy.retentionPeriod * 24 * 60 * 60 * 1000);

    // Find logs to archive/delete
    const logsToProcess = this.logs.filter(log =>
      log.timestamp < cutoffDate &&
      policy.categories.includes(log.category) &&
      !this.isExceptionLog(log, policy.exceptions)
    );

    if (logsToProcess.length === 0) return;

    if (policy.archiving.enabled) {
      await this.archiveLogs(logsToProcess, policy);
    }

    // Remove from main storage
    this.logs = this.logs.filter(log => !logsToProcess.includes(log));
  }

  private async applyRetentionToLog(log: LogEntry): Promise<void> {
    // Apply retention policies to individual log entries
    for (const policy of this.retentionPolicies) {
      if (policy.categories.includes(log.category)) {
        const retentionDate = new Date(Date.now() - policy.retentionPeriod * 24 * 60 * 60 * 1000);
        if (log.timestamp < retentionDate && !this.isExceptionLog(log, policy.exceptions)) {
          // Mark for archiving/deletion
          log.metadata.tags.push('retention_candidate');
        }
      }
    }
  }

  private isExceptionLog(log: LogEntry, exceptions: LogRetentionPolicy['exceptions']): boolean {
    if (exceptions.criticalEvents && log.level === 'critical') return true;
    if (exceptions.securityEvents && log.category === 'security') return true;
    if (exceptions.auditEvents && log.category === 'audit') return true;
    return false;
  }

  private async archiveLogs(logs: LogEntry[], policy: LogRetentionPolicy): Promise<void> {
    // Implement archiving logic
    console.log(`Archiving ${logs.length} logs according to policy ${policy.name}`);
  }

  private formatExportData(logs: LogEntry[], format: LogExport['format']): any {
    switch (format) {
      case 'json':
        return logs;
      case 'csv':
        return this.logsToCSV(logs);
      case 'xml':
        return this.logsToXML(logs);
      default:
        return logs;
    }
  }

  private logsToCSV(logs: LogEntry[]): string {
    if (logs.length === 0) return '';

    const headers = ['timestamp', 'level', 'category', 'message', 'component', 'operation', 'userId'];
    const rows = logs.map(log => [
      log.timestamp.toISOString(),
      log.level,
      log.category,
      log.message,
      log.context.component,
      log.context.operation,
      log.context.userId || ''
    ]);

    return [headers, ...rows].map(row => row.map(field => `"${field}"`).join(',')).join('\n');
  }

  private logsToXML(logs: LogEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?><logs>';
    logs.forEach(log => {
      xml += `<log>
        <timestamp>${log.timestamp.toISOString()}</timestamp>
        <level>${log.level}</level>
        <category>${log.category}</category>
        <message>${this.escapeXml(log.message)}</message>
        <component>${log.context.component}</component>
        <operation>${log.context.operation}</operation>
      </log>`;
    });
    xml += '</logs>';
    return xml;
  }

  private async saveExportData(data: any, destination: LogExport['destination']): Promise<void> {
    // Implement saving to various destinations
    console.log(`Saving export data to ${destination.type}: ${destination.path}`);
  }

  private initializeLogging(): void {
    // Set up initial logging configuration
    this.flushInterval = setInterval(() => {
      this.flushLogBuffer();
    }, 30000); // Flush every 30 seconds

    // Initialize default retention policies
    this.initializeRetentionPolicies();
  }

  private startBackgroundTasks(): void {
    // Apply retention policies daily
    setInterval(() => {
      this.applyRetentionPolicies();
    }, 24 * 60 * 60 * 1000);

    // Run scheduled exports
    setInterval(() => {
      this.runScheduledExports();
    }, 60 * 60 * 1000); // Check hourly
  }

  private initializeRetentionPolicies(): void {
    // Default retention policies
    const policies: Omit<LogRetentionPolicy, 'id'>[] = [
      {
        name: 'System Logs',
        description: 'Standard system log retention',
        categories: ['system', 'performance'],
        retentionPeriod: 30,
        compression: { enabled: true, algorithm: 'gzip', level: 6 },
        archiving: { enabled: false, destination: '', schedule: 'weekly' },
        cleanup: { enabled: true, batchSize: 1000, schedule: '0 2 * * *' },
        exceptions: { criticalEvents: true, securityEvents: false, auditEvents: false }
      },
      {
        name: 'Security Logs',
        description: 'Security and audit log retention',
        categories: ['security', 'audit'],
        retentionPeriod: 365,
        compression: { enabled: true, algorithm: 'gzip', level: 9 },
        archiving: { enabled: true, destination: '/archive/security', schedule: 'monthly' },
        cleanup: { enabled: true, batchSize: 500, schedule: '0 3 * * *' },
        exceptions: { criticalEvents: true, securityEvents: true, auditEvents: true }
      }
    ];

    policies.forEach(policy => this.createRetentionPolicy(policy));
  }

  private async runScheduledExports(): Promise<void> {
    const now = new Date();
    const currentHour = now.getHours();
    const currentDay = now.getDay();
    const currentDate = now.getDate();

    for (const exportConfig of this.exports) {
      if (!exportConfig.schedule?.enabled) continue;

      let shouldRun = false;

      switch (exportConfig.schedule.frequency) {
        case 'hourly':
          shouldRun = true; // Run every hour
          break;
        case 'daily':
          shouldRun = exportConfig.schedule.time === `${currentHour.toString().padStart(2, '0')}:00`;
          break;
        case 'weekly':
          shouldRun = currentDay === 1 && exportConfig.schedule.time === `${currentHour.toString().padStart(2, '0')}:00`; // Monday
          break;
        case 'monthly':
          shouldRun = currentDate === 1 && exportConfig.schedule.time === `${currentHour.toString().padStart(2, '0')}:00`; // 1st of month
          break;
      }

      if (shouldRun && exportConfig.status !== 'running') {
        try {
          await this.runExport(exportConfig.id);
        } catch (error) {
          console.error(`Failed to run scheduled export ${exportConfig.id}:`, error);
        }
      }
    }
  }

  // Utility methods
  private countBy<T>(array: T[], keyFn: (item: T) => string): Record<string, number> {
    return array.reduce((counts, item) => {
      const key = keyFn(item);
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);
  }

  private findFrequentSequences(logs: LogEntry[]): LogAnalysis['patterns']['frequentSequences'] {
    // Simple sequence analysis
    return [];
  }

  private async detectAnomalies(logs: LogEntry[]): Promise<LogAnalysis['patterns']['anomalies']> {
    // Simple anomaly detection
    return [];
  }

  private findCorrelations(logs: LogEntry[]): LogAnalysis['patterns']['correlations'] {
    // Simple correlation analysis
    return [];
  }

  private escapeXml(str: string): string {
    return str.replace(/[<>&'"]/g, (char) => {
      switch (char) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case "'": return '&#39;';
        case '"': return '&quot;';
        default: return char;
      }
    });
  }

  private async sendEmailAlert(recipients: string[], subject: string, message: string): Promise<void> {
    // Implement email sending
    console.log(`Sending email alert to ${recipients.join(', ')}: ${subject}`);
  }

  private async sendSlackAlert(channel: string, title: string, message: string): Promise<void> {
    // Implement Slack notification
    console.log(`Sending Slack alert to ${channel}: ${title}`);
  }

  private async sendWebhookAlert(url: string, payload: any): Promise<void> {
    // Implement webhook notification
    console.log(`Sending webhook alert to ${url}`);
  }

  private async processLogEntryAdvanced(entry: LogEntry): Promise<void> {
    // Additional processing like indexing, external services, etc.
    // This would include things like:
    // - Sending to external logging services (ELK, Splunk, etc.)
    // - Indexing for faster queries
    // - Real-time analysis
    // - Integration with monitoring systems
  }
}
