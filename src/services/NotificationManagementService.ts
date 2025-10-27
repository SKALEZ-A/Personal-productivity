import { Notification, NotificationPreferences, NotificationSchedule, NotificationTemplate, NotificationChannel } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface NotificationQueueItem {
  id: string;
  notification: Notification;
  scheduledFor: Date;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  channels: NotificationChannel[];
  retryCount: number;
  maxRetries: number;
}

export interface NotificationAnalytics {
  totalSent: number;
  totalDelivered: number;
  totalRead: number;
  deliveryRate: number;
  readRate: number;
  averageResponseTime: number;
  channelPerformance: Record<NotificationChannel, {
    sent: number;
    delivered: number;
    read: number;
    deliveryRate: number;
    readRate: number;
  }>;
  peakHours: number[];
  userEngagement: {
    optOutRate: number;
    unsubscribeRate: number;
    spamReports: number;
  };
}

export interface NotificationRule {
  id: string;
  name: string;
  trigger: {
    event: string;
    conditions: Record<string, any>;
  };
  template: string;
  channels: NotificationChannel[];
  schedule?: NotificationSchedule;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  cooldown: number; // minutes between notifications of same type
  enabled: boolean;
}

export interface NotificationCampaign {
  id: string;
  name: string;
  description: string;
  targetUsers: string[]; // user IDs or segments
  template: NotificationTemplate;
  schedule: NotificationSchedule;
  status: 'draft' | 'scheduled' | 'running' | 'completed' | 'cancelled';
  progress: {
    total: number;
    sent: number;
    delivered: number;
    read: number;
  };
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

export class NotificationManagementService {
  private notifications: Notification[] = [];
  private queue: NotificationQueueItem[] = [];
  private rules: NotificationRule[] = [];
  private campaigns: NotificationCampaign[] = [];
  private templates: NotificationTemplate[] = [];
  private processingInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.loadNotifications();
    this.loadQueue();
    this.loadRules();
    this.loadCampaigns();
    this.loadTemplates();
    this.initializeDefaultTemplates();
    this.startQueueProcessor();
  }

  // Notification creation and sending
  async createNotification(
    title: string,
    message: string,
    recipientId: string,
    type: Notification['type'],
    priority: Notification['priority'] = 'medium',
    channels: NotificationChannel[] = ['in_app'],
    metadata?: Record<string, any>,
    scheduledFor?: Date
  ): Promise<Notification> {
    const notification: Notification = {
      id: uuidv4(),
      title,
      message,
      type,
      priority,
      recipientId,
      channels,
      status: 'pending',
      createdAt: new Date(),
      scheduledFor,
      metadata,
      readAt: null,
      deliveredAt: null
    };

    this.notifications.push(notification);

    if (scheduledFor) {
      this.addToQueue(notification, scheduledFor, priority, channels);
    } else {
      await this.sendNotification(notification);
    }

    this.saveNotifications();
    return notification;
  }

  async sendNotification(notification: Notification): Promise<boolean> {
    try {
      // Attempt delivery through each channel
      const deliveryPromises = notification.channels.map(channel =>
        this.deliverThroughChannel(notification, channel)
      );

      const results = await Promise.allSettled(deliveryPromises);
      const successfulDeliveries = results.filter(result =>
        result.status === 'fulfilled' && result.value
      ).length;

      if (successfulDeliveries > 0) {
        notification.status = 'delivered';
        notification.deliveredAt = new Date();
        this.saveNotifications();
        return true;
      } else {
        notification.status = 'failed';
        this.saveNotifications();
        return false;
      }
    } catch (error) {
      console.error('Failed to send notification:', error);
      notification.status = 'failed';
      this.saveNotifications();
      return false;
    }
  }

  async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    const notification = this.notifications.find(n =>
      n.id === notificationId && n.recipientId === userId
    );

    if (!notification) return false;

    notification.status = 'read';
    notification.readAt = new Date();
    this.saveNotifications();

    return true;
  }

  async bulkMarkAsRead(notificationIds: string[], userId: string): Promise<number> {
    let markedCount = 0;

    notificationIds.forEach(id => {
      const notification = this.notifications.find(n =>
        n.id === id && n.recipientId === userId
      );

      if (notification && notification.status !== 'read') {
        notification.status = 'read';
        notification.readAt = new Date();
        markedCount++;
      }
    });

    if (markedCount > 0) {
      this.saveNotifications();
    }

    return markedCount;
  }

  // Notification rules and automation
  async createRule(
    name: string,
    trigger: NotificationRule['trigger'],
    templateId: string,
    channels: NotificationChannel[],
    priority: NotificationRule['priority'] = 'medium',
    cooldown: number = 60,
    schedule?: NotificationSchedule
  ): Promise<NotificationRule> {
    const rule: NotificationRule = {
      id: uuidv4(),
      name,
      trigger,
      template: templateId,
      channels,
      schedule,
      priority,
      cooldown,
      enabled: true
    };

    this.rules.push(rule);
    this.saveRules();

    return rule;
  }

  async processEvent(event: string, eventData: Record<string, any>): Promise<void> {
    const matchingRules = this.rules.filter(rule =>
      rule.enabled &&
      rule.trigger.event === event &&
      this.checkRuleConditions(rule.trigger.conditions, eventData)
    );

    for (const rule of matchingRules) {
      await this.executeRule(rule, eventData);
    }
  }

  // Notification campaigns
  async createCampaign(
    name: string,
    description: string,
    targetUsers: string[],
    templateId: string,
    schedule: NotificationSchedule
  ): Promise<NotificationCampaign> {
    const template = this.templates.find(t => t.id === templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    const campaign: NotificationCampaign = {
      id: uuidv4(),
      name,
      description,
      targetUsers,
      template,
      schedule,
      status: 'draft',
      progress: {
        total: targetUsers.length,
        sent: 0,
        delivered: 0,
        read: 0
      },
      createdAt: new Date()
    };

    this.campaigns.push(campaign);
    this.saveCampaigns();

    return campaign;
  }

  async startCampaign(campaignId: string): Promise<boolean> {
    const campaign = this.campaigns.find(c => c.id === campaignId);
    if (!campaign || campaign.status !== 'draft') return false;

    campaign.status = 'running';
    campaign.startedAt = new Date();

    // Schedule notifications for all target users
    const template = campaign.template;
    for (const userId of campaign.targetUsers) {
      const notification = await this.createNotification(
        template.title,
        template.message,
        userId,
        template.type,
        template.priority,
        template.channels,
        { campaignId },
        this.calculateScheduleTime(campaign.schedule)
      );

      campaign.progress.sent++;
    }

    campaign.status = 'completed';
    campaign.completedAt = new Date();
    this.saveCampaigns();

    return true;
  }

  // Notification templates
  async createTemplate(
    name: string,
    title: string,
    message: string,
    type: Notification['type'],
    priority: Notification['priority'] = 'medium',
    channels: NotificationChannel[] = ['in_app'],
    variables: string[] = []
  ): Promise<NotificationTemplate> {
    const template: NotificationTemplate = {
      id: uuidv4(),
      name,
      title,
      message,
      type,
      priority,
      channels,
      variables,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.templates.push(template);
    this.saveTemplates();

    return template;
  }

  async renderTemplate(
    templateId: string,
    variables: Record<string, any> = {}
  ): Promise<{ title: string; message: string } | null> {
    const template = this.templates.find(t => t.id === templateId);
    if (!template) return null;

    const renderedTitle = this.interpolateVariables(template.title, variables);
    const renderedMessage = this.interpolateVariables(template.message, variables);

    return {
      title: renderedTitle,
      message: renderedMessage
    };
  }

  // Queue management
  private addToQueue(
    notification: Notification,
    scheduledFor: Date,
    priority: NotificationQueueItem['priority'],
    channels: NotificationChannel[]
  ): void {
    const queueItem: NotificationQueueItem = {
      id: uuidv4(),
      notification,
      scheduledFor,
      priority,
      channels,
      retryCount: 0,
      maxRetries: 3
    };

    this.queue.push(queueItem);
    this.queue.sort((a, b) => {
      // Sort by priority first, then by scheduled time
      const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) return priorityDiff;

      return a.scheduledFor.getTime() - b.scheduledFor.getTime();
    });

    this.saveQueue();
  }

  private startQueueProcessor(): void {
    this.processingInterval = setInterval(() => {
      this.processQueue();
    }, 10000); // Process every 10 seconds
  }

  private async processQueue(): Promise<void> {
    const now = new Date();
    const itemsToProcess = this.queue.filter(item =>
      item.scheduledFor <= now && item.retryCount < item.maxRetries
    );

    for (const item of itemsToProcess) {
      const success = await this.sendNotification(item.notification);

      if (success) {
        // Remove from queue
        const index = this.queue.indexOf(item);
        if (index !== -1) {
          this.queue.splice(index, 1);
        }
      } else {
        // Increment retry count
        item.retryCount++;
        if (item.retryCount >= item.maxRetries) {
          // Mark as failed and remove from queue
          item.notification.status = 'failed';
          const index = this.queue.indexOf(item);
          if (index !== -1) {
            this.queue.splice(index, 1);
          }
        } else {
          // Schedule retry with exponential backoff
          item.scheduledFor = new Date(now.getTime() + Math.pow(2, item.retryCount) * 60000);
        }
      }
    }

    if (itemsToProcess.length > 0) {
      this.saveQueue();
      this.saveNotifications();
    }
  }

  // Delivery channels
  private async deliverThroughChannel(notification: Notification, channel: NotificationChannel): Promise<boolean> {
    try {
      switch (channel) {
        case 'in_app':
          return await this.deliverInApp(notification);
        case 'email':
          return await this.deliverEmail(notification);
        case 'push':
          return await this.deliverPush(notification);
        case 'sms':
          return await this.deliverSMS(notification);
        case 'webhook':
          return await this.deliverWebhook(notification);
        default:
          return false;
      }
    } catch (error) {
      console.error(`Failed to deliver through ${channel}:`, error);
      return false;
    }
  }

  private async deliverInApp(notification: Notification): Promise<boolean> {
    // Mock in-app delivery - in real implementation, this would use the app's notification system
    console.log('Delivering in-app notification:', notification.title);
    return true;
  }

  private async deliverEmail(notification: Notification): Promise<boolean> {
    // Mock email delivery
    console.log('Sending email notification:', notification.title);
    return true;
  }

  private async deliverPush(notification: Notification): Promise<boolean> {
    // Mock push notification delivery
    console.log('Sending push notification:', notification.title);
    return true;
  }

  private async deliverSMS(notification: Notification): Promise<boolean> {
    // Mock SMS delivery
    console.log('Sending SMS notification:', notification.title);
    return true;
  }

  private async deliverWebhook(notification: Notification): Promise<boolean> {
    // Mock webhook delivery
    console.log('Sending webhook notification:', notification.title);
    return true;
  }

  // Analytics and reporting
  getNotificationAnalytics(userId?: string, dateRange?: { start: Date; end: Date }): NotificationAnalytics {
    let filteredNotifications = this.notifications;

    if (userId) {
      filteredNotifications = filteredNotifications.filter(n => n.recipientId === userId);
    }

    if (dateRange) {
      filteredNotifications = filteredNotifications.filter(n =>
        n.createdAt >= dateRange.start && n.createdAt <= dateRange.end
      );
    }

    const totalSent = filteredNotifications.length;
    const totalDelivered = filteredNotifications.filter(n => n.status === 'delivered' || n.status === 'read').length;
    const totalRead = filteredNotifications.filter(n => n.status === 'read').length;

    const deliveryRate = totalSent > 0 ? (totalDelivered / totalSent) * 100 : 0;
    const readRate = totalDelivered > 0 ? (totalRead / totalDelivered) * 100 : 0;

    // Calculate average response time (time from creation to read)
    const readNotifications = filteredNotifications.filter(n => n.readAt);
    const averageResponseTime = readNotifications.length > 0
      ? readNotifications.reduce((sum, n) =>
          sum + (n.readAt!.getTime() - n.createdAt.getTime()), 0
        ) / readNotifications.length
      : 0;

    // Channel performance
    const channelPerformance: NotificationAnalytics['channelPerformance'] = {
      in_app: { sent: 0, delivered: 0, read: 0, deliveryRate: 0, readRate: 0 },
      email: { sent: 0, delivered: 0, read: 0, deliveryRate: 0, readRate: 0 },
      push: { sent: 0, delivered: 0, read: 0, deliveryRate: 0, readRate: 0 },
      sms: { sent: 0, delivered: 0, read: 0, deliveryRate: 0, readRate: 0 },
      webhook: { sent: 0, delivered: 0, read: 0, deliveryRate: 0, readRate: 0 }
    };

    filteredNotifications.forEach(notification => {
      notification.channels.forEach(channel => {
        channelPerformance[channel].sent++;
        if (notification.status === 'delivered' || notification.status === 'read') {
          channelPerformance[channel].delivered++;
        }
        if (notification.status === 'read') {
          channelPerformance[channel].read++;
        }
      });
    });

    // Calculate rates for each channel
    Object.values(channelPerformance).forEach(perf => {
      perf.deliveryRate = perf.sent > 0 ? (perf.delivered / perf.sent) * 100 : 0;
      perf.readRate = perf.delivered > 0 ? (perf.read / perf.delivered) * 100 : 0;
    });

    // Peak hours analysis
    const peakHours = this.calculatePeakHours(filteredNotifications);

    // User engagement (mock data)
    const userEngagement = {
      optOutRate: 2.5, // 2.5%
      unsubscribeRate: 1.2, // 1.2%
      spamReports: 0.1 // 0.1%
    };

    return {
      totalSent,
      totalDelivered,
      totalRead,
      deliveryRate,
      readRate,
      averageResponseTime,
      channelPerformance,
      peakHours,
      userEngagement
    };
  }

  getNotifications(
    userId: string,
    options: {
      status?: Notification['status'];
      type?: Notification['type'];
      limit?: number;
      offset?: number;
      sortBy?: 'createdAt' | 'priority' | 'readAt';
      sortOrder?: 'asc' | 'desc';
    } = {}
  ): Notification[] {
    const {
      status,
      type,
      limit = 50,
      offset = 0,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = options;

    let filtered = this.notifications.filter(n => n.recipientId === userId);

    if (status) {
      filtered = filtered.filter(n => n.status === status);
    }

    if (type) {
      filtered = filtered.filter(n => n.type === type);
    }

    // Sort
    filtered.sort((a, b) => {
      let aVal: any = a[sortBy];
      let bVal: any = b[sortBy];

      if (sortBy === 'priority') {
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        aVal = priorityOrder[a.priority];
        bVal = priorityOrder[b.priority];
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered.slice(offset, offset + limit);
  }

  // Cleanup and maintenance
  async cleanupOldNotifications(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const oldNotifications = this.notifications.filter(n =>
      n.createdAt < cutoffDate &&
      n.status === 'read' &&
      (!n.readAt || n.readAt < cutoffDate)
    );

    oldNotifications.forEach(notification => {
      const index = this.notifications.indexOf(notification);
      if (index !== -1) {
        this.notifications.splice(index, 1);
      }
    });

    this.saveNotifications();
    return oldNotifications.length;
  }

  // Private helper methods
  private async executeRule(rule: NotificationRule, eventData: Record<string, any>): Promise<void> {
    // Check cooldown
    const lastNotification = this.notifications
      .filter(n => n.recipientId === eventData.userId && n.type === rule.trigger.event)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

    if (lastNotification) {
      const timeSinceLast = Date.now() - lastNotification.createdAt.getTime();
      if (timeSinceLast < rule.cooldown * 60 * 1000) {
        return; // Still in cooldown
      }
    }

    // Render template
    const rendered = await this.renderTemplate(rule.template, eventData);
    if (!rendered) return;

    // Create notification
    await this.createNotification(
      rendered.title,
      rendered.message,
      eventData.userId,
      'system',
      rule.priority,
      rule.channels,
      { ruleId: rule.id, eventData },
      rule.schedule ? this.calculateScheduleTime(rule.schedule) : undefined
    );
  }

  private checkRuleConditions(conditions: Record<string, any>, eventData: Record<string, any>): boolean {
    return Object.entries(conditions).every(([key, expectedValue]) => {
      const actualValue = eventData[key];
      return actualValue === expectedValue;
    });
  }

  private interpolateVariables(template: string, variables: Record<string, any>): string {
    let result = template;
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`\\$\\{${key}\\}`, 'g');
      result = result.replace(regex, String(value));
    });
    return result;
  }

  private calculateScheduleTime(schedule: NotificationSchedule): Date {
    const now = new Date();
    let scheduledTime = new Date(now);

    if (schedule.type === 'immediate') {
      return now;
    }

    if (schedule.type === 'delayed') {
      scheduledTime.setMinutes(scheduledTime.getMinutes() + (schedule.delayMinutes || 0));
    }

    if (schedule.type === 'specific_time') {
      const [hours, minutes] = schedule.time!.split(':').map(Number);
      scheduledTime.setHours(hours, minutes, 0, 0);

      // If the time has already passed today, schedule for tomorrow
      if (scheduledTime <= now) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }
    }

    return scheduledTime;
  }

  private calculatePeakHours(notifications: Notification[]): number[] {
    const hourlyCounts: Record<number, number> = {};

    notifications.forEach(notification => {
      const hour = notification.createdAt.getHours();
      hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;
    });

    return Object.entries(hourlyCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));
  }

  private initializeDefaultTemplates(): void {
    if (this.templates.length === 0) {
      this.templates = [
        {
          id: 'task-due-soon',
          name: 'Task Due Soon',
          title: 'Task Due Soon: ${taskTitle}',
          message: 'Your task "${taskTitle}" is due on ${dueDate}. Don\'t forget to complete it!',
          type: 'reminder',
          priority: 'medium',
          channels: ['in_app', 'push'],
          variables: ['taskTitle', 'dueDate'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: 'habit-streak',
          name: 'Habit Streak Reminder',
          title: 'Habit Streak Alert',
          message: 'You\'re on a ${streakCount} day streak for ${habitName}! Keep it up!',
          type: 'achievement',
          priority: 'low',
          channels: ['in_app'],
          variables: ['streakCount', 'habitName'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: 'goal-milestone',
          name: 'Goal Milestone Reached',
          title: 'Milestone Achieved! 🎉',
          message: 'Congratulations! You\'ve reached ${milestoneName} for your goal "${goalTitle}".',
          type: 'achievement',
          priority: 'high',
          channels: ['in_app', 'push'],
          variables: ['milestoneName', 'goalTitle'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: 'meeting-reminder',
          name: 'Meeting Reminder',
          title: 'Upcoming Meeting: ${meetingTitle}',
          message: 'You have a meeting "${meetingTitle}" scheduled for ${meetingTime}.',
          type: 'reminder',
          priority: 'medium',
          channels: ['in_app', 'push', 'email'],
          variables: ['meetingTitle', 'meetingTime'],
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];

      this.saveTemplates();
    }
  }

  // Persistence methods
  private saveNotifications(): void {
    try {
      // Keep only last 1000 notifications per user to prevent storage bloat
      const notificationsByUser = new Map<string, Notification[]>();

      this.notifications.forEach(notification => {
        if (!notificationsByUser.has(notification.recipientId)) {
          notificationsByUser.set(notification.recipientId, []);
        }
        notificationsByUser.get(notification.recipientId)!.push(notification);
      });

      const limitedNotifications: Notification[] = [];
      notificationsByUser.forEach(notifications => {
        notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        limitedNotifications.push(...notifications.slice(0, 1000));
      });

      this.notifications = limitedNotifications;
      localStorage.setItem('notifications', JSON.stringify(this.notifications));
    } catch (error) {
      console.error('Failed to save notifications:', error);
    }
  }

  private loadNotifications(): void {
    try {
      const data = localStorage.getItem('notifications');
      if (data) {
        const parsed = JSON.parse(data);
        this.notifications = parsed.map((notification: any) => ({
          ...notification,
          createdAt: new Date(notification.createdAt),
          scheduledFor: notification.scheduledFor ? new Date(notification.scheduledFor) : undefined,
          deliveredAt: notification.deliveredAt ? new Date(notification.deliveredAt) : undefined,
          readAt: notification.readAt ? new Date(notification.readAt) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
      this.notifications = [];
    }
  }

  private saveQueue(): void {
    try {
      localStorage.setItem('notificationQueue', JSON.stringify(this.queue));
    } catch (error) {
      console.error('Failed to save notification queue:', error);
    }
  }

  private loadQueue(): void {
    try {
      const data = localStorage.getItem('notificationQueue');
      if (data) {
        const parsed = JSON.parse(data);
        this.queue = parsed.map((item: any) => ({
          ...item,
          scheduledFor: new Date(item.scheduledFor)
        }));
      }
    } catch (error) {
      console.error('Failed to load notification queue:', error);
      this.queue = [];
    }
  }

  private saveRules(): void {
    try {
      localStorage.setItem('notificationRules', JSON.stringify(this.rules));
    } catch (error) {
      console.error('Failed to save notification rules:', error);
    }
  }

  private loadRules(): void {
    try {
      const data = localStorage.getItem('notificationRules');
      if (data) {
        this.rules = JSON.parse(data);
      }
    } catch (error) {
      console.error('Failed to load notification rules:', error);
      this.rules = [];
    }
  }

  private saveCampaigns(): void {
    try {
      localStorage.setItem('notificationCampaigns', JSON.stringify(this.campaigns));
    } catch (error) {
      console.error('Failed to save notification campaigns:', error);
    }
  }

  private loadCampaigns(): void {
    try {
      const data = localStorage.getItem('notificationCampaigns');
      if (data) {
        const parsed = JSON.parse(data);
        this.campaigns = parsed.map((campaign: any) => ({
          ...campaign,
          createdAt: new Date(campaign.createdAt),
          startedAt: campaign.startedAt ? new Date(campaign.startedAt) : undefined,
          completedAt: campaign.completedAt ? new Date(campaign.completedAt) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load notification campaigns:', error);
      this.campaigns = [];
    }
  }

  private saveTemplates(): void {
    try {
      localStorage.setItem('notificationTemplates', JSON.stringify(this.templates));
    } catch (error) {
      console.error('Failed to save notification templates:', error);
    }
  }

  private loadTemplates(): void {
    try {
      const data = localStorage.getItem('notificationTemplates');
      if (data) {
        const parsed = JSON.parse(data);
        this.templates = parsed.map((template: any) => ({
          ...template,
          createdAt: new Date(template.createdAt),
          updatedAt: new Date(template.updatedAt)
        }));
      }
    } catch (error) {
      console.error('Failed to load notification templates:', error);
      this.templates = [];
    }
  }

  // Cleanup
  destroy(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }
  }
}