import { EventEmitter } from 'events';
import * as https from 'https';
import * as http from 'http';

export interface APIEndpoint {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers: Record<string, string>;
  authentication: AuthenticationConfig;
  rateLimit: RateLimitConfig;
  timeout: number;
  retries: number;
  cache: CacheConfig;
}

export interface AuthenticationConfig {
  type: 'none' | 'basic' | 'bearer' | 'oauth2' | 'api_key' | 'custom';
  credentials: {
    username?: string;
    password?: string;
    token?: string;
    apiKey?: string;
    clientId?: string;
    clientSecret?: string;
    refreshToken?: string;
  };
  tokenEndpoint?: string;
  scope?: string[];
}

export interface RateLimitConfig {
  requests: number;
  period: number; // in milliseconds
  strategy: 'fixed_window' | 'sliding_window' | 'token_bucket';
}

export interface CacheConfig {
  enabled: boolean;
  ttl: number; // in milliseconds
  maxSize: number;
  strategy: 'lru' | 'lfu' | 'fifo';
}

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  headers: Record<string, string>;
  authentication: AuthenticationConfig;
  retryPolicy: RetryPolicy;
  filters: WebhookFilter[];
}

export interface RetryPolicy {
  maxRetries: number;
  backoffMultiplier: number;
  initialDelay: number;
  maxDelay: number;
}

export interface WebhookFilter {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'regex';
  value: any;
}

export interface IntegrationMapping {
  sourceField: string;
  targetField: string;
  transformation?: string;
  defaultValue?: any;
  required: boolean;
}

export interface DataTransformation {
  id: string;
  name: string;
  inputSchema: any;
  outputSchema: any;
  mappings: IntegrationMapping[];
  validations: ValidationRule[];
}

export interface ValidationRule {
  field: string;
  rule: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export interface IntegrationJob {
  id: string;
  name: string;
  source: APIEndpoint;
  target: APIEndpoint;
  transformation: DataTransformation;
  schedule?: string; // cron expression
  lastRun?: Date;
  nextRun?: Date;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'paused';
  metrics: JobMetrics;
}

export interface JobMetrics {
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  averageDuration: number;
  lastError?: string;
  throughput: number; // records per minute
}

export interface ThirdPartyService {
  id: string;
  name: string;
  baseUrl: string;
  endpoints: APIEndpoint[];
  webhooks: WebhookConfig[];
  authentication: AuthenticationConfig;
  rateLimits: RateLimitConfig;
  documentation: string;
  supportedFeatures: string[];
}

export class AdvancedIntegrationService extends EventEmitter {
  private endpoints: Map<string, APIEndpoint> = new Map();
  private webhooks: Map<string, WebhookConfig> = new Map();
  private transformations: Map<string, DataTransformation> = new Map();
  private integrationJobs: Map<string, IntegrationJob> = new Map();
  private thirdPartyServices: Map<string, ThirdPartyService> = new Map();
  private rateLimiters: Map<string, RateLimiter> = new Map();
  private caches: Map<string, Cache> = new Map();
  private activeRequests: Map<string, AbortController> = new Map();

  constructor() {
    super();
    this.initializeThirdPartyServices();
    this.startJobScheduler();
  }

  private initializeThirdPartyServices(): void {
    // Initialize common third-party services
    const services: ThirdPartyService[] = [
      {
        id: 'google-calendar',
        name: 'Google Calendar',
        baseUrl: 'https://www.googleapis.com/calendar/v3',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'oauth2',
          credentials: {}
        },
        rateLimits: {
          requests: 1000,
          period: 100, // 100 requests per 100ms = 10,000 per minute
          strategy: 'sliding_window'
        },
        documentation: 'https://developers.google.com/calendar/api',
        supportedFeatures: ['events', 'calendars', 'reminders', 'attendees']
      },
      {
        id: 'slack',
        name: 'Slack',
        baseUrl: 'https://slack.com/api',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'bearer',
          credentials: {}
        },
        rateLimits: {
          requests: 1,
          period: 1000, // 1 request per second
          strategy: 'token_bucket'
        },
        documentation: 'https://api.slack.com/',
        supportedFeatures: ['messages', 'channels', 'users', 'files']
      },
      {
        id: 'github',
        name: 'GitHub',
        baseUrl: 'https://api.github.com',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'bearer',
          credentials: {}
        },
        rateLimits: {
          requests: 5000,
          period: 3600000, // 5000 requests per hour
          strategy: 'fixed_window'
        },
        documentation: 'https://docs.github.com/en/rest',
        supportedFeatures: ['repos', 'issues', 'pulls', 'commits', 'webhooks']
      },
      {
        id: 'notion',
        name: 'Notion',
        baseUrl: 'https://api.notion.com/v1',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'bearer',
          credentials: {}
        },
        rateLimits: {
          requests: 3,
          period: 1000, // 3 requests per second
          strategy: 'token_bucket'
        },
        documentation: 'https://developers.notion.com/',
        supportedFeatures: ['pages', 'databases', 'blocks', 'users']
      },
      {
        id: 'todoist',
        name: 'Todoist',
        baseUrl: 'https://api.todoist.com/rest/v2',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'bearer',
          credentials: {}
        },
        rateLimits: {
          requests: 450,
          period: 900000, // 450 requests per 15 minutes
          strategy: 'sliding_window'
        },
        documentation: 'https://developer.todoist.com/rest/v2/',
        supportedFeatures: ['tasks', 'projects', 'labels', 'comments']
      },
      {
        id: 'trello',
        name: 'Trello',
        baseUrl: 'https://api.trello.com/1',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'api_key',
          credentials: {}
        },
        rateLimits: {
          requests: 100,
          period: 10000, // 100 requests per 10 seconds
          strategy: 'sliding_window'
        },
        documentation: 'https://developer.atlassian.com/cloud/trello/rest/',
        supportedFeatures: ['boards', 'lists', 'cards', 'members']
      },
      {
        id: 'jira',
        name: 'Jira',
        baseUrl: 'https://your-domain.atlassian.net/rest/api/3',
        endpoints: [],
        webhooks: [],
        authentication: {
          type: 'basic',
          credentials: {}
        },
        rateLimits: {
          requests: 100,
          period: 10000, // Approximate rate limit
          strategy: 'token_bucket'
        },
        documentation: 'https://developer.atlassian.com/cloud/jira/platform/rest/v3/',
        supportedFeatures: ['issues', 'projects', 'users', 'workflows']
      }
    ];

    services.forEach(service => {
      this.thirdPartyServices.set(service.id, service);
      this.rateLimiters.set(service.id, new RateLimiter(service.rateLimits));
    });
  }

  private startJobScheduler(): void {
    setInterval(() => {
      this.checkScheduledJobs();
    }, 60000); // Check every minute
  }

  private checkScheduledJobs(): void {
    const now = new Date();

    for (const [jobId, job] of this.integrationJobs) {
      if (job.schedule && job.status !== 'running' && job.nextRun && job.nextRun <= now) {
        this.runIntegrationJob(jobId);
      }
    }
  }

  async createAPIEndpoint(endpoint: APIEndpoint): Promise<string> {
    const id = endpoint.id || this.generateId();
    endpoint.id = id;

    this.endpoints.set(id, endpoint);
    this.rateLimiters.set(id, new RateLimiter(endpoint.rateLimit));
    this.caches.set(id, new Cache(endpoint.cache));

    this.emit('endpointCreated', { id, endpoint });
    return id;
  }

  async updateAPIEndpoint(id: string, updates: Partial<APIEndpoint>): Promise<void> {
    const endpoint = this.endpoints.get(id);
    if (!endpoint) throw new Error(`Endpoint ${id} not found`);

    Object.assign(endpoint, updates);

    if (updates.rateLimit) {
      this.rateLimiters.set(id, new RateLimiter(updates.rateLimit));
    }

    if (updates.cache) {
      this.caches.set(id, new Cache(updates.cache));
    }

    this.emit('endpointUpdated', { id, endpoint });
  }

  async deleteAPIEndpoint(id: string): Promise<void> {
    this.endpoints.delete(id);
    this.rateLimiters.delete(id);
    this.caches.delete(id);
    this.emit('endpointDeleted', { id });
  }

  async callAPI(endpointId: string, data?: any, params?: Record<string, any>): Promise<any> {
    const endpoint = this.endpoints.get(endpointId);
    if (!endpoint) throw new Error(`Endpoint ${endpointId} not found`);

    const rateLimiter = this.rateLimiters.get(endpointId)!;
    const cache = this.caches.get(endpointId)!;

    // Check rate limit
    if (!rateLimiter.allow()) {
      throw new Error('Rate limit exceeded');
    }

    // Check cache
    const cacheKey = this.generateCacheKey(endpoint, data, params);
    if (endpoint.cache.enabled) {
      const cachedResult = cache.get(cacheKey);
      if (cachedResult) {
        return cachedResult;
      }
    }

    let result: any;
    let attempts = 0;
    const maxRetries = endpoint.retries;

    while (attempts <= maxRetries) {
      try {
        result = await this.makeAPIRequest(endpoint, data, params);
        break;
      } catch (error) {
        attempts++;
        if (attempts > maxRetries) {
          throw error;
        }

        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempts - 1), 30000);
        await this.delay(delay);
      }
    }

    // Cache result
    if (endpoint.cache.enabled) {
      cache.set(cacheKey, result);
    }

    return result;
  }

  private async makeAPIRequest(endpoint: APIEndpoint, data?: any, params?: Record<string, any>): Promise<any> {
    const url = new URL(endpoint.url);

    // Add query parameters
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });
    }

    // Prepare headers
    const headers = { ...endpoint.headers };

    // Add authentication
    await this.addAuthenticationHeaders(endpoint.authentication, headers);

    // Create request options
    const options: https.RequestOptions = {
      method: endpoint.method,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Personal-Productivity-Toolkit/1.0',
        ...headers
      },
      timeout: endpoint.timeout
    };

    return new Promise((resolve, reject) => {
      const req = https.request(url, options, (res) => {
        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });

        res.on('end', () => {
          try {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              const result = body ? JSON.parse(body) : {};
              resolve(result);
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${body}`));
            }
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      // Send request body
      if (data && (endpoint.method === 'POST' || endpoint.method === 'PUT' || endpoint.method === 'PATCH')) {
        req.write(JSON.stringify(data));
      }

      req.end();
    });
  }

  private async addAuthenticationHeaders(auth: AuthenticationConfig, headers: Record<string, string>): Promise<void> {
    switch (auth.type) {
      case 'basic':
        if (auth.credentials.username && auth.credentials.password) {
          const credentials = Buffer.from(`${auth.credentials.username}:${auth.credentials.password}`).toString('base64');
          headers['Authorization'] = `Basic ${credentials}`;
        }
        break;

      case 'bearer':
        if (auth.credentials.token) {
          headers['Authorization'] = `Bearer ${auth.credentials.token}`;
        }
        break;

      case 'api_key':
        if (auth.credentials.apiKey) {
          headers['X-API-Key'] = auth.credentials.apiKey;
        }
        break;

      case 'oauth2':
        if (auth.credentials.token) {
          headers['Authorization'] = `Bearer ${auth.credentials.token}`;
        } else if (auth.tokenEndpoint && auth.credentials.clientId && auth.credentials.clientSecret) {
          const token = await this.refreshOAuthToken(auth);
          headers['Authorization'] = `Bearer ${token}`;
        }
        break;
    }
  }

  private async refreshOAuthToken(auth: AuthenticationConfig): Promise<string> {
    // Simplified OAuth2 token refresh
    const response = await this.makeAPIRequest({
      id: 'oauth_refresh',
      name: 'OAuth Refresh',
      url: auth.tokenEndpoint!,
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      authentication: { type: 'none', credentials: {} },
      rateLimit: { requests: 10, period: 60000, strategy: 'fixed_window' },
      timeout: 30000,
      retries: 3,
      cache: { enabled: false, ttl: 0, maxSize: 0, strategy: 'lru' }
    }, {
      grant_type: 'refresh_token',
      client_id: auth.credentials.clientId,
      client_secret: auth.credentials.clientSecret,
      refresh_token: auth.credentials.refreshToken
    });

    return response.access_token;
  }

  async createWebhook(webhook: WebhookConfig): Promise<string> {
    const id = webhook.id || this.generateId();
    webhook.id = id;

    this.webhooks.set(id, webhook);
    this.emit('webhookCreated', { id, webhook });
    return id;
  }

  async triggerWebhook(webhookId: string, event: string, data: any): Promise<void> {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) throw new Error(`Webhook ${webhookId} not found`);

    if (!webhook.events.includes(event)) {
      return; // Event not subscribed
    }

    // Apply filters
    if (!this.applyWebhookFilters(webhook.filters, data)) {
      return; // Filtered out
    }

    await this.sendWebhookRequest(webhook, event, data);
  }

  private applyWebhookFilters(filters: WebhookFilter[], data: any): boolean {
    for (const filter of filters) {
      const value = this.getNestedValue(data, filter.field);
      if (!this.evaluateFilter(value, filter)) {
        return false;
      }
    }
    return true;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private evaluateFilter(value: any, filter: WebhookFilter): boolean {
    switch (filter.operator) {
      case 'eq': return value === filter.value;
      case 'neq': return value !== filter.value;
      case 'gt': return value > filter.value;
      case 'lt': return value < filter.value;
      case 'gte': return value >= filter.value;
      case 'lte': return value <= filter.value;
      case 'contains': return String(value).includes(String(filter.value));
      case 'regex': return new RegExp(filter.value).test(String(value));
      default: return true;
    }
  }

  private async sendWebhookRequest(webhook: WebhookConfig, event: string, data: any): Promise<void> {
    const headers = { ...webhook.headers };
    await this.addAuthenticationHeaders(webhook.authentication, headers);

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      data
    };

    let attempts = 0;
    const maxRetries = webhook.retryPolicy.maxRetries;

    while (attempts <= maxRetries) {
      try {
        await this.makeAPIRequest({
          id: 'webhook_delivery',
          name: 'Webhook Delivery',
          url: webhook.url,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers
          },
          authentication: { type: 'none', credentials: {} },
          rateLimit: { requests: 100, period: 60000, strategy: 'fixed_window' },
          timeout: 30000,
          retries: 0,
          cache: { enabled: false, ttl: 0, maxSize: 0, strategy: 'lru' }
        }, payload);

        this.emit('webhookDelivered', { webhookId: webhook.id, event });
        return;
      } catch (error) {
        attempts++;
        if (attempts > maxRetries) {
          this.emit('webhookFailed', { webhookId: webhook.id, event, error });
          throw error;
        }

        // Exponential backoff
        const delay = Math.min(
          webhook.retryPolicy.initialDelay * Math.pow(webhook.retryPolicy.backoffMultiplier, attempts - 1),
          webhook.retryPolicy.maxDelay
        );
        await this.delay(delay);
      }
    }
  }

  async createDataTransformation(transformation: DataTransformation): Promise<string> {
    const id = transformation.id || this.generateId();
    transformation.id = id;

    this.transformations.set(id, transformation);
    this.emit('transformationCreated', { id, transformation });
    return id;
  }

  async transformData(transformationId: string, inputData: any): Promise<any> {
    const transformation = this.transformations.get(transformationId);
    if (!transformation) throw new Error(`Transformation ${transformationId} not found`);

    // Validate input
    const validationErrors = this.validateData(inputData, transformation.validations);
    if (validationErrors.length > 0) {
      throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
    }

    // Apply transformations
    const outputData: any = {};

    for (const mapping of transformation.mappings) {
      const inputValue = this.getNestedValue(inputData, mapping.sourceField);

      let transformedValue = inputValue;
      if (mapping.transformation) {
        transformedValue = this.applyTransformation(inputValue, mapping.transformation);
      }

      if (transformedValue === undefined && mapping.defaultValue !== undefined) {
        transformedValue = mapping.defaultValue;
      }

      if (mapping.required && (transformedValue === undefined || transformedValue === null)) {
        throw new Error(`Required field ${mapping.targetField} is missing`);
      }

      this.setNestedValue(outputData, mapping.targetField, transformedValue);
    }

    return outputData;
  }

  private validateData(data: any, validations: ValidationRule[]): string[] {
    const errors: string[] = [];

    for (const validation of validations) {
      const value = this.getNestedValue(data, validation.field);
      const isValid = this.applyValidation(value, validation.rule);

      if (!isValid) {
        errors.push(validation.message);
      }
    }

    return errors;
  }

  private applyValidation(value: any, rule: string): boolean {
    // Simple validation rules
    const [operator, ...params] = rule.split(':');

    switch (operator) {
      case 'required':
        return value !== undefined && value !== null && value !== '';
      case 'type':
        return typeof value === params[0];
      case 'min':
        return typeof value === 'number' && value >= parseFloat(params[0]);
      case 'max':
        return typeof value === 'number' && value <= parseFloat(params[0]);
      case 'regex':
        return new RegExp(params[0]).test(String(value));
      case 'enum':
        return params.includes(String(value));
      default:
        return true;
    }
  }

  private applyTransformation(value: any, transformation: string): any {
    // Simple transformation functions
    const [func, ...params] = transformation.split(':');

    switch (func) {
      case 'uppercase':
        return String(value).toUpperCase();
      case 'lowercase':
        return String(value).toLowerCase();
      case 'trim':
        return String(value).trim();
      case 'date':
        return new Date(value).toISOString();
      case 'number':
        return parseFloat(value);
      case 'boolean':
        return Boolean(value);
      case 'substring':
        const start = parseInt(params[0] || '0');
        const end = params[1] ? parseInt(params[1]) : undefined;
        return String(value).substring(start, end);
      case 'replace':
        return String(value).replace(new RegExp(params[0]), params[1] || '');
      case 'concat':
        return params.reduce((result, param) => result + this.getNestedValue(value, param), '');
      default:
        return value;
    }
  }

  private setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    let current = obj;

    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) {
        current[keys[i]] = {};
      }
      current = current[keys[i]];
    }

    current[keys[keys.length - 1]] = value;
  }

  async createIntegrationJob(job: IntegrationJob): Promise<string> {
    const id = job.id || this.generateId();
    job.id = id;
    job.status = 'idle';
    job.metrics = {
      totalRuns: 0,
      successfulRuns: 0,
      failedRuns: 0,
      averageDuration: 0,
      throughput: 0
    };

    if (job.schedule) {
      job.nextRun = this.calculateNextRun(job.schedule);
    }

    this.integrationJobs.set(id, job);
    this.emit('jobCreated', { id, job });
    return id;
  }

  async runIntegrationJob(jobId: string): Promise<void> {
    const job = this.integrationJobs.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    if (job.status === 'running') {
      throw new Error(`Job ${jobId} is already running`);
    }

    job.status = 'running';
    job.lastRun = new Date();
    const startTime = Date.now();

    try {
      // Fetch data from source
      const sourceData = await this.callAPI(job.source.id);

      // Transform data
      const transformedData = await this.transformData(job.transformation.id, sourceData);

      // Send to target
      await this.callAPI(job.target.id, transformedData);

      job.status = 'completed';
      job.metrics.successfulRuns++;
      this.emit('jobCompleted', { jobId, job });

    } catch (error) {
      job.status = 'failed';
      job.metrics.failedRuns++;
      job.metrics.lastError = String(error);
      this.emit('jobFailed', { jobId, job, error });

    } finally {
      job.metrics.totalRuns++;
      const duration = Date.now() - startTime;
      job.metrics.averageDuration = (job.metrics.averageDuration * (job.metrics.totalRuns - 1) + duration) / job.metrics.totalRuns;

      if (job.schedule) {
        job.nextRun = this.calculateNextRun(job.schedule);
      }
    }
  }

  private calculateNextRun(cronExpression: string): Date {
    // Simplified cron parsing (would need a full cron library for production)
    // For now, assume hourly schedule
    const now = new Date();
    now.setHours(now.getHours() + 1);
    return now;
  }

  getIntegrationJobMetrics(jobId: string): JobMetrics | null {
    const job = this.integrationJobs.get(jobId);
    return job ? job.metrics : null;
  }

  async testIntegrationJob(jobId: string): Promise<any> {
    const job = this.integrationJobs.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    try {
      // Test source connection
      const sourceTest = await this.callAPI(job.source.id, {}, { limit: 1 });

      // Test transformation
      const transformedTest = await this.transformData(job.transformation.id, sourceTest);

      // Test target connection (without actually sending data)
      const targetTest = await this.callAPI(job.target.id);

      return {
        source: { success: true, sampleData: sourceTest },
        transformation: { success: true, sampleOutput: transformedTest },
        target: { success: true, response: targetTest },
        overallSuccess: true
      };

    } catch (error) {
      return {
        error: String(error),
        overallSuccess: false
      };
    }
  }

  getThirdPartyService(serviceId: string): ThirdPartyService | null {
    return this.thirdPartyServices.get(serviceId) || null;
  }

  getSupportedServices(): string[] {
    return Array.from(this.thirdPartyServices.keys());
  }

  async configureService(serviceId: string, config: Partial<ThirdPartyService>): Promise<void> {
    const service = this.thirdPartyServices.get(serviceId);
    if (!service) throw new Error(`Service ${serviceId} not found`);

    Object.assign(service, config);

    if (config.rateLimits) {
      this.rateLimiters.set(serviceId, new RateLimiter(config.rateLimits));
    }

    this.emit('serviceConfigured', { serviceId, service });
  }

  exportConfiguration(): string {
    return JSON.stringify({
      endpoints: Object.fromEntries(this.endpoints),
      webhooks: Object.fromEntries(this.webhooks),
      transformations: Object.fromEntries(this.transformations),
      integrationJobs: Object.fromEntries(this.integrationJobs),
      thirdPartyServices: Object.fromEntries(this.thirdPartyServices)
    }, null, 2);
  }

  importConfiguration(configJson: string): void {
    const config = JSON.parse(configJson);

    this.endpoints = new Map(Object.entries(config.endpoints || {}));
    this.webhooks = new Map(Object.entries(config.webhooks || {}));
    this.transformations = new Map(Object.entries(config.transformations || {}));
    this.integrationJobs = new Map(Object.entries(config.integrationJobs || {}));
    this.thirdPartyServices = new Map(Object.entries(config.thirdPartyServices || {}));

    // Reinitialize rate limiters and caches
    this.endpoints.forEach((endpoint, id) => {
      this.rateLimiters.set(id, new RateLimiter(endpoint.rateLimit));
      this.caches.set(id, new Cache(endpoint.cache));
    });

    this.thirdPartyServices.forEach((service, id) => {
      this.rateLimiters.set(id, new RateLimiter(service.rateLimits));
    });
  }

  private generateId(): string {
    return `integration_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateCacheKey(endpoint: APIEndpoint, data?: any, params?: Record<string, any>): string {
    const components = [
      endpoint.method,
      endpoint.url,
      JSON.stringify(data || {}),
      JSON.stringify(params || {})
    ];
    return components.join('|');
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Utility classes
class RateLimiter {
  private requests: number[] = [];

  constructor(private config: RateLimitConfig) {}

  allow(): boolean {
    const now = Date.now();

    // Clean old requests
    this.requests = this.requests.filter(time => now - time < this.config.period);

    if (this.requests.length < this.config.requests) {
      this.requests.push(now);
      return true;
    }

    return false;
  }
}

class Cache {
  private cache = new Map<string, { value: any; timestamp: number }>();

  constructor(private config: CacheConfig) {}

  get(key: string): any | null {
    if (!this.config.enabled) return null;

    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.config.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  set(key: string, value: any): void {
    if (!this.config.enabled) return;

    // Check cache size limit
    if (this.cache.size >= this.config.maxSize) {
      // Remove oldest entry (simplified LRU)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, { value, timestamp: Date.now() });
  }
}
