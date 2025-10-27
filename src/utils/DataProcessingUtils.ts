import { Task, Project, Habit, Note, Goal, TimeSession, CalendarEvent } from '../types';

export interface DataAggregationOptions {
  groupBy?: 'date' | 'week' | 'month' | 'year' | 'category' | 'priority' | 'status';
  dateRange?: { start: Date; end: Date };
  filters?: Record<string, any>;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface DataMetrics {
  totalCount: number;
  completedCount: number;
  completionRate: number;
  averageCompletionTime: number;
  trendData: Array<{ date: string; value: number }>;
  categoryBreakdown: Record<string, number>;
  priorityDistribution: Record<string, number>;
}

export interface StatisticalAnalysis {
  mean: number;
  median: number;
  mode: number[];
  standardDeviation: number;
  quartiles: [number, number, number];
  outliers: number[];
  confidenceInterval: [number, number];
  correlation: Record<string, number>;
}

export interface DataTransformation {
  normalized: any[];
  scaled: any[];
  encoded: any[];
  aggregated: Record<string, any>;
  pivot: Record<string, Record<string, any>>;
}

export class DataProcessingUtils {
  // Data aggregation and grouping
  static aggregateTasks(tasks: Task[], options: DataAggregationOptions = {}): DataMetrics {
    const { groupBy = 'date', dateRange, filters = {}, sortBy, sortOrder = 'desc' } = options;

    let filteredTasks = this.applyFilters(tasks, filters);

    if (dateRange) {
      filteredTasks = this.filterByDateRange(filteredTasks, dateRange, 'createdAt');
    }

    const totalCount = filteredTasks.length;
    const completedTasks = filteredTasks.filter(task => task.status === 'completed');
    const completedCount = completedTasks.length;
    const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    // Calculate average completion time
    const completionTimes = completedTasks
      .filter(task => task.createdAt && task.updatedAt)
      .map(task => task.updatedAt!.getTime() - task.createdAt!.getTime());

    const averageCompletionTime = completionTimes.length > 0
      ? completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length
      : 0;

    // Generate trend data
    const trendData = this.generateTrendData(filteredTasks, groupBy);

    // Category breakdown
    const categoryBreakdown = this.groupByCategory(filteredTasks, 'category');

    // Priority distribution
    const priorityDistribution = this.groupByCategory(filteredTasks, 'priority');

    return {
      totalCount,
      completedCount,
      completionRate,
      averageCompletionTime,
      trendData,
      categoryBreakdown,
      priorityDistribution
    };
  }

  static aggregateHabits(habits: Habit[], options: DataAggregationOptions = {}): DataMetrics {
    const { dateRange, filters = {} } = options;

    let filteredHabits = this.applyFilters(habits, filters);

    if (dateRange) {
      filteredHabits = filteredHabits.filter(habit =>
        habit.createdAt >= dateRange.start && habit.createdAt <= dateRange.end
      );
    }

    const totalCount = filteredHabits.length;
    const activeHabits = filteredHabits.filter(habit => habit.isActive);
    const completedCount = activeHabits.length;
    const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    // Calculate streaks and consistency
    const streaks = activeHabits.map(habit => habit.currentStreak || 0);
    const averageCompletionTime = streaks.length > 0
      ? streaks.reduce((sum, streak) => sum + streak, 0) / streaks.length
      : 0;

    // Generate trend data based on habit completion over time
    const trendData = this.generateHabitTrendData(filteredHabits);

    // Category breakdown
    const categoryBreakdown = this.groupByCategory(filteredHabits, 'category');

    // Frequency distribution
    const priorityDistribution = this.groupByCategory(filteredHabits, 'frequency');

    return {
      totalCount,
      completedCount,
      completionRate,
      averageCompletionTime,
      trendData,
      categoryBreakdown,
      priorityDistribution
    };
  }

  static aggregateProjects(projects: Project[], options: DataAggregationOptions = {}): DataMetrics {
    const { dateRange, filters = {} } = options;

    let filteredProjects = this.applyFilters(projects, filters);

    if (dateRange) {
      filteredProjects = filteredProjects.filter(project =>
        project.createdAt >= dateRange.start && project.createdAt <= dateRange.end
      );
    }

    const totalCount = filteredProjects.length;
    const completedProjects = filteredProjects.filter(project => project.status === 'completed');
    const completedCount = completedProjects.length;
    const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    // Calculate average project duration
    const projectDurations = completedProjects
      .filter(project => project.createdAt && project.updatedAt)
      .map(project => project.updatedAt!.getTime() - project.createdAt!.getTime());

    const averageCompletionTime = projectDurations.length > 0
      ? projectDurations.reduce((sum, time) => sum + time, 0) / projectDurations.length
      : 0;

    // Generate trend data
    const trendData = this.generateTrendData(filteredProjects, 'date');

    // Status breakdown
    const categoryBreakdown = this.groupByCategory(filteredProjects, 'status');

    // Priority distribution
    const priorityDistribution = this.groupByCategory(filteredProjects, 'priority');

    return {
      totalCount,
      completedCount,
      completionRate,
      averageCompletionTime,
      trendData,
      categoryBreakdown,
      priorityDistribution
    };
  }

  // Statistical analysis
  static performStatisticalAnalysis(data: number[]): StatisticalAnalysis {
    if (data.length === 0) {
      return {
        mean: 0,
        median: 0,
        mode: [],
        standardDeviation: 0,
        quartiles: [0, 0, 0],
        outliers: [],
        confidenceInterval: [0, 0],
        correlation: {}
      };
    }

    const sorted = [...data].sort((a, b) => a - b);
    const mean = data.reduce((sum, val) => sum + val, 0) / data.length;
    const median = sorted[Math.floor(sorted.length / 2)];

    // Calculate mode
    const frequency: Record<number, number> = {};
    data.forEach(val => {
      frequency[val] = (frequency[val] || 0) + 1;
    });
    const maxFreq = Math.max(...Object.values(frequency));
    const mode = Object.keys(frequency)
      .filter(key => frequency[Number(key)] === maxFreq)
      .map(Number);

    // Standard deviation
    const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
    const standardDeviation = Math.sqrt(variance);

    // Quartiles
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const quartiles: [number, number, number] = [q1, q3, median];

    // Outliers using IQR method
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;
    const outliers = data.filter(val => val < lowerBound || val > upperBound);

    // Confidence interval (95% confidence)
    const marginOfError = 1.96 * (standardDeviation / Math.sqrt(data.length));
    const confidenceInterval: [number, number] = [mean - marginOfError, mean + marginOfError];

    // Placeholder for correlation (would need multiple datasets)
    const correlation: Record<string, number> = {};

    return {
      mean,
      median,
      mode,
      standardDeviation,
      quartiles,
      outliers,
      confidenceInterval,
      correlation
    };
  }

  // Data transformation utilities
  static normalizeData(data: number[]): number[] {
    if (data.length === 0) return [];

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min;

    if (range === 0) return data.map(() => 0.5); // All values are the same

    return data.map(val => (val - min) / range);
  }

  static standardizeData(data: number[]): number[] {
    if (data.length === 0) return [];

    const mean = data.reduce((sum, val) => sum + val, 0) / data.length;
    const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return data.map(() => 0); // All values are the same

    return data.map(val => (val - mean) / stdDev);
  }

  static transformData<T extends Record<string, any>>(
    data: T[],
    transformations: Array<{
      field: keyof T;
      type: 'normalize' | 'standardize' | 'log' | 'sqrt' | 'square';
    }>
  ): DataTransformation {
    const result = [...data];

    transformations.forEach(({ field, type }) => {
      const values = data.map(item => Number(item[field])).filter(val => !isNaN(val));

      let transformed: number[];
      switch (type) {
        case 'normalize':
          transformed = this.normalizeData(values);
          break;
        case 'standardize':
          transformed = this.standardizeData(values);
          break;
        case 'log':
          transformed = values.map(val => val > 0 ? Math.log(val) : 0);
          break;
        case 'sqrt':
          transformed = values.map(val => val >= 0 ? Math.sqrt(val) : 0);
          break;
        case 'square':
          transformed = values.map(val => val * val);
          break;
        default:
          transformed = values;
      }

      // Apply transformed values back to data
      let transformIndex = 0;
      result.forEach(item => {
        if (!isNaN(Number(item[field]))) {
          (item as any)[`${String(field)}_transformed`] = transformed[transformIndex++];
        }
      });
    });

    // Create aggregated view
    const aggregated = this.createAggregatedView(result);

    // Create pivot table
    const pivot = this.createPivotTable(result);

    return {
      normalized: this.normalizeData(result.map(item => Number(item.id) || 0)),
      scaled: this.standardizeData(result.map(item => Number(item.id) || 0)),
      encoded: result, // Placeholder for encoding
      aggregated,
      pivot
    };
  }

  // Data filtering and sorting
  static filterAndSort<T>(
    data: T[],
    filters: Record<string, any> = {},
    sortBy?: string,
    sortOrder: 'asc' | 'desc' = 'asc'
  ): T[] {
    let filtered = this.applyFilters(data, filters);

    if (sortBy) {
      filtered.sort((a, b) => {
        const aVal = (a as any)[sortBy];
        const bVal = (b as any)[sortBy];

        if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }

  static searchAndFilter<T>(
    data: T[],
    searchTerm: string,
    searchFields: (keyof T)[],
    filters: Record<string, any> = {}
  ): T[] {
    let filtered = this.applyFilters(data, filters);

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        searchFields.some(field => {
          const value = (item as any)[field];
          return value && String(value).toLowerCase().includes(term);
        })
      );
    }

    return filtered;
  }

  // Time series analysis
  static analyzeTimeSeries<T>(
    data: T[],
    dateField: keyof T,
    valueField: keyof T,
    options: {
      interval?: 'hour' | 'day' | 'week' | 'month';
      aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
    } = {}
  ): Array<{ date: string; value: number }> {
    const { interval = 'day', aggregation = 'count' } = options;

    // Group data by time interval
    const grouped = data.reduce((groups, item) => {
      const date = (item as any)[dateField];
      if (!date) return groups;

      let key: string;
      switch (interval) {
        case 'hour':
          key = date.toISOString().slice(0, 13); // YYYY-MM-DDTHH
          break;
        case 'day':
          key = date.toISOString().slice(0, 10); // YYYY-MM-DD
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = weekStart.toISOString().slice(0, 10);
          break;
        case 'month':
          key = date.toISOString().slice(0, 7); // YYYY-MM
          break;
        default:
          key = date.toISOString().slice(0, 10);
      }

      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(item);
      return groups;
    }, {} as Record<string, T[]>);

    // Aggregate values
    return Object.entries(grouped).map(([date, items]) => {
      let value: number;

      switch (aggregation) {
        case 'sum':
          value = items.reduce((sum, item) => sum + Number((item as any)[valueField] || 0), 0);
          break;
        case 'avg':
          value = items.reduce((sum, item) => sum + Number((item as any)[valueField] || 0), 0) / items.length;
          break;
        case 'count':
          value = items.length;
          break;
        case 'min':
          value = Math.min(...items.map(item => Number((item as any)[valueField] || 0)));
          break;
        case 'max':
          value = Math.max(...items.map(item => Number((item as any)[valueField] || 0)));
          break;
        default:
          value = items.length;
      }

      return { date, value };
    }).sort((a, b) => a.date.localeCompare(b.date));
  }

  // Data validation and cleaning
  static validateData<T>(data: T[], schema: Record<keyof T, 'string' | 'number' | 'boolean' | 'date'>): {
    valid: T[];
    invalid: T[];
    errors: Array<{ index: number; field: string; error: string }>;
  } {
    const valid: T[] = [];
    const invalid: T[] = [];
    const errors: Array<{ index: number; field: string; error: string }> = [];

    data.forEach((item, index) => {
      let isValid = true;

      Object.entries(schema).forEach(([field, expectedType]) => {
        const value = (item as any)[field];

        if (value == null) {
          if (expectedType !== 'string' || value !== '') { // Allow empty strings for string fields
            errors.push({
              index,
              field,
              error: `Field '${field}' is required`
            });
            isValid = false;
          }
          return;
        }

        switch (expectedType) {
          case 'string':
            if (typeof value !== 'string') {
              errors.push({
                index,
                field,
                error: `Field '${field}' must be a string`
              });
              isValid = false;
            }
            break;
          case 'number':
            if (typeof value !== 'number' || isNaN(value)) {
              errors.push({
                index,
                field,
                error: `Field '${field}' must be a valid number`
              });
              isValid = false;
            }
            break;
          case 'boolean':
            if (typeof value !== 'boolean') {
              errors.push({
                index,
                field,
                error: `Field '${field}' must be a boolean`
              });
              isValid = false;
            }
            break;
          case 'date':
            if (!(value instanceof Date) && isNaN(Date.parse(value))) {
              errors.push({
                index,
                field,
                error: `Field '${field}' must be a valid date`
              });
              isValid = false;
            }
            break;
        }
      });

      if (isValid) {
        valid.push(item);
      } else {
        invalid.push(item);
      }
    });

    return { valid, invalid, errors };
  }

  static cleanData<T>(data: T[], options: {
    removeDuplicates?: boolean;
    removeNulls?: boolean;
    trimStrings?: boolean;
    defaultValues?: Record<keyof T, any>;
  } = {}): T[] {
    const {
      removeDuplicates = false,
      removeNulls = false,
      trimStrings = false,
      defaultValues = {}
    } = options;

    let cleaned = [...data];

    // Remove null/undefined items
    if (removeNulls) {
      cleaned = cleaned.filter(item => item != null);
    }

    // Apply default values
    cleaned = cleaned.map(item => {
      const cleanedItem = { ...item };
      Object.entries(defaultValues).forEach(([field, defaultValue]) => {
        if ((cleanedItem as any)[field] == null) {
          (cleanedItem as any)[field] = defaultValue;
        }
      });
      return cleanedItem;
    });

    // Trim strings
    if (trimStrings) {
      cleaned = cleaned.map(item => {
        const trimmedItem = { ...item };
        Object.keys(trimmedItem).forEach(key => {
          const value = (trimmedItem as any)[key];
          if (typeof value === 'string') {
            (trimmedItem as any)[key] = value.trim();
          }
        });
        return trimmedItem;
      });
    }

    // Remove duplicates
    if (removeDuplicates) {
      const seen = new Set<string>();
      cleaned = cleaned.filter(item => {
        const key = JSON.stringify(item);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
    }

    return cleaned;
  }

  // Export utilities
  static exportToCSV<T>(data: T[], filename: string): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]).join(',');
    const rows = data.map(item =>
      Object.values(item).map(value =>
        typeof value === 'string' && value.includes(',')
          ? `"${value.replace(/"/g, '""')}"`
          : String(value)
      ).join(',')
    );

    return [headers, ...rows].join('\n');
  }

  static exportToJSON<T>(data: T[], filename: string): string {
    return JSON.stringify(data, null, 2);
  }

  // Private helper methods
  private static applyFilters<T>(data: T[], filters: Record<string, any>): T[] {
    return data.filter(item => {
      return Object.entries(filters).every(([key, value]) => {
        const itemValue = (item as any)[key];
        if (value == null) return true;

        if (Array.isArray(value)) {
          return value.includes(itemValue);
        }

        if (typeof value === 'object' && value instanceof Date) {
          return itemValue instanceof Date && itemValue.getTime() === value.getTime();
        }

        return itemValue === value;
      });
    });
  }

  private static filterByDateRange<T>(
    data: T[],
    dateRange: { start: Date; end: Date },
    dateField: keyof T
  ): T[] {
    return data.filter(item => {
      const date = (item as any)[dateField];
      if (!date) return false;

      const itemDate = date instanceof Date ? date : new Date(date);
      return itemDate >= dateRange.start && itemDate <= dateRange.end;
    });
  }

  private static generateTrendData<T>(data: T[], groupBy: string): Array<{ date: string; value: number }> {
    const grouped = data.reduce((groups, item) => {
      let key: string;
      const date = (item as any).createdAt || (item as any).date;

      if (!date) return groups;

      switch (groupBy) {
        case 'date':
          key = date.toISOString().slice(0, 10);
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = weekStart.toISOString().slice(0, 10);
          break;
        case 'month':
          key = date.toISOString().slice(0, 7);
          break;
        case 'year':
          key = date.toISOString().slice(0, 4);
          break;
        default:
          key = date.toISOString().slice(0, 10);
      }

      groups[key] = (groups[key] || 0) + 1;
      return groups;
    }, {} as Record<string, number>);

    return Object.entries(grouped)
      .map(([date, value]) => ({ date, value }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private static generateHabitTrendData(habits: Habit[]): Array<{ date: string; value: number }> {
    // Generate mock trend data based on habit completion patterns
    const now = new Date();
    const trend = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().slice(0, 10);

      // Mock completion rate based on habit data
      const completionRate = habits.length > 0
        ? habits.reduce((sum, habit) => sum + (habit.completionRate || 0), 0) / habits.length
        : Math.random() * 100;

      trend.push({ date: dateStr, value: completionRate });
    }

    return trend;
  }

  private static groupByCategory<T>(data: T[], field: keyof T): Record<string, number> {
    return data.reduce((groups, item) => {
      const key = String((item as any)[field] || 'uncategorized');
      groups[key] = (groups[key] || 0) + 1;
      return groups;
    }, {} as Record<string, number>);
  }

  private static createAggregatedView<T>(data: T[]): Record<string, any> {
    if (data.length === 0) return {};

    const aggregated: Record<string, any> = {};
    const numericFields: string[] = [];
    const categoricalFields: string[] = [];

    // Identify field types
    Object.keys(data[0]).forEach(field => {
      const values = data.map(item => (item as any)[field]).filter(val => val != null);
      if (values.length > 0 && typeof values[0] === 'number') {
        numericFields.push(field);
      } else {
        categoricalFields.push(field);
      }
    });

    // Aggregate numeric fields
    numericFields.forEach(field => {
      const values = data.map(item => Number((item as any)[field])).filter(val => !isNaN(val));
      aggregated[field] = {
        count: values.length,
        sum: values.reduce((sum, val) => sum + val, 0),
        avg: values.length > 0 ? values.reduce((sum, val) => sum + val, 0) / values.length : 0,
        min: values.length > 0 ? Math.min(...values) : 0,
        max: values.length > 0 ? Math.max(...values) : 0
      };
    });

    // Aggregate categorical fields
    categoricalFields.forEach(field => {
      const counts: Record<string, number> = {};
      data.forEach(item => {
        const value = String((item as any)[field] || 'null');
        counts[value] = (counts[value] || 0) + 1;
      });
      aggregated[field] = counts;
    });

    return aggregated;
  }

  private static createPivotTable<T>(data: T[]): Record<string, Record<string, any>> {
    if (data.length === 0) return {};

    // Simple pivot table implementation
    const pivot: Record<string, Record<string, any>> = {};

    data.forEach(item => {
      const rowKey = String((item as any).id || 'unknown');
      pivot[rowKey] = { ...item };
    });

    return pivot;
  }
}