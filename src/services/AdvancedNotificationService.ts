import { User, Task, Project, Habit, Goal } from '../types';
import { EventEmitter } from 'events';

export interface NotificationTemplate {
  id: string;
  name: string;
  category: 'task' | 'project' | 'habit' | 'goal' | 'system' | 'social' | 'marketing';
  type: 'email' | 'push' | 'sms' | 'in_app' | 'slack' | 'webhook';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  subject?: string;
  content: {
    text: string;
    html?: string;
    variables: Record<string, {
      type: 'string' | 'number' | 'date' | 'boolean' | 'array' | 'object';
      description: string;
      required: boolean;
      default?: any;
    }>;
  };
  triggers: NotificationTrigger[];
  conditions: NotificationCondition[];
  scheduling: {
    immediate: boolean;
    delay?: number; // minutes
    schedule?: string; // cron expression
    timezone?: string;
  };
  personalization: {
    segments: string[];
    preferences: string[];
    frequency: {
      limit: number;
      period: 'hour' | 'day' | 'week' | 'month';
    };
  };
  analytics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    converted: number;
    bounced: number;
    complained: number;
  };
}

export interface NotificationTrigger {
  event: string;
  conditions: NotificationCondition[];
  debounce?: {
    window: number; // minutes
    maxOccurrences: number;
  };
  throttle?: {
    limit: number;
    period: number; // minutes
  };
}

export interface NotificationCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'matches' | 'in' | 'not_in' | 'between';
  value: any;
  conjunction: 'and' | 'or';
  negate: boolean;
}

export interface NotificationChannel {
  id: string;
  type: 'email' | 'push' | 'sms' | 'in_app' | 'slack' | 'webhook';
  name: string;
  config: {
    enabled: boolean;
    provider: string;
    credentials: Record<string, string>;
    settings: Record<string, any>;
  };
  limits: {
    rate: number; // messages per minute
    daily: number; // messages per day
    monthly: number; // messages per month
  };
  status: 'active' | 'inactive' | 'error';
  metrics: {
    sent: number;
    delivered: number;
    failed: number;
    lastUsed: Date;
  };
}

export interface NotificationQueue {
  id: string;
  notificationId: string;
  userId: string;
  channel: string;
  priority: number;
  scheduledAt: Date;
  expiresAt?: Date;
  attempts: number;
  maxAttempts: number;
  status: 'queued' | 'sending' | 'sent' | 'delivered' | 'failed' | 'cancelled';
  error?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationPreferences {
  userId: string;
  categories: Record<string, {
    enabled: boolean;
    channels: string[];
    frequency: 'immediate' | 'hourly' | 'daily' | 'weekly' | 'never';
    quietHours: {
      enabled: boolean;
      start: string; // HH:MM
      end: string; // HH:MM
      timezone: string;
    };
  }>;
  global: {
    doNotDisturb: boolean;
    timezone: string;
    language: string;
  };
  subscriptions: {
    topics: string[];
    lists: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationCampaign {
  id: string;
  name: string;
  description: string;
  type: 'one_time' | 'recurring' | 'a_b_test' | 'drip';
  status: 'draft' | 'scheduled' | 'running' | 'paused' | 'completed' | 'cancelled';
  target: {
    segment: string;
    filters: NotificationCondition[];
    exclude: string[]; // user IDs or segments
    sampleSize?: number; // for A/B testing
  };
  content: {
    templateId: string;
    variables: Record<string, any>;
    variants?: Array<{
      name: string;
      variables: Record<string, any>;
      weight: number;
    }>;
  };
  schedule: {
    startDate: Date;
    endDate?: Date;
    timezone: string;
    recurrence?: string; // cron expression
  };
  channels: string[];
  goals: Array<{
    type: 'open' | 'click' | 'convert' | 'unsubscribe';
    target: number;
    current: number;
  }>;
  analytics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    converted: number;
    bounced: number;
    unsubscribed: number;
    revenue?: number;
  };
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationAnalytics {
  period: { start: Date; end: Date };
  overview: {
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalClicked: number;
    totalBounced: number;
    overallRate: {
      delivery: number;
      open: number;
      click: number;
      conversion: number;
    };
  };
  channels: Record<string, {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
    rates: {
      delivery: number;
      open: number;
      click: number;
    };
  }>;
  campaigns: Array<{
    campaignId: string;
    campaignName: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    converted: number;
    performance: number;
  }>;
  trends: {
    daily: Array<{ date: string; sent: number; delivered: number; opened: number }>;
    hourly: Array<{ hour: number; sent: number; delivered: number; opened: number }>;
    topPerforming: {
      templates: Array<{ id: string; name: string; performance: number }>;
      times: Array<{ time: string; performance: number }>;
      segments: Array<{ segment: string; performance: number }>;
    };
  };
  recommendations: Array<{
    type: 'optimization' | 'engagement' | 'delivery';
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    expectedImpact: number;
    action: string;
  }>;
}

export class AdvancedNotificationService extends EventEmitter {
  private templates: Map<string, NotificationTemplate> = new Map();
  private channels: Map<string, NotificationChannel> = new Map();
  private queue: NotificationQueue[] = [];
  private preferences: Map<string, NotificationPreferences> = new Map();
  private campaigns: Map<string, NotificationCampaign> = new Map();
  private analytics: NotificationAnalytics[] = [];

  constructor() {
    super();
    this.initializeDefaultTemplates();
    this.initializeDefaultChannels();
    this.startQueueProcessor();
    this.startCampaignScheduler();
  }

  // Template Management
  async createTemplate(template: Omit<NotificationTemplate, 'id' | 'analytics'>): Promise<NotificationTemplate> {
    const notificationTemplate: NotificationTemplate = {
      ...template,
      id: `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      analytics: {
        sent: 0,
        delivered: 0,
        opened: 0,
        clicked: 0,
        converted: 0,
        bounced: 0,
        complained: 0
      }
    };

    this.templates.set(notificationTemplate.id, notificationTemplate);
    return notificationTemplate;
  }

  async updateTemplate(templateId: string, updates: Partial<NotificationTemplate>): Promise<void> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    Object.assign(template, updates);
  }

  getTemplate(templateId: string): NotificationTemplate | null {
    return this.templates.get(templateId) || null;
  }

  getTemplates(category?: string): NotificationTemplate[] {
    const templates = Array.from(this.templates.values());

    if (category) {
      return templates.filter(t => t.category === category);
    }

    return templates;
  }

  // Channel Management
  async createChannel(channel: Omit<NotificationChannel, 'id' | 'status' | 'metrics'>): Promise<NotificationChannel> {
    const notificationChannel: NotificationChannel = {
      ...channel,
      id: `channel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      status: 'active',
      metrics: {
        sent: 0,
        delivered: 0,
        failed: 0,
        lastUsed: new Date()
      }
    };

    this.channels.set(notificationChannel.id, notificationChannel);
    return notificationChannel;
  }

  getChannel(channelId: string): NotificationChannel | null {
    return this.channels.get(channelId) || null;
  }

  getChannels(type?: string): NotificationChannel[] {
    const channels = Array.from(this.channels.values());

    if (type) {
      return channels.filter(c => c.type === type);
    }

    return channels;
  }

  // Notification Sending
  async sendNotification(templateId: string, userId: string, variables: Record<string, any> = {}, options: {
    channels?: string[];
    priority?: NotificationTemplate['priority'];
    schedule?: Date;
  } = {}): Promise<string[]> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    const preferences = this.preferences.get(userId);
    if (preferences?.global.doNotDisturb) {
      return []; // User has DND enabled
    }

    // Determine channels to use
    const channels = options.channels || template.type === 'in_app' ? ['in_app'] :
                    template.type === 'email' ? ['email'] :
                    ['push', 'email']; // Default fallback

    // Check user preferences and frequency limits
    const allowedChannels = this.filterAllowedChannels(channels, template.category, preferences);

    if (allowedChannels.length === 0) {
      return []; // No channels allowed for this user
    }

    // Interpolate template content
    const content = this.interpolateTemplate(template, variables);

    // Create notification queue items
    const notificationIds: string[] = [];

    for (const channelId of allowedChannels) {
      const channel = this.channels.get(channelId);
      if (!channel || !channel.config.enabled) continue;

      const scheduledAt = options.schedule || new Date();

      const queueItem: NotificationQueue = {
        id: `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        notificationId: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId,
        channel: channelId,
        priority: this.getPriorityValue(options.priority || template.priority),
        scheduledAt,
        attempts: 0,
        maxAttempts: 3,
        status: 'queued',
        metadata: {
          templateId,
          variables,
          content,
          category: template.category
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      this.queue.push(queueItem);
      notificationIds.push(queueItem.notificationId);

      // Update template analytics
      template.analytics.sent++;
    }

    this.emit('notificationQueued', { templateId, userId, channels: allowedChannels, notificationIds });
    return notificationIds;
  }

  // Bulk Notification Sending
  async sendBulkNotification(templateId: string, userIds: string[], variables: Record<string, any> = {}, options: {
    batchSize?: number;
    delay?: number; // ms between batches
  } = {}): Promise<string[]> {
    const batchSize = options.batchSize || 100;
    const delay = options.delay || 1000;
    const allNotificationIds: string[] = [];

    for (let i = 0; i < userIds.length; i += batchSize) {
      const batch = userIds.slice(i, i + batchSize);
      const batchPromises = batch.map(userId =>
        this.sendNotification(templateId, userId, variables)
      );

      const batchResults = await Promise.all(batchPromises);
      allNotificationIds.push(...batchResults.flat());

      if (i + batchSize < userIds.length) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    return allNotificationIds;
  }

  // Campaign Management
  async createCampaign(campaign: Omit<NotificationCampaign, 'id' | 'status' | 'createdAt' | 'updatedAt'>): Promise<NotificationCampaign> {
    const notificationCampaign: NotificationCampaign = {
      ...campaign,
      id: `campaign_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      status: 'draft',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.campaigns.set(notificationCampaign.id, notificationCampaign);
    return notificationCampaign;
  }

  async startCampaign(campaignId: string): Promise<void> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error(`Campaign ${campaignId} not found`);
    }

    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
      throw new Error(`Campaign ${campaignId} cannot be started`);
    }

    campaign.status = 'running';
    campaign.updatedAt = new Date();

    // Get target users
    const targetUsers = await this.getCampaignTargetUsers(campaign);

    // Send notifications
    const variables = campaign.content.variables;
    const channels = campaign.channels;

    for (const userId of targetUsers) {
      await this.sendNotification(campaign.content.templateId, userId, variables, { channels });
    }

    this.emit('campaignStarted', campaign);
  }

  // User Preferences
  async setUserPreferences(userId: string, preferences: Omit<NotificationPreferences, 'userId' | 'createdAt' | 'updatedAt'>): Promise<void> {
    const userPreferences: NotificationPreferences = {
      ...preferences,
      userId,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.preferences.set(userId, userPreferences);
  }

  getUserPreferences(userId: string): NotificationPreferences | null {
    return this.preferences.get(userId) || null;
  }

  // Event Handling
  async handleEvent(event: string, data: any): Promise<void> {
    // Check all templates for matching triggers
    for (const template of this.templates.values()) {
      for (const trigger of template.triggers) {
        if (trigger.event === event) {
          // Check trigger conditions
          const conditionsMet = await this.evaluateConditions(trigger.conditions, data);
          if (conditionsMet) {
            // Apply debounce/throttle if configured
            if (await this.shouldTriggerNotification(trigger, data)) {
              const userId = data.userId || data.recipientId;
              if (userId) {
                await this.sendNotification(template.id, userId, data);
              }
            }
          }
        }
      }
    }
  }

  // Analytics
  async getNotificationAnalytics(period: { start: Date; end: Date }): Promise<NotificationAnalytics> {
    // Aggregate analytics data
    const analytics: NotificationAnalytics = {
      period,
      overview: {
        totalSent: 0,
        totalDelivered: 0,
        totalOpened: 0,
        totalClicked: 0,
        totalBounced: 0,
        overallRate: {
          delivery: 0,
          open: 0,
          click: 0,
          conversion: 0
        }
      },
      channels: {},
      campaigns: [],
      trends: {
        daily: [],
        hourly: [],
        topPerforming: {
          templates: [],
          times: [],
          segments: []
        }
      },
      recommendations: []
    };

    // Calculate from templates and campaigns
    for (const template of this.templates.values()) {
      analytics.overview.totalSent += template.analytics.sent;
      analytics.overview.totalDelivered += template.analytics.delivered;
      analytics.overview.totalOpened += template.analytics.opened;
      analytics.overview.totalClicked += template.analytics.clicked;
      analytics.overview.totalBounced += template.analytics.bounced;
    }

    // Calculate rates
    if (analytics.overview.totalSent > 0) {
      analytics.overview.overallRate.delivery = (analytics.overview.totalDelivered / analytics.overview.totalSent) * 100;
      analytics.overview.overallRate.open = (analytics.overview.totalOpened / analytics.overview.totalSent) * 100;
      analytics.overview.overallRate.click = (analytics.overview.totalClicked / analytics.overview.totalSent) * 100;
    }

    // Generate recommendations
    analytics.recommendations = this.generateNotificationRecommendations(analytics);

    return analytics;
  }

  // Private helper methods
  private initializeDefaultTemplates(): void {
    const defaultTemplates: Array<Omit<NotificationTemplate, 'id' | 'analytics'>> = [
      {
        name: 'Task Due Reminder',
        category: 'task',
        type: 'push',
        priority: 'normal',
        content: {
          text: 'Task "{{taskTitle}}" is due {{dueTime}}',
          variables: {
            taskTitle: { type: 'string', description: 'Task title', required: true },
            dueTime: { type: 'string', description: 'Due time', required: true },
            projectName: { type: 'string', description: 'Project name', required: false }
          }
        },
        triggers: [{
          event: 'task.due_soon',
          conditions: []
        }],
        conditions: [],
        scheduling: {
          immediate: false,
          delay: 60 // 1 hour before due
        },
        personalization: {
          segments: ['active_users'],
          preferences: ['task_reminders'],
          frequency: { limit: 3, period: 'day' }
        }
      },
      {
        name: 'Habit Streak Achievement',
        category: 'habit',
        type: 'in_app',
        priority: 'low',
        content: {
          text: '🎉 Congratulations! You\'ve maintained "{{habitName}}" for {{streakDays}} days!',
          variables: {
            habitName: { type: 'string', description: 'Habit name', required: true },
            streakDays: { type: 'number', description: 'Streak length', required: true }
          }
        },
        triggers: [{
          event: 'habit.streak_milestone',
          conditions: []
        }],
        conditions: [],
        scheduling: {
          immediate: true
        },
        personalization: {
          segments: ['habit_trackers'],
          preferences: ['achievement_notifications'],
          frequency: { limit: 5, period: 'day' }
        }
      },
      {
        name: 'Weekly Progress Report',
        category: 'system',
        type: 'email',
        priority: 'low',
        subject: 'Your Weekly Productivity Report',
        content: {
          text: 'Here\'s your productivity summary for the week: {{summary}}',
          html: '<h2>Weekly Report</h2><p>{{summary}}</p>',
          variables: {
            summary: { type: 'string', description: 'Weekly summary', required: true },
            completedTasks: { type: 'number', description: 'Tasks completed', required: false },
            habitScore: { type: 'number', description: 'Habit adherence score', required: false }
          }
        },
        triggers: [{
          event: 'system.weekly_report',
          conditions: []
        }],
        conditions: [],
        scheduling: {
          immediate: false,
          schedule: '0 9 * * 1' // Every Monday at 9 AM
        },
        personalization: {
          segments: ['all_users'],
          preferences: ['weekly_reports'],
          frequency: { limit: 1, period: 'week' }
        }
      }
    ];

    defaultTemplates.forEach(template => {
      this.createTemplate(template);
    });
  }

  private initializeDefaultChannels(): void {
    const defaultChannels: Array<Omit<NotificationChannel, 'id' | 'status' | 'metrics'>> = [
      {
        type: 'in_app',
        name: 'In-App Notifications',
        config: {
          enabled: true,
          provider: 'internal',
          credentials: {},
          settings: {}
        },
        limits: {
          rate: 100,
          daily: 1000,
          monthly: 30000
        }
      },
      {
        type: 'push',
        name: 'Push Notifications',
        config: {
          enabled: true,
          provider: 'internal',
          credentials: {},
          settings: {}
        },
        limits: {
          rate: 50,
          daily: 500,
          monthly: 15000
        }
      },
      {
        type: 'email',
        name: 'Email Notifications',
        config: {
          enabled: true,
          provider: 'internal',
          credentials: {},
          settings: {}
        },
        limits: {
          rate: 20,
          daily: 200,
          monthly: 6000
        }
      }
    ];

    defaultChannels.forEach(channel => {
      this.createChannel(channel);
    });
  }

  private startQueueProcessor(): void {
    // Process notification queue every 10 seconds
    setInterval(async () => {
      await this.processNotificationQueue();
    }, 10000);
  }

  private startCampaignScheduler(): void {
    // Check for campaign schedules every minute
    setInterval(async () => {
      await this.processCampaignSchedules();
    }, 60000);
  }

  private async processNotificationQueue(): Promise<void> {
    const now = new Date();
    const pendingItems = this.queue.filter(item =>
      item.status === 'queued' && item.scheduledAt <= now
    );

    for (const item of pendingItems) {
      try {
        item.status = 'sending';
        item.attempts++;
        item.updatedAt = new Date();

        const channel = this.channels.get(item.channel);
        if (!channel) {
          item.status = 'failed';
          item.error = 'Channel not found';
          continue;
        }

        // Send notification via channel
        const success = await this.sendViaChannel(channel, item);

        if (success) {
          item.status = 'sent';
          channel.metrics.sent++;
          channel.metrics.lastUsed = new Date();
        } else {
          item.status = 'failed';
          item.error = 'Channel delivery failed';
          channel.metrics.failed++;
        }

      } catch (error) {
        item.status = 'failed';
        item.error = error instanceof Error ? error.message : 'Unknown error';

        if (item.attempts < item.maxAttempts) {
          // Schedule retry
          item.scheduledAt = new Date(now.getTime() + Math.pow(2, item.attempts) * 60000); // Exponential backoff
          item.status = 'queued';
        }
      }
    }

    // Clean up old queue items (keep last 1000)
    if (this.queue.length > 1000) {
      this.queue = this.queue.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 1000);
    }
  }

  private async processCampaignSchedules(): Promise<void> {
    const now = new Date();

    for (const campaign of this.campaigns.values()) {
      if (campaign.status === 'scheduled' && campaign.schedule.startDate <= now) {
        await this.startCampaign(campaign.id);
      }
    }
  }

  private filterAllowedChannels(channels: string[], category: string, preferences?: NotificationPreferences): string[] {
    if (!preferences) return channels;

    const categoryPrefs = preferences.categories[category];
    if (!categoryPrefs?.enabled) return [];

    return channels.filter(channel => categoryPrefs.channels.includes(channel));
  }

  private interpolateTemplate(template: NotificationTemplate, variables: Record<string, any>): any {
    let content = { ...template.content };

    // Interpolate text
    content.text = this.interpolateString(content.text, variables);

    // Interpolate HTML if present
    if (content.html) {
      content.html = this.interpolateString(content.html, variables);
    }

    // Interpolate subject if present
    if (template.subject) {
      content.subject = this.interpolateString(template.subject, variables);
    }

    return content;
  }

  private interpolateString(template: string, variables: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return variables[key] !== undefined ? String(variables[key]) : match;
    });
  }

  private getPriorityValue(priority: NotificationTemplate['priority']): number {
    const priorities = { low: 1, normal: 2, high: 3, urgent: 4 };
    return priorities[priority];
  }

  private async evaluateConditions(conditions: NotificationCondition[], data: any): Promise<boolean> {
    // Simple condition evaluation
    return conditions.length === 0 || conditions.every(condition => {
      const value = data[condition.field];
      let result = false;

      switch (condition.operator) {
        case 'equals':
          result = value === condition.value;
          break;
        case 'contains':
          result = String(value).includes(String(condition.value));
          break;
        case 'greater_than':
          result = Number(value) > Number(condition.value);
          break;
        // Add more operators as needed
      }

      return condition.negate ? !result : result;
    });
  }

  private async shouldTriggerNotification(trigger: NotificationTrigger, data: any): Promise<boolean> {
    // Check debounce and throttle logic
    // Simplified implementation
    return true;
  }

  private async sendViaChannel(channel: NotificationChannel, item: NotificationQueue): Promise<boolean> {
    try {
      // Mock channel sending
      console.log(`Sending notification via ${channel.type}: ${item.metadata.content.text}`);

      // Simulate delivery
      await new Promise(resolve => setTimeout(resolve, 100));

      item.status = 'delivered';
      channel.metrics.delivered++;

      return true;
    } catch (error) {
      return false;
    }
  }

  private async getCampaignTargetUsers(campaign: NotificationCampaign): Promise<string[]> {
    // Mock user targeting - in real implementation, this would query user database
    return ['user1', 'user2', 'user3'];
  }

  private generateNotificationRecommendations(analytics: NotificationAnalytics): NotificationAnalytics['recommendations'] {
    const recommendations = [];

    if (analytics.overview.overallRate.delivery < 90) {
      recommendations.push({
        type: 'delivery',
        priority: 'high',
        title: 'Improve Delivery Rates',
        description: `Delivery rate is ${analytics.overview.overallRate.delivery.toFixed(1)}%. Consider checking email reputation and list hygiene.`,
        expectedImpact: 15,
        action: 'Review bounce rates and clean email lists'
      });
    }

    if (analytics.overview.overallRate.open < 30) {
      recommendations.push({
        type: 'engagement',
        priority: 'medium',
        title: 'Increase Open Rates',
        description: `Open rate is ${analytics.overview.overallRate.open.toFixed(1)}%. Focus on subject lines and sender reputation.`,
        expectedImpact: 25,
        action: 'A/B test subject lines and send times'
      });
    }

    return recommendations;
  }

  // Public API methods
  getQueueStatus(): { queued: number; sending: number; sent: number; failed: number } {
    const status = {
      queued: this.queue.filter(q => q.status === 'queued').length,
      sending: this.queue.filter(q => q.status === 'sending').length,
      sent: this.queue.filter(q => q.status === 'sent').length,
      failed: this.queue.filter(q => q.status === 'failed').length
    };

    return status;
  }

  getActiveCampaigns(): NotificationCampaign[] {
    return Array.from(this.campaigns.values()).filter(c => c.status === 'running');
  }

  async cancelNotification(notificationId: string): Promise<void> {
    const queueItem = this.queue.find(q => q.notificationId === notificationId);
    if (queueItem && queueItem.status === 'queued') {
      queueItem.status = 'cancelled';
      queueItem.updatedAt = new Date();
    }
  }

  getChannelMetrics(channelId: string): NotificationChannel['metrics'] | null {
    const channel = this.channels.get(channelId);
    return channel?.metrics || null;
  }

  async testChannel(channelId: string, testData: any): Promise<boolean> {
    const channel = this.channels.get(channelId);
    if (!channel) return false;

    try {
      // Send test notification
      const testItem: NotificationQueue = {
        id: `test_${Date.now()}`,
        notificationId: `test_${Date.now()}`,
        userId: 'test_user',
        channel: channelId,
        priority: 1,
        scheduledAt: new Date(),
        attempts: 0,
        maxAttempts: 1,
        status: 'queued',
        metadata: testData,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      return await this.sendViaChannel(channel, testItem);
    } catch (error) {
      return false;
    }
  }
}
