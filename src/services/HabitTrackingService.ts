import { Habit, HabitStreak, HabitCompletion, HabitAnalytics, HabitTemplate, HabitCategory } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, subDays, differenceInDays, startOfDay, endOfDay, format, isSameDay } from 'date-fns';

export interface HabitTrackingStats {
  totalHabits: number;
  activeHabits: number;
  completedToday: number;
  currentStreaks: Record<string, number>;
  longestStreaks: Record<string, number>;
  completionRate: number;
  mostConsistent: string[];
  leastConsistent: string[];
  weeklyProgress: Array<{ date: string; completed: number; total: number }>;
}

export interface HabitInsights {
  habitId: string;
  insights: string[];
  recommendations: string[];
  predictedSuccess: number; // 0-1
  riskFactors: string[];
  optimalTimes: Date[];
  peerComparison?: {
    percentile: number;
    averageStreak: number;
    similarHabits: string[];
  };
}

export interface HabitCollaboration {
  habitId: string;
  sharedWith: string[]; // user IDs
  accountabilityPartners: Array<{
    userId: string;
    role: 'supporter' | 'competitor' | 'coach';
    notificationsEnabled: boolean;
  }>;
  challenges: Array<{
    id: string;
    name: string;
    participants: string[];
    startDate: Date;
    endDate: Date;
    rules: string[];
    rewards: string[];
  }>;
  progress: {
    shared: boolean;
    visibility: 'private' | 'friends' | 'public';
    achievements: string[];
  };
}

export interface HabitReminders {
  habitId: string;
  schedule: Array<{
    time: string; // HH:mm
    daysOfWeek: number[]; // 0-6
    enabled: boolean;
    message: string;
    type: 'notification' | 'email' | 'sms';
  }>;
  smartReminders: {
    enabled: boolean;
    triggers: Array<{
      condition: 'missed_yesterday' | 'streak_at_risk' | 'low_motivation' | 'peak_time';
      delay: number; // minutes
      message: string;
    }>;
  };
  escalation: {
    enabled: boolean;
    levels: Array<{
      afterMisses: number;
      action: 'gentle_reminder' | 'motivational_message' | 'accountability_check' | 'break_habit';
      contacts: string[];
    }>;
  };
}

export interface HabitGamification {
  habitId: string;
  points: {
    current: number;
    total: number;
    breakdown: Record<string, number>; // category -> points
  };
  achievements: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    unlockedAt: Date;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
  }>;
  badges: Array<{
    id: string;
    name: string;
    criteria: string;
    progress: number; // 0-100
    unlocked: boolean;
  }>;
  leaderboards: {
    global: { rank: number; totalParticipants: number };
    friends: { rank: number; totalFriends: number };
    category: { rank: number; totalParticipants: number };
  };
  rewards: {
    available: Array<{
      id: string;
      name: string;
      cost: number;
      description: string;
      claimed: boolean;
    }>;
    claimed: Array<{
      id: string;
      name: string;
      claimedAt: Date;
    }>;
  };
}

export class HabitTrackingService {
  private habits: Habit[] = [];
  private completions: HabitCompletion[] = [];
  private templates: HabitTemplate[] = [];
  private categories: HabitCategory[] = [];

  constructor() {
    this.initializeDefaultTemplates();
    this.initializeDefaultCategories();
    this.loadHabits();
    this.loadCompletions();
  }

  // Habit CRUD operations
  async createHabit(
    name: string,
    description: string,
    category: Habit['category'],
    frequency: Habit['frequency'],
    targetCount: number = 1,
    reminderTime?: string,
    color?: string,
    icon?: string
  ): Promise<Habit> {
    this.validateHabitData({ name, category, frequency, targetCount });

    const habit: Habit = {
      id: uuidv4(),
      name,
      description,
      category,
      frequency,
      targetCount,
      currentStreak: 0,
      longestStreak: 0,
      isActive: true,
      reminderTime,
      completionRate: 0,
      color,
      icon,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.habits.push(habit);
    this.saveHabits();

    return habit;
  }

  async updateHabit(
    habitId: string,
    updates: Partial<Pick<Habit, 'name' | 'description' | 'category' | 'frequency' | 'targetCount' | 'reminderTime' | 'color' | 'icon' | 'isActive'>>
  ): Promise<Habit | null> {
    const habitIndex = this.habits.findIndex(h => h.id === habitId);
    if (habitIndex === -1) return null;

    const updatedHabit = {
      ...this.habits[habitIndex],
      ...updates,
      updatedAt: new Date()
    };

    this.validateHabitData(updatedHabit);

    this.habits[habitIndex] = updatedHabit;
    this.saveHabits();

    return updatedHabit;
  }

  async deleteHabit(habitId: string): Promise<boolean> {
    const index = this.habits.findIndex(h => h.id === habitId);
    if (index === -1) return false;

    this.habits.splice(index, 1);
    // Also remove completions for this habit
    this.completions = this.completions.filter(c => c.habitId !== habitId);

    this.saveHabits();
    this.saveCompletions();

    return true;
  }

  getHabit(habitId: string): Habit | null {
    return this.habits.find(h => h.id === habitId) || null;
  }

  getHabits(options: {
    category?: Habit['category'];
    frequency?: Habit['frequency'];
    isActive?: boolean;
    limit?: number;
    offset?: number;
    sortBy?: 'createdAt' | 'name' | 'currentStreak' | 'completionRate';
    sortOrder?: 'asc' | 'desc';
  } = {}): Habit[] {
    const {
      category,
      frequency,
      isActive = true,
      limit = 50,
      offset = 0,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = options;

    let filtered = [...this.habits];

    if (category) filtered = filtered.filter(h => h.category === category);
    if (frequency) filtered = filtered.filter(h => h.frequency === frequency);
    if (isActive !== undefined) filtered = filtered.filter(h => h.isActive === isActive);

    // Sort
    filtered.sort((a, b) => {
      let aVal: any = a[sortBy];
      let bVal: any = b[sortBy];

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered.slice(offset, offset + limit);
  }

  // Habit completion tracking
  async completeHabit(habitId: string, date: Date = new Date(), notes?: string): Promise<HabitCompletion | null> {
    const habit = this.getHabit(habitId);
    if (!habit || !habit.isActive) return null;

    // Check if already completed today
    const today = startOfDay(date);
    const existingCompletion = this.completions.find(c =>
      c.habitId === habitId &&
      isSameDay(c.completedAt, today)
    );

    if (existingCompletion) {
      throw new Error('Habit already completed today');
    }

    const completion: HabitCompletion = {
      id: uuidv4(),
      habitId,
      completedAt: date,
      count: 1,
      notes
    };

    this.completions.push(completion);

    // Update habit streak and stats
    await this.updateHabitStreaks(habitId);
    await this.updateHabitStats(habitId);

    this.saveCompletions();
    this.saveHabits();

    return completion;
  }

  async uncompleteHabit(habitId: string, date: Date = new Date()): Promise<boolean> {
    const today = startOfDay(date);
    const completionIndex = this.completions.findIndex(c =>
      c.habitId === habitId &&
      isSameDay(c.completedAt, today)
    );

    if (completionIndex === -1) return false;

    this.completions.splice(completionIndex, 1);

    // Update habit streak and stats
    await this.updateHabitStreaks(habitId);
    await this.updateHabitStats(habitId);

    this.saveCompletions();
    this.saveHabits();

    return true;
  }

  getHabitCompletions(
    habitId: string,
    startDate?: Date,
    endDate?: Date
  ): HabitCompletion[] {
    let completions = this.completions.filter(c => c.habitId === habitId);

    if (startDate) {
      completions = completions.filter(c => c.completedAt >= startDate);
    }

    if (endDate) {
      completions = completions.filter(c => c.completedAt <= endDate);
    }

    return completions.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
  }

  isHabitCompletedToday(habitId: string, date: Date = new Date()): boolean {
    const today = startOfDay(date);
    return this.completions.some(c =>
      c.habitId === habitId &&
      isSameDay(c.completedAt, today)
    );
  }

  // Habit streaks and statistics
  async updateHabitStreaks(habitId: string): Promise<void> {
    const habit = this.getHabit(habitId);
    if (!habit) return;

    const completions = this.getHabitCompletions(habitId)
      .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    let lastCompletionDate: Date | null = null;

    for (const completion of completions) {
      const completionDate = startOfDay(completion.completedAt);

      if (lastCompletionDate) {
        const daysDiff = differenceInDays(completionDate, lastCompletionDate);

        if (daysDiff === 1) {
          // Consecutive day
          tempStreak++;
        } else if (daysDiff === 0) {
          // Same day, skip
          continue;
        } else {
          // Streak broken
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 1;
        }
      } else {
        tempStreak = 1;
      }

      lastCompletionDate = completionDate;
    }

    longestStreak = Math.max(longestStreak, tempStreak);

    // Calculate current streak (from most recent completion)
    currentStreak = 0;
    if (completions.length > 0) {
      const sortedCompletions = completions.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
      const mostRecent = startOfDay(sortedCompletions[0].completedAt);
      const today = startOfDay(new Date());

      if (differenceInDays(today, mostRecent) <= 1) {
        // Recent completion, calculate streak backwards
        let streakDate = new Date(mostRecent);
        currentStreak = 1;

        while (true) {
          streakDate = subDays(streakDate, 1);
          const hasCompletion = completions.some(c =>
            isSameDay(c.completedAt, streakDate)
          );

          if (hasCompletion) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
    }

    habit.currentStreak = currentStreak;
    habit.longestStreak = Math.max(habit.longestStreak, longestStreak);
  }

  async updateHabitStats(habitId: string): Promise<void> {
    const habit = this.getHabit(habitId);
    if (!habit) return;

    const completions = this.getHabitCompletions(habitId);
    const totalPossibleDays = differenceInDays(new Date(), habit.createdAt) + 1;
    const completionRate = totalPossibleDays > 0 ? (completions.length / totalPossibleDays) * 100 : 0;

    habit.completionRate = Math.round(completionRate * 100) / 100; // Round to 2 decimal places
  }

  // Habit analytics
  getHabitStats(userId?: string): HabitTrackingStats {
    const activeHabits = this.habits.filter(h => h.isActive);
    const totalHabits = activeHabits.length;
    const activeHabitsCount = activeHabits.length;

    const today = startOfDay(new Date());
    const completedToday = activeHabits.filter(habit =>
      this.isHabitCompletedToday(habit.id, today)
    ).length;

    const currentStreaks: Record<string, number> = {};
    const longestStreaks: Record<string, number> = {};

    activeHabits.forEach(habit => {
      currentStreaks[habit.name] = habit.currentStreak;
      longestStreaks[habit.name] = habit.longestStreak;
    });

    const totalCompletionRate = activeHabits.length > 0
      ? activeHabits.reduce((sum, habit) => sum + habit.completionRate, 0) / activeHabits.length
      : 0;

    const mostConsistent = activeHabits
      .sort((a, b) => b.completionRate - a.completionRate)
      .slice(0, 3)
      .map(h => h.name);

    const leastConsistent = activeHabits
      .sort((a, b) => a.completionRate - b.completionRate)
      .slice(0, 3)
      .map(h => h.name);

    // Weekly progress for the last 7 days
    const weeklyProgress = [];
    for (let i = 6; i >= 0; i--) {
      const date = subDays(today, i);
      const completed = activeHabits.filter(habit =>
        this.isHabitCompletedToday(habit.id, date)
      ).length;

      weeklyProgress.push({
        date: format(date, 'yyyy-MM-dd'),
        completed,
        total: activeHabits.length
      });
    }

    return {
      totalHabits,
      activeHabits: activeHabitsCount,
      completedToday,
      currentStreaks,
      longestStreaks,
      completionRate: totalCompletionRate,
      mostConsistent,
      leastConsistent,
      weeklyProgress
    };
  }

  generateHabitAnalytics(habitId: string): HabitAnalytics | null {
    const habit = this.getHabit(habitId);
    if (!habit) return null;

    const completions = this.getHabitCompletions(habitId);
    const progressHistory = this.generateProgressHistory(habitId);
    const velocity = this.calculateHabitVelocity(completions);
    const predictedCompletion = this.predictHabitCompletion(habit, completions);
    const insights = this.generateHabitInsights(habit, completions);

    const analytics: HabitAnalytics = {
      habitId,
      progressHistory,
      velocity,
      predictedCompletion,
      insights,
      lastCalculated: new Date()
    };

    return analytics;
  }

  // Habit templates
  createHabitTemplate(
    name: string,
    description: string,
    category: Habit['category'],
    frequency: Habit['frequency'],
    targetCount: number,
    difficulty: 'easy' | 'medium' | 'hard',
    tags: string[],
    tips: string[],
    duration: number // estimated days to form habit
  ): HabitTemplate {
    const template: HabitTemplate = {
      id: uuidv4(),
      name,
      description,
      category,
      frequency,
      targetCount,
      difficulty,
      tags,
      tips,
      duration,
      usageCount: 0,
      successRate: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.templates.push(template);
    this.saveTemplates();

    return template;
  }

  getHabitTemplates(category?: Habit['category']): HabitTemplate[] {
    let templates = [...this.templates];

    if (category) {
      templates = templates.filter(t => t.category === category);
    }

    return templates.sort((a, b) => b.usageCount - a.usageCount);
  }

  async createHabitFromTemplate(templateId: string, customizations?: {
    name?: string;
    reminderTime?: string;
    color?: string;
    icon?: string;
  }): Promise<Habit | null> {
    const template = this.templates.find(t => t.id === templateId);
    if (!template) return null;

    // Increment usage count
    template.usageCount++;

    return await this.createHabit(
      customizations?.name || template.name,
      template.description,
      template.category,
      template.frequency,
      template.targetCount,
      customizations?.reminderTime,
      customizations?.color,
      customizations?.icon
    );
  }

  // Habit categories
  createHabitCategory(
    name: string,
    description: string,
    color: string,
    icon: string,
    subcategories?: string[]
  ): HabitCategory {
    const category: HabitCategory = {
      id: uuidv4(),
      name,
      description,
      color,
      icon,
      subcategories: subcategories || [],
      habitCount: 0,
      createdAt: new Date()
    };

    this.categories.push(category);
    this.saveCategories();

    return category;
  }

  getHabitCategories(): HabitCategory[] {
    return [...this.categories];
  }

  // Bulk operations
  async bulkCompleteHabits(habitIds: string[], date: Date = new Date()): Promise<number> {
    let completedCount = 0;

    for (const habitId of habitIds) {
      try {
        await this.completeHabit(habitId, date);
        completedCount++;
      } catch (error) {
        // Skip if already completed or invalid
        console.warn(`Failed to complete habit ${habitId}:`, error);
      }
    }

    return completedCount;
  }

  async bulkUpdateHabits(
    habitIds: string[],
    updates: Partial<Pick<Habit, 'category' | 'frequency' | 'targetCount' | 'isActive'>>
  ): Promise<number> {
    let updatedCount = 0;

    for (const habitId of habitIds) {
      const updated = await this.updateHabit(habitId, updates);
      if (updated) updatedCount++;
    }

    return updatedCount;
  }

  async archiveCompletedHabits(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = subDays(new Date(), olderThanDays);
    const oldHabits = this.habits.filter(h =>
      !h.isActive && h.updatedAt && h.updatedAt < cutoffDate
    );

    // In real implementation, this would move habits to archive
    let archivedCount = 0;
    for (const habit of oldHabits) {
      archivedCount++;
    }

    return archivedCount;
  }

  // Private helper methods
  private validateHabitData(habit: Partial<Habit>): void {
    if (!habit.name || habit.name.trim().length === 0) {
      throw new Error('Habit name is required');
    }

    if (habit.name.length > 100) {
      throw new Error('Habit name must be less than 100 characters');
    }

    if (!habit.category || !['health', 'productivity', 'learning', 'social', 'creativity', 'other'].includes(habit.category)) {
      throw new Error('Invalid habit category');
    }

    if (!habit.frequency || !['daily', 'weekly', 'monthly'].includes(habit.frequency)) {
      throw new Error('Invalid habit frequency');
    }

    if (habit.targetCount && (habit.targetCount < 1 || habit.targetCount > 31)) {
      throw new Error('Target count must be between 1 and 31');
    }

    if (habit.reminderTime && !/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(habit.reminderTime)) {
      throw new Error('Reminder time must be in HH:MM format');
    }
  }

  private generateProgressHistory(habitId: string): Array<{ date: string; completed: boolean; streak: number }> {
    const habit = this.getHabit(habitId);
    if (!habit) return [];

    const completions = this.getHabitCompletions(habitId);
    const completionMap = new Map<string, boolean>();

    completions.forEach(completion => {
      const dateKey = format(startOfDay(completion.completedAt), 'yyyy-MM-dd');
      completionMap.set(dateKey, true);
    });

    // Generate history for last 30 days
    const history = [];
    const today = startOfDay(new Date());

    for (let i = 29; i >= 0; i--) {
      const date = subDays(today, i);
      const dateKey = format(date, 'yyyy-MM-dd');
      const completed = completionMap.has(dateKey);

      // Calculate streak up to this point
      let streak = 0;
      let checkDate = new Date(date);

      while (true) {
        const checkKey = format(checkDate, 'yyyy-MM-dd');
        if (!completionMap.has(checkKey)) break;
        streak++;
        checkDate = subDays(checkDate, 1);
      }

      history.push({
        date: dateKey,
        completed,
        streak
      });
    }

    return history;
  }

  private calculateHabitVelocity(completions: HabitCompletion[]): number {
    if (completions.length < 2) return 0;

    const sortedCompletions = completions.sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());
    const firstCompletion = sortedCompletions[0].completedAt;
    const lastCompletion = sortedCompletions[sortedCompletions.length - 1].completedAt;
    const daysDiff = differenceInDays(lastCompletion, firstCompletion) + 1;

    return daysDiff > 0 ? completions.length / daysDiff : 0;
  }

  private predictHabitCompletion(habit: Habit, completions: HabitCompletion[]): Date | null {
    if (completions.length < 3) return null;

    const velocity = this.calculateHabitVelocity(completions);
    const remainingDays = Math.max(1, Math.ceil((100 - habit.completionRate) / velocity));

    return addDays(new Date(), remainingDays);
  }

  private generateHabitInsights(habit: Habit, completions: HabitCompletion[]): string[] {
    const insights: string[] = [];

    // Streak analysis
    if (habit.currentStreak >= 7) {
      insights.push(`Great momentum! You're on a ${habit.currentStreak}-day streak. Keep it up!`);
    } else if (habit.currentStreak === 0 && habit.longestStreak > 0) {
      insights.push(`Your longest streak was ${habit.longestStreak} days. Try to beat that record!`);
    }

    // Consistency analysis
    if (habit.completionRate < 50) {
      insights.push('Consider making this habit easier to complete or breaking it into smaller steps.');
    } else if (habit.completionRate > 80) {
      insights.push('Excellent consistency! You\'re building a strong habit.');
    }

    // Frequency analysis
    const recentCompletions = completions.filter(c =>
      c.completedAt >= subDays(new Date(), 7)
    ).length;

    if (habit.frequency === 'daily' && recentCompletions < 5) {
      insights.push('Try to complete this habit more consistently throughout the week.');
    }

    // Time-based insights
    if (completions.length > 0) {
      const lastCompletion = completions.sort((a, b) =>
        b.completedAt.getTime() - a.completedAt.getTime()
      )[0];

      const daysSinceLast = differenceInDays(new Date(), lastCompletion.completedAt);
      if (daysSinceLast > 3) {
        insights.push(`It's been ${daysSinceLast} days since your last completion. Consider restarting this habit.`);
      }
    }

    return insights;
  }

  private initializeDefaultTemplates(): void {
    const templates: HabitTemplate[] = [
      {
        id: 'drink-water',
        name: 'Drink 8 Glasses of Water',
        description: 'Stay hydrated by drinking at least 8 glasses of water daily',
        category: 'health',
        frequency: 'daily',
        targetCount: 8,
        difficulty: 'easy',
        tags: ['hydration', 'health', 'wellness'],
        tips: [
          'Set reminders on your phone',
          'Keep a water bottle at your desk',
          'Drink a glass before each meal'
        ],
        duration: 21,
        usageCount: 0,
        successRate: 0.75,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'exercise',
        name: 'Exercise for 30 Minutes',
        description: 'Engage in physical activity for at least 30 minutes each day',
        category: 'health',
        frequency: 'daily',
        targetCount: 1,
        difficulty: 'medium',
        tags: ['fitness', 'exercise', 'health'],
        tips: [
          'Find an activity you enjoy',
          'Schedule it at the same time each day',
          'Start with shorter sessions and build up'
        ],
        duration: 30,
        usageCount: 0,
        successRate: 0.65,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'read-book',
        name: 'Read for 20 Minutes',
        description: 'Spend at least 20 minutes reading a book daily',
        category: 'learning',
        frequency: 'daily',
        targetCount: 1,
        difficulty: 'easy',
        tags: ['reading', 'learning', 'knowledge'],
        tips: [
          'Read before bed to wind down',
          'Keep a book by your bedside',
          'Set a timer to ensure you meet the minimum'
        ],
        duration: 21,
        usageCount: 0,
        successRate: 0.70,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'meditation',
        name: 'Meditate for 10 Minutes',
        description: 'Practice mindfulness meditation for 10 minutes daily',
        category: 'health',
        frequency: 'daily',
        targetCount: 1,
        difficulty: 'easy',
        tags: ['meditation', 'mindfulness', 'mental-health'],
        tips: [
          'Use a meditation app to guide you',
          'Meditate at the same time each day',
          'Start with shorter sessions if 10 minutes feels long'
        ],
        duration: 14,
        usageCount: 0,
        successRate: 0.60,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'write-journal',
        name: 'Write in Journal',
        description: 'Write at least 3 sentences in your journal daily',
        category: 'creativity',
        frequency: 'daily',
        targetCount: 1,
        difficulty: 'easy',
        tags: ['writing', 'journaling', 'reflection'],
        tips: [
          'Write about your day or your thoughts',
          'Keep your journal easily accessible',
          'Make it a relaxing end-of-day ritual'
        ],
        duration: 30,
        usageCount: 0,
        successRate: 0.55,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    this.templates = templates;
    this.saveTemplates();
  }

  private initializeDefaultCategories(): void {
    const categories: HabitCategory[] = [
      {
        id: 'health',
        name: 'Health & Wellness',
        description: 'Habits that improve physical and mental health',
        color: '#4CAF50',
        icon: 'heart',
        subcategories: ['fitness', 'nutrition', 'sleep', 'mental-health'],
        habitCount: 0,
        createdAt: new Date()
      },
      {
        id: 'productivity',
        name: 'Productivity',
        description: 'Habits that improve work efficiency and focus',
        color: '#2196F3',
        icon: 'zap',
        subcategories: ['time-management', 'organization', 'focus'],
        habitCount: 0,
        createdAt: new Date()
      },
      {
        id: 'learning',
        name: 'Learning & Growth',
        description: 'Habits that promote continuous learning and skill development',
        color: '#FF9800',
        icon: 'book',
        subcategories: ['reading', 'courses', 'practice'],
        habitCount: 0,
        createdAt: new Date()
      },
      {
        id: 'social',
        name: 'Social & Relationships',
        description: 'Habits that strengthen relationships and social connections',
        color: '#E91E63',
        icon: 'users',
        subcategories: ['communication', 'networking', 'family'],
        habitCount: 0,
        createdAt: new Date()
      },
      {
        id: 'creativity',
        name: 'Creativity',
        description: 'Habits that foster creative expression and artistic development',
        color: '#9C27B0',
        icon: 'palette',
        subcategories: ['writing', 'art', 'music'],
        habitCount: 0,
        createdAt: new Date()
      }
    ];

    this.categories = categories;
    this.saveCategories();
  }

  // Persistence methods
  private saveHabits(): void {
    try {
      localStorage.setItem('habits', JSON.stringify(this.habits));
    } catch (error) {
      console.error('Failed to save habits:', error);
    }
  }

  private loadHabits(): void {
    try {
      const data = localStorage.getItem('habits');
      if (data) {
        const parsed = JSON.parse(data);
        this.habits = parsed.map((habit: any) => ({
          ...habit,
          createdAt: new Date(habit.createdAt),
          updatedAt: new Date(habit.updatedAt)
        }));
      }
    } catch (error) {
      console.error('Failed to load habits:', error);
      this.habits = [];
    }
  }

  private saveCompletions(): void {
    try {
      const recentCompletions = this.completions.slice(-1000); // Keep last 1000 completions
      localStorage.setItem('habitCompletions', JSON.stringify(recentCompletions));
    } catch (error) {
      console.error('Failed to save habit completions:', error);
    }
  }

  private loadCompletions(): void {
    try {
      const data = localStorage.getItem('habitCompletions');
      if (data) {
        const parsed = JSON.parse(data);
        this.completions = parsed.map((completion: any) => ({
          ...completion,
          completedAt: new Date(completion.completedAt)
        }));
      }
    } catch (error) {
      console.error('Failed to load habit completions:', error);
      this.completions = [];
    }
  }

  private saveTemplates(): void {
    try {
      localStorage.setItem('habitTemplates', JSON.stringify(this.templates));
    } catch (error) {
      console.error('Failed to save habit templates:', error);
    }
  }

  private saveCategories(): void {
    try {
      localStorage.setItem('habitCategories', JSON.stringify(this.categories));
    } catch (error) {
      console.error('Failed to save habit categories:', error);
    }
  }
}