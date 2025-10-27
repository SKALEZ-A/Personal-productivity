import { DatabaseService } from './DatabaseService';
import { FocusSession, FocusMode, Distraction } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { Notification } from 'electron';

export class FocusModeService {
  private currentSession: FocusSession | null = null;
  private sessionTimer: NodeJS.Timeout | null = null;
  private breakTimer: NodeJS.Timeout | null = null;
  private distractionTimer: NodeJS.Timeout | null = null;

  // Pomodoro settings
  private pomodoroDuration = 25; // minutes
  private shortBreakDuration = 5; // minutes
  private longBreakDuration = 15; // minutes
  private sessionsUntilLongBreak = 4;
  private currentSessionCount = 0;

  constructor(private db: DatabaseService) {}

  async startFocusSession(mode: FocusMode = 'pomodoro', customDuration?: number): Promise<FocusSession> {
    // Stop any existing session
    if (this.currentSession) {
      await this.stopFocusSession();
    }

    const duration = customDuration || this.getDefaultDuration(mode);

    const session: FocusSession = {
      id: uuidv4(),
      mode,
      startTime: new Date(),
      plannedDuration: duration,
      distractions: [],
      productivity: 0,
      completed: false
    };

    this.currentSession = session;

    // Start monitoring distractions (simplified - in real app would use system APIs)
    this.startDistractionMonitoring();

    // Set timer for session end
    this.sessionTimer = setTimeout(async () => {
      await this.completeFocusSession();
    }, duration * 60 * 1000);

    // Show notification
    this.showNotification(`Focus session started (${duration} minutes)`, `Mode: ${mode}`);

    return session;
  }

  async stopFocusSession(): Promise<FocusSession | null> {
    if (!this.currentSession) {
      return null;
    }

    // Clear timers
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }

    if (this.breakTimer) {
      clearTimeout(this.breakTimer);
      this.breakTimer = null;
    }

    this.stopDistractionMonitoring();

    // Calculate actual duration and productivity
    const endTime = new Date();
    const actualDuration = Math.floor((endTime.getTime() - this.currentSession.startTime.getTime()) / 1000 / 60);

    this.currentSession.endTime = endTime;
    this.currentSession.actualDuration = actualDuration;
    this.currentSession.productivity = this.calculateProductivity(this.currentSession);

    // Save to database
    await this.saveFocusSession(this.currentSession);

    const completedSession = { ...this.currentSession };
    this.currentSession = null;

    return completedSession;
  }

  async completeFocusSession(): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.completed = true;
    await this.stopFocusSession();

    // Start break if in Pomodoro mode
    if (this.currentSession.mode === 'pomodoro') {
      this.currentSessionCount++;
      const isLongBreak = this.currentSessionCount % this.sessionsUntilLongBreak === 0;
      const breakDuration = isLongBreak ? this.longBreakDuration : this.shortBreakDuration;

      this.showNotification('Focus session completed!', `Time for a ${breakDuration} minute break.`);

      this.breakTimer = setTimeout(() => {
        this.showNotification('Break time over!', 'Ready for another focus session?');
      }, breakDuration * 60 * 1000);
    } else {
      this.showNotification('Focus session completed!', 'Great work! Take a moment to stretch.');
    }
  }

  async recordDistraction(type: 'internal' | 'external', description: string, duration: number): Promise<void> {
    if (!this.currentSession) return;

    const distraction: Distraction = {
      id: uuidv4(),
      timestamp: new Date(),
      type,
      description,
      duration
    };

    this.currentSession.distractions.push(distraction);

    // Show brief notification to acknowledge distraction logging
    this.showNotification('Distraction recorded', `Type: ${type}, Duration: ${duration}min`);
  }

  async addSessionNote(note: string): Promise<void> {
    if (this.currentSession) {
      this.currentSession.notes = note;
    }
  }

  getCurrentFocusStatus(): {
    active: boolean;
    session: FocusSession | null;
    timeRemaining: number;
    distractionsCount: number;
  } {
    if (!this.currentSession) {
      return {
        active: false,
        session: null,
        timeRemaining: 0,
        distractionsCount: 0
      };
    }

    const elapsed = Math.floor((Date.now() - this.currentSession.startTime.getTime()) / 1000 / 60);
    const timeRemaining = Math.max(0, this.currentSession.plannedDuration - elapsed);

    return {
      active: true,
      session: this.currentSession,
      timeRemaining,
      distractionsCount: this.currentSession.distractions.length
    };
  }

  async getFocusHistory(dateRange?: { start: Date; end: Date }): Promise<FocusSession[]> {
    let sql = 'SELECT * FROM focus_sessions WHERE 1=1';
    const params: any[] = [];

    if (dateRange) {
      sql += ' AND start_time >= ? AND start_time <= ?';
      params.push(dateRange.start.toISOString(), dateRange.end.toISOString());
    }

    sql += ' ORDER BY start_time DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToFocusSession(row));
  }

  async getFocusStats(period: 'week' | 'month' | 'year' = 'week'): Promise<{
    totalSessions: number;
    completedSessions: number;
    averageDuration: number;
    totalFocusTime: number;
    completionRate: number;
    averageProductivity: number;
    mostUsedMode: FocusMode;
    distractionsByType: { internal: number; external: number };
    bestPerformingMode: FocusMode;
    weeklyTrend: { date: string; sessions: number; minutes: number }[];
  }> {
    const sessions = await this.getFocusHistory();

    // Filter by period
    const now = new Date();
    const periodStart = new Date(now);
    switch (period) {
      case 'week':
        periodStart.setDate(now.getDate() - 7);
        break;
      case 'month':
        periodStart.setMonth(now.getMonth() - 1);
        break;
      case 'year':
        periodStart.setFullYear(now.getFullYear() - 1);
        break;
    }

    const periodSessions = sessions.filter(s => s.startTime >= periodStart);

    const totalSessions = periodSessions.length;
    const completedSessions = periodSessions.filter(s => s.completed).length;
    const totalFocusTime = periodSessions.reduce((sum, s) => sum + (s.actualDuration || 0), 0);
    const averageDuration = totalSessions > 0 ? totalFocusTime / totalSessions : 0;
    const completionRate = totalSessions > 0 ? (completedSessions / totalSessions) * 100 : 0;
    const averageProductivity = this.calculateAverageProductivity(periodSessions);

    // Most used mode
    const modeCounts = periodSessions.reduce((counts, session) => {
      counts[session.mode] = (counts[session.mode] || 0) + 1;
      return counts;
    }, {} as Record<FocusMode, number>);

    const mostUsedMode = Object.entries(modeCounts).reduce((a, b) =>
      modeCounts[a[0] as FocusMode] > modeCounts[b[0] as FocusMode] ? a : b
    )[0] as FocusMode;

    // Distractions by type
    const distractionsByType = periodSessions.reduce((counts, session) => {
      session.distractions.forEach(distraction => {
        counts[distraction.type]++;
      });
      return counts;
    }, { internal: 0, external: 0 });

    // Best performing mode (by productivity)
    const modeProductivity = periodSessions.reduce((productivity, session) => {
      if (!productivity[session.mode]) {
        productivity[session.mode] = { total: 0, count: 0 };
      }
      productivity[session.mode].total += session.productivity;
      productivity[session.mode].count++;
      return productivity;
    }, {} as Record<FocusMode, { total: number; count: number }>);

    const bestPerformingMode = Object.entries(modeProductivity).reduce((a, b) => {
      const avgA = modeProductivity[a[0] as FocusMode].total / modeProductivity[a[0] as FocusMode].count;
      const avgB = modeProductivity[b[0] as FocusMode].total / modeProductivity[b[0] as FocusMode].count;
      return avgA > avgB ? a : b;
    })[0] as FocusMode;

    // Weekly trend
    const weeklyTrend = this.calculateWeeklyTrend(periodSessions);

    return {
      totalSessions,
      completedSessions,
      averageDuration,
      totalFocusTime,
      completionRate,
      averageProductivity,
      mostUsedMode,
      distractionsByType,
      bestPerformingMode,
      weeklyTrend
    };
  }

  async updatePomodoroSettings(settings: {
    pomodoroDuration?: number;
    shortBreakDuration?: number;
    longBreakDuration?: number;
    sessionsUntilLongBreak?: number;
  }): Promise<void> {
    if (settings.pomodoroDuration) this.pomodoroDuration = settings.pomodoroDuration;
    if (settings.shortBreakDuration) this.shortBreakDuration = settings.shortBreakDuration;
    if (settings.longBreakDuration) this.longBreakDuration = settings.longBreakDuration;
    if (settings.sessionsUntilLongBreak) this.sessionsUntilLongBreak = settings.sessionsUntilLongBreak;

    // Save to database
    const settingsData = JSON.stringify({
      pomodoroDuration: this.pomodoroDuration,
      shortBreakDuration: this.shortBreakDuration,
      longBreakDuration: this.longBreakDuration,
      sessionsUntilLongBreak: this.sessionsUntilLongBreak
    });

    await this.db.run(
      'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
      ['pomodoro_settings', settingsData, new Date().toISOString()]
    );
  }

  async getPomodoroSettings(): Promise<{
    pomodoroDuration: number;
    shortBreakDuration: number;
    longBreakDuration: number;
    sessionsUntilLongBreak: number;
  }> {
    const row = await this.db.get('SELECT value FROM settings WHERE key = ?', ['pomodoro_settings']);
    if (row) {
      return JSON.parse(row.value);
    }

    return {
      pomodoroDuration: this.pomodoroDuration,
      shortBreakDuration: this.shortBreakDuration,
      longBreakDuration: this.longBreakDuration,
      sessionsUntilLongBreak: this.sessionsUntilLongBreak
    };
  }

  async getFocusModeRecommendations(): Promise<{
    recommendedMode: FocusMode;
    reasoning: string;
    expectedDuration: number;
    successTips: string[];
  }> {
    const history = await this.getFocusHistory();
    const recentSessions = history.slice(0, 10); // Last 10 sessions

    if (recentSessions.length === 0) {
      return {
        recommendedMode: 'pomodoro',
        reasoning: 'Starting with Pomodoro technique - proven to improve focus and prevent burnout',
        expectedDuration: 25,
        successTips: [
          'Find a quiet workspace',
          'Put your phone on silent',
          'Have water nearby',
          'Use the full 25 minutes for focused work'
        ]
      };
    }

    // Analyze success rates by mode
    const modeStats = recentSessions.reduce((stats, session) => {
      if (!stats[session.mode]) {
        stats[session.mode] = { completed: 0, total: 0, avgProductivity: 0, count: 0 };
      }
      stats[session.mode].total++;
      if (session.completed) stats[session.mode].completed++;
      stats[session.mode].avgProductivity += session.productivity;
      stats[session.mode].count++;
      return stats;
    }, {} as Record<FocusMode, { completed: number; total: number; avgProductivity: number; count: number }>);

    // Find best performing mode
    let bestMode: FocusMode = 'pomodoro';
    let bestScore = 0;

    Object.entries(modeStats).forEach(([mode, stats]) => {
      const completionRate = stats.completed / stats.total;
      const avgProductivity = stats.avgProductivity / stats.count;
      const score = completionRate * 0.6 + avgProductivity * 0.4;
      if (score > bestScore) {
        bestScore = score;
        bestMode = mode as FocusMode;
      }
    });

    const successTips = this.getSuccessTips(bestMode);

    return {
      recommendedMode: bestMode,
      reasoning: `Based on your recent performance, ${bestMode} mode has shown the best results`,
      expectedDuration: this.getDefaultDuration(bestMode),
      successTips
    };
  }

  private getDefaultDuration(mode: FocusMode): number {
    switch (mode) {
      case 'pomodoro': return this.pomodoroDuration;
      case 'deep_work': return 90;
      case 'flow': return 120;
      case 'quick_focus': return 15;
      case 'custom': return 30;
      default: return 25;
    }
  }

  private startDistractionMonitoring(): void {
    // In a real implementation, this would monitor:
    // - App switches
    // - Browser tabs
    // - System notifications
    // - Keyboard/mouse activity patterns

    // For this demo, we'll just set up a periodic check
    this.distractionTimer = setInterval(() => {
      // Placeholder for distraction detection logic
      // This would integrate with system APIs to detect context switches
    }, 30000); // Check every 30 seconds
  }

  private stopDistractionMonitoring(): void {
    if (this.distractionTimer) {
      clearInterval(this.distractionTimer);
      this.distractionTimer = null;
    }
  }

  private calculateProductivity(session: FocusSession): number {
    if (!session.actualDuration) return 0;

    const plannedDuration = session.plannedDuration;
    const actualDuration = session.actualDuration;
    const distractions = session.distractions.length;
    const completed = session.completed;

    // Base productivity on completion and duration ratio
    let productivity = completed ? 80 : 40;

    // Adjust for duration (bonus for completing longer sessions)
    const durationRatio = actualDuration / plannedDuration;
    if (durationRatio >= 0.9) productivity += 10;
    else if (durationRatio >= 0.7) productivity += 5;

    // Penalty for distractions
    productivity -= distractions * 5;

    // Cap at 100
    return Math.max(0, Math.min(100, productivity));
  }

  private calculateAverageProductivity(sessions: FocusSession[]): number {
    if (sessions.length === 0) return 0;
    const total = sessions.reduce((sum, session) => sum + session.productivity, 0);
    return total / sessions.length;
  }

  private calculateWeeklyTrend(sessions: FocusSession[]): { date: string; sessions: number; minutes: number }[] {
    const weeklyMap = new Map<string, { sessions: number; minutes: number }>();

    sessions.forEach(session => {
      const date = session.startTime.toISOString().split('T')[0];
      const existing = weeklyMap.get(date) || { sessions: 0, minutes: 0 };
      weeklyMap.set(date, {
        sessions: existing.sessions + 1,
        minutes: existing.minutes + (session.actualDuration || 0)
      });
    });

    return Array.from(weeklyMap.entries())
      .map(([date, data]) => ({ date, sessions: data.sessions, minutes: data.minutes }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private getSuccessTips(mode: FocusMode): string[] {
    const tips: Record<FocusMode, string[]> = {
      pomodoro: [
        'Work intensely for the full 25 minutes',
        'Take complete breaks - no phone checking',
        'Group similar tasks together',
        'Celebrate completed pomodoros'
      ],
      deep_work: [
        'Choose one complex task only',
        'Eliminate all notifications',
        'Work in a distraction-free environment',
        'Take notes on breakthroughs'
      ],
      flow: [
        'Pick work you find intrinsically rewarding',
        'Set clear goals for the session',
        'Minimize interruptions completely',
        'Trust the process - flow comes naturally'
      ],
      quick_focus: [
        'Pick small, achievable tasks',
        'Clear your workspace',
        'Set a timer and commit fully',
        'Celebrate quick wins'
      ],
      custom: [
        'Define what success looks like',
        'Adjust based on your energy levels',
        'Track what works for you',
        'Be flexible with your approach'
      ]
    };

    return tips[mode] || tips.pomodoro;
  }

  private async saveFocusSession(session: FocusSession): Promise<void> {
    const data = {
      id: session.id,
      mode: session.mode,
      start_time: session.startTime.toISOString(),
      end_time: session.endTime?.toISOString(),
      planned_duration: session.plannedDuration,
      actual_duration: session.actualDuration,
      completed: session.completed ? 1 : 0,
      distractions: JSON.stringify(session.distractions),
      productivity: session.productivity,
      notes: session.notes
    };

    await this.db.insert('focus_sessions', data);
  }

  private showNotification(title: string, body: string): void {
    new Notification({
      title,
      body,
      silent: false
    }).show();
  }

  private mapRowToFocusSession(row: any): FocusSession {
    return {
      id: row.id,
      mode: row.mode as FocusMode,
      startTime: new Date(row.start_time),
      endTime: row.end_time ? new Date(row.end_time) : undefined,
      plannedDuration: row.planned_duration,
      actualDuration: row.actual_duration,
      completed: row.completed === 1,
      distractions: JSON.parse(row.distractions || '[]'),
      productivity: row.productivity,
      notes: row.notes
    };
  }
}
