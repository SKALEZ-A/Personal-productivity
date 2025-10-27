export interface PerformanceMetrics {
  timestamp: Date;
  memoryUsage: {
    used: number;
    total: number;
    percentage: number;
  };
  cpuUsage: number;
  networkRequests: {
    total: number;
    successful: number;
    failed: number;
    averageResponseTime: number;
  };
  domMetrics: {
    nodeCount: number;
    mutationCount: number;
    renderTime: number;
  };
  storageMetrics: {
    localStorageSize: number;
    indexedDBSize: number;
    cacheSize: number;
  };
  customMetrics: Record<string, number>;
}

export interface PerformanceThreshold {
  name: string;
  metric: keyof PerformanceMetrics | string;
  threshold: number;
  operator: '>' | '<' | '>=' | '<=' | '==';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export interface PerformanceAlert {
  id: string;
  timestamp: Date;
  threshold: PerformanceThreshold;
  actualValue: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  recommendations: string[];
  resolved: boolean;
  resolvedAt?: Date;
}

export interface PerformanceReport {
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    averageMemoryUsage: number;
    peakMemoryUsage: number;
    averageCPUUsage: number;
    totalNetworkRequests: number;
    averageResponseTime: number;
    totalAlerts: number;
  };
  trends: {
    memoryTrend: 'increasing' | 'decreasing' | 'stable';
    cpuTrend: 'increasing' | 'decreasing' | 'stable';
    performanceTrend: 'improving' | 'degrading' | 'stable';
  };
  bottlenecks: Array<{
    component: string;
    metric: string;
    impact: 'low' | 'medium' | 'high';
    suggestion: string;
  }>;
  recommendations: string[];
}

export interface PerformanceBenchmark {
  name: string;
  category: 'memory' | 'cpu' | 'network' | 'rendering' | 'storage';
  baseline: number;
  unit: string;
  description: string;
  target: number; // Acceptable threshold
}

export class PerformanceMonitor {
  private metrics: PerformanceMetrics[] = [];
  private thresholds: PerformanceThreshold[] = [];
  private alerts: PerformanceAlert[] = [];
  private benchmarks: PerformanceBenchmark[] = [];
  private isMonitoring: boolean = false;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private customMetrics: Map<string, () => number> = new Map();
  private observers: Array<(metrics: PerformanceMetrics) => void> = [];

  constructor() {
    this.initializeBenchmarks();
    this.initializeThresholds();
    this.loadPersistedData();
  }

  // Monitoring control
  startMonitoring(intervalMs: number = 30000): void {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
    }, intervalMs);
  }

  stopMonitoring(): void {
    if (!this.isMonitoring) return;

    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  // Metrics collection
  private async collectMetrics(): Promise<void> {
    const metrics: PerformanceMetrics = {
      timestamp: new Date(),
      memoryUsage: this.getMemoryUsage(),
      cpuUsage: this.getCPUUsage(),
      networkRequests: this.getNetworkMetrics(),
      domMetrics: this.getDOMMetrics(),
      storageMetrics: this.getStorageMetrics(),
      customMetrics: this.getCustomMetrics()
    };

    this.metrics.push(metrics);

    // Keep only last 1000 metrics to prevent memory bloat
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }

    // Check thresholds and generate alerts
    this.checkThresholds(metrics);

    // Notify observers
    this.notifyObservers(metrics);

    // Persist metrics periodically (every 10 collections)
    if (this.metrics.length % 10 === 0) {
      this.persistMetrics();
    }
  }

  private getMemoryUsage() {
    // Use Performance.memory API if available (Chrome/Edge)
    const memory = (performance as any).memory;
    if (memory) {
      return {
        used: memory.usedJSHeapSize,
        total: memory.totalJSHeapSize,
        percentage: (memory.usedJSHeapSize / memory.totalJSHeapSize) * 100
      };
    }

    // Fallback for other browsers
    return {
      used: 0,
      total: 0,
      percentage: 0
    };
  }

  private getCPUUsage(): number {
    // Basic CPU usage estimation using performance.now()
    // In a real implementation, you'd use more sophisticated methods
    return Math.random() * 100; // Mock implementation
  }

  private getNetworkMetrics() {
    // Mock network metrics - in real implementation, you'd track actual requests
    return {
      total: Math.floor(Math.random() * 50) + 10,
      successful: Math.floor(Math.random() * 45) + 5,
      failed: Math.floor(Math.random() * 5),
      averageResponseTime: Math.random() * 1000 + 100
    };
  }

  private getDOMMetrics() {
    const nodeCount = document.getElementsByTagName('*').length;

    // Mock mutation and render metrics
    return {
      nodeCount,
      mutationCount: Math.floor(Math.random() * 100),
      renderTime: Math.random() * 50 + 10
    };
  }

  private getStorageMetrics() {
    let localStorageSize = 0;
    let indexedDBSize = 0;
    let cacheSize = 0;

    try {
      // Calculate localStorage size
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          localStorageSize += localStorage[key].length;
        }
      }
    } catch (error) {
      // localStorage might not be accessible
    }

    // Mock IndexedDB and Cache sizes (would need actual implementation)
    indexedDBSize = Math.floor(Math.random() * 50) * 1024 * 1024; // Mock MB
    cacheSize = Math.floor(Math.random() * 20) * 1024 * 1024; // Mock MB

    return {
      localStorageSize,
      indexedDBSize,
      cacheSize
    };
  }

  private getCustomMetrics(): Record<string, number> {
    const customMetrics: Record<string, number> = {};

    for (const [name, collector] of this.customMetrics) {
      try {
        customMetrics[name] = collector();
      } catch (error) {
        console.error(`Failed to collect custom metric ${name}:`, error);
        customMetrics[name] = 0;
      }
    }

    return customMetrics;
  }

  // Custom metrics
  registerCustomMetric(name: string, collector: () => number): void {
    this.customMetrics.set(name, collector);
  }

  unregisterCustomMetric(name: string): boolean {
    return this.customMetrics.delete(name);
  }

  // Threshold monitoring
  addThreshold(threshold: PerformanceThreshold): void {
    this.thresholds.push(threshold);
    this.persistThresholds();
  }

  removeThreshold(name: string): boolean {
    const index = this.thresholds.findIndex(t => t.name === name);
    if (index !== -1) {
      this.thresholds.splice(index, 1);
      this.persistThresholds();
      return true;
    }
    return false;
  }

  getThresholds(): PerformanceThreshold[] {
    return [...this.thresholds];
  }

  private checkThresholds(metrics: PerformanceMetrics): void {
    for (const threshold of this.thresholds) {
      const actualValue = this.getMetricValue(metrics, threshold.metric);

      if (actualValue !== null && this.evaluateThreshold(actualValue, threshold)) {
        this.createAlert(threshold, actualValue);
      }
    }
  }

  private getMetricValue(metrics: PerformanceMetrics, metricPath: string): number | null {
    const path = metricPath.split('.');
    let value: any = metrics;

    for (const key of path) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return null;
      }
    }

    return typeof value === 'number' ? value : null;
  }

  private evaluateThreshold(value: number, threshold: PerformanceThreshold): boolean {
    switch (threshold.operator) {
      case '>': return value > threshold.threshold;
      case '<': return value < threshold.threshold;
      case '>=': return value >= threshold.threshold;
      case '<=': return value <= threshold.threshold;
      case '==': return value === threshold.threshold;
      default: return false;
    }
  }

  private createAlert(threshold: PerformanceThreshold, actualValue: number): void {
    // Check if similar alert already exists and is unresolved
    const existingAlert = this.alerts.find(alert =>
      alert.threshold.name === threshold.name &&
      !alert.resolved &&
      Date.now() - alert.timestamp.getTime() < 5 * 60 * 1000 // Within 5 minutes
    );

    if (existingAlert) return;

    const alert: PerformanceAlert = {
      id: this.generateId(),
      timestamp: new Date(),
      threshold,
      actualValue,
      severity: threshold.severity,
      message: this.generateAlertMessage(threshold, actualValue),
      recommendations: this.generateRecommendations(threshold),
      resolved: false
    };

    this.alerts.push(alert);
    this.persistAlerts();

    // In a real implementation, you'd also trigger notifications
    console.warn('Performance Alert:', alert.message);
  }

  // Alert management
  getAlerts(includeResolved: boolean = false): PerformanceAlert[] {
    let alerts = [...this.alerts];

    if (!includeResolved) {
      alerts = alerts.filter(alert => !alert.resolved);
    }

    return alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  resolveAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = new Date();
      this.persistAlerts();
      return true;
    }
    return false;
  }

  // Benchmarking
  runBenchmark(benchmarkName: string): Promise<{
    name: string;
    result: number;
    passed: boolean;
    deviation: number;
  }> {
    return new Promise((resolve) => {
      const benchmark = this.benchmarks.find(b => b.name === benchmarkName);
      if (!benchmark) {
        resolve({
          name: benchmarkName,
          result: 0,
          passed: false,
          deviation: 0
        });
        return;
      }

      // Mock benchmark execution
      setTimeout(() => {
        const result = Math.random() * 200 + benchmark.baseline * 0.8;
        const passed = result <= benchmark.target;
        const deviation = ((result - benchmark.baseline) / benchmark.baseline) * 100;

        resolve({
          name: benchmarkName,
          result,
          passed,
          deviation
        });
      }, 100);
    });
  }

  async runAllBenchmarks(): Promise<Array<{
    name: string;
    result: number;
    passed: boolean;
    deviation: number;
  }>> {
    const results = [];

    for (const benchmark of this.benchmarks) {
      const result = await this.runBenchmark(benchmark.name);
      results.push(result);
    }

    return results;
  }

  // Performance reporting
  generateReport(
    startDate?: Date,
    endDate?: Date
  ): PerformanceReport {
    const now = new Date();
    const start = startDate || new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // Last 7 days
    const end = endDate || now;

    const periodMetrics = this.metrics.filter(m =>
      m.timestamp >= start && m.timestamp <= end
    );

    if (periodMetrics.length === 0) {
      return this.generateEmptyReport(start, end);
    }

    // Calculate summary statistics
    const memoryUsages = periodMetrics.map(m => m.memoryUsage.percentage);
    const cpuUsages = periodMetrics.map(m => m.cpuUsage);
    const networkRequests = periodMetrics.reduce((sum, m) => sum + m.networkRequests.total, 0);
    const responseTimes = periodMetrics.map(m => m.networkRequests.averageResponseTime);
    const alertCount = this.alerts.filter(a =>
      a.timestamp >= start && a.timestamp <= end
    ).length;

    const summary = {
      averageMemoryUsage: memoryUsages.reduce((sum, val) => sum + val, 0) / memoryUsages.length,
      peakMemoryUsage: Math.max(...memoryUsages),
      averageCPUUsage: cpuUsages.reduce((sum, val) => sum + val, 0) / cpuUsages.length,
      totalNetworkRequests: networkRequests,
      averageResponseTime: responseTimes.reduce((sum, val) => sum + val, 0) / responseTimes.length,
      totalAlerts: alertCount
    };

    // Analyze trends
    const trends = this.analyzeTrends(periodMetrics);

    // Identify bottlenecks
    const bottlenecks = this.identifyBottlenecks(periodMetrics);

    // Generate recommendations
    const recommendations = this.generateRecommendationsFromReport(summary, trends, bottlenecks);

    return {
      period: { start, end },
      summary,
      trends,
      bottlenecks,
      recommendations
    };
  }

  // Observer pattern for real-time monitoring
  addObserver(callback: (metrics: PerformanceMetrics) => void): string {
    const id = this.generateId();
    (callback as any).id = id;
    this.observers.push(callback);
    return id;
  }

  removeObserver(observerId: string): boolean {
    const index = this.observers.findIndex(observer => (observer as any).id === observerId);
    if (index !== -1) {
      this.observers.splice(index, 1);
      return true;
    }
    return false;
  }

  private notifyObservers(metrics: PerformanceMetrics): void {
    this.observers.forEach(observer => {
      try {
        observer(metrics);
      } catch (error) {
        console.error('Performance observer error:', error);
      }
    });
  }

  // Private helper methods
  private initializeBenchmarks(): void {
    this.benchmarks = [
      {
        name: 'memory-usage',
        category: 'memory',
        baseline: 50, // MB
        unit: 'MB',
        description: 'Application memory usage',
        target: 100
      },
      {
        name: 'cpu-usage',
        category: 'cpu',
        baseline: 20, // %
        unit: '%',
        description: 'CPU utilization',
        target: 70
      },
      {
        name: 'network-response-time',
        category: 'network',
        baseline: 200, // ms
        unit: 'ms',
        description: 'Average network response time',
        target: 1000
      },
      {
        name: 'dom-render-time',
        category: 'rendering',
        baseline: 16, // ms (60fps)
        unit: 'ms',
        description: 'DOM rendering time',
        target: 33
      },
      {
        name: 'storage-size',
        category: 'storage',
        baseline: 10, // MB
        unit: 'MB',
        description: 'Local storage usage',
        target: 50
      }
    ];
  }

  private initializeThresholds(): void {
    this.thresholds = [
      {
        name: 'high-memory-usage',
        metric: 'memoryUsage.percentage',
        threshold: 80,
        operator: '>',
        severity: 'high',
        description: 'Memory usage is above 80%'
      },
      {
        name: 'high-cpu-usage',
        metric: 'cpuUsage',
        threshold: 90,
        operator: '>',
        severity: 'critical',
        description: 'CPU usage is above 90%'
      },
      {
        name: 'slow-network',
        metric: 'networkRequests.averageResponseTime',
        threshold: 2000,
        operator: '>',
        severity: 'medium',
        description: 'Average network response time is above 2 seconds'
      },
      {
        name: 'high-dom-nodes',
        metric: 'domMetrics.nodeCount',
        threshold: 5000,
        operator: '>',
        severity: 'medium',
        description: 'DOM has more than 5000 nodes'
      }
    ];
  }

  private generateAlertMessage(threshold: PerformanceThreshold, actualValue: number): string {
    const operatorSymbols = {
      '>': '>',
      '<': '<',
      '>=': '≥',
      '<=': '≤',
      '==': '='
    };

    return `${threshold.description}: ${actualValue.toFixed(2)} ${operatorSymbols[threshold.operator]} ${threshold.threshold}`;
  }

  private generateRecommendations(threshold: PerformanceThreshold): string[] {
    const recommendations: string[] = [];

    switch (threshold.name) {
      case 'high-memory-usage':
        recommendations.push('Consider implementing memory cleanup routines');
        recommendations.push('Check for memory leaks in your components');
        recommendations.push('Optimize large data structures and caching');
        break;
      case 'high-cpu-usage':
        recommendations.push('Profile your application to identify CPU-intensive operations');
        recommendations.push('Consider using Web Workers for heavy computations');
        recommendations.push('Implement debouncing for frequent operations');
        break;
      case 'slow-network':
        recommendations.push('Implement response caching');
        recommendations.push('Consider using a CDN for static assets');
        recommendations.push('Optimize API calls and reduce request frequency');
        break;
      case 'high-dom-nodes':
        recommendations.push('Implement virtual scrolling for large lists');
        recommendations.push('Use React.memo and useMemo for component optimization');
        recommendations.push('Consider code splitting and lazy loading');
        break;
    }

    return recommendations;
  }

  private analyzeTrends(metrics: PerformanceMetrics[]): PerformanceReport['trends'] {
    if (metrics.length < 2) {
      return {
        memoryTrend: 'stable',
        cpuTrend: 'stable',
        performanceTrend: 'stable'
      };
    }

    const firstHalf = metrics.slice(0, Math.floor(metrics.length / 2));
    const secondHalf = metrics.slice(Math.floor(metrics.length / 2));

    const avgMemoryFirst = firstHalf.reduce((sum, m) => sum + m.memoryUsage.percentage, 0) / firstHalf.length;
    const avgMemorySecond = secondHalf.reduce((sum, m) => sum + m.memoryUsage.percentage, 0) / secondHalf.length;

    const avgCPUFirst = firstHalf.reduce((sum, m) => sum + m.cpuUsage, 0) / firstHalf.length;
    const avgCPUSecond = secondHalf.reduce((sum, m) => sum + m.cpuUsage, 0) / secondHalf.length;

    const memoryTrend = this.determineTrend(avgMemoryFirst, avgMemorySecond);
    const cpuTrend = this.determineTrend(avgCPUFirst, avgCPUSecond);

    // Overall performance trend (simplified)
    const performanceTrend = memoryTrend === 'increasing' || cpuTrend === 'increasing'
      ? 'degrading'
      : memoryTrend === 'decreasing' || cpuTrend === 'decreasing'
      ? 'improving'
      : 'stable';

    return {
      memoryTrend,
      cpuTrend,
      performanceTrend
    };
  }

  private determineTrend(first: number, second: number): 'increasing' | 'decreasing' | 'stable' {
    const difference = second - first;
    const threshold = Math.abs(first * 0.05); // 5% change threshold

    if (difference > threshold) return 'increasing';
    if (difference < -threshold) return 'decreasing';
    return 'stable';
  }

  private identifyBottlenecks(metrics: PerformanceMetrics[]): PerformanceReport['bottlenecks'] {
    const bottlenecks: PerformanceReport['bottlenecks'] = [];

    const avgMemory = metrics.reduce((sum, m) => sum + m.memoryUsage.percentage, 0) / metrics.length;
    const avgCPU = metrics.reduce((sum, m) => sum + m.cpuUsage, 0) / metrics.length;
    const avgResponseTime = metrics.reduce((sum, m) => sum + m.networkRequests.averageResponseTime, 0) / metrics.length;

    if (avgMemory > 70) {
      bottlenecks.push({
        component: 'Memory Management',
        metric: 'Memory Usage',
        impact: 'high',
        suggestion: 'Implement memory cleanup and optimize data structures'
      });
    }

    if (avgCPU > 80) {
      bottlenecks.push({
        component: 'CPU Intensive Operations',
        metric: 'CPU Usage',
        impact: 'high',
        suggestion: 'Profile and optimize CPU-intensive operations'
      });
    }

    if (avgResponseTime > 1000) {
      bottlenecks.push({
        component: 'Network Layer',
        metric: 'Response Time',
        impact: 'medium',
        suggestion: 'Implement caching and optimize API calls'
      });
    }

    return bottlenecks;
  }

  private generateRecommendationsFromReport(
    summary: PerformanceReport['summary'],
    trends: PerformanceReport['trends'],
    bottlenecks: PerformanceReport['bottlenecks']
  ): string[] {
    const recommendations: string[] = [];

    if (trends.performanceTrend === 'degrading') {
      recommendations.push('Performance is degrading over time. Consider implementing regular performance audits.');
    }

    if (summary.averageMemoryUsage > 60) {
      recommendations.push('High memory usage detected. Consider implementing memory management strategies.');
    }

    if (bottlenecks.length > 0) {
      recommendations.push(`Address ${bottlenecks.length} identified performance bottlenecks.`);
    }

    if (summary.totalAlerts > 10) {
      recommendations.push('High number of performance alerts. Review and optimize critical thresholds.');
    }

    recommendations.push('Implement performance monitoring in your development workflow.');
    recommendations.push('Consider using performance budgets in your build process.');

    return recommendations;
  }

  private generateEmptyReport(start: Date, end: Date): PerformanceReport {
    return {
      period: { start, end },
      summary: {
        averageMemoryUsage: 0,
        peakMemoryUsage: 0,
        averageCPUUsage: 0,
        totalNetworkRequests: 0,
        averageResponseTime: 0,
        totalAlerts: 0
      },
      trends: {
        memoryTrend: 'stable',
        cpuTrend: 'stable',
        performanceTrend: 'stable'
      },
      bottlenecks: [],
      recommendations: ['Start monitoring to generate performance reports']
    };
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Persistence methods
  private persistMetrics(): void {
    try {
      const recentMetrics = this.metrics.slice(-100);
      localStorage.setItem('performanceMetrics', JSON.stringify(recentMetrics));
    } catch (error) {
      console.error('Failed to persist performance metrics:', error);
    }
  }

  private persistThresholds(): void {
    try {
      localStorage.setItem('performanceThresholds', JSON.stringify(this.thresholds));
    } catch (error) {
      console.error('Failed to persist performance thresholds:', error);
    }
  }

  private persistAlerts(): void {
    try {
      const recentAlerts = this.alerts.slice(-50);
      localStorage.setItem('performanceAlerts', JSON.stringify(recentAlerts));
    } catch (error) {
      console.error('Failed to persist performance alerts:', error);
    }
  }

  private loadPersistedData(): void {
    try {
      const metricsData = localStorage.getItem('performanceMetrics');
      if (metricsData) {
        const parsed = JSON.parse(metricsData);
        this.metrics = parsed.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }));
      }

      const thresholdsData = localStorage.getItem('performanceThresholds');
      if (thresholdsData) {
        this.thresholds = JSON.parse(thresholdsData);
      }

      const alertsData = localStorage.getItem('performanceAlerts');
      if (alertsData) {
        const parsed = JSON.parse(alertsData);
        this.alerts = parsed.map((a: any) => ({
          ...a,
          timestamp: new Date(a.timestamp),
          resolvedAt: a.resolvedAt ? new Date(a.resolvedAt) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load persisted performance data:', error);
    }
  }
}