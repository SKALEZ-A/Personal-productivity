import { DatabaseService } from './DatabaseService';
import { Habit, HabitCompletion, HabitFrequency } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addWeeks, addMonths, isAfter, isBefore, startOfDay, endOfDay } from 'date-fns';

export class HabitService {
  constructor(private db: DatabaseService) {}

  async createHabit(habitData: Partial<Habit>): Promise<Habit> {
    const habit: Habit = {
      id: uuidv4(),
      title: habitData.title || 'New Habit',
      description: habitData.description || '',
      frequency: habitData.frequency || 'daily',
      targetCount: habitData.targetCount || 1,
      currentStreak: 0,
      longestStreak: 0,
      totalCompletions: 0,
      createdAt: new Date(),
      nextDueAt: this.calculateNextDueDate(new Date(), habitData.frequency || 'daily'),
      category: habitData.category || 'general',
      difficulty: habitData.difficulty || 'medium',
      reminderTime: habitData.reminderTime,
      color: habitData.color || '#4A90E2',
      icon: habitData.icon || 'target',
      active: habitData.active !== false
    };

    const data = {
      id: habit.id,
      title: habit.title,
      description: habit.description,
      frequency: habit.frequency,
      target_count: habit.targetCount,
      current_streak: habit.currentStreak,
      longest_streak: habit.longestStreak,
      total_completions: habit.totalCompletions,
      created_at: habit.createdAt.toISOString(),
      last_completed_at: habit.lastCompletedAt?.toISOString(),
      next_due_at: habit.nextDueAt.toISOString(),
      category: habit.category,
      difficulty: habit.difficulty,
      reminder_time: habit.reminderTime,
      color: habit.color,
      icon: habit.icon,
      active: habit.active ? 1 : 0
    };

    await this.db.insert('habits', data);
    await this.db.updateSearchIndex(habit.id, 'habit', `${habit.title} ${habit.description}`, [habit.category]);

    return habit;
  }

  async updateHabit(habitId: string, updates: Partial<Habit>): Promise<Habit> {
    const existingHabit = await this.getHabitById(habitId);
    if (!existingHabit) {
      throw new Error('Habit not found');
    }

    const updatedHabit: Habit = {
      ...existingHabit,
      ...updates,
      nextDueAt: updates.frequency ?
        this.calculateNextDueDate(existingHabit.nextDueAt, updates.frequency) :
        existingHabit.nextDueAt
    };

    const data = {
      title: updatedHabit.title,
      description: updatedHabit.description,
      frequency: updatedHabit.frequency,
      target_count: updatedHabit.targetCount,
      category: updatedHabit.category,
      difficulty: updatedHabit.difficulty,
      reminder_time: updatedHabit.reminderTime,
      color: updatedHabit.color,
      icon: updatedHabit.icon,
      active: updatedHabit.active ? 1 : 0
    };

    await this.db.update('habits', data, { id: habitId });
    await this.db.updateSearchIndex(habitId, 'habit', `${updatedHabit.title} ${updatedHabit.description}`, [updatedHabit.category]);

    return updatedHabit;
  }

  async deleteHabit(habitId: string): Promise<void> {
    // Delete completions first
    await this.db.run('DELETE FROM habit_completions WHERE habit_id = ?', [habitId]);

    // Delete from search index
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [habitId, 'habit']);

    // Delete habit
    await this.db.delete('habits', { id: habitId });
  }

  async completeHabit(habitId: string, completionData?: { notes?: string; quality?: number }): Promise<HabitCompletion> {
    const habit = await this.getHabitById(habitId);
    if (!habit) {
      throw new Error('Habit not found');
    }

    const now = new Date();
    const completion: HabitCompletion = {
      id: uuidv4(),
      habitId,
      completedAt: now,
      notes: completionData?.notes,
      quality: completionData?.quality || 3
    };

    // Check if this completion extends the current streak
    const isStreakExtended = await this.isStreakExtended(habit, now);

    // Update habit stats
    const updatedData = {
      total_completions: habit.totalCompletions + 1,
      last_completed_at: now.toISOString()
    };

    if (isStreakExtended) {
      const newStreak = habit.currentStreak + 1;
      updatedData['current_streak'] = newStreak;
      if (newStreak > habit.longestStreak) {
        updatedData['longest_streak'] = newStreak;
      }
    } else {
      // Reset streak if not consecutive
      updatedData['current_streak'] = 1;
    }

    // Calculate next due date
    updatedData['next_due_at'] = this.calculateNextDueDate(now, habit.frequency).toISOString();

    await this.db.update('habits', updatedData, { id: habitId });

    // Save completion record
    const completionDataDb = {
      id: completion.id,
      habit_id: completion.habitId,
      completed_at: completion.completedAt.toISOString(),
      notes: completion.notes,
      quality: completion.quality
    };

    await this.db.insert('habit_completions', completionDataDb);

    return completion;
  }

  async getHabitById(habitId: string): Promise<Habit | null> {
    const row = await this.db.get('SELECT * FROM habits WHERE id = ?', [habitId]);
    if (!row) return null;

    return this.mapRowToHabit(row);
  }

  async getAllHabits(activeOnly: boolean = true): Promise<Habit[]> {
    let sql = 'SELECT * FROM habits';
    const params: any[] = [];

    if (activeOnly) {
      sql += ' WHERE active = ?';
      params.push(1);
    }

    sql += ' ORDER BY created_at DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToHabit(row));
  }

  async getHabitsByCategory(category: string): Promise<Habit[]> {
    const rows = await this.db.all('SELECT * FROM habits WHERE category = ? AND active = ?', [category, 1]);
    return rows.map(row => this.mapRowToHabit(row));
  }

  async getDueHabits(): Promise<Habit[]> {
    const now = new Date();
    const rows = await this.db.all('SELECT * FROM habits WHERE next_due_at <= ? AND active = ?', [now.toISOString(), 1]);
    return rows.map(row => this.mapRowToHabit(row));
  }

  async getHabitCompletions(habitId: string, dateRange?: { start: Date; end: Date }): Promise<HabitCompletion[]> {
    let sql = 'SELECT * FROM habit_completions WHERE habit_id = ?';
    const params: any[] = [habitId];

    if (dateRange) {
      sql += ' AND completed_at >= ? AND completed_at <= ?';
      params.push(dateRange.start.toISOString(), dateRange.end.toISOString());
    }

    sql += ' ORDER BY completed_at DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToHabitCompletion(row));
  }

  async getHabitStats(habitId: string): Promise<{
    totalCompletions: number;
    currentStreak: number;
    longestStreak: number;
    completionRate: number;
    averageQuality: number;
    weeklyCompletions: { week: string; count: number }[];
    monthlyCompletions: { month: string; count: number }[];
  }> {
    const habit = await this.getHabitById(habitId);
    if (!habit) {
      throw new Error('Habit not found');
    }

    const completions = await this.getHabitCompletions(habitId);

    // Calculate completion rate (last 30 days)
    const thirtyDaysAgo = addDays(new Date(), -30);
    const recentCompletions = completions.filter(c => c.completedAt >= thirtyDaysAgo);
    const expectedCompletions = this.calculateExpectedCompletions(habit, thirtyDaysAgo, new Date());
    const completionRate = expectedCompletions > 0 ? (recentCompletions.length / expectedCompletions) * 100 : 0;

    // Average quality
    const averageQuality = completions.length > 0 ?
      completions.reduce((sum, c) => sum + c.quality, 0) / completions.length : 0;

    // Weekly completions
    const weeklyCompletions = this.calculateWeeklyCompletions(completions);

    // Monthly completions
    const monthlyCompletions = this.calculateMonthlyCompletions(completions);

    return {
      totalCompletions: habit.totalCompletions,
      currentStreak: habit.currentStreak,
      longestStreak: habit.longestStreak,
      completionRate,
      averageQuality,
      weeklyCompletions,
      monthlyCompletions
    };
  }

  async getHabitsOverview(): Promise<{
    totalHabits: number;
    activeHabits: number;
    totalCompletions: number;
    averageStreak: number;
    topCategories: { category: string; count: number; completionRate: number }[];
    streakDistribution: { range: string; count: number }[];
    difficultyBreakdown: { difficulty: string; count: number; avgStreak: number }[];
  }> {
    const habits = await this.getAllHabits(false);

    const totalHabits = habits.length;
    const activeHabits = habits.filter(h => h.active).length;
    const totalCompletions = habits.reduce((sum, h) => sum + h.totalCompletions, 0);
    const averageStreak = totalHabits > 0 ?
      habits.reduce((sum, h) => sum + h.currentStreak, 0) / totalHabits : 0;

    // Top categories
    const categoryStats = habits.reduce((stats, habit) => {
      if (!stats[habit.category]) {
        stats[habit.category] = { count: 0, completions: 0 };
      }
      stats[habit.category].count++;
      stats[habit.category].completions += habit.totalCompletions;
      return stats;
    }, {} as Record<string, { count: number; completions: number }>);

    const topCategories = Object.entries(categoryStats)
      .map(([category, stats]) => ({
        category,
        count: stats.count,
        completionRate: stats.count > 0 ? (stats.completions / stats.count) * 100 : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Streak distribution
    const streakRanges = [
      { range: '0', min: 0, max: 0 },
      { range: '1-7', min: 1, max: 7 },
      { range: '8-30', min: 8, max: 30 },
      { range: '31-100', min: 31, max: 100 },
      { range: '100+', min: 101, max: Infinity }
    ];

    const streakDistribution = streakRanges.map(range => ({
      range: range.range,
      count: habits.filter(h => h.currentStreak >= range.min && h.currentStreak <= range.max).length
    }));

    // Difficulty breakdown
    const difficultyStats = habits.reduce((stats, habit) => {
      if (!stats[habit.difficulty]) {
        stats[habit.difficulty] = { count: 0, totalStreak: 0 };
      }
      stats[habit.difficulty].count++;
      stats[habit.difficulty].totalStreak += habit.currentStreak;
      return stats;
    }, {} as Record<string, { count: number; totalStreak: number }>);

    const difficultyBreakdown = Object.entries(difficultyStats).map(([difficulty, stats]) => ({
      difficulty,
      count: stats.count,
      avgStreak: stats.count > 0 ? stats.totalStreak / stats.count : 0
    }));

    return {
      totalHabits,
      activeHabits,
      totalCompletions,
      averageStreak,
      topCategories,
      streakDistribution,
      difficultyBreakdown
    };
  }

  async getHabitRecommendations(): Promise<{
    suggestedHabits: { title: string; description: string; frequency: HabitFrequency; category: string }[];
    improvementAreas: string[];
    streakMaintenance: string[];
  }> {
    const habits = await this.getAllHabits();
    const overview = await this.getHabitsOverview();

    const suggestedHabits: { title: string; description: string; frequency: HabitFrequency; category: string }[] = [];
    const improvementAreas: string[] = [];
    const streakMaintenance: string[] = [];

    // Analyze current habits and suggest improvements
    const hasExercise = habits.some(h => h.category.toLowerCase().includes('exercise') || h.category.toLowerCase().includes('fitness'));
    const hasReading = habits.some(h => h.category.toLowerCase().includes('reading') || h.category.toLowerCase().includes('learning'));
    const hasMeditation = habits.some(h => h.category.toLowerCase().includes('meditation') || h.category.toLowerCase().includes('mindfulness'));
    const hasSleep = habits.some(h => h.category.toLowerCase().includes('sleep'));

    if (!hasExercise) {
      suggestedHabits.push({
        title: 'Daily Exercise',
        description: '30 minutes of physical activity to maintain health and energy',
        frequency: 'daily',
        category: 'health'
      });
    }

    if (!hasReading) {
      suggestedHabits.push({
        title: 'Reading Time',
        description: 'Spend 20 minutes reading to expand knowledge and relax',
        frequency: 'daily',
        category: 'learning'
      });
    }

    if (!hasMeditation) {
      suggestedHabits.push({
        title: 'Mindful Meditation',
        description: '10 minutes of meditation for mental clarity and stress reduction',
        frequency: 'daily',
        category: 'mindfulness'
      });
    }

    if (!hasSleep) {
      suggestedHabits.push({
        title: 'Consistent Sleep Schedule',
        description: 'Go to bed and wake up at consistent times',
        frequency: 'daily',
        category: 'health'
      });
    }

    // Improvement areas based on stats
    if (overview.averageStreak < 7) {
      improvementAreas.push('Focus on building consistency with shorter, achievable habits');
    }

    const lowCompletionCategories = overview.topCategories.filter(c => c.completionRate < 50);
    if (lowCompletionCategories.length > 0) {
      improvementAreas.push(`Consider adjusting habits in ${lowCompletionCategories[0].category} category - completion rate is low`);
    }

    // Streak maintenance tips
    const longStreaks = habits.filter(h => h.currentStreak >= 30);
    if (longStreaks.length > 0) {
      streakMaintenance.push('You have impressive long-term habits! Consider mentoring others with similar goals.');
    }

    const breakingStreaks = habits.filter(h => h.currentStreak > 0 && h.currentStreak < 7);
    if (breakingStreaks.length > 0) {
      streakMaintenance.push('Focus on maintaining momentum with your newer habits - consistency in the first week is crucial.');
    }

    return {
      suggestedHabits,
      improvementAreas,
      streakMaintenance
    };
  }

  async exportHabitsData(): Promise<string> {
    const habits = await this.getAllHabits(false);

    const csvData = [
      ['ID', 'Title', 'Description', 'Frequency', 'Target Count', 'Current Streak', 'Longest Streak', 'Total Completions', 'Category', 'Difficulty', 'Active'],
      ...habits.map(habit => [
        habit.id,
        habit.title,
        habit.description,
        habit.frequency,
        habit.targetCount.toString(),
        habit.currentStreak.toString(),
        habit.longestStreak.toString(),
        habit.totalCompletions.toString(),
        habit.category,
        habit.difficulty,
        habit.active.toString()
      ])
    ];

    return csvData.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
  }

  private calculateNextDueDate(fromDate: Date, frequency: HabitFrequency): Date {
    switch (frequency) {
      case 'daily':
        return addDays(fromDate, 1);
      case 'weekly':
        return addWeeks(fromDate, 1);
      case 'monthly':
        return addMonths(fromDate, 1);
      default:
        return addDays(fromDate, 1);
    }
  }

  private async isStreakExtended(habit: Habit, completionDate: Date): Promise<boolean> {
    if (!habit.lastCompletedAt) return true;

    const daysDiff = Math.floor((completionDate.getTime() - habit.lastCompletedAt.getTime()) / (1000 * 60 * 60 * 24));

    switch (habit.frequency) {
      case 'daily':
        return daysDiff <= 1; // Allow 1 day gap for daily habits
      case 'weekly':
        return daysDiff <= 7; // Allow up to 1 week gap
      case 'monthly':
        return daysDiff <= 31; // Allow up to 1 month gap
      default:
        return daysDiff <= 1;
    }
  }

  private calculateExpectedCompletions(habit: Habit, startDate: Date, endDate: Date): number {
    const daysDiff = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

    switch (habit.frequency) {
      case 'daily':
        return Math.max(0, daysDiff);
      case 'weekly':
        return Math.max(0, Math.floor(daysDiff / 7));
      case 'monthly':
        return Math.max(0, Math.floor(daysDiff / 30));
      default:
        return Math.max(0, daysDiff);
    }
  }

  private calculateWeeklyCompletions(completions: HabitCompletion[]): { week: string; count: number }[] {
    const weeklyMap = new Map<string, number>();

    completions.forEach(completion => {
      const weekStart = new Date(completion.completedAt);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)
      const weekKey = weekStart.toISOString().split('T')[0];

      weeklyMap.set(weekKey, (weeklyMap.get(weekKey) || 0) + 1);
    });

    return Array.from(weeklyMap.entries())
      .map(([week, count]) => ({ week, count }))
      .sort((a, b) => a.week.localeCompare(b.week));
  }

  private calculateMonthlyCompletions(completions: HabitCompletion[]): { month: string; count: number }[] {
    const monthlyMap = new Map<string, number>();

    completions.forEach(completion => {
      const monthKey = completion.completedAt.toISOString().substring(0, 7); // YYYY-MM

      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
    });

    return Array.from(monthlyMap.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  private mapRowToHabit(row: any): Habit {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      frequency: row.frequency as HabitFrequency,
      targetCount: row.target_count,
      currentStreak: row.current_streak,
      longestStreak: row.longest_streak,
      totalCompletions: row.total_completions,
      createdAt: new Date(row.created_at),
      lastCompletedAt: row.last_completed_at ? new Date(row.last_completed_at) : undefined,
      nextDueAt: new Date(row.next_due_at),
      category: row.category,
      difficulty: row.difficulty,
      reminderTime: row.reminder_time,
      color: row.color,
      icon: row.icon,
      active: row.active === 1
    };
  }

  private mapRowToHabitCompletion(row: any): HabitCompletion {
    return {
      id: row.id,
      habitId: row.habit_id,
      completedAt: new Date(row.completed_at),
      notes: row.notes,
      quality: row.quality
    };
  }
}
