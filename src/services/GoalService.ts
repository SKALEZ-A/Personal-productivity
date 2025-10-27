import { DatabaseService } from './DatabaseService';
import { Goal, Milestone, ProgressEntry, GoalType, GoalStatus, Priority } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, isAfter, isBefore, differenceInDays } from 'date-fns';

export class GoalService {
  constructor(private db: DatabaseService) {}

  async createGoal(goalData: Partial<Goal>): Promise<Goal> {
    const goal: Goal = {
      id: uuidv4(),
      title: goalData.title || 'New Goal',
      description: goalData.description || '',
      type: goalData.type || 'numeric',
      category: goalData.category || 'personal',
      targetValue: goalData.targetValue || 100,
      currentValue: goalData.currentValue || 0,
      unit: goalData.unit || '',
      startDate: goalData.startDate || new Date(),
      targetDate: goalData.targetDate || addDays(new Date(), 30),
      status: goalData.status || 'active',
      milestones: goalData.milestones || [],
      progress: goalData.progress || [],
      priority: goalData.priority || 'medium',
      linkedTasks: goalData.linkedTasks || [],
      metadata: goalData.metadata || {}
    };

    const data = {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      type: goal.type,
      category: goal.category,
      target_value: goal.targetValue,
      current_value: goal.currentValue,
      unit: goal.unit,
      start_date: goal.startDate.toISOString(),
      target_date: goal.targetDate.toISOString(),
      status: goal.status,
      milestones: JSON.stringify(goal.milestones),
      progress: JSON.stringify(goal.progress),
      priority: goal.priority,
      linked_tasks: JSON.stringify(goal.linkedTasks),
      metadata: JSON.stringify(goal.metadata)
    };

    await this.db.insert('goals', data);
    await this.db.updateSearchIndex(goal.id, 'goal', `${goal.title} ${goal.description}`, [goal.category]);

    return goal;
  }

  async updateGoal(goalId: string, updates: Partial<Goal>): Promise<Goal> {
    const existingGoal = await this.getGoalById(goalId);
    if (!existingGoal) {
      throw new Error('Goal not found');
    }

    const updatedGoal: Goal = {
      ...existingGoal,
      ...updates
    };

    const data = {
      title: updatedGoal.title,
      description: updatedGoal.description,
      type: updatedGoal.type,
      category: updatedGoal.category,
      target_value: updatedGoal.targetValue,
      current_value: updatedGoal.currentValue,
      unit: updatedGoal.unit,
      start_date: updatedGoal.startDate.toISOString(),
      target_date: updatedGoal.targetDate.toISOString(),
      status: updatedGoal.status,
      milestones: JSON.stringify(updatedGoal.milestones),
      progress: JSON.stringify(updatedGoal.progress),
      priority: updatedGoal.priority,
      linked_tasks: JSON.stringify(updatedGoal.linkedTasks),
      metadata: JSON.stringify(updatedGoal.metadata)
    };

    await this.db.update('goals', data, { id: goalId });
    await this.db.updateSearchIndex(goalId, 'goal', `${updatedGoal.title} ${updatedGoal.description}`, [updatedGoal.category]);

    return updatedGoal;
  }

  async deleteGoal(goalId: string): Promise<void> {
    // Delete from search index
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [goalId, 'goal']);

    // Delete goal
    await this.db.delete('goals', { id: goalId });
  }

  async getGoalById(goalId: string): Promise<Goal | null> {
    const row = await this.db.get('SELECT * FROM goals WHERE id = ?', [goalId]);
    if (!row) return null;

    return this.mapRowToGoal(row);
  }

  async getAllGoals(status?: GoalStatus): Promise<Goal[]> {
    let sql = 'SELECT * FROM goals';
    const params: any[] = [];

    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }

    sql += ' ORDER BY created_at DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToGoal(row));
  }

  async getGoalsByCategory(category: string): Promise<Goal[]> {
    const rows = await this.db.all('SELECT * FROM goals WHERE category = ? ORDER BY created_at DESC', [category]);
    return rows.map(row => this.mapRowToGoal(row));
  }

  async getActiveGoals(): Promise<Goal[]> {
    return await this.getAllGoals('active');
  }

  async getOverdueGoals(): Promise<Goal[]> {
    const now = new Date();
    const rows = await this.db.all('SELECT * FROM goals WHERE target_date < ? AND status = ?', [now.toISOString(), 'active']);
    return rows.map(row => this.mapRowToGoal(row));
  }

  async updateGoalProgress(goalId: string, newValue: number, notes?: string): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    // Add progress entry
    const progressEntry: ProgressEntry = {
      id: uuidv4(),
      date: new Date(),
      value: newValue,
      notes
    };

    goal.progress.push(progressEntry);
    goal.currentValue = newValue;

    // Check if goal is completed
    if (newValue >= goal.targetValue) {
      goal.status = 'completed';
    }

    // Check milestone achievements
    goal.milestones = goal.milestones.map(milestone => {
      if (!milestone.achievedAt && newValue >= milestone.targetValue) {
        milestone.achievedAt = new Date();
      }
      return milestone;
    });

    await this.updateGoal(goalId, {
      currentValue: goal.currentValue,
      status: goal.status,
      progress: goal.progress,
      milestones: goal.milestones
    });
  }

  async addMilestone(goalId: string, milestone: Omit<Milestone, 'id'>): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    const newMilestone: Milestone = {
      id: uuidv4(),
      ...milestone
    };

    goal.milestones.push(newMilestone);
    await this.updateGoal(goalId, { milestones: goal.milestones });
  }

  async updateMilestone(goalId: string, milestoneId: string, updates: Partial<Milestone>): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    const milestoneIndex = goal.milestones.findIndex(m => m.id === milestoneId);
    if (milestoneIndex === -1) {
      throw new Error('Milestone not found');
    }

    goal.milestones[milestoneIndex] = { ...goal.milestones[milestoneIndex], ...updates };
    await this.updateGoal(goalId, { milestones: goal.milestones });
  }

  async deleteMilestone(goalId: string, milestoneId: string): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    goal.milestones = goal.milestones.filter(m => m.id !== milestoneId);
    await this.updateGoal(goalId, { milestones: goal.milestones });
  }

  async linkTask(goalId: string, taskId: string): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    if (!goal.linkedTasks.includes(taskId)) {
      goal.linkedTasks.push(taskId);
      await this.updateGoal(goalId, { linkedTasks: goal.linkedTasks });
    }
  }

  async unlinkTask(goalId: string, taskId: string): Promise<void> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    goal.linkedTasks = goal.linkedTasks.filter(id => id !== taskId);
    await this.updateGoal(goalId, { linkedTasks: goal.linkedTasks });
  }

  async getGoalProgress(goalId: string): Promise<{
    currentValue: number;
    targetValue: number;
    progressPercentage: number;
    daysRemaining: number;
    projectedCompletionDate: Date | null;
    velocity: number; // progress per day
    recentEntries: ProgressEntry[];
  }> {
    const goal = await this.getGoalById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    const progressPercentage = goal.targetValue > 0 ? (goal.currentValue / goal.targetValue) * 100 : 0;
    const now = new Date();
    const daysRemaining = Math.max(0, differenceInDays(goal.targetDate, now));

    // Calculate velocity
    const sortedProgress = goal.progress.sort((a, b) => a.date.getTime() - b.date.getTime());
    let velocity = 0;
    if (sortedProgress.length >= 2) {
      const firstEntry = sortedProgress[0];
      const lastEntry = sortedProgress[sortedProgress.length - 1];
      const daysDiff = differenceInDays(lastEntry.date, firstEntry.date) || 1;
      const valueDiff = lastEntry.value - firstEntry.value;
      velocity = valueDiff / daysDiff;
    }

    // Project completion date
    let projectedCompletionDate: Date | null = null;
    if (velocity > 0) {
      const remainingValue = goal.targetValue - goal.currentValue;
      const daysToComplete = remainingValue / velocity;
      projectedCompletionDate = addDays(now, daysToComplete);
    }

    // Recent entries (last 10)
    const recentEntries = sortedProgress.slice(-10);

    return {
      currentValue: goal.currentValue,
      targetValue: goal.targetValue,
      progressPercentage,
      daysRemaining,
      projectedCompletionDate,
      velocity,
      recentEntries
    };
  }

  async getGoalsOverview(): Promise<{
    totalGoals: number;
    activeGoals: number;
    completedGoals: number;
    overdueGoals: number;
    completionRate: number;
    goalsByCategory: Record<string, number>;
    averageProgress: number;
    topPerformingGoals: Goal[];
    strugglingGoals: Goal[];
  }> {
    const allGoals = await this.getAllGoals();

    const totalGoals = allGoals.length;
    const activeGoals = allGoals.filter(g => g.status === 'active').length;
    const completedGoals = allGoals.filter(g => g.status === 'completed').length;
    const overdueGoals = allGoals.filter(g => g.status === 'active' && isAfter(new Date(), g.targetDate)).length;
    const completionRate = totalGoals > 0 ? (completedGoals / totalGoals) * 100 : 0;

    // Goals by category
    const goalsByCategory = allGoals.reduce((acc, goal) => {
      acc[goal.category] = (acc[goal.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Average progress
    const activeGoalsList = allGoals.filter(g => g.status === 'active');
    const averageProgress = activeGoalsList.length > 0 ?
      activeGoalsList.reduce((sum, goal) => sum + (goal.targetValue > 0 ? (goal.currentValue / goal.targetValue) * 100 : 0), 0) / activeGoalsList.length : 0;

    // Top performing goals (highest progress percentage)
    const topPerformingGoals = activeGoalsList
      .map(goal => ({
        ...goal,
        progressPercentage: goal.targetValue > 0 ? (goal.currentValue / goal.targetValue) * 100 : 0
      }))
      .sort((a, b) => b.progressPercentage - a.progressPercentage)
      .slice(0, 5);

    // Struggling goals (lowest progress, active, not overdue)
    const strugglingGoals = activeGoalsList
      .filter(goal => !isAfter(new Date(), goal.targetDate))
      .map(goal => ({
        ...goal,
        progressPercentage: goal.targetValue > 0 ? (goal.currentValue / goal.targetValue) * 100 : 0
      }))
      .sort((a, b) => a.progressPercentage - b.progressPercentage)
      .slice(0, 5);

    return {
      totalGoals,
      activeGoals,
      completedGoals,
      overdueGoals,
      completionRate,
      goalsByCategory,
      averageProgress,
      topPerformingGoals,
      strugglingGoals
    };
  }

  async generateGoalRecommendations(): Promise<{
    suggestedGoals: { title: string; description: string; type: GoalType; category: string; targetValue: number; unit: string }[];
    improvementTips: string[];
    motivationStrategies: string[];
  }> {
    const overview = await this.getGoalsOverview();
    const activeGoals = await this.getActiveGoals();

    const suggestedGoals: { title: string; description: string; type: GoalType; category: string; targetValue: number; unit: string }[] = [];
    const improvementTips: string[] = [];
    const motivationStrategies: string[] = [];

    // Analyze current goals and suggest improvements
    const hasFitnessGoals = activeGoals.some(g => g.category.toLowerCase().includes('fitness') || g.category.toLowerCase().includes('health'));
    const hasLearningGoals = activeGoals.some(g => g.category.toLowerCase().includes('learning') || g.category.toLowerCase().includes('education'));
    const hasCareerGoals = activeGoals.some(g => g.category.toLowerCase().includes('career') || g.category.toLowerCase().includes('work'));
    const hasFinancialGoals = activeGoals.some(g => g.category.toLowerCase().includes('financial') || g.category.toLowerCase().includes('money'));

    if (!hasFitnessGoals) {
      suggestedGoals.push({
        title: 'Exercise Regularly',
        description: 'Build a consistent exercise habit for better health and energy',
        type: 'numeric',
        category: 'health',
        targetValue: 150, // minutes per week
        unit: 'minutes/week'
      });
    }

    if (!hasLearningGoals) {
      suggestedGoals.push({
        title: 'Learn New Skills',
        description: 'Dedicate time to learning and personal development',
        type: 'numeric',
        category: 'learning',
        targetValue: 10, // hours per month
        unit: 'hours/month'
      });
    }

    if (!hasCareerGoals) {
      suggestedGoals.push({
        title: 'Career Advancement',
        description: 'Work towards professional growth and development',
        type: 'milestone',
        category: 'career',
        targetValue: 5, // milestones
        unit: 'milestones'
      });
    }

    if (!hasFinancialGoals) {
      suggestedGoals.push({
        title: 'Build Savings',
        description: 'Save money consistently for financial security',
        type: 'numeric',
        category: 'financial',
        targetValue: 5000, // dollars
        unit: '$'
      });
    }

    // Improvement tips based on performance
    if (overview.averageProgress < 30) {
      improvementTips.push('Break large goals into smaller, achievable milestones');
      improvementTips.push('Set specific, measurable targets with clear deadlines');
      improvementTips.push('Track progress daily to maintain momentum');
    }

    if (overview.overdueGoals > overview.activeGoals * 0.5) {
      improvementTips.push('Consider extending deadlines for realistic goals');
      improvementTips.push('Focus on quality over quantity - fewer, better goals');
      improvementTips.push('Review and adjust goals that are no longer relevant');
    }

    if (overview.completionRate < 50) {
      improvementTips.push('Start with easier goals to build confidence');
      improvementTips.push('Use positive reinforcement and celebrate small wins');
      improvementTips.push('Find an accountability partner for important goals');
    }

    // Motivation strategies
    motivationStrategies.push('Visualize success and regularly review your progress');
    motivationStrategies.push('Share goals with supportive friends or family');
    motivationStrategies.push('Reward yourself for milestone achievements');
    motivationStrategies.push('Keep a journal of obstacles overcome and lessons learned');
    motivationStrategies.push('Review completed goals to remember past successes');

    return {
      suggestedGoals,
      improvementTips,
      motivationStrategies
    };
  }

  async exportGoalsData(): Promise<string> {
    const goals = await this.getAllGoals();

    const csvData = [
      ['ID', 'Title', 'Description', 'Type', 'Category', 'Current Value', 'Target Value', 'Unit', 'Start Date', 'Target Date', 'Status', 'Priority'],
      ...goals.map(goal => [
        goal.id,
        `"${goal.title}"`,
        `"${goal.description}"`,
        goal.type,
        goal.category,
        goal.currentValue.toString(),
        goal.targetValue.toString(),
        goal.unit,
        goal.startDate.toISOString(),
        goal.targetDate.toISOString(),
        goal.status,
        goal.priority
      ])
    ];

    return csvData.map(row => row.map(cell => cell).join(',')).join('\n');
  }

  async duplicateGoal(goalId: string): Promise<Goal> {
    const originalGoal = await this.getGoalById(goalId);
    if (!originalGoal) {
      throw new Error('Goal not found');
    }

    const duplicatedGoal: Partial<Goal> = {
      ...originalGoal,
      id: undefined,
      title: `${originalGoal.title} (Copy)`,
      status: 'active',
      currentValue: 0,
      progress: [],
      milestones: originalGoal.milestones.map(m => ({ ...m, id: uuidv4(), achievedAt: undefined }))
    };

    return await this.createGoal(duplicatedGoal);
  }

  private mapRowToGoal(row: any): Goal {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      type: row.type as GoalType,
      category: row.category,
      targetValue: row.target_value,
      currentValue: row.current_value,
      unit: row.unit,
      startDate: new Date(row.start_date),
      targetDate: new Date(row.target_date),
      status: row.status as GoalStatus,
      milestones: JSON.parse(row.milestones || '[]'),
      progress: JSON.parse(row.progress || '[]').map((entry: any) => ({
        ...entry,
        date: new Date(entry.date)
      })),
      priority: row.priority as Priority,
      linkedTasks: JSON.parse(row.linked_tasks || '[]'),
      metadata: JSON.parse(row.metadata || '{}')
    };
  }
}
