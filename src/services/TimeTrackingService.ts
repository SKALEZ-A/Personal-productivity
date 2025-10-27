import { TimeSession, FocusSession, TimeBlock, ProductivityReport, TimeAnalysis } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addHours, differenceInHours, differenceInMinutes, format, startOfDay, endOfDay, isAfter, isBefore, isSameDay } from 'date-fns';

export interface TimeTrackingStats {
  totalTrackedTime: number;
  averageSessionDuration: number;
  mostProductiveHour: number;
  leastProductiveHour: number;
  dailyAverage: number;
  weeklyAverage: number;
  longestSession: number;
  shortestSession: number;
  totalSessions: number;
  completionRate: number;
}

export interface TimeBlockSuggestion {
  startTime: Date;
  endTime: Date;
  suggestedActivity: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  estimatedDuration: number;
}

export interface ProductivityInsights {
  peakPerformanceHours: number[];
  distractionPatterns: Array<{
    timeRange: string;
    frequency: number;
    commonDistractions: string[];
  }>;
  focusScore: number;
  recommendations: string[];
  optimalWorkDuration: number;
  suggestedBreakFrequency: number;
}

export class TimeTrackingService {
  private activeSessions: Map<string, TimeSession> = new Map();
  private completedSessions: TimeSession[] = [];
  private focusSessions: FocusSession[] = [];
  private timeBlocks: TimeBlock[] = [];

  constructor() {
    this.loadSessions();
    this.loadFocusSessions();
    this.loadTimeBlocks();
  }

  // Session management
  async startTimeSession(
    taskId?: string,
    projectId?: string,
    description?: string,
    tags?: string[]
  ): Promise<TimeSession> {
    // Check for existing active session
    const existingActive = Array.from(this.activeSessions.values())
      .find(session => session.taskId === taskId);

    if (existingActive) {
      throw new Error('Active session already exists for this task');
    }

    const session: TimeSession = {
      id: uuidv4(),
      taskId,
      projectId,
      startTime: new Date(),
      description,
      tags: tags || [],
      interrupted: false
    };

    this.activeSessions.set(session.id, session);
    this.saveSessions();

    return session;
  }

  async stopTimeSession(sessionId: string, notes?: string): Promise<TimeSession | null> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return null;

    session.endTime = new Date();
    session.duration = differenceInMinutes(session.endTime, session.startTime);
    session.notes = notes;

    // Move to completed sessions
    this.activeSessions.delete(sessionId);
    this.completedSessions.push(session);

    this.saveSessions();

    return session;
  }

  async pauseTimeSession(sessionId: string): Promise<boolean> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return false;

    session.interrupted = true;
    session.interruptionReason = 'paused';
    this.saveSessions();

    return true;
  }

  async resumeTimeSession(sessionId: string): Promise<boolean> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return false;

    session.interrupted = false;
    session.interruptionReason = undefined;
    this.saveSessions();

    return true;
  }

  getActiveSessions(): TimeSession[] {
    return Array.from(this.activeSessions.values());
  }

  getCompletedSessions(limit?: number, dateRange?: { start: Date; end: Date }): TimeSession[] {
    let sessions = [...this.completedSessions];

    if (dateRange) {
      sessions = sessions.filter(session =>
        session.startTime >= dateRange.start && session.startTime <= dateRange.end
      );
    }

    sessions.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return limit ? sessions.slice(0, limit) : sessions;
  }

  getSessionById(sessionId: string): TimeSession | null {
    return this.activeSessions.get(sessionId) ||
           this.completedSessions.find(s => s.id === sessionId) || null;
  }

  // Focus session management
  async startFocusSession(
    mode: FocusSession['mode'],
    plannedDuration: number,
    taskId?: string,
    description?: string
  ): Promise<FocusSession> {
    const session: FocusSession = {
      id: uuidv4(),
      startTime: new Date(),
      mode,
      plannedDuration,
      taskId,
      description,
      completed: false
    };

    this.focusSessions.push(session);
    this.saveFocusSessions();

    return session;
  }

  async completeFocusSession(sessionId: string, notes?: string): Promise<FocusSession | null> {
    const session = this.focusSessions.find(s => s.id === sessionId && !s.completed);
    if (!session) return null;

    const endTime = new Date();
    session.actualDuration = differenceInMinutes(endTime, session.startTime);
    session.completed = true;
    session.notes = notes;

    this.saveFocusSessions();

    return session;
  }

  getActiveFocusSession(): FocusSession | null {
    return this.focusSessions.find(s => !s.completed) || null;
  }

  getFocusSessions(limit?: number, dateRange?: { start: Date; end: Date }): FocusSession[] {
    let sessions = [...this.focusSessions];

    if (dateRange) {
      sessions = sessions.filter(session =>
        session.startTime >= dateRange.start && session.startTime <= dateRange.end
      );
    }

    sessions.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return limit ? sessions.slice(0, limit) : sessions;
  }

  // Time blocking
  async createTimeBlock(
    startTime: Date,
    endTime: Date,
    activity: string,
    priority: 'high' | 'medium' | 'low' = 'medium',
    category?: string,
    notes?: string
  ): Promise<TimeBlock> {
    // Check for conflicts
    const conflict = this.timeBlocks.find(block =>
      (startTime >= block.startTime && startTime < block.endTime) ||
      (endTime > block.startTime && endTime <= block.endTime) ||
      (startTime <= block.startTime && endTime >= block.endTime)
    );

    if (conflict) {
      throw new Error('Time block conflicts with existing block');
    }

    const timeBlock: TimeBlock = {
      id: uuidv4(),
      startTime,
      endTime,
      activity,
      priority,
      category,
      notes,
      completed: false
    };

    this.timeBlocks.push(timeBlock);
    this.saveTimeBlocks();

    return timeBlock;
  }

  async updateTimeBlock(
    blockId: string,
    updates: Partial<Pick<TimeBlock, 'startTime' | 'endTime' | 'activity' | 'priority' | 'category' | 'notes'>>
  ): Promise<TimeBlock | null> {
    const blockIndex = this.timeBlocks.findIndex(b => b.id === blockId);
    if (blockIndex === -1) return null;

    const updatedBlock = {
      ...this.timeBlocks[blockIndex],
      ...updates
    };

    this.timeBlocks[blockIndex] = updatedBlock;
    this.saveTimeBlocks();

    return updatedBlock;
  }

  async deleteTimeBlock(blockId: string): Promise<boolean> {
    const index = this.timeBlocks.findIndex(b => b.id === blockId);
    if (index === -1) return false;

    this.timeBlocks.splice(index, 1);
    this.saveTimeBlocks();

    return true;
  }

  getTimeBlocks(date?: Date): TimeBlock[] {
    let blocks = [...this.timeBlocks];

    if (date) {
      const targetDate = startOfDay(date);
      const nextDay = addDays(targetDate, 1);

      blocks = blocks.filter(block =>
        block.startTime >= targetDate && block.startTime < nextDay
      );
    }

    return blocks.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }

  getAvailableTimeSlots(
    date: Date,
    duration: number, // minutes
    workingHours: { start: string; end: string } = { start: '09:00', end: '17:00' }
  ): Array<{ start: Date; end: Date }> {
    const dayStart = startOfDay(date);
    const workingStart = this.parseTimeToDate(dayStart, workingHours.start);
    const workingEnd = this.parseTimeToDate(dayStart, workingHours.end);

    const slots: Array<{ start: Date; end: Date }> = [];
    let currentTime = workingStart;

    while (currentTime < workingEnd) {
      const slotEnd = addMinutes(currentTime, duration);

      if (slotEnd > workingEnd) break;

      // Check if slot conflicts with existing blocks
      const conflict = this.timeBlocks.some(block =>
        (currentTime >= block.startTime && currentTime < block.endTime) ||
        (slotEnd > block.startTime && slotEnd <= block.endTime) ||
        (currentTime <= block.startTime && slotEnd >= block.endTime)
      );

      if (!conflict) {
        slots.push({ start: currentTime, end: slotEnd });
      }

      currentTime = addMinutes(currentTime, 30); // 30-minute increments
    }

    return slots;
  }

  // Analytics and reporting
  calculateTimeTrackingStats(dateRange?: { start: Date; end: Date }): TimeTrackingStats {
    let sessions = this.completedSessions;

    if (dateRange) {
      sessions = sessions.filter(session =>
        session.startTime >= dateRange.start && session.startTime <= dateRange.end
      );
    }

    if (sessions.length === 0) {
      return {
        totalTrackedTime: 0,
        averageSessionDuration: 0,
        mostProductiveHour: 0,
        leastProductiveHour: 0,
        dailyAverage: 0,
        weeklyAverage: 0,
        longestSession: 0,
        shortestSession: 0,
        totalSessions: 0,
        completionRate: 0
      };
    }

    const totalTrackedTime = sessions.reduce((sum, session) => sum + session.duration, 0);
    const averageSessionDuration = totalTrackedTime / sessions.length;

    const longestSession = Math.max(...sessions.map(s => s.duration));
    const shortestSession = Math.min(...sessions.map(s => s.duration));

    // Hourly productivity analysis
    const hourlyStats = this.calculateHourlyProductivity(sessions);
    const mostProductiveHour = Object.entries(hourlyStats)
      .sort(([,a], [,b]) => b - a)[0]?.[0] as number || 0;
    const leastProductiveHour = Object.entries(hourlyStats)
      .sort(([,a], [,b]) => a - b)[0]?.[0] as number || 0;

    // Daily and weekly averages
    const dateRangeDays = dateRange
      ? differenceInDays(dateRange.end, dateRange.start) + 1
      : 30; // Default to 30 days

    const dailyAverage = totalTrackedTime / dateRangeDays;
    const weeklyAverage = dailyAverage * 7;

    const focusSessions = this.focusSessions.filter(s =>
      !dateRange ||
      (s.startTime >= dateRange.start && s.startTime <= dateRange.end)
    );

    const completionRate = focusSessions.length > 0
      ? (focusSessions.filter(s => s.completed).length / focusSessions.length) * 100
      : 0;

    return {
      totalTrackedTime,
      averageSessionDuration,
      mostProductiveHour,
      leastProductiveHour,
      dailyAverage,
      weeklyAverage,
      longestSession,
      shortestSession,
      totalSessions: sessions.length,
      completionRate
    };
  }

  generateProductivityReport(dateRange?: { start: Date; end: Date }): ProductivityReport {
    const sessions = this.completedSessions.filter(session =>
      !dateRange ||
      (session.startTime >= dateRange.start && session.startTime <= dateRange.end)
    );

    const focusSessions = this.focusSessions.filter(session =>
      !dateRange ||
      (session.startTime >= dateRange.start && session.startTime <= dateRange.end)
    );

    // Time distribution by hour
    const hourlyDistribution = this.calculateHourlyProductivity(sessions);

    // Productivity by day of week
    const weeklyDistribution = this.calculateWeeklyProductivity(sessions);

    // Session duration analysis
    const durationAnalysis = this.analyzeSessionDurations(sessions);

    // Focus session analysis
    const focusAnalysis = this.analyzeFocusSessions(focusSessions);

    // Most productive times
    const peakHours = Object.entries(hourlyDistribution)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));

    // Recommendations
    const recommendations = this.generateProductivityRecommendations(
      hourlyDistribution,
      weeklyDistribution,
      durationAnalysis,
      focusAnalysis
    );

    return {
      totalTrackedTime: sessions.reduce((sum, s) => sum + s.duration, 0),
      averageSessionDuration: sessions.length > 0
        ? sessions.reduce((sum, s) => sum + s.duration, 0) / sessions.length
        : 0,
      mostProductiveHour: peakHours[0] || 9,
      totalSessions: sessions.length,
      completionRate: focusSessions.length > 0
        ? (focusSessions.filter(s => s.completed).length / focusSessions.length) * 100
        : 0,
      hourlyDistribution,
      weeklyDistribution,
      peakHours,
      recommendations
    };
  }

  generateProductivityInsights(): ProductivityInsights {
    const sessions = this.completedSessions.slice(-100); // Last 100 sessions
    const focusSessions = this.focusSessions.slice(-50); // Last 50 focus sessions

    const hourlyProductivity = this.calculateHourlyProductivity(sessions);
    const peakPerformanceHours = Object.entries(hourlyProductivity)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([hour]) => parseInt(hour));

    // Analyze distraction patterns
    const distractionPatterns = this.analyzeDistractionPatterns(sessions);

    // Calculate focus score
    const focusScore = this.calculateFocusScore(focusSessions);

    // Generate recommendations
    const recommendations = this.generateDetailedRecommendations(
      sessions,
      focusSessions,
      peakPerformanceHours,
      distractionPatterns
    );

    // Calculate optimal work duration
    const optimalWorkDuration = this.calculateOptimalWorkDuration(sessions);

    // Calculate suggested break frequency
    const suggestedBreakFrequency = this.calculateSuggestedBreakFrequency(sessions);

    return {
      peakPerformanceHours,
      distractionPatterns,
      focusScore,
      recommendations,
      optimalWorkDuration,
      suggestedBreakFrequency
    };
  }

  // Time block suggestions
  generateTimeBlockSuggestions(
    date: Date,
    availableTime: number, // minutes
    priorities: string[] = []
  ): TimeBlockSuggestion[] {
    const suggestions: TimeBlockSuggestion[] = [];
    const existingBlocks = this.getTimeBlocks(date);
    const availableSlots = this.getAvailableTimeSlots(date, 30); // 30-minute slots

    // Task-based suggestions
    if (priorities.includes('tasks')) {
      // Suggest time for high-priority tasks
      const highPrioritySlot = availableSlots.find(slot =>
        slot.start.getHours() >= 9 && slot.start.getHours() <= 11
      );

      if (highPrioritySlot && availableTime >= 60) {
        suggestions.push({
          startTime: highPrioritySlot.start,
          endTime: addMinutes(highPrioritySlot.start, 60),
          suggestedActivity: 'Focus on high-priority tasks',
          priority: 'high',
          reason: 'Morning hours typically have highest productivity',
          estimatedDuration: 60
        });
      }
    }

    // Break suggestions
    if (priorities.includes('breaks')) {
      const breakSlot = availableSlots.find(slot =>
        slot.start.getHours() >= 12 && slot.start.getHours() <= 13
      );

      if (breakSlot) {
        suggestions.push({
          startTime: breakSlot.start,
          endTime: addMinutes(breakSlot.start, 30),
          suggestedActivity: 'Lunch break',
          priority: 'medium',
          reason: 'Regular breaks help maintain productivity',
          estimatedDuration: 30
        });
      }
    }

    // Learning suggestions
    if (priorities.includes('learning')) {
      const learningSlot = availableSlots.find(slot =>
        slot.start.getHours() >= 14 && slot.start.getHours() <= 16
      );

      if (learningSlot && availableTime >= 45) {
        suggestions.push({
          startTime: learningSlot.start,
          endTime: addMinutes(learningSlot.start, 45),
          suggestedActivity: 'Learning and skill development',
          priority: 'low',
          reason: 'Afternoon hours are good for learning activities',
          estimatedDuration: 45
        });
      }
    }

    return suggestions;
  }

  // Bulk operations
  async bulkStopSessions(sessionIds: string[]): Promise<TimeSession[]> {
    const stoppedSessions: TimeSession[] = [];

    for (const sessionId of sessionIds) {
      const stopped = await this.stopTimeSession(sessionId);
      if (stopped) {
        stoppedSessions.push(stopped);
      }
    }

    return stoppedSessions;
  }

  async bulkDeleteSessions(sessionIds: string[]): Promise<number> {
    let deletedCount = 0;

    for (const sessionId of sessionIds) {
      const session = this.getSessionById(sessionId);
      if (session && session.endTime) {
        const index = this.completedSessions.findIndex(s => s.id === sessionId);
        if (index !== -1) {
          this.completedSessions.splice(index, 1);
          deletedCount++;
        }
      }
    }

    if (deletedCount > 0) {
      this.saveSessions();
    }

    return deletedCount;
  }

  // Export/Import
  exportTimeData(): string {
    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      activeSessions: Array.from(this.activeSessions.values()),
      completedSessions: this.completedSessions,
      focusSessions: this.focusSessions,
      timeBlocks: this.timeBlocks
    };

    return JSON.stringify(exportData, null, 2);
  }

  // Private helper methods
  private calculateHourlyProductivity(sessions: TimeSession[]): Record<number, number> {
    const hourlyStats: Record<number, number> = {};

    sessions.forEach(session => {
      const hour = session.startTime.getHours();
      hourlyStats[hour] = (hourlyStats[hour] || 0) + session.duration;
    });

    return hourlyStats;
  }

  private calculateWeeklyProductivity(sessions: TimeSession[]): Record<string, number> {
    const weeklyStats: Record<string, number> = {
      'Sunday': 0, 'Monday': 0, 'Tuesday': 0, 'Wednesday': 0,
      'Thursday': 0, 'Friday': 0, 'Saturday': 0
    };

    sessions.forEach(session => {
      const day = format(session.startTime, 'EEEE');
      weeklyStats[day] += session.duration;
    });

    return weeklyStats;
  }

  private analyzeSessionDurations(sessions: TimeSession[]): {
    average: number;
    median: number;
    distribution: Record<string, number>;
    optimalDuration: number;
  } {
    if (sessions.length === 0) {
      return { average: 0, median: 0, distribution: {}, optimalDuration: 25 };
    }

    const durations = sessions.map(s => s.duration).sort((a, b) => a - b);
    const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const median = durations[Math.floor(durations.length / 2)];

    // Distribution by duration ranges
    const distribution: Record<string, number> = {
      '0-15min': 0,
      '15-30min': 0,
      '30-60min': 0,
      '60-120min': 0,
      '120min+': 0
    };

    sessions.forEach(session => {
      if (session.duration <= 15) distribution['0-15min']++;
      else if (session.duration <= 30) distribution['15-30min']++;
      else if (session.duration <= 60) distribution['30-60min']++;
      else if (session.duration <= 120) distribution['60-120min']++;
      else distribution['120min+']++;
    });

    // Find most productive duration range
    const mostProductive = Object.entries(distribution)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || '15-30min';

    let optimalDuration: number;
    switch (mostProductive) {
      case '0-15min': optimalDuration = 15; break;
      case '15-30min': optimalDuration = 25; break;
      case '30-60min': optimalDuration = 45; break;
      case '60-120min': optimalDuration = 90; break;
      default: optimalDuration = 25;
    }

    return { average, median, distribution, optimalDuration };
  }

  private analyzeFocusSessions(sessions: FocusSession[]): {
    completionRate: number;
    averageDuration: number;
    mostEffectiveMode: string;
    successFactors: string[];
  } {
    if (sessions.length === 0) {
      return {
        completionRate: 0,
        averageDuration: 0,
        mostEffectiveMode: 'pomodoro',
        successFactors: []
      };
    }

    const completedSessions = sessions.filter(s => s.completed);
    const completionRate = (completedSessions.length / sessions.length) * 100;
    const averageDuration = completedSessions.length > 0
      ? completedSessions.reduce((sum, s) => sum + (s.actualDuration || 0), 0) / completedSessions.length
      : 0;

    // Analyze by mode
    const modeStats: Record<string, { completed: number; total: number }> = {};
    sessions.forEach(session => {
      const mode = session.mode;
      if (!modeStats[mode]) {
        modeStats[mode] = { completed: 0, total: 0 };
      }
      modeStats[mode].total++;
      if (session.completed) {
        modeStats[mode].completed++;
      }
    });

    const mostEffectiveMode = Object.entries(modeStats)
      .sort(([,a], [,b]) => (b.completed / b.total) - (a.completed / a.total))[0]?.[0] || 'pomodoro';

    // Success factors
    const successFactors: string[] = [];
    if (completionRate > 80) {
      successFactors.push('High completion rate indicates good focus habits');
    }
    if (mostEffectiveMode) {
      successFactors.push(`${mostEffectiveMode} mode works best for your focus sessions`);
    }
    if (averageDuration > 20) {
      successFactors.push('Longer sessions tend to be more productive');
    }

    return {
      completionRate,
      averageDuration,
      mostEffectiveMode,
      successFactors
    };
  }

  private analyzeDistractionPatterns(sessions: TimeSession[]): Array<{
    timeRange: string;
    frequency: number;
    commonDistractions: string[];
  }> {
    const interruptions = sessions.filter(s => s.interrupted);

    if (interruptions.length === 0) return [];

    // Group by time ranges
    const timeRanges = [
      { range: '9-11 AM', start: 9, end: 11 },
      { range: '11 AM-1 PM', start: 11, end: 13 },
      { range: '1-3 PM', start: 13, end: 15 },
      { range: '3-5 PM', start: 15, end: 17 },
      { range: '5-7 PM', start: 17, end: 19 }
    ];

    const patterns = timeRanges.map(({ range, start, end }) => {
      const rangeInterruptions = interruptions.filter(interruption => {
        const hour = interruption.startTime.getHours();
        return hour >= start && hour < end;
      });

      // Mock distraction analysis
      const commonDistractions = rangeInterruptions.length > 0
        ? ['Email notifications', 'Colleague interruptions', 'Phone calls']
        : [];

      return {
        timeRange: range,
        frequency: rangeInterruptions.length,
        commonDistractions
      };
    });

    return patterns.filter(p => p.frequency > 0);
  }

  private calculateFocusScore(sessions: FocusSession[]): number {
    if (sessions.length === 0) return 0;

    const completedSessions = sessions.filter(s => s.completed);
    const completionRate = completedSessions.length / sessions.length;

    const averageCompletion = completedSessions.length > 0
      ? completedSessions.reduce((sum, s) => sum + ((s.actualDuration || 0) / s.plannedDuration), 0) / completedSessions.length
      : 0;

    // Weighted score
    const score = (completionRate * 0.6) + (averageCompletion * 0.4);

    return Math.round(score * 100);
  }

  private generateProductivityRecommendations(
    hourlyDist: Record<number, number>,
    weeklyDist: Record<string, number>,
    durationAnalysis: any,
    focusAnalysis: any
  ): string[] {
    const recommendations: string[] = [];

    // Time-based recommendations
    const bestHour = Object.entries(hourlyDist)
      .sort(([,a], [,b]) => b - a)[0]?.[0];

    if (bestHour) {
      recommendations.push(`Schedule important work during ${bestHour}:00 hours when you're most productive`);
    }

    // Duration recommendations
    if (durationAnalysis.optimalDuration) {
      recommendations.push(`Your optimal work session length is ${durationAnalysis.optimalDuration} minutes`);
    }

    // Focus recommendations
    if (focusAnalysis.completionRate < 70) {
      recommendations.push('Consider shorter focus sessions or identify what\'s breaking your concentration');
    }

    recommendations.push('Take regular breaks to maintain productivity throughout the day');
    recommendations.push('Align work with your natural energy patterns');

    return recommendations;
  }

  private generateDetailedRecommendations(
    sessions: TimeSession[],
    focusSessions: FocusSession[],
    peakHours: number[],
    distractionPatterns: any[]
  ): string[] {
    const recommendations: string[] = [];

    if (peakHours.length > 0) {
      recommendations.push(`Focus on deep work during your peak hours: ${peakHours.join(', ')}:00`);
    }

    if (distractionPatterns.length > 0) {
      recommendations.push('Minimize distractions during identified problematic time ranges');
    }

    const averageSessionLength = sessions.length > 0
      ? sessions.reduce((sum, s) => sum + s.duration, 0) / sessions.length
      : 0;

    if (averageSessionLength > 90) {
      recommendations.push('Consider breaking long work sessions into shorter, focused intervals');
    }

    recommendations.push('Use time blocking to create dedicated focus periods');
    recommendations.push('Track and analyze your productivity patterns regularly');

    return recommendations;
  }

  private calculateOptimalWorkDuration(sessions: TimeSession[]): number {
    if (sessions.length === 0) return 25; // Default Pomodoro length

    // Find duration with highest productivity (mock calculation)
    const durationGroups = sessions.reduce((groups, session) => {
      const duration = Math.round(session.duration / 15) * 15; // Round to 15-minute intervals
      groups[duration] = (groups[duration] || 0) + 1;
      return groups;
    }, {} as Record<number, number>);

    const optimalDuration = Object.entries(durationGroups)
      .sort(([,a], [,b]) => b - a)[0]?.[0] as number || 25;

    return Math.max(15, Math.min(optimalDuration, 120)); // Between 15-120 minutes
  }

  private calculateSuggestedBreakFrequency(sessions: TimeSession[]): number {
    if (sessions.length === 0) return 60; // Default 1 hour

    // Analyze session patterns to suggest break frequency
    const sortedSessions = sessions
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

    let totalWorkTime = 0;
    let breakCount = 0;

    for (let i = 1; i < sortedSessions.length; i++) {
      const current = sortedSessions[i];
      const previous = sortedSessions[i - 1];

      if (previous.endTime && current.startTime > previous.endTime) {
        const breakDuration = differenceInMinutes(current.startTime, previous.endTime);
        if (breakDuration > 5) { // Consider breaks longer than 5 minutes
          breakCount++;
          totalWorkTime += previous.duration;
        }
      }
    }

    if (breakCount === 0) return 90; // Suggest break every 1.5 hours if no pattern found

    const averageWorkBetweenBreaks = totalWorkTime / breakCount;
    return Math.max(30, Math.min(averageWorkBetweenBreaks, 120)); // Between 30-120 minutes
  }

  private parseTimeToDate(baseDate: Date, timeString: string): Date {
    const [hours, minutes] = timeString.split(':').map(Number);
    const result = new Date(baseDate);
    result.setHours(hours, minutes, 0, 0);
    return result;
  }

  // Persistence methods
  private saveSessions(): void {
    try {
      const activeSessions = Array.from(this.activeSessions.values());
      localStorage.setItem('activeTimeSessions', JSON.stringify(activeSessions));
      localStorage.setItem('completedTimeSessions', JSON.stringify(this.completedSessions));
    } catch (error) {
      console.error('Failed to save time sessions:', error);
    }
  }

  private loadSessions(): void {
    try {
      const activeData = localStorage.getItem('activeTimeSessions');
      if (activeData) {
        const parsed = JSON.parse(activeData);
        this.activeSessions = new Map(
          parsed.map((session: any) => [session.id, {
            ...session,
            startTime: new Date(session.startTime)
          }])
        );
      }

      const completedData = localStorage.getItem('completedTimeSessions');
      if (completedData) {
        const parsed = JSON.parse(completedData);
        this.completedSessions = parsed.map((session: any) => ({
          ...session,
          startTime: new Date(session.startTime),
          endTime: session.endTime ? new Date(session.endTime) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load time sessions:', error);
      this.activeSessions.clear();
      this.completedSessions = [];
    }
  }

  private saveFocusSessions(): void {
    try {
      localStorage.setItem('focusSessions', JSON.stringify(this.focusSessions));
    } catch (error) {
      console.error('Failed to save focus sessions:', error);
    }
  }

  private loadFocusSessions(): void {
    try {
      const data = localStorage.getItem('focusSessions');
      if (data) {
        const parsed = JSON.parse(data);
        this.focusSessions = parsed.map((session: any) => ({
          ...session,
          startTime: new Date(session.startTime)
        }));
      }
    } catch (error) {
      console.error('Failed to load focus sessions:', error);
      this.focusSessions = [];
    }
  }

  private saveTimeBlocks(): void {
    try {
      localStorage.setItem('timeBlocks', JSON.stringify(this.timeBlocks));
    } catch (error) {
      console.error('Failed to save time blocks:', error);
    }
  }

  private loadTimeBlocks(): void {
    try {
      const data = localStorage.getItem('timeBlocks');
      if (data) {
        const parsed = JSON.parse(data);
        this.timeBlocks = parsed.map((block: any) => ({
          ...block,
          startTime: new Date(block.startTime),
          endTime: new Date(block.endTime)
        }));
      }
    } catch (error) {
      console.error('Failed to load time blocks:', error);
      this.timeBlocks = [];
    }
  }
}