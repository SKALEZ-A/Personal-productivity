import { NotificationItem } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface NotificationSettings {
  enabled: boolean;
  soundEnabled: boolean;
  desktopEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  quietHours: {
    enabled: boolean;
    start: string; // HH:MM
    end: string; // HH:MM
  };
  categories: {
    tasks: boolean;
    goals: boolean;
    habits: boolean;
    calendar: boolean;
    system: boolean;
  };
}

export interface NotificationTemplate {
  id: string;
  name: string;
  type: NotificationItem['type'];
  title: string;
  message: string;
  sound?: string;
  action?: {
    label: string;
    url: string;
  };
  variables: string[];
}

export class NotificationService {
  private settings: NotificationSettings;
  private templates: Map<string, NotificationTemplate> = new Map();
  private notificationQueue: NotificationItem[] = [];
  private isProcessing: boolean = false;

  constructor() {
    this.settings = this.getDefaultSettings();
    this.loadSettings();
    this.initializeTemplates();
  }

  async initialize(): Promise<void> {
    this.loadSettings();
    this.initializeTemplates();
  }

  async sendNotification(notification: Omit<NotificationItem, 'id' | 'timestamp'>): Promise<string> {
    const id = uuidv4();
    const fullNotification: NotificationItem = {
      ...notification,
      id,
      timestamp: new Date(),
    };

    // Check if notifications are enabled and not in quiet hours
    if (!this.settings.enabled || this.isInQuietHours()) {
      console.log('Notification suppressed (disabled or quiet hours)');
      return id;
    }

    // Check category settings
    if (!this.isCategoryEnabled(notification.type)) {
      console.log('Notification suppressed (category disabled)');
      return id;
    }

    // Add to queue for processing
    this.notificationQueue.push(fullNotification);
    this.processNotificationQueue();

    return id;
  }

  async sendBulkNotifications(notifications: Array<Omit<NotificationItem, 'id' | 'timestamp'>>): Promise<string[]> {
    const ids: string[] = [];

    for (const notification of notifications) {
      const id = await this.sendNotification(notification);
      ids.push(id);
    }

    return ids;
  }

  async scheduleNotification(
    notification: Omit<NotificationItem, 'id' | 'timestamp'>,
    delay: number // in milliseconds
  ): Promise<string> {
    const id = uuidv4();

    setTimeout(async () => {
      await this.sendNotification(notification);
    }, delay);

    return id;
  }

  async cancelScheduledNotification(notificationId: string): Promise<boolean> {
    // In a real implementation, you'd maintain a map of scheduled notifications
    // and cancel the timeout. For now, return false as we don't track scheduled ones.
    return false;
  }

  async getNotificationHistory(limit: number = 50): Promise<NotificationItem[]> {
    // In a real implementation, you'd store notifications in the database
    // For now, return empty array
    return [];
  }

  async markAsRead(notificationId: string): Promise<boolean> {
    // Implementation would update notification status in database
    return true;
  }

  async deleteNotification(notificationId: string): Promise<boolean> {
    // Implementation would remove notification from database
    return true;
  }

  async clearAllNotifications(): Promise<number> {
    // Implementation would clear all notifications from database
    const cleared = this.notificationQueue.length;
    this.notificationQueue = [];
    return cleared;
  }

  async getNotificationSettings(): Promise<NotificationSettings> {
    return { ...this.settings };
  }

  async updateNotificationSettings(settings: Partial<NotificationSettings>): Promise<void> {
    this.settings = { ...this.settings, ...settings };
    this.saveSettings();
  }

  async resetNotificationSettings(): Promise<void> {
    this.settings = this.getDefaultSettings();
    this.saveSettings();
  }

  async createNotificationTemplate(template: Omit<NotificationTemplate, 'id'>): Promise<string> {
    const id = uuidv4();
    const fullTemplate: NotificationTemplate = {
      ...template,
      id,
    };

    this.templates.set(id, fullTemplate);
    this.saveTemplates();

    return id;
  }

  async getNotificationTemplate(templateId: string): Promise<NotificationTemplate | null> {
    return this.templates.get(templateId) || null;
  }

  async getAllNotificationTemplates(): Promise<NotificationTemplate[]> {
    return Array.from(this.templates.values());
  }

  async updateNotificationTemplate(templateId: string, updates: Partial<NotificationTemplate>): Promise<boolean> {
    const template = this.templates.get(templateId);
    if (!template) return false;

    const updatedTemplate = { ...template, ...updates };
    this.templates.set(templateId, updatedTemplate);
    this.saveTemplates();

    return true;
  }

  async deleteNotificationTemplate(templateId: string): Promise<boolean> {
    const deleted = this.templates.delete(templateId);
    if (deleted) {
      this.saveTemplates();
    }
    return deleted;
  }

  async sendNotificationFromTemplate(
    templateId: string,
    variables: Record<string, string> = {}
  ): Promise<string | null> {
    const template = this.templates.get(templateId);
    if (!template) return null;

    // Replace variables in title and message
    let title = template.title;
    let message = template.message;

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      title = title.replace(regex, value);
      message = message.replace(regex, value);
    }

    return await this.sendNotification({
      type: template.type,
      title,
      message,
      action: template.action ? {
        label: template.action.label,
        onClick: () => {
          if (template.action?.url) {
            window.open(template.action.url, '_blank');
          }
        }
      } : undefined
    });
  }

  async testNotification(type: NotificationItem['type'] = 'info'): Promise<string> {
    return await this.sendNotification({
      type,
      title: 'Test Notification',
      message: `This is a test ${type} notification to verify your settings are working correctly.`,
    });
  }

  async getNotificationStats(): Promise<{
    totalSent: number;
    totalRead: number;
    totalDeleted: number;
    byType: Record<string, number>;
    byCategory: Record<string, number>;
    averageResponseTime: number;
  }> {
    // In a real implementation, these would come from the database
    return {
      totalSent: 0,
      totalRead: 0,
      totalDeleted: 0,
      byType: {},
      byCategory: {},
      averageResponseTime: 0
    };
  }

  // Private methods
  private async processNotificationQueue(): Promise<void> {
    if (this.isProcessing || this.notificationQueue.length === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      while (this.notificationQueue.length > 0) {
        const notification = this.notificationQueue.shift();
        if (notification) {
          await this.displayNotification(notification);
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private async displayNotification(notification: NotificationItem): Promise<void> {
    try {
      // Desktop notification
      if (this.settings.desktopEnabled && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          const desktopNotification = new Notification(notification.title, {
            body: notification.message,
            icon: '/assets/icon.png',
            tag: notification.id,
          });

          desktopNotification.onclick = () => {
            if (notification.action) {
              notification.action.onClick();
            }
            window.focus();
            desktopNotification.close();
          };

          // Auto-close after 5 seconds
          setTimeout(() => desktopNotification.close(), 5000);
        } else if (Notification.permission !== 'denied') {
          await Notification.requestPermission();
        }
      }

      // Sound notification
      if (this.settings.soundEnabled) {
        this.playNotificationSound(notification.type);
      }

      // Email notification (would integrate with email service)
      if (this.settings.emailEnabled) {
        console.log('Email notification would be sent:', notification);
      }

      // Push notification (would integrate with push service)
      if (this.settings.pushEnabled) {
        console.log('Push notification would be sent:', notification);
      }

      // Store in database for history (in real implementation)
      console.log('Notification displayed:', notification);

    } catch (error) {
      console.error('Failed to display notification:', error);
    }
  }

  private playNotificationSound(type: NotificationItem['type']): void {
    try {
      // Create audio context and play appropriate sound
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Different frequencies for different notification types
      const frequencies = {
        success: 800,
        error: 400,
        warning: 600,
        info: 700
      };

      oscillator.frequency.setValueAtTime(frequencies[type] || 700, audioContext.currentTime);
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (error) {
      console.warn('Could not play notification sound:', error);
    }
  }

  private isInQuietHours(): boolean {
    if (!this.settings.quietHours.enabled) return false;

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    const [startHour, startMinute] = this.settings.quietHours.start.split(':').map(Number);
    const [endHour, endMinute] = this.settings.quietHours.end.split(':').map(Number);

    const startTime = startHour * 60 + startMinute;
    const endTime = endHour * 60 + endMinute;

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      // Quiet hours span midnight
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  private isCategoryEnabled(type: NotificationItem['type']): boolean {
    // Map notification types to categories
    const typeToCategory = {
      success: 'system',
      error: 'system',
      warning: 'system',
      info: 'system'
    };

    const category = typeToCategory[type];
    return this.settings.categories[category as keyof typeof this.settings.categories] ?? true;
  }

  private getDefaultSettings(): NotificationSettings {
    return {
      enabled: true,
      soundEnabled: true,
      desktopEnabled: true,
      emailEnabled: false,
      pushEnabled: false,
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00'
      },
      categories: {
        tasks: true,
        goals: true,
        habits: true,
        calendar: true,
        system: true
      }
    };
  }

  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('notificationSettings');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.settings = { ...this.getDefaultSettings(), ...parsed };
      }
    } catch (error) {
      console.error('Failed to load notification settings:', error);
      this.settings = this.getDefaultSettings();
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('notificationSettings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save notification settings:', error);
    }
  }

  private initializeTemplates(): void {
    // Default notification templates
    const defaultTemplates: NotificationTemplate[] = [
      {
        id: 'task-due',
        name: 'Task Due Reminder',
        type: 'warning',
        title: 'Task Due Soon',
        message: 'Your task "{{taskTitle}}" is due in {{timeRemaining}}.',
        variables: ['taskTitle', 'timeRemaining']
      },
      {
        id: 'goal-milestone',
        name: 'Goal Milestone',
        type: 'success',
        title: 'Goal Milestone Reached! 🎉',
        message: 'Congratulations! You\'ve reached {{milestone}} for {{goalTitle}}.',
        variables: ['milestone', 'goalTitle']
      },
      {
        id: 'habit-streak',
        name: 'Habit Streak',
        type: 'info',
        title: 'Habit Streak! 🔥',
        message: 'You\'ve maintained your "{{habitTitle}}" habit for {{streakCount}} days!',
        variables: ['habitTitle', 'streakCount']
      },
      {
        id: 'focus-complete',
        name: 'Focus Session Complete',
        type: 'success',
        title: 'Focus Session Complete',
        message: 'Great work! Your {{duration}}-minute focus session is complete.',
        variables: ['duration']
      },
      {
        id: 'system-update',
        name: 'System Update',
        type: 'info',
        title: 'System Update Available',
        message: 'A new version of the Productivity Toolkit is available. {{version}}',
        variables: ['version']
      }
    ];

    defaultTemplates.forEach(template => {
      this.templates.set(template.id, template);
    });

    this.loadTemplates();
  }

  private loadTemplates(): void {
    try {
      const saved = localStorage.getItem('notificationTemplates');
      if (saved) {
        const parsed = JSON.parse(saved);
        Object.values(parsed).forEach((template: any) => {
          this.templates.set(template.id, template);
        });
      }
    } catch (error) {
      console.error('Failed to load notification templates:', error);
    }
  }

  private saveTemplates(): void {
    try {
      const templatesObject = Object.fromEntries(this.templates);
      localStorage.setItem('notificationTemplates', JSON.stringify(templatesObject));
    } catch (error) {
      console.error('Failed to save notification templates:', error);
    }
  }
}
