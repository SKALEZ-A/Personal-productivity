import { DatabaseService } from './DatabaseService';
import { AnalyticsData, TrendData, CategoryStats, FocusStats, InterruptionStats } from '../types';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, format, parseISO } from 'date-fns';

export class AnalyticsService {
  constructor(private db: DatabaseService) {}

  async getDashboardData(period: 'week' | 'month' | 'year' = 'week'): Promise<AnalyticsData> {
    const now = new Date();
    let startDate: Date;
    let endDate = now;

    switch (period) {
      case 'week':
        startDate = startOfWeek(now);
        endDate = endOfWeek(now);
        break;
      case 'month':
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        endDate = new Date(now.getFullYear(), 11, 31);
        break;
    }

    // Get basic stats
    const [taskStats, timeStats, habitStats, goalStats] = await Promise.all([
      this.getTaskStats(startDate, endDate),
      this.getTimeStats(startDate, endDate),
      this.getHabitStats(startDate, endDate),
      this.getGoalStats(startDate, endDate)
    ]);

    // Calculate productivity score
    const productivityScore = this.calculateProductivityScore(taskStats, timeStats, habitStats);

    // Get trends
    const weeklyTrends = await this.getWeeklyTrends(period === 'year' ? 52 : period === 'month' ? 4 : 12);
    const monthlyTrends = period === 'year' ? await this.getMonthlyTrends(12) : [];

    // Get category breakdowns
    const topCategories = await this.getTopCategories();
    const focusSessions = await this.getFocusStats(startDate, endDate);
    const interruptions = await this.getInterruptionStats(startDate, endDate);

    return {
      totalTasks: taskStats.total,
      completedTasks: taskStats.completed,
      productivityScore,
      focusTime: timeStats.totalFocusTime,
      averageTaskCompletion: taskStats.averageCompletionTime,
      habitStreaks: habitStats.longestStreak,
      goalsAchieved: goalStats.achieved,
      timeDistribution: await this.getTimeDistribution(startDate, endDate),
      weeklyTrends,
      monthlyTrends,
      topCategories,
      focusSessions,
      interruptions
    };
  }

  private async getTaskStats(startDate: Date, endDate: Date) {
    const rows = await this.db.all(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as completed,
        AVG(CASE WHEN actual_duration IS NOT NULL THEN actual_duration END) as avg_duration,
        COUNT(CASE WHEN created_at >= ? AND created_at <= ? THEN 1 END) as created_in_period,
        COUNT(CASE WHEN completed_at >= ? AND completed_at <= ? THEN 1 END) as completed_in_period
      FROM tasks
      WHERE created_at <= ?
    `, [startDate.toISOString(), endDate.toISOString(), startDate.toISOString(), endDate.toISOString(), endDate.toISOString()]);

    const stats = rows[0];
    return {
      total: stats.total || 0,
      completed: stats.completed || 0,
      averageCompletionTime: stats.avg_duration || 0,
      createdInPeriod: stats.created_in_period || 0,
      completedInPeriod: stats.completed_in_period || 0
    };
  }

  private async getTimeStats(startDate: Date, endDate: Date) {
    const rows = await this.db.all(`
      SELECT
        SUM(duration) as total_duration,
        COUNT(*) as total_sessions,
        AVG(duration) as avg_session,
        MAX(duration) as longest_session,
        MIN(duration) as shortest_session
      FROM time_sessions
      WHERE start_time >= ? AND start_time <= ?
    `, [startDate.toISOString(), endDate.toISOString()]);

    const stats = rows[0];
    return {
      totalFocusTime: stats.total_duration || 0,
      totalSessions: stats.total_sessions || 0,
      averageSession: stats.avg_session || 0,
      longestSession: stats.longest_session || 0,
      shortestSession: stats.shortest_session || 0
    };
  }

  private async getHabitStats(startDate: Date, endDate: Date) {
    const rows = await this.db.all(`
      SELECT
        COUNT(DISTINCT h.id) as total_habits,
        AVG(h.current_streak) as avg_streak,
        MAX(h.longest_streak) as longest_streak,
        SUM(h.total_completions) as total_completions
      FROM habits h
      WHERE h.active = 1
    `);

    const stats = rows[0];
    return {
      totalHabits: stats.total_habits || 0,
      averageStreak: stats.avg_streak || 0,
      longestStreak: stats.longest_streak || 0,
      totalCompletions: stats.total_completions || 0
    };
  }

  private async getGoalStats(startDate: Date, endDate: Date) {
    const rows = await this.db.all(`
      SELECT
        COUNT(*) as total_goals,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as achieved,
        AVG(current_value / NULLIF(target_value, 0) * 100) as avg_progress
      FROM goals
      WHERE start_date <= ?
    `, [endDate.toISOString()]);

    const stats = rows[0];
    return {
      totalGoals: stats.total_goals || 0,
      achieved: stats.achieved || 0,
      averageProgress: stats.avg_progress || 0
    };
  }

  private calculateProductivityScore(taskStats: any, timeStats: any, habitStats: any): number {
    // Weighted scoring system
    const taskCompletionRate = taskStats.total > 0 ? (taskStats.completed / taskStats.total) * 100 : 0;
    const timeEfficiency = timeStats.totalSessions > 0 ? (timeStats.averageSession / 60) * 10 : 0; // Bonus for longer sessions
    const habitConsistency = habitStats.totalHabits > 0 ? (habitStats.averageStreak / 30) * 100 : 0;

    const score = (taskCompletionRate * 0.4) + (Math.min(timeEfficiency, 100) * 0.3) + (Math.min(habitConsistency, 100) * 0.3);
    return Math.round(Math.min(score, 100));
  }

  private async getWeeklyTrends(weeks: number): Promise<TrendData[]> {
    const trends: TrendData[] = [];
    const now = new Date();

    for (let i = weeks - 1; i >= 0; i--) {
      const weekStart = startOfWeek(subDays(now, i * 7));
      const weekEnd = endOfWeek(weekStart);

      const [taskData, timeData] = await Promise.all([
        this.db.get(`
          SELECT
            COUNT(CASE WHEN status = 'done' THEN 1 END) as completed,
            COUNT(*) as total
          FROM tasks
          WHERE completed_at >= ? AND completed_at <= ?
        `, [weekStart.toISOString(), weekEnd.toISOString()]),

        this.db.get(`
          SELECT SUM(duration) as total_time
          FROM time_sessions
          WHERE start_time >= ? AND start_time <= ?
        `, [weekStart.toISOString(), weekEnd.toISOString()])
      ]);

      const completionRate = taskData.total > 0 ? (taskData.completed / taskData.total) * 100 : 0;

      trends.push({
        date: format(weekStart, 'yyyy-MM-dd'),
        tasksCompleted: taskData.completed || 0,
        timeSpent: Math.round((timeData.total_time || 0) / 60), // Convert to hours
        productivity: Math.round(completionRate)
      });
    }

    return trends;
  }

  private async getMonthlyTrends(months: number): Promise<TrendData[]> {
    const trends: TrendData[] = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const monthStart = startOfMonth(subDays(now, i * 30));
      const monthEnd = endOfMonth(monthStart);

      const [taskData, timeData] = await Promise.all([
        this.db.get(`
          SELECT
            COUNT(CASE WHEN status = 'done' THEN 1 END) as completed,
            COUNT(*) as total
          FROM tasks
          WHERE completed_at >= ? AND completed_at <= ?
        `, [monthStart.toISOString(), monthEnd.toISOString()]),

        this.db.get(`
          SELECT SUM(duration) as total_time
          FROM time_sessions
          WHERE start_time >= ? AND start_time <= ?
        `, [monthStart.toISOString(), monthEnd.toISOString()])
      ]);

      const completionRate = taskData.total > 0 ? (taskData.completed / taskData.total) * 100 : 0;

      trends.push({
        date: format(monthStart, 'yyyy-MM-dd'),
        tasksCompleted: taskData.completed || 0,
        timeSpent: Math.round((timeData.total_time || 0) / 60),
        productivity: Math.round(completionRate)
      });
    }

    return trends;
  }

  private async getTopCategories(): Promise<CategoryStats[]> {
    // Get task categories by tags
    const tagRows = await this.db.all(`
      SELECT
        json_each.value as tag,
        COUNT(*) as count,
        SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as completed
      FROM tasks t,
           json_each(t.tags)
      GROUP BY json_each.value
      ORDER BY count DESC
      LIMIT 10
    `);

    return tagRows.map(row => ({
      category: row.tag,
      count: row.count,
      timeSpent: 0, // Would need to join with time sessions
      completionRate: row.count > 0 ? (row.completed / row.count) * 100 : 0
    }));
  }

  private async getFocusStats(startDate: Date, endDate: Date): Promise<FocusStats> {
    const rows = await this.db.all(`
      SELECT
        COUNT(*) as total_sessions,
        COUNT(CASE WHEN completed = 1 THEN 1 END) as completed_sessions,
        AVG(actual_duration) as avg_duration,
        mode
      FROM focus_sessions
      WHERE start_time >= ? AND start_time <= ?
      GROUP BY mode
      ORDER BY COUNT(*) DESC
      LIMIT 1
    `, [startDate.toISOString(), endDate.toISOString()]);

    const stats = rows[0] || {};
    const totalSessions = await this.db.get(`
      SELECT COUNT(*) as total FROM focus_sessions
      WHERE start_time >= ? AND start_time <= ?
    `, [startDate.toISOString(), endDate.toISOString()]);

    return {
      totalSessions: totalSessions.total || 0,
      averageDuration: stats.avg_duration || 0,
      successRate: totalSessions.total > 0 ? ((stats.completed_sessions || 0) / totalSessions.total) * 100 : 0,
      topMode: stats.mode || 'pomodoro'
    };
  }

  private async getInterruptionStats(startDate: Date, endDate: Date): Promise<InterruptionStats> {
    const rows = await this.db.all(`
      SELECT
        interruption_reason,
        COUNT(*) as count
      FROM time_sessions
      WHERE interrupted = 1 AND start_time >= ? AND start_time <= ?
      GROUP BY interruption_reason
      ORDER BY COUNT(*) DESC
    `, [startDate.toISOString(), endDate.toISOString()]);

    const totalInterruptions = rows.reduce((sum, row) => sum + row.count, 0);
    const totalSessions = await this.db.get(`
      SELECT COUNT(*) as total FROM time_sessions
      WHERE start_time >= ? AND start_time <= ?
    `, [startDate.toISOString(), endDate.toISOString()]);

    return {
      totalInterruptions,
      averagePerSession: totalSessions.total > 0 ? totalInterruptions / totalSessions.total : 0,
      topReasons: rows.slice(0, 5).map(row => row.interruption_reason || 'Unknown')
    };
  }

  private async getTimeDistribution(startDate: Date, endDate: Date): Promise<Record<string, number>> {
    const rows = await this.db.all(`
      SELECT
        strftime('%w', start_time) as day_of_week,
        SUM(duration) as total_duration
      FROM time_sessions
      WHERE start_time >= ? AND start_time <= ?
      GROUP BY strftime('%w', start_time)
    `, [startDate.toISOString(), endDate.toISOString()]);

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const distribution: Record<string, number> = {};

    rows.forEach(row => {
      const dayName = dayNames[parseInt(row.day_of_week)];
      distribution[dayName] = Math.round((row.total_duration || 0) / 60); // Convert to hours
    });

    return distribution;
  }

  async getProductivityInsights(): Promise<{
    peakProductivityHours: number[];
    mostProductiveDays: string[];
    taskCompletionPatterns: any[];
    focusSessionInsights: any[];
    recommendations: string[];
  }> {
    // Analyze patterns and generate insights
    const peakHours = await this.analyzePeakHours();
    const productiveDays = await this.analyzeProductiveDays();
    const taskPatterns = await this.analyzeTaskPatterns();
    const focusInsights = await this.analyzeFocusInsights();
    const recommendations = this.generateRecommendations(peakHours, productiveDays, taskPatterns, focusInsights);

    return {
      peakProductivityHours: peakHours,
      mostProductiveDays: productiveDays,
      taskCompletionPatterns: taskPatterns,
      focusSessionInsights: focusInsights,
      recommendations
    };
  }

  private async analyzePeakHours(): Promise<number[]> {
    const rows = await this.db.all(`
      SELECT
        strftime('%H', start_time) as hour,
        AVG(CASE WHEN t.status = 'done' THEN 1.0 ELSE 0.0 END) as completion_rate
      FROM time_sessions ts
      LEFT JOIN tasks t ON ts.task_id = t.id
      GROUP BY strftime('%H', start_time)
      ORDER BY completion_rate DESC
      LIMIT 3
    `);

    return rows.map(row => parseInt(row.hour));
  }

  private async analyzeProductiveDays(): Promise<string[]> {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const rows = await this.db.all(`
      SELECT
        strftime('%w', completed_at) as day_of_week,
        COUNT(*) as completed_count
      FROM tasks
      WHERE status = 'done' AND completed_at IS NOT NULL
      GROUP BY strftime('%w', completed_at)
      ORDER BY completed_count DESC
      LIMIT 3
    `);

    return rows.map(row => dayNames[parseInt(row.day_of_week)]);
  }

  private async analyzeTaskPatterns(): Promise<any[]> {
    // Analyze when tasks are typically completed
    const rows = await this.db.all(`
      SELECT
        strftime('%H', completed_at) as hour,
        COUNT(*) as count
      FROM tasks
      WHERE status = 'done' AND completed_at IS NOT NULL
      GROUP BY strftime('%H', completed_at)
      ORDER BY count DESC
    `);

    return rows.map(row => ({
      hour: parseInt(row.hour),
      completions: row.count
    }));
  }

  private async analyzeFocusInsights(): Promise<any[]> {
    // Analyze focus session effectiveness
    const rows = await this.db.all(`
      SELECT
        mode,
        AVG(productivity) as avg_productivity,
        COUNT(*) as session_count
      FROM focus_sessions
      GROUP BY mode
      ORDER BY avg_productivity DESC
    `);

    return rows.map(row => ({
      mode: row.mode,
      averageProductivity: Math.round(row.avg_productivity || 0),
      sessionCount: row.session_count
    }));
  }

  private generateRecommendations(
    peakHours: number[],
    productiveDays: string[],
    taskPatterns: any[],
    focusInsights: any[]
  ): string[] {
    const recommendations: string[] = [];

    if (peakHours.length > 0) {
      recommendations.push(`Your most productive hours are: ${peakHours.join(', ')}. Schedule important tasks during these times.`);
    }

    if (productiveDays.length > 0) {
      recommendations.push(`You're most productive on ${productiveDays.join(', ')}. Plan complex work for these days.`);
    }

    if (focusInsights.length > 0) {
      const bestMode = focusInsights[0];
      recommendations.push(`${bestMode.mode} mode gives you the best results (${bestMode.averageProductivity}% productivity).`);
    }

    recommendations.push('Consider breaking large tasks into smaller, focused sessions.');
    recommendations.push('Track your interruptions to identify patterns and minimize distractions.');
    recommendations.push('Maintain consistent work hours to build better productivity habits.');

    return recommendations;
  }

  async exportAnalytics(format: 'json' | 'csv', period: string = 'month'): Promise<string> {
    const data = await this.getDashboardData(period as any);

    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    } else {
      // CSV format - simplified
      const csvData = [
        ['Metric', 'Value'],
        ['Total Tasks', data.totalTasks.toString()],
        ['Completed Tasks', data.completedTasks.toString()],
        ['Productivity Score', data.productivityScore.toString()],
        ['Focus Time (hours)', (data.focusTime / 60).toString()],
        ['Average Task Completion', data.averageTaskCompletion.toString()],
        ['Habit Streaks', data.habitStreaks.toString()],
        ['Goals Achieved', data.goalsAchieved.toString()]
      ];

      return csvData.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    }
  }
}
