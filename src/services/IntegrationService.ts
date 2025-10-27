import { Task, Project, Note, CalendarEvent, User, SyncData } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface IntegrationProvider {
  id: string;
  name: string;
  type: 'calendar' | 'task_management' | 'note_taking' | 'communication' | 'storage' | 'analytics';
  status: 'connected' | 'disconnected' | 'error';
  lastSync?: Date;
  credentials: Record<string, any>;
  settings: IntegrationSettings;
}

export interface IntegrationSettings {
  syncDirection: 'one_way' | 'two_way' | 'manual';
  syncFrequency: 'real_time' | 'hourly' | 'daily' | 'weekly';
  dataScope: string[];
  conflictResolution: 'local_wins' | 'remote_wins' | 'manual' | 'merge';
  rateLimiting: {
    requestsPerMinute: number;
    requestsPerHour: number;
    requestsPerDay: number;
  };
  webhooks: WebhookConfig[];
  filters: DataFilter[];
}

export interface WebhookConfig {
  id: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
}

export interface DataFilter {
  field: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'between' | 'in';
  value: any;
  action: 'include' | 'exclude' | 'transform';
}

export interface SyncResult {
  providerId: string;
  success: boolean;
  syncedItems: number;
  errors: string[];
  warnings: string[];
  duration: number;
  nextSync?: Date;
}

export interface APIEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  headers: Record<string, string>;
  body?: any;
  queryParams?: Record<string, any>;
  timeout: number;
  retries: number;
}

export interface RateLimitTracker {
  requests: number[];
  windowStart: Date;
  limit: number;
  windowMs: number;
}

export interface IntegrationTemplate {
  provider: string;
  category: string;
  name: string;
  description: string;
  setupSteps: string[];
  requiredScopes: string[];
  defaultSettings: Partial<IntegrationSettings>;
}

export class IntegrationService {
  private providers: Map<string, IntegrationProvider> = new Map();
  private rateLimiters: Map<string, RateLimitTracker> = new Map();
  private syncQueue: SyncJob[] = [];
  private webhooks: Map<string, WebhookHandler> = new Map();
  private templates: IntegrationTemplate[] = [];

  constructor() {
    this.initializeTemplates();
    this.loadProviders();
    this.startSyncScheduler();
  }

  // Provider Management
  async connectProvider(providerId: string, credentials: Record<string, any>): Promise<boolean> {
    try {
      const template = this.templates.find(t => t.provider === providerId);
      if (!template) throw new Error(`Unknown provider: ${providerId}`);

      // Validate credentials
      const validationResult = await this.validateCredentials(providerId, credentials);
      if (!validationResult.valid) {
        throw new Error(`Invalid credentials: ${validationResult.errors.join(', ')}`);
      }

      // Test connection
      const connectionTest = await this.testConnection(providerId, credentials);
      if (!connectionTest.success) {
        throw new Error(`Connection test failed: ${connectionTest.error}`);
      }

      // Create provider
      const provider: IntegrationProvider = {
      id: uuidv4(),
        name: template.name,
        type: template.category as any,
        status: 'connected',
        lastSync: new Date(),
        credentials: this.encryptCredentials(credentials),
      settings: {
          ...template.defaultSettings,
          syncDirection: 'two_way',
          syncFrequency: 'real_time',
          dataScope: ['tasks', 'events', 'notes'],
          conflictResolution: 'merge',
          rateLimiting: {
            requestsPerMinute: 60,
            requestsPerHour: 1000,
            requestsPerDay: 5000
          },
          webhooks: [],
          filters: []
        } as IntegrationSettings
      };

      this.providers.set(providerId, provider);
      this.saveProviders();

      return true;
    } catch (error) {
      console.error(`Failed to connect provider ${providerId}:`, error);
      return false;
    }
  }

  async disconnectProvider(providerId: string): Promise<boolean> {
    try {
      const provider = this.providers.get(providerId);
      if (!provider) return false;

      // Clean up webhooks
      await this.cleanupWebhooks(providerId);

      // Revoke tokens if possible
      await this.revokeTokens(providerId, provider.credentials);

      this.providers.delete(providerId);
      this.rateLimiters.delete(providerId);
      this.saveProviders();

      return true;
    } catch (error) {
      console.error(`Failed to disconnect provider ${providerId}:`, error);
      return false;
    }
  }

  // Sync Operations
  async syncProvider(providerId: string, options: SyncOptions = {}): Promise<SyncResult> {
    const startTime = Date.now();
    const provider = this.providers.get(providerId);

    if (!provider || provider.status !== 'connected') {
      return {
        providerId,
        success: false,
        syncedItems: 0,
        errors: ['Provider not connected or unavailable'],
        warnings: [],
        duration: Date.now() - startTime
      };
    }

    try {
      const result = await this.performSync(provider, options);
      provider.lastSync = new Date();
      this.saveProviders();

      return {
        ...result,
        duration: Date.now() - startTime
      };
    } catch (error) {
      console.error(`Sync failed for provider ${providerId}:`, error);
      return {
        providerId,
        success: false,
        syncedItems: 0,
        errors: [error.message],
        warnings: [],
        duration: Date.now() - startTime
      };
    }
  }

  async syncAllProviders(options: SyncOptions = {}): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const providerId of this.providers.keys()) {
      const result = await this.syncProvider(providerId, options);
      results.push(result);

      // Add delay between syncs to avoid overwhelming APIs
      await this.delay(1000);
    }

    return results;
  }

  // Real-time Sync Management
  private startSyncScheduler(): void {
    // Check for real-time sync providers every minute
    setInterval(() => {
      this.checkRealtimeSync();
    }, 60000);

    // Process sync queue every 30 seconds
    setInterval(() => {
      this.processSyncQueue();
    }, 30000);
  }

  private async checkRealtimeSync(): Promise<void> {
    for (const [providerId, provider] of this.providers) {
      if (provider.settings.syncFrequency === 'real_time') {
        const timeSinceLastSync = Date.now() - (provider.lastSync?.getTime() || 0);
        if (timeSinceLastSync > 300000) { // 5 minutes
          this.queueSync(providerId, { priority: 'low' });
        }
      }
    }
  }

  private queueSync(providerId: string, options: SyncOptions = {}): void {
    this.syncQueue.push({
      id: uuidv4(),
      providerId,
      options,
      queuedAt: new Date(),
      priority: options.priority || 'normal'
    });

    // Sort queue by priority
    this.syncQueue.sort((a, b) => {
      const priorityOrder = { high: 3, normal: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  private async processSyncQueue(): Promise<void> {
    if (this.syncQueue.length === 0) return;

    const job = this.syncQueue.shift()!;
    const provider = this.providers.get(job.providerId);

    if (!provider || provider.status !== 'connected') return;

    try {
      await this.syncProvider(job.providerId, job.options);
    } catch (error) {
      console.error(`Queued sync failed for ${job.providerId}:`, error);
      // Re-queue with lower priority if it fails
      if (job.priority !== 'low') {
        this.queueSync(job.providerId, { ...job.options, priority: 'low' });
      }
    }
  }

  // Webhook Management
  async registerWebhook(providerId: string, config: WebhookConfig): Promise<boolean> {
    try {
      const provider = this.providers.get(providerId);
      if (!provider) return false;

      config.id = uuidv4();
      provider.settings.webhooks.push(config);

      // Register webhook with external provider
      const registrationResult = await this.registerExternalWebhook(providerId, config);
      if (!registrationResult.success) {
        throw new Error(registrationResult.error);
      }

      // Store webhook handler
      this.webhooks.set(config.id, {
        id: config.id,
        providerId,
        config,
        handler: this.createWebhookHandler(providerId, config)
      });

      this.saveProviders();
      return true;
    } catch (error) {
      console.error(`Failed to register webhook for ${providerId}:`, error);
      return false;
    }
  }

  async handleWebhook(providerId: string, webhookId: string, data: any): Promise<void> {
    const webhookHandler = this.webhooks.get(webhookId);
    if (!webhookHandler) return;

    try {
      await webhookHandler.handler(data);
    } catch (error) {
      console.error(`Webhook handler failed for ${providerId}/${webhookId}:`, error);
    }
  }

  // Data Transformation and Conflict Resolution
  private async resolveConflicts(localData: any, remoteData: any, strategy: string): Promise<any> {
    switch (strategy) {
      case 'local_wins':
        return localData;
      case 'remote_wins':
        return remoteData;
      case 'merge':
        return this.mergeData(localData, remoteData);
      case 'manual':
        // In a real implementation, this would prompt the user
        return localData;
      default:
        return localData;
    }
  }

  private mergeData(local: any, remote: any): any {
    // Intelligent merging based on timestamps and content
    const merged = { ...local };

    Object.keys(remote).forEach(key => {
      if (!local[key]) {
        merged[key] = remote[key];
      } else if (this.isTimestampField(key)) {
        merged[key] = new Date(Math.max(
          new Date(local[key]).getTime(),
          new Date(remote[key]).getTime()
        ));
      } else if (Array.isArray(local[key]) && Array.isArray(remote[key])) {
        merged[key] = this.mergeArrays(local[key], remote[key]);
      } else if (typeof local[key] === 'object' && typeof remote[key] === 'object') {
        merged[key] = this.mergeData(local[key], remote[key]);
      } else {
        // Keep local version for conflicts
        merged[key] = local[key];
      }
    });

    return merged;
  }

  private mergeArrays(local: any[], remote: any[]): any[] {
    const merged = [...local];
    const existingIds = new Set(local.map(item => item.id));

    remote.forEach(item => {
      if (!existingIds.has(item.id)) {
        merged.push(item);
      }
    });

    return merged;
  }

  private isTimestampField(field: string): boolean {
    return ['updatedAt', 'lastModified', 'modifiedAt', 'createdAt'].includes(field);
  }

  // Rate Limiting
  private async checkRateLimit(providerId: string): Promise<boolean> {
    const limiter = this.rateLimiters.get(providerId);
    if (!limiter) return true;

    const now = Date.now();
    const windowMs = limiter.windowMs;

    // Clean old requests
    limiter.requests = limiter.requests.filter(time => now - time < windowMs);

    if (limiter.requests.length >= limiter.limit) {
      return false;
    }

    limiter.requests.push(now);
    return true;
  }

  private async waitForRateLimit(providerId: string): Promise<void> {
    while (!(await this.checkRateLimit(providerId))) {
      await this.delay(1000);
    }
  }

  // Provider-specific Implementations
  private async performSync(provider: IntegrationProvider, options: SyncOptions): Promise<SyncResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let syncedItems = 0;

    try {
      switch (provider.id) {
        case 'google-calendar':
          const calendarResult = await this.syncGoogleCalendar(provider, options);
          syncedItems = calendarResult.syncedItems;
          errors.push(...calendarResult.errors);
          warnings.push(...calendarResult.warnings);
          break;

        case 'notion':
          const notionResult = await this.syncNotion(provider, options);
          syncedItems = notionResult.syncedItems;
          errors.push(...notionResult.errors);
          warnings.push(...notionResult.warnings);
          break;

        case 'slack':
          const slackResult = await this.syncSlack(provider, options);
          syncedItems = slackResult.syncedItems;
          errors.push(...slackResult.errors);
          warnings.push(...slackResult.warnings);
          break;

        case 'trello':
          const trelloResult = await this.syncTrello(provider, options);
          syncedItems = trelloResult.syncedItems;
          errors.push(...trelloResult.errors);
          warnings.push(...trelloResult.warnings);
          break;

        default:
          errors.push(`Unknown provider type: ${provider.id}`);
      }
    } catch (error) {
      errors.push(`Sync failed: ${error.message}`);
    }

      return {
      providerId: provider.id,
      success: errors.length === 0,
      syncedItems,
      errors,
      warnings,
      duration: 0
    };
  }

  // Google Calendar Integration
  private async syncGoogleCalendar(provider: IntegrationProvider, options: SyncOptions): Promise<SyncResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let syncedItems = 0;

    try {
      const credentials = this.decryptCredentials(provider.credentials);
      const accessToken = await this.refreshGoogleToken(credentials);

      // Fetch calendar events
      const events = await this.fetchGoogleCalendarEvents(accessToken, options);

      // Convert to internal format and sync
      const internalEvents = events.map(event => this.convertGoogleEventToInternal(event));
      syncedItems = internalEvents.length;

      // Handle two-way sync if enabled
      if (provider.settings.syncDirection === 'two_way') {
        const localEvents = await this.getLocalCalendarEvents();
        const eventsToPush = this.findEventsToPush(localEvents, events);
        await this.pushEventsToGoogle(accessToken, eventsToPush);
        syncedItems += eventsToPush.length;
      }

    } catch (error) {
      errors.push(`Google Calendar sync failed: ${error.message}`);
    }

    return { syncedItems, errors, warnings };
  }

  private async fetchGoogleCalendarEvents(accessToken: string, options: SyncOptions): Promise<any[]> {
    const now = new Date();
    const timeMin = options.since || new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
    const timeMax = options.until || new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days ahead

    const response = await this.makeAPIRequest({
      method: 'GET',
      path: 'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json'
      },
      queryParams: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        singleEvents: true,
        orderBy: 'startTime'
      },
      timeout: 30000,
      retries: 3
    });

    return response.items || [];
  }

  private convertGoogleEventToInternal(googleEvent: any): CalendarEvent {
      return {
      id: googleEvent.id,
      title: googleEvent.summary || 'Untitled Event',
      description: googleEvent.description,
      startTime: new Date(googleEvent.start.dateTime || googleEvent.start.date),
      endTime: new Date(googleEvent.end.dateTime || googleEvent.end.date),
      allDay: !googleEvent.start.dateTime,
      recurring: googleEvent.recurrence ? this.parseRecurrenceRule(googleEvent.recurrence[0]) : undefined,
      location: googleEvent.location,
      attendees: googleEvent.attendees?.map((a: any) => a.email) || [],
      reminders: googleEvent.reminders?.overrides?.map((r: any) => ({
        id: uuidv4(),
        type: 'notification' as const,
        minutesBefore: r.minutes
      })) || [],
      color: googleEvent.colorId || '#3788d8',
      category: 'meeting',
      linkedTaskId: undefined,
      linkedProjectId: undefined,
      metadata: {
        googleEventId: googleEvent.id,
        googleCalendarId: googleEvent.organizer?.email,
        lastSynced: new Date()
      }
    };
  }

  // Notion Integration
  private async syncNotion(provider: IntegrationProvider, options: SyncOptions): Promise<SyncResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let syncedItems = 0;

    try {
      const credentials = this.decryptCredentials(provider.credentials);
      const accessToken = credentials.access_token;

      // Fetch databases and pages
      const databases = await this.fetchNotionDatabases(accessToken);
      const pages = await this.fetchNotionPages(accessToken, databases);

      // Convert to internal format
      const internalTasks = pages
        .filter(page => this.isTaskPage(page))
        .map(page => this.convertNotionPageToTask(page));

      const internalNotes = pages
        .filter(page => this.isNotePage(page))
        .map(page => this.convertNotionPageToNote(page));

      syncedItems = internalTasks.length + internalNotes.length;

    } catch (error) {
      errors.push(`Notion sync failed: ${error.message}`);
    }

    return { syncedItems, errors, warnings };
  }

  private async fetchNotionDatabases(accessToken: string): Promise<any[]> {
    const response = await this.makeAPIRequest({
      method: 'POST',
      path: 'https://api.notion.com/v1/search',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28'
      },
      body: {
        filter: { property: 'object', value: 'database' }
      },
      timeout: 30000,
      retries: 3
    });

    return response.results || [];
  }

  private async fetchNotionPages(accessToken: string, databases: any[]): Promise<any[]> {
    const pages: any[] = [];

    for (const database of databases) {
      const response = await this.makeAPIRequest({
        method: 'POST',
        path: `https://api.notion.com/v1/databases/${database.id}/query`,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28'
        },
        body: {},
        timeout: 30000,
        retries: 3
      });

      pages.push(...(response.results || []));
    }

    return pages;
  }

  private isTaskPage(page: any): boolean {
    // Check if page has task-related properties
    const properties = page.properties || {};
    return properties.Status || properties.Priority || properties.Due || properties.Assignee;
  }

  private isNotePage(page: any): boolean {
    // Check if page has note-related properties
    const properties = page.properties || {};
    return properties.Content || properties.Tags || properties.Type;
  }

  private convertNotionPageToTask(page: any): Task {
    const properties = page.properties || {};

      return {
      id: page.id,
      title: properties.Name?.title?.[0]?.plain_text || 'Untitled Task',
      description: properties.Description?.rich_text?.[0]?.plain_text,
      status: this.mapNotionStatus(properties.Status?.select?.name) as any,
      priority: this.mapNotionPriority(properties.Priority?.select?.name) as any,
      dueDate: properties.Due?.date?.start ? new Date(properties.Due.date.start) : undefined,
      createdAt: new Date(page.created_time),
      updatedAt: new Date(page.last_edited_time),
      completedAt: properties.Status?.select?.name === 'Done' ? new Date() : undefined,
      estimatedDuration: properties.Estimated?.number,
      actualDuration: properties.Actual?.number,
      tags: properties.Tags?.multi_select?.map((tag: any) => tag.name) || [],
      subtasks: [],
      dependencies: [],
      projectId: properties.Project?.relation?.[0]?.id,
      assignee: properties.Assignee?.people?.[0]?.person?.email,
      metadata: {
        notionPageId: page.id,
        notionDatabaseId: page.parent?.database_id,
        lastSynced: new Date()
      }
    };
  }

  private convertNotionPageToNote(page: any): Note {
    const properties = page.properties || {};

    return {
      id: page.id,
      title: properties.Name?.title?.[0]?.plain_text || 'Untitled Note',
      content: properties.Content?.rich_text?.[0]?.plain_text || '',
      type: this.mapNotionType(properties.Type?.select?.name) as any,
      tags: properties.Tags?.multi_select?.map((tag: any) => tag.name) || [],
      createdAt: new Date(page.created_time),
      updatedAt: new Date(page.last_edited_time),
      projectId: properties.Project?.relation?.[0]?.id,
      linkedTasks: properties.Tasks?.relation?.map((task: any) => task.id) || [],
      linkedNotes: [],
      attachments: [],
      metadata: {
        notionPageId: page.id,
        notionDatabaseId: page.parent?.database_id,
        lastSynced: new Date()
      }
    };
  }

  // Slack Integration
  private async syncSlack(provider: IntegrationProvider, options: SyncOptions): Promise<SyncResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let syncedItems = 0;

    try {
      const credentials = this.decryptCredentials(provider.credentials);
      const accessToken = credentials.access_token;

      // Fetch channels and messages
      const channels = await this.fetchSlackChannels(accessToken);
      const messages = await this.fetchSlackMessages(accessToken, channels, options);

      // Convert messages to tasks/notes
      const items = messages
        .filter(message => this.isActionableMessage(message))
        .map(message => this.convertSlackMessageToItem(message));

      syncedItems = items.length;

    } catch (error) {
      errors.push(`Slack sync failed: ${error.message}`);
    }

    return { syncedItems, errors, warnings };
  }

  private async fetchSlackChannels(accessToken: string): Promise<any[]> {
    const response = await this.makeAPIRequest({
      method: 'GET',
      path: 'https://slack.com/api/conversations.list',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json'
      },
      queryParams: {
        types: 'public_channel,private_channel',
        limit: 100
      },
      timeout: 30000,
      retries: 3
    });

    return response.channels || [];
  }

  private async fetchSlackMessages(accessToken: string, channels: any[], options: SyncOptions): Promise<any[]> {
    const messages: any[] = [];
    const since = options.since || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // Last 7 days

    for (const channel of channels.slice(0, 10)) { // Limit to first 10 channels
      try {
        const response = await this.makeAPIRequest({
          method: 'GET',
          path: 'https://slack.com/api/conversations.history',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/json'
          },
          queryParams: {
            channel: channel.id,
            oldest: Math.floor(since.getTime() / 1000),
            limit: 100
          },
          timeout: 30000,
          retries: 3
        });

        messages.push(...(response.messages || []));
      } catch (error) {
        console.warn(`Failed to fetch messages for channel ${channel.name}:`, error);
      }
    }

    return messages;
  }

  private isActionableMessage(message: any): boolean {
    const text = message.text || '';
    // Check for task-like patterns
    return /todo|task|remind|meeting|deadline|due/i.test(text) ||
           text.includes('@') ||
           message.reactions?.length > 0;
  }

  private convertSlackMessageToItem(message: any): Task | Note {
    const text = message.text || '';

    if (/todo|task|remind/i.test(text)) {
      return {
        id: message.ts,
        title: this.extractTaskTitle(text),
        description: text,
        status: 'todo',
        priority: /urgent|asap|important/i.test(text) ? 'high' : 'medium',
        dueDate: this.extractDueDate(text),
        createdAt: new Date(parseFloat(message.ts) * 1000),
        updatedAt: new Date(parseFloat(message.ts) * 1000),
        tags: ['slack'],
        subtasks: [],
        dependencies: [],
        metadata: {
          slackMessageId: message.ts,
          slackChannelId: message.channel,
          slackUserId: message.user,
          lastSynced: new Date()
        }
      } as Task;
    } else {
      return {
        id: message.ts,
        title: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
        content: text,
        type: 'note',
        tags: ['slack'],
        createdAt: new Date(parseFloat(message.ts) * 1000),
        updatedAt: new Date(parseFloat(message.ts) * 1000),
        linkedTasks: [],
        linkedNotes: [],
        attachments: [],
        metadata: {
          slackMessageId: message.ts,
          slackChannelId: message.channel,
          slackUserId: message.user,
          lastSynced: new Date()
        }
      } as Note;
    }
  }

  // Trello Integration
  private async syncTrello(provider: IntegrationProvider, options: SyncOptions): Promise<SyncResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let syncedItems = 0;

    try {
      const credentials = this.decryptCredentials(provider.credentials);
      const apiKey = credentials.api_key;
      const token = credentials.token;

      // Fetch boards and cards
      const boards = await this.fetchTrelloBoards(apiKey, token);
      const cards = await this.fetchTrelloCards(apiKey, token, boards);

      // Convert to internal format
      const internalTasks = cards.map(card => this.convertTrelloCardToTask(card));
      syncedItems = internalTasks.length;

    } catch (error) {
      errors.push(`Trello sync failed: ${error.message}`);
    }

    return { syncedItems, errors, warnings };
  }

  private async fetchTrelloBoards(apiKey: string, token: string): Promise<any[]> {
    const response = await this.makeAPIRequest({
      method: 'GET',
      path: 'https://api.trello.com/1/members/me/boards',
      headers: {
        'Accept': 'application/json'
      },
      queryParams: {
        key: apiKey,
        token: token,
        filter: 'open'
      },
      timeout: 30000,
      retries: 3
    });

    return response || [];
  }

  private async fetchTrelloCards(apiKey: string, token: string, boards: any[]): Promise<any[]> {
    const cards: any[] = [];

    for (const board of boards) {
      const response = await this.makeAPIRequest({
        method: 'GET',
        path: `https://api.trello.com/1/boards/${board.id}/cards`,
        headers: {
          'Accept': 'application/json'
        },
        queryParams: {
          key: apiKey,
          token: token
        },
        timeout: 30000,
        retries: 3
      });

      cards.push(...(response || []));
    }

    return cards;
  }

  private convertTrelloCardToTask(card: any): Task {
      return {
      id: card.id,
      title: card.name,
      description: card.desc,
      status: this.mapTrelloListToStatus(card.idList),
      priority: this.extractPriorityFromLabels(card.labels),
      dueDate: card.due ? new Date(card.due) : undefined,
      createdAt: new Date(1000 * parseInt(card.id.substring(0, 8), 16)),
      updatedAt: new Date(card.dateLastActivity),
      completedAt: card.dueComplete ? new Date(card.dateLastActivity) : undefined,
      tags: card.labels.map((label: any) => label.name),
      subtasks: card.checklists?.flatMap((checklist: any) =>
        checklist.checkItems?.map((item: any) => ({
          id: item.id,
          title: item.name,
          completed: item.state === 'complete',
          createdAt: new Date(1000 * parseInt(item.id.substring(0, 8), 16))
        })) || []
      ) || [],
      dependencies: [],
      metadata: {
        trelloCardId: card.id,
        trelloBoardId: card.idBoard,
        trelloListId: card.idList,
        lastSynced: new Date()
      }
    };
  }

  // Utility Methods
  private async makeAPIRequest(endpoint: APIEndpoint): Promise<any> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= endpoint.retries; attempt++) {
      try {
        const url = new URL(endpoint.path);
        if (endpoint.queryParams) {
          Object.entries(endpoint.queryParams).forEach(([key, value]) => {
            url.searchParams.append(key, String(value));
          });
        }

        const response = await fetch(url.toString(), {
          method: endpoint.method,
          headers: endpoint.headers,
          body: endpoint.body ? JSON.stringify(endpoint.body) : undefined,
          signal: AbortSignal.timeout(endpoint.timeout)
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    } catch (error) {
        lastError = error as Error;
        if (attempt < endpoint.retries) {
          await this.delay(Math.pow(2, attempt) * 1000); // Exponential backoff
        }
      }
    }

    throw lastError;
  }

  private async validateCredentials(providerId: string, credentials: Record<string, any>): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    switch (providerId) {
      case 'google-calendar':
        if (!credentials.client_id) errors.push('Missing client_id');
        if (!credentials.client_secret) errors.push('Missing client_secret');
        if (!credentials.refresh_token) errors.push('Missing refresh_token');
        break;

      case 'notion':
        if (!credentials.access_token) errors.push('Missing access_token');
        break;

      case 'slack':
        if (!credentials.access_token) errors.push('Missing access_token');
        break;

      case 'trello':
        if (!credentials.api_key) errors.push('Missing api_key');
        if (!credentials.token) errors.push('Missing token');
        break;
    }

    return { valid: errors.length === 0, errors };
  }

  private async testConnection(providerId: string, credentials: Record<string, any>): Promise<{ success: boolean; error?: string }> {
    try {
      switch (providerId) {
        case 'google-calendar':
          await this.refreshGoogleToken(credentials);
          return { success: true };

        case 'notion':
          await this.makeAPIRequest({
            method: 'POST',
            path: 'https://api.notion.com/v1/search',
            headers: {
              'Authorization': `Bearer ${credentials.access_token}`,
              'Content-Type': 'application/json',
              'Notion-Version': '2022-06-28'
            },
            body: { page_size: 1 },
            timeout: 10000,
            retries: 1
          });
          return { success: true };

        case 'slack':
          await this.makeAPIRequest({
            method: 'GET',
            path: 'https://slack.com/api/auth.test',
            headers: {
              'Authorization': `Bearer ${credentials.access_token}`,
              'Accept': 'application/json'
            },
            timeout: 10000,
            retries: 1
          });
          return { success: true };

        case 'trello':
          await this.makeAPIRequest({
            method: 'GET',
            path: 'https://api.trello.com/1/members/me',
            headers: { 'Accept': 'application/json' },
            queryParams: {
              key: credentials.api_key,
              token: credentials.token
            },
            timeout: 10000,
            retries: 1
          });
          return { success: true };

        default:
          return { success: false, error: 'Unknown provider' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  private async refreshGoogleToken(credentials: Record<string, any>): Promise<string> {
    const response = await this.makeAPIRequest({
      method: 'POST',
      path: 'https://oauth2.googleapis.com/token',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: new URLSearchParams({
        client_id: credentials.client_id,
        client_secret: credentials.client_secret,
        refresh_token: credentials.refresh_token,
        grant_type: 'refresh_token'
      }),
      timeout: 30000,
      retries: 1
    });

    return response.access_token;
  }

  private encryptCredentials(credentials: Record<string, any>): Record<string, any> {
    // In a real implementation, this would encrypt the credentials
    return credentials;
  }

  private decryptCredentials(encryptedCredentials: Record<string, any>): Record<string, any> {
    // In a real implementation, this would decrypt the credentials
    return encryptedCredentials;
  }

  private parseRecurrenceRule(rule: string): RecurringConfig {
    // Parse RFC 5545 recurrence rule
    const parts = rule.split(';');
    const config: any = { frequency: 'weekly' };

    parts.forEach(part => {
      const [key, value] = part.split('=');
      switch (key) {
        case 'FREQ':
          config.frequency = value.toLowerCase();
            break;
        case 'INTERVAL':
          config.interval = parseInt(value);
            break;
        case 'UNTIL':
          config.endDate = new Date(value);
            break;
        case 'COUNT':
          config.count = parseInt(value);
            break;
      }
    });

    return config;
  }

  private mapNotionStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'Not started': 'todo',
      'In progress': 'in_progress',
      'Done': 'completed',
      'Cancelled': 'cancelled'
    };
    return statusMap[status] || 'todo';
  }

  private mapNotionPriority(priority: string): string {
    const priorityMap: Record<string, string> = {
      'Low': 'low',
      'Medium': 'medium',
      'High': 'high',
      'Urgent': 'urgent'
    };
    return priorityMap[priority] || 'medium';
  }

  private mapNotionType(type: string): string {
    const typeMap: Record<string, string> = {
      'Note': 'note',
      'Idea': 'idea',
      'Meeting': 'meeting',
      'Research': 'research',
      'Journal': 'journal'
    };
    return typeMap[type] || 'note';
  }

  private mapTrelloListToStatus(listId: string): string {
    // This would need to map list IDs to statuses based on list names
    // For now, return a default
    return 'todo';
  }

  private extractPriorityFromLabels(labels: any[]): string {
    if (labels.some(label => label.name.toLowerCase().includes('urgent'))) return 'urgent';
    if (labels.some(label => label.name.toLowerCase().includes('high'))) return 'high';
    if (labels.some(label => label.name.toLowerCase().includes('low'))) return 'low';
    return 'medium';
  }

  private extractTaskTitle(text: string): string {
    // Extract task title from various formats
    const patterns = [
      /todo:?\s*(.+?)(?:\n|$)/i,
      /task:?\s*(.+?)(?:\n|$)/i,
      /remind:?\s*(.+?)(?:\n|$)/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }

    return text.split('\n')[0].substring(0, 50);
  }

  private extractDueDate(text: string): Date | undefined {
    const patterns = [
      /due:?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i,
      /by:?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i,
      /tomorrow/i,
      /today/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        if (match[0].toLowerCase() === 'tomorrow') {
          const date = new Date();
          date.setDate(date.getDate() + 1);
          return date;
        } else if (match[0].toLowerCase() === 'today') {
          return new Date();
        } else {
          const date = new Date(match[1]);
          if (!isNaN(date.getTime())) return date;
        }
      }
    }

    return undefined;
  }

  private async registerExternalWebhook(providerId: string, config: WebhookConfig): Promise<{ success: boolean; error?: string }> {
    // Implementation would vary by provider
    // This is a placeholder
    return { success: true };
  }

  private createWebhookHandler(providerId: string, config: WebhookConfig): (data: any) => Promise<void> {
    return async (data: any) => {
      // Handle webhook data based on provider and events
      console.log(`Webhook received for ${providerId}:`, data);
      // Process the webhook data...
    };
  }

  private async cleanupWebhooks(providerId: string): Promise<void> {
    // Clean up registered webhooks
    const webhooksToRemove = Array.from(this.webhooks.values())
      .filter(wh => wh.providerId === providerId);

    for (const webhook of webhooksToRemove) {
      // Unregister from external provider
      this.webhooks.delete(webhook.id);
    }
  }

  private async revokeTokens(providerId: string, credentials: Record<string, any>): Promise<void> {
    // Revoke tokens with the provider if possible
    try {
      switch (providerId) {
        case 'google-calendar':
          await this.revokeGoogleToken(credentials);
          break;
        // Add other providers as needed
      }
    } catch (error) {
      console.warn(`Failed to revoke tokens for ${providerId}:`, error);
    }
  }

  private async revokeGoogleToken(credentials: Record<string, any>): Promise<void> {
    await this.makeAPIRequest({
      method: 'POST',
      path: 'https://oauth2.googleapis.com/revoke',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        token: credentials.refresh_token
      }),
      timeout: 10000,
      retries: 1
    });
  }

  private async getLocalCalendarEvents(): Promise<CalendarEvent[]> {
    // This would fetch local calendar events
    // Placeholder implementation
    return [];
  }

  private findEventsToPush(localEvents: CalendarEvent[], remoteEvents: any[]): CalendarEvent[] {
    // Find local events that need to be pushed to remote
    // Placeholder implementation
    return [];
  }

  private async pushEventsToGoogle(accessToken: string, events: CalendarEvent[]): Promise<void> {
    // Push events to Google Calendar
    // Placeholder implementation
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Template Management
  private initializeTemplates(): void {
    this.templates = [
      {
        provider: 'google-calendar',
        category: 'calendar',
        name: 'Google Calendar',
        description: 'Sync with Google Calendar for seamless scheduling',
        setupSteps: [
          'Go to Google Cloud Console',
          'Create a new project or select existing',
          'Enable Google Calendar API',
          'Create OAuth 2.0 credentials',
          'Configure authorized redirect URIs',
          'Enter your Client ID and Client Secret'
        ],
        requiredScopes: [
          'https://www.googleapis.com/auth/calendar.readonly',
          'https://www.googleapis.com/auth/calendar.events'
        ],
        defaultSettings: {
          syncDirection: 'two_way',
          syncFrequency: 'real_time',
          dataScope: ['events', 'reminders'],
          conflictResolution: 'merge',
          rateLimiting: {
            requestsPerMinute: 60,
            requestsPerHour: 1000,
            requestsPerDay: 5000
          },
          webhooks: [],
          filters: []
        } as Partial<IntegrationSettings>
      },
      {
        provider: 'notion',
        category: 'note_taking',
        name: 'Notion',
        description: 'Sync notes, tasks, and databases with Notion',
        setupSteps: [
          'Go to Notion integrations page',
          'Create a new integration',
          'Give your integration a name',
          'Select the workspaces to connect',
          'Copy the integration token'
        ],
        requiredScopes: [],
        defaultSettings: {
          syncDirection: 'two_way',
          syncFrequency: 'hourly',
          dataScope: ['pages', 'databases', 'tasks'],
          conflictResolution: 'merge',
          rateLimiting: {
            requestsPerMinute: 3,
            requestsPerHour: 100,
            requestsPerDay: 1000
          },
          webhooks: [],
          filters: []
        } as Partial<IntegrationSettings>
      },
      {
        provider: 'slack',
        category: 'communication',
        name: 'Slack',
        description: 'Sync messages, reminders, and notifications',
        setupSteps: [
          'Go to Slack API page',
          'Create a new app',
          'Add OAuth scopes for channels and messages',
          'Install the app to your workspace',
          'Copy the OAuth access token'
        ],
        requiredScopes: [
          'channels:read',
          'channels:history',
          'chat:write',
          'users:read'
        ],
        defaultSettings: {
          syncDirection: 'one_way',
          syncFrequency: 'real_time',
          dataScope: ['messages', 'channels', 'users'],
          conflictResolution: 'remote_wins',
          rateLimiting: {
            requestsPerMinute: 50,
            requestsPerHour: 3000,
            requestsPerDay: 50000
          },
          webhooks: [],
          filters: []
        } as Partial<IntegrationSettings>
      },
      {
        provider: 'trello',
        category: 'task_management',
        name: 'Trello',
        description: 'Sync boards, lists, and cards with Trello',
        setupSteps: [
          'Go to Trello Power-Ups admin',
          'Create a new Power-Up',
          'Configure API key and token',
          'Set up webhook endpoints',
          'Install the Power-Up on your boards'
        ],
        requiredScopes: [],
        defaultSettings: {
          syncDirection: 'two_way',
          syncFrequency: 'hourly',
          dataScope: ['boards', 'lists', 'cards', 'checklists'],
          conflictResolution: 'merge',
          rateLimiting: {
            requestsPerMinute: 10,
            requestsPerHour: 300,
            requestsPerDay: 1000
          },
          webhooks: [],
          filters: []
        } as Partial<IntegrationSettings>
      }
    ];
  }

  // Persistence Methods
  private saveProviders(): void {
    try {
      const providersData = Array.from(this.providers.entries()).map(([id, provider]) => ({
        id,
        ...provider,
        credentials: this.encryptCredentials(provider.credentials)
      }));
      localStorage.setItem('integrationProviders', JSON.stringify(providersData));
    } catch (error) {
      console.error('Failed to save integration providers:', error);
    }
  }

  private loadProviders(): void {
    try {
      const data = localStorage.getItem('integrationProviders');
      if (data) {
        const providersData = JSON.parse(data);
        providersData.forEach((providerData: any) => {
          const provider = providerData as IntegrationProvider;
          provider.credentials = this.decryptCredentials(provider.credentials);
          this.providers.set(providerData.id, provider);
        });
      }
    } catch (error) {
      console.error('Failed to load integration providers:', error);
      this.providers = new Map();
    }
  }

  // Public API Methods
  getProviders(): IntegrationProvider[] {
    return Array.from(this.providers.values());
  }

  getProvider(providerId: string): IntegrationProvider | undefined {
    return this.providers.get(providerId);
  }

  getTemplates(): IntegrationTemplate[] {
    return this.templates;
  }

  getSyncStatus(): { providerId: string; status: string; lastSync?: Date; nextSync?: Date }[] {
    return Array.from(this.providers.values()).map(provider => ({
      providerId: provider.id,
      status: provider.status,
      lastSync: provider.lastSync,
      nextSync: this.calculateNextSync(provider)
    }));
  }

  private calculateNextSync(provider: IntegrationProvider): Date | undefined {
    if (!provider.lastSync) return new Date();

    const now = new Date();
    const lastSync = provider.lastSync;

    switch (provider.settings.syncFrequency) {
      case 'real_time':
        return new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes
      case 'hourly':
        return new Date(lastSync.getTime() + 60 * 60 * 1000); // 1 hour
      case 'daily':
        return new Date(lastSync.getTime() + 24 * 60 * 60 * 1000); // 1 day
      case 'weekly':
        return new Date(lastSync.getTime() + 7 * 24 * 60 * 60 * 1000); // 1 week
      default:
        return undefined;
    }
  }
}

// Helper interfaces
interface SyncOptions {
  since?: Date;
  until?: Date;
  fullSync?: boolean;
  priority?: 'low' | 'normal' | 'high';
}

interface SyncJob {
  id: string;
  providerId: string;
  options: SyncOptions;
  queuedAt: Date;
  priority: 'low' | 'normal' | 'high';
}

interface WebhookHandler {
  id: string;
  providerId: string;
  config: WebhookConfig;
  handler: (data: any) => Promise<void>;
}