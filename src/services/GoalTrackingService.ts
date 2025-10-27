import { Goal, Milestone, GoalProgress, GoalAnalytics, GoalTemplate, GoalCategory } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addWeeks, addMonths, differenceInDays, format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

export interface GoalTrackingStats {
  totalGoals: number;
  activeGoals: number;
  completedGoals: number;
  overdueGoals: number;
  completionRate: number;
  averageCompletionTime: number;
  goalsByCategory: Record<string, number>;
  goalsByPriority: Record<string, number>;
  streakData: {
    currentStreak: number;
    longestStreak: number;
    lastCompletedDate: Date | null;
  };
}

export interface GoalPrediction {
  goalId: string;
  predictedCompletionDate: Date;
  confidence: number; // 0-1
  factors: Array<{
    factor: string;
    impact: 'positive' | 'negative' | 'neutral';
    weight: number;
  }>;
  recommendations: string[];
  riskLevel: 'low' | 'medium' | 'high';
}

export interface GoalDependency {
  goalId: string;
  dependsOn: string[]; // Goal IDs that this goal depends on
  blocks: string[]; // Goal IDs that depend on this goal
  criticalPath: boolean;
}

export interface GoalCollaboration {
  goalId: string;
  collaborators: Array<{
    userId: string;
    role: 'owner' | 'contributor' | 'viewer';
    permissions: string[];
    joinedAt: Date;
  }>;
  sharedWith: string[]; // Team or group IDs
  comments: Array<{
    id: string;
    userId: string;
    content: string;
    timestamp: Date;
    type: 'comment' | 'update' | 'milestone';
  }>;
}

export interface GoalTemplateLibrary {
  templates: GoalTemplate[];
  categories: GoalCategory[];
  popularTemplates: string[]; // Template IDs
  userCreatedTemplates: GoalTemplate[];
}

export class GoalTrackingService {
  private goals: Goal[] = [];
  private goalTemplates: GoalTemplate[] = [];
  private goalCategories: GoalCategory[] = [];
  private goalAnalytics: GoalAnalytics[] = [];

  constructor() {
    this.initializeDefaultTemplates();
    this.initializeDefaultCategories();
    this.loadGoals();
    this.loadTemplates();
  }

  // Goal CRUD operations
  async createGoal(
    title: string,
    description: string,
    category: Goal['category'],
    type: Goal['type'],
    targetDate?: Date,
    milestones?: Omit<Milestone, 'id'>[],
    priority: Goal['priority'] = 'medium'
  ): Promise<Goal> {
    // Validate goal data
    this.validateGoalData({ title, description, category, type, targetDate });

    const goal: Goal = {
      id: uuidv4(),
      title,
      description,
      category,
      type,
      status: 'not_started',
      priority,
      progress: 0,
      targetDate,
      milestones: milestones?.map(m => ({ ...m, id: uuidv4() })) || [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.goals.push(goal);
    this.saveGoals();

    return goal;
  }

  async updateGoal(
    goalId: string,
    updates: Partial<Pick<Goal, 'title' | 'description' | 'category' | 'type' | 'status' | 'priority' | 'progress' | 'targetDate' | 'milestones'>>
  ): Promise<Goal | null> {
    const goalIndex = this.goals.findIndex(g => g.id === goalId);
    if (goalIndex === -1) return null;

    const updatedGoal = {
      ...this.goals[goalIndex],
      ...updates,
      updatedAt: new Date()
    };

    // Validate updated goal
    this.validateGoalData(updatedGoal);

    this.goals[goalIndex] = updatedGoal;
    this.saveGoals();

    return updatedGoal;
  }

  async deleteGoal(goalId: string): Promise<boolean> {
    const index = this.goals.findIndex(g => g.id === goalId);
    if (index === -1) return false;

    this.goals.splice(index, 1);
    this.saveGoals();

    return true;
  }

  getGoal(goalId: string): Goal | null {
    return this.goals.find(g => g.id === goalId) || null;
  }

  getGoals(options: {
    status?: Goal['status'];
    category?: Goal['category'];
    priority?: Goal['priority'];
    type?: Goal['type'];
    limit?: number;
    offset?: number;
    sortBy?: 'createdAt' | 'updatedAt' | 'targetDate' | 'progress' | 'priority';
    sortOrder?: 'asc' | 'desc';
  } = {}): Goal[] {
    const {
      status,
      category,
      priority,
      type,
      limit = 50,
      offset = 0,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = options;

    let filtered = [...this.goals];

    if (status) filtered = filtered.filter(g => g.status === status);
    if (category) filtered = filtered.filter(g => g.category === category);
    if (priority) filtered = filtered.filter(g => g.priority === priority);
    if (type) filtered = filtered.filter(g => g.type === type);

    // Sort
    filtered.sort((a, b) => {
      let aVal: any = a[sortBy];
      let bVal: any = b[sortBy];

      if (sortBy === 'priority') {
        const priorityOrder = { low: 1, medium: 2, high: 3 };
        aVal = priorityOrder[a.priority];
        bVal = priorityOrder[b.priority];
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered.slice(offset, offset + limit);
  }

  // Goal progress tracking
  async updateProgress(goalId: string, progress: number, notes?: string): Promise<Goal | null> {
    const goal = this.getGoal(goalId);
    if (!goal) return null;

    if (progress < 0 || progress > 100) {
      throw new Error('Progress must be between 0 and 100');
    }

    const previousProgress = goal.progress;
    const updatedGoal = await this.updateGoal(goalId, {
      progress,
      status: progress === 100 ? 'completed' : progress > 0 ? 'in_progress' : 'not_started'
    });

    if (updatedGoal) {
      // Record progress change
      this.recordProgressChange(updatedGoal, previousProgress, progress, notes);
    }

    return updatedGoal;
  }

  async addMilestone(goalId: string, milestone: Omit<Milestone, 'id'>): Promise<Milestone | null> {
    const goal = this.getGoal(goalId);
    if (!goal) return null;

    const newMilestone: Milestone = {
      ...milestone,
      id: uuidv4()
    };

    goal.milestones = goal.milestones || [];
    goal.milestones.push(newMilestone);

    await this.updateGoal(goalId, { milestones: goal.milestones });
    return newMilestone;
  }

  async updateMilestone(
    goalId: string,
    milestoneId: string,
    updates: Partial<Pick<Milestone, 'title' | 'completed' | 'dueDate'>>
  ): Promise<Milestone | null> {
    const goal = this.getGoal(goalId);
    if (!goal || !goal.milestones) return null;

    const milestoneIndex = goal.milestones.findIndex(m => m.id === milestoneId);
    if (milestoneIndex === -1) return null;

    goal.milestones[milestoneIndex] = {
      ...goal.milestones[milestoneIndex],
      ...updates
    };

    await this.updateGoal(goalId, { milestones: goal.milestones });
    return goal.milestones[milestoneIndex];
  }

  // Goal analytics and insights
  getGoalStats(timeRange?: { start: Date; end: Date }): GoalTrackingStats {
    let goals = [...this.goals];

    if (timeRange) {
      goals = goals.filter(g =>
        g.createdAt >= timeRange.start && g.createdAt <= timeRange.end
      );
    }

    const totalGoals = goals.length;
    const activeGoals = goals.filter(g => g.status === 'in_progress').length;
    const completedGoals = goals.filter(g => g.status === 'completed').length;
    const overdueGoals = goals.filter(g =>
      g.targetDate && g.targetDate < new Date() && g.status !== 'completed'
    ).length;

    const completionRate = totalGoals > 0 ? (completedGoals / totalGoals) * 100 : 0;

    // Calculate average completion time
    const completedGoalsWithDates = goals.filter(g =>
      g.status === 'completed' && g.createdAt && g.updatedAt
    );

    const averageCompletionTime = completedGoalsWithDates.length > 0
      ? completedGoalsWithDates.reduce((sum, g) =>
          sum + (g.updatedAt!.getTime() - g.createdAt!.getTime()), 0
        ) / completedGoalsWithDates.length
      : 0;

    // Goals by category
    const goalsByCategory = goals.reduce((acc, goal) => {
      acc[goal.category] = (acc[goal.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Goals by priority
    const goalsByPriority = goals.reduce((acc, goal) => {
      acc[goal.priority] = (acc[goal.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Streak data
    const streakData = this.calculateGoalStreak(goals);

    return {
      totalGoals,
      activeGoals,
      completedGoals,
      overdueGoals,
      completionRate,
      averageCompletionTime,
      goalsByCategory,
      goalsByPriority,
      streakData
    };
  }

  generateGoalAnalytics(goalId: string): GoalAnalytics | null {
    const goal = this.getGoal(goalId);
    if (!goal) return null;

    const progressHistory = this.getProgressHistory(goalId);
    const velocity = this.calculateProgressVelocity(progressHistory);
    const predictedCompletion = this.predictGoalCompletion(goal, progressHistory);
    const bottlenecks = this.identifyGoalBottlenecks(goal);
    const insights = this.generateGoalInsights(goal, progressHistory);

    const analytics: GoalAnalytics = {
      goalId,
      progressHistory,
      velocity,
      predictedCompletion,
      bottlenecks,
      insights,
      lastCalculated: new Date()
    };

    return analytics;
  }

  predictGoalCompletion(goal: Goal): GoalPrediction | null {
    if (goal.status === 'completed') return null;

    const progressHistory = this.getProgressHistory(goal.id);
    if (progressHistory.length < 2) {
      // Not enough data for prediction
      return null;
    }

    const velocity = this.calculateProgressVelocity(progressHistory);
    const remainingProgress = 100 - goal.progress;
    const estimatedDays = velocity > 0 ? remainingProgress / velocity : 30; // Default 30 days

    const predictedDate = addDays(new Date(), estimatedDays);

    // Calculate confidence based on data consistency
    const confidence = Math.min(0.9, progressHistory.length / 10);

    // Identify factors affecting prediction
    const factors = this.analyzePredictionFactors(goal, progressHistory, velocity);

    // Generate recommendations
    const recommendations = this.generatePredictionRecommendations(goal, predictedDate, confidence);

    // Calculate risk level
    const riskLevel = this.calculateRiskLevel(goal, predictedDate, confidence);

    return {
      goalId: goal.id,
      predictedCompletionDate: predictedDate,
      confidence,
      factors,
      recommendations,
      riskLevel
    };
  }

  // Goal templates
  createGoalTemplate(
    name: string,
    description: string,
    category: Goal['category'],
    type: Goal['type'],
    defaultMilestones: Omit<Milestone, 'id'>[],
    estimatedDuration: number, // days
    difficulty: 'easy' | 'medium' | 'hard',
    tags: string[]
  ): GoalTemplate {
    const template: GoalTemplate = {
      id: uuidv4(),
      name,
      description,
      category,
      type,
      defaultMilestones,
      estimatedDuration,
      difficulty,
      tags,
      usageCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.goalTemplates.push(template);
    this.saveTemplates();

    return template;
  }

  getGoalTemplates(category?: Goal['category']): GoalTemplate[] {
    let templates = [...this.goalTemplates];

    if (category) {
      templates = templates.filter(t => t.category === category);
    }

    return templates.sort((a, b) => b.usageCount - a.usageCount);
  }

  async createGoalFromTemplate(templateId: string, customizations?: {
    title?: string;
    description?: string;
    targetDate?: Date;
    priority?: Goal['priority'];
  }): Promise<Goal | null> {
    const template = this.goalTemplates.find(t => t.id === templateId);
    if (!template) return null;

    // Increment usage count
    template.usageCount++;
    this.saveTemplates();

    // Calculate target date
    const targetDate = customizations?.targetDate ||
      addDays(new Date(), template.estimatedDuration);

    return await this.createGoal(
      customizations?.title || template.name,
      customizations?.description || template.description,
      template.category,
      template.type,
      targetDate,
      template.defaultMilestones,
      customizations?.priority || 'medium'
    );
  }

  // Goal categories management
  createGoalCategory(
    name: string,
    description: string,
    color: string,
    icon: string,
    parentCategory?: string
  ): GoalCategory {
    const category: GoalCategory = {
      id: uuidv4(),
      name,
      description,
      color,
      icon,
      parentCategory,
      subcategories: [],
      goalCount: 0,
      createdAt: new Date()
    };

    this.goalCategories.push(category);

    // Add to parent category if specified
    if (parentCategory) {
      const parent = this.goalCategories.find(c => c.id === parentCategory);
      if (parent) {
        parent.subcategories = parent.subcategories || [];
        parent.subcategories.push(category.id);
      }
    }

    this.saveCategories();
    return category;
  }

  getGoalCategories(): GoalCategory[] {
    return [...this.goalCategories];
  }

  // Goal dependencies and relationships
  analyzeGoalDependencies(goalId: string): GoalDependency | null {
    const goal = this.getGoal(goalId);
    if (!goal) return null;

    // Mock dependency analysis - in real implementation, this would analyze actual dependencies
    const dependsOn: string[] = [];
    const blocks: string[] = [];

    // Simple heuristic: goals with similar milestones might be related
    this.goals.forEach(otherGoal => {
      if (otherGoal.id !== goalId && this.haveSimilarMilestones(goal, otherGoal)) {
        if (otherGoal.createdAt < goal.createdAt) {
          dependsOn.push(otherGoal.id);
        } else {
          blocks.push(otherGoal.id);
        }
      }
    });

    const criticalPath = this.isOnCriticalPath(goal, dependsOn, blocks);

    return {
      goalId,
      dependsOn,
      blocks,
      criticalPath
    };
  }

  // Bulk operations
  async bulkUpdateGoals(
    goalIds: string[],
    updates: Partial<Pick<Goal, 'status' | 'priority' | 'category'>>
  ): Promise<number> {
    let updatedCount = 0;

    for (const goalId of goalIds) {
      const updated = await this.updateGoal(goalId, updates);
      if (updated) updatedCount++;
    }

    return updatedCount;
  }

  async archiveCompletedGoals(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = addDays(new Date(), -olderThanDays);
    const completedGoals = this.goals.filter(g =>
      g.status === 'completed' && g.updatedAt && g.updatedAt < cutoffDate
    );

    // In real implementation, this would move goals to an archive
    // For now, we'll just mark them as archived in some way
    let archivedCount = 0;
    for (const goal of completedGoals) {
      // Mock archiving
      archivedCount++;
    }

    return archivedCount;
  }

  // Goal insights and recommendations
  generateGoalInsights(goalId: string): string[] {
    const goal = this.getGoal(goalId);
    if (!goal) return [];

    const insights: string[] = [];
    const progressHistory = this.getProgressHistory(goalId);

    // Progress insights
    if (goal.progress < 25 && goal.targetDate) {
      const daysElapsed = differenceInDays(new Date(), goal.createdAt);
      const totalDays = differenceInDays(goal.targetDate, goal.createdAt);
      const expectedProgress = (daysElapsed / totalDays) * 100;

      if (goal.progress < expectedProgress * 0.5) {
        insights.push('Progress is significantly behind schedule. Consider breaking the goal into smaller milestones.');
      }
    }

    // Streak insights
    const recentProgress = progressHistory.slice(-7);
    if (recentProgress.length >= 7) {
      const hasProgress = recentProgress.some(p => p.newProgress > p.previousProgress);
      if (!hasProgress) {
        insights.push('No progress made in the last week. Consider reviewing obstacles and adjusting your approach.');
      }
    }

    // Milestone insights
    if (goal.milestones && goal.milestones.length > 0) {
      const completedMilestones = goal.milestones.filter(m => m.completed).length;
      const totalMilestones = goal.milestones.length;

      if (completedMilestones === 0 && goal.progress > 0) {
        insights.push('Making progress but no milestones completed. Consider defining clearer milestones.');
      }
    }

    return insights;
  }

  // Private helper methods
  private validateGoalData(goal: Partial<Goal>): void {
    if (!goal.title || goal.title.trim().length === 0) {
      throw new Error('Goal title is required');
    }

    if (goal.title.length > 200) {
      throw new Error('Goal title must be less than 200 characters');
    }

    if (goal.targetDate && goal.targetDate < new Date()) {
      throw new Error('Target date cannot be in the past');
    }

    if (goal.progress !== undefined && (goal.progress < 0 || goal.progress > 100)) {
      throw new Error('Progress must be between 0 and 100');
    }
  }

  private recordProgressChange(
    goal: Goal,
    previousProgress: number,
    newProgress: number,
    notes?: string
  ): void {
    // In real implementation, this would store progress history
    console.log(`Goal ${goal.id} progress: ${previousProgress}% -> ${newProgress}%`, notes);
  }

  private getProgressHistory(goalId: string): GoalProgress[] {
    // Mock progress history - in real implementation, this would be stored
    const goal = this.getGoal(goalId);
    if (!goal) return [];

    // Generate mock history based on current progress
    const history: GoalProgress[] = [];
    const createdAt = goal.createdAt;
    const now = new Date();
    const daysDiff = differenceInDays(now, createdAt);

    for (let i = 0; i <= daysDiff; i++) {
      const date = addDays(createdAt, i);
      const progress = Math.min(100, (goal.progress * (i + 1)) / (daysDiff + 1));

      history.push({
        date,
        progress,
        notes: i === daysDiff ? 'Current progress' : undefined
      });
    }

    return history;
  }

  private calculateProgressVelocity(history: GoalProgress[]): number {
    if (history.length < 2) return 0;

    const recentHistory = history.slice(-7); // Last 7 days
    const totalProgress = recentHistory[recentHistory.length - 1].progress -
                         recentHistory[0].progress;
    const days = recentHistory.length - 1;

    return days > 0 ? totalProgress / days : 0;
  }

  private calculateGoalStreak(goals: Goal[]): GoalTrackingStats['streakData'] {
    const completedGoals = goals
      .filter(g => g.status === 'completed' && g.updatedAt)
      .sort((a, b) => a.updatedAt!.getTime() - b.updatedAt!.getTime());

    if (completedGoals.length === 0) {
      return { currentStreak: 0, longestStreak: 0, lastCompletedDate: null };
    }

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 1;
    let lastDate = completedGoals[0].updatedAt!;

    for (let i = 1; i < completedGoals.length; i++) {
      const currentDate = completedGoals[i].updatedAt!;
      const daysDiff = differenceInDays(currentDate, lastDate);

      if (daysDiff <= 1) { // Allow 1 day gap
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }

      lastDate = currentDate;
    }

    longestStreak = Math.max(longestStreak, tempStreak);

    // Calculate current streak
    const today = new Date();
    const yesterday = addDays(today, -1);
    const lastCompleted = completedGoals[completedGoals.length - 1].updatedAt!;

    if (differenceInDays(today, lastCompleted) <= 1) {
      // Count consecutive days from the end
      let streakCount = 1;
      for (let i = completedGoals.length - 2; i >= 0; i--) {
        const daysDiff = differenceInDays(lastCompleted, completedGoals[i].updatedAt!);
        if (daysDiff <= 1) {
          streakCount++;
        } else {
          break;
        }
      }
      currentStreak = streakCount;
    }

    return {
      currentStreak,
      longestStreak,
      lastCompletedDate: completedGoals[completedGoals.length - 1].updatedAt!
    };
  }

  private identifyGoalBottlenecks(goal: Goal): string[] {
    const bottlenecks: string[] = [];

    if (goal.progress < 50 && goal.targetDate) {
      const daysRemaining = differenceInDays(goal.targetDate, new Date());
      if (daysRemaining < 7) {
        bottlenecks.push('Tight deadline approaching');
      }
    }

    if (goal.milestones) {
      const overdueMilestones = goal.milestones.filter(m =>
        m.dueDate && m.dueDate < new Date() && !m.completed
      );

      if (overdueMilestones.length > 0) {
        bottlenecks.push(`${overdueMilestones.length} overdue milestones`);
      }
    }

    return bottlenecks;
  }

  private analyzePredictionFactors(
    goal: Goal,
    history: GoalProgress[],
    velocity: number
  ): GoalPrediction['factors'] {
    const factors: GoalPrediction['factors'] = [];

    // Velocity factor
    factors.push({
      factor: 'Progress velocity',
      impact: velocity > 1 ? 'positive' : velocity < 0.5 ? 'negative' : 'neutral',
      weight: Math.abs(velocity - 1) * 0.3
    });

    // Consistency factor
    const consistency = this.calculateProgressConsistency(history);
    factors.push({
      factor: 'Progress consistency',
      impact: consistency > 0.8 ? 'positive' : consistency < 0.5 ? 'negative' : 'neutral',
      weight: Math.abs(consistency - 0.7) * 0.2
    });

    // Time pressure factor
    if (goal.targetDate) {
      const daysRemaining = differenceInDays(goal.targetDate, new Date());
      const remainingProgress = 100 - goal.progress;
      const requiredVelocity = remainingProgress / Math.max(daysRemaining, 1);

      factors.push({
        factor: 'Time pressure',
        impact: requiredVelocity > velocity * 1.5 ? 'negative' : 'neutral',
        weight: Math.min(Math.abs(requiredVelocity - velocity) * 0.1, 0.3)
      });
    }

    return factors;
  }

  private calculateProgressConsistency(history: GoalProgress[]): number {
    if (history.length < 3) return 0.5;

    const velocities: number[] = [];
    for (let i = 1; i < history.length; i++) {
      const velocity = history[i].progress - history[i - 1].progress;
      velocities.push(velocity);
    }

    const avgVelocity = velocities.reduce((sum, v) => sum + v, 0) / velocities.length;
    const variance = velocities.reduce((sum, v) => sum + Math.pow(v - avgVelocity, 2), 0) / velocities.length;
    const stdDev = Math.sqrt(variance);

    // Consistency is inverse of coefficient of variation
    const cv = avgVelocity !== 0 ? stdDev / Math.abs(avgVelocity) : 0;
    return Math.max(0, Math.min(1, 1 - cv));
  }

  private generatePredictionRecommendations(
    goal: Goal,
    predictedDate: Date,
    confidence: number
  ): string[] {
    const recommendations: string[] = [];

    if (confidence < 0.5) {
      recommendations.push('Gather more progress data to improve prediction accuracy');
    }

    if (goal.targetDate && predictedDate > goal.targetDate) {
      recommendations.push('Consider extending the target date or increasing progress velocity');
    }

    if (goal.milestones && goal.milestones.length === 0) {
      recommendations.push('Break down the goal into smaller milestones for better tracking');
    }

    recommendations.push('Maintain consistent progress to improve prediction accuracy');

    return recommendations;
  }

  private calculateRiskLevel(
    goal: Goal,
    predictedDate: Date,
    confidence: number
  ): 'low' | 'medium' | 'high' {
    let riskScore = 0;

    // Confidence factor
    if (confidence < 0.3) riskScore += 2;
    else if (confidence < 0.7) riskScore += 1;

    // Time factor
    if (goal.targetDate) {
      const delayDays = differenceInDays(predictedDate, goal.targetDate);
      if (delayDays > 30) riskScore += 2;
      else if (delayDays > 7) riskScore += 1;
    }

    // Progress factor
    if (goal.progress < 25) riskScore += 1;

    if (riskScore >= 3) return 'high';
    if (riskScore >= 1) return 'medium';
    return 'low';
  }

  private haveSimilarMilestones(goal1: Goal, goal2: Goal): boolean {
    if (!goal1.milestones || !goal2.milestones) return false;

    const titles1 = goal1.milestones.map(m => m.title.toLowerCase());
    const titles2 = goal2.milestones.map(m => m.title.toLowerCase());

    // Check for common milestone titles
    return titles1.some(title1 => titles2.some(title2 => title2.includes(title1) || title1.includes(title2)));
  }

  private isOnCriticalPath(goal: Goal, dependsOn: string[], blocks: string[]): boolean {
    // Simple critical path analysis
    return blocks.length > dependsOn.length; // More goals depend on this one than it depends on
  }

  private initializeDefaultTemplates(): void {
    const templates: GoalTemplate[] = [
      {
        id: 'fitness-goal',
        name: 'Get Fit',
        description: 'Improve overall fitness through regular exercise and healthy habits',
        category: 'health',
        type: 'long_term',
        defaultMilestones: [
          { title: 'Establish exercise routine', completed: false },
          { title: 'Lose 5 pounds', completed: false },
          { title: 'Run 5K without stopping', completed: false },
          { title: 'Increase strength by 20%', completed: false }
        ],
        estimatedDuration: 90,
        difficulty: 'medium',
        tags: ['fitness', 'health', 'exercise'],
        usageCount: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'learn-language',
        name: 'Learn a New Language',
        description: 'Master a new language through consistent practice',
        category: 'education',
        type: 'long_term',
        defaultMilestones: [
          { title: 'Complete beginner level', completed: false },
          { title: 'Hold 5-minute conversation', completed: false },
          { title: 'Read a book in target language', completed: false },
          { title: 'Pass language certification test', completed: false }
        ],
        estimatedDuration: 180,
        difficulty: 'hard',
        tags: ['language', 'education', 'communication'],
        usageCount: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'career-advance',
        name: 'Career Advancement',
        description: 'Advance in your career through skill development and networking',
        category: 'professional',
        type: 'long_term',
        defaultMilestones: [
          { title: 'Complete professional certification', completed: false },
          { title: 'Take on leadership role', completed: false },
          { title: 'Increase salary by 20%', completed: false },
          { title: 'Build professional network of 50 contacts', completed: false }
        ],
        estimatedDuration: 365,
        difficulty: 'hard',
        tags: ['career', 'professional', 'networking'],
        usageCount: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    this.goalTemplates = templates;
    this.saveTemplates();
  }

  private initializeDefaultCategories(): void {
    const categories: GoalCategory[] = [
      {
        id: 'personal',
        name: 'Personal',
        description: 'Personal development and self-improvement goals',
        color: '#4CAF50',
        icon: 'user',
        goalCount: 0,
        createdAt: new Date()
      },
      {
        id: 'professional',
        name: 'Professional',
        description: 'Career and work-related goals',
        color: '#2196F3',
        icon: 'briefcase',
        goalCount: 0,
        createdAt: new Date()
      },
      {
        id: 'health',
        name: 'Health & Fitness',
        description: 'Physical and mental health goals',
        color: '#FF9800',
        icon: 'heart',
        goalCount: 0,
        createdAt: new Date()
      },
      {
        id: 'education',
        name: 'Education',
        description: 'Learning and skill development goals',
        color: '#9C27B0',
        icon: 'graduation-cap',
        goalCount: 0,
        createdAt: new Date()
      },
      {
        id: 'finance',
        name: 'Finance',
        description: 'Financial planning and wealth building goals',
        color: '#4CAF50',
        icon: 'dollar-sign',
        goalCount: 0,
        createdAt: new Date()
      }
    ];

    this.goalCategories = categories;
    this.saveCategories();
  }

  // Persistence methods
  private saveGoals(): void {
    try {
      localStorage.setItem('goals', JSON.stringify(this.goals));
    } catch (error) {
      console.error('Failed to save goals:', error);
    }
  }

  private loadGoals(): void {
    try {
      const data = localStorage.getItem('goals');
      if (data) {
        const parsed = JSON.parse(data);
        this.goals = parsed.map((goal: any) => ({
          ...goal,
          createdAt: new Date(goal.createdAt),
          updatedAt: new Date(goal.updatedAt),
          targetDate: goal.targetDate ? new Date(goal.targetDate) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load goals:', error);
      this.goals = [];
    }
  }

  private saveTemplates(): void {
    try {
      localStorage.setItem('goalTemplates', JSON.stringify(this.goalTemplates));
    } catch (error) {
      console.error('Failed to save goal templates:', error);
    }
  }

  private loadTemplates(): void {
    try {
      const data = localStorage.getItem('goalTemplates');
      if (data) {
        const parsed = JSON.parse(data);
        this.goalTemplates = parsed.map((template: any) => ({
          ...template,
          createdAt: new Date(template.createdAt),
          updatedAt: new Date(template.updatedAt)
        }));
      }
    } catch (error) {
      console.error('Failed to load goal templates:', error);
      this.goalTemplates = [];
    }
  }

  private saveCategories(): void {
    try {
      localStorage.setItem('goalCategories', JSON.stringify(this.goalCategories));
    } catch (error) {
      console.error('Failed to save goal categories:', error);
    }
  }
}