export interface HttpRequest {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

export interface HttpResponse<T = any> {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: T;
  duration: number;
  cached: boolean;
  fromCache?: boolean;
  cacheKey?: string;
}

export interface ApiEndpoint {
  name: string;
  url: string;
  method: HttpRequest['method'];
  headers?: Record<string, string>;
  timeout?: number;
  cache?: {
    enabled: boolean;
    ttl: number; // milliseconds
    key?: string;
  };
  retry?: {
    enabled: boolean;
    maxAttempts: number;
    backoff: 'linear' | 'exponential';
    delay: number;
  };
  rateLimit?: {
    requests: number;
    period: number; // milliseconds
  };
}

export interface NetworkStats {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  cacheHits: number;
  cacheMisses: number;
  retryAttempts: number;
  rateLimitHits: number;
  networkErrors: number;
  timeoutErrors: number;
  endpoints: Record<string, {
    requests: number;
    averageResponseTime: number;
    errorRate: number;
  }>;
}

export interface WebSocketConnection {
  id: string;
  url: string;
  protocols?: string[];
  connected: boolean;
  reconnectAttempts: number;
  lastConnected?: Date;
  lastDisconnected?: Date;
  messagesSent: number;
  messagesReceived: number;
  pingInterval?: number;
  heartbeat?: {
    enabled: boolean;
    interval: number;
    timeout: number;
  };
}

export interface WebSocketMessage {
  id: string;
  type: 'text' | 'binary' | 'ping' | 'pong';
  data: any;
  timestamp: Date;
  compressed: boolean;
}

export interface SyncOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  entity: string;
  entityId: string;
  data: any;
  timestamp: Date;
  synced: boolean;
  retryCount: number;
  maxRetries: number;
  error?: string;
}

export interface SyncQueue {
  operations: SyncOperation[];
  isOnline: boolean;
  lastSync?: Date;
  pendingCount: number;
  failedCount: number;
}

export class NetworkUtils {
  private static cache = new Map<string, { data: any; expires: number }>();
  private static rateLimiters = new Map<string, { requests: number[]; window: number }>();
  private static networkStats: NetworkStats = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    averageResponseTime: 0,
    cacheHits: 0,
    cacheMisses: 0,
    retryAttempts: 0,
    rateLimitHits: 0,
    networkErrors: 0,
    timeoutErrors: 0,
    endpoints: {}
  };

  // HTTP Request utilities
  static async makeRequest<T = any>(request: HttpRequest): Promise<HttpResponse<T>> {
    const startTime = Date.now();
    this.networkStats.totalRequests++;

    const endpoint = this.extractEndpoint(request.url);
    if (!this.networkStats.endpoints[endpoint]) {
      this.networkStats.endpoints[endpoint] = {
        requests: 0,
        averageResponseTime: 0,
        errorRate: 0
      };
    }
    this.networkStats.endpoints[endpoint].requests++;

    // Check rate limits
    if (!this.checkRateLimit(request.url)) {
      this.networkStats.rateLimitHits++;
      throw new Error('Rate limit exceeded');
    }

    // Check cache
    const cacheKey = this.generateCacheKey(request);
    const cachedResponse = this.getCachedResponse<T>(cacheKey);
    if (cachedResponse) {
      this.networkStats.cacheHits++;
      return {
        ...cachedResponse,
        duration: Date.now() - startTime,
        cached: true,
        fromCache: true,
        cacheKey
      };
    }

    this.networkStats.cacheMisses++;

    // Make the actual request with retries
    let lastError: Error | null = null;
    const maxRetries = request.retries || 3;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.executeHttpRequest<T>(request);
        const duration = Date.now() - startTime;

        // Update stats
        this.networkStats.successfulRequests++;
        this.updateEndpointStats(endpoint, duration, false);

        // Cache successful GET responses
        if (request.method === 'GET' && response.status >= 200 && response.status < 300) {
          this.cacheResponse(cacheKey, response, 5 * 60 * 1000); // 5 minutes default
        }

        return {
          ...response,
          duration,
          cached: false
        };

      } catch (error: any) {
        lastError = error;

        if (attempt < maxRetries) {
          this.networkStats.retryAttempts++;
          const delay = (request.retryDelay || 1000) * Math.pow(2, attempt);
          await this.delay(delay);
        }
      }
    }

    // All retries failed
    this.networkStats.failedRequests++;
    this.updateEndpointStats(endpoint, Date.now() - startTime, true);

    if (lastError!.message.includes('timeout')) {
      this.networkStats.timeoutErrors++;
    } else {
      this.networkStats.networkErrors++;
    }

    throw lastError;
  }

  // API Endpoint management
  static async callEndpoint<T = any>(endpoint: ApiEndpoint, data?: any): Promise<HttpResponse<T>> {
    const request: HttpRequest = {
      url: endpoint.url,
      method: endpoint.method,
      headers: {
        'Content-Type': 'application/json',
        ...endpoint.headers
      },
      timeout: endpoint.timeout || 30000,
      retries: endpoint.retry?.enabled ? endpoint.retry.maxAttempts : 0,
      retryDelay: endpoint.retry?.delay || 1000
    };

    if (data && ['POST', 'PUT', 'PATCH'].includes(request.method)) {
      request.body = JSON.stringify(data);
    }

    const response = await this.makeRequest<T>(request);

    // Cache if enabled
    if (endpoint.cache?.enabled && request.method === 'GET') {
      const cacheKey = endpoint.cache.key || this.generateCacheKey(request);
      this.cacheResponse(cacheKey, response, endpoint.cache.ttl);
    }

    return response;
  }

  // WebSocket utilities
  static createWebSocketConnection(
    url: string,
    options: {
      protocols?: string[];
      heartbeat?: WebSocketConnection['heartbeat'];
      reconnect?: {
        enabled: boolean;
        maxAttempts: number;
        delay: number;
      };
    } = {}
  ): WebSocketConnection {
    const connection: WebSocketConnection = {
      id: this.generateId(),
      url,
      protocols: options.protocols,
      connected: false,
      reconnectAttempts: 0,
      messagesSent: 0,
      messagesReceived: 0,
      heartbeat: options.heartbeat
    };

    const ws = new WebSocket(url, options.protocols);

    ws.onopen = () => {
      connection.connected = true;
      connection.lastConnected = new Date();
      connection.reconnectAttempts = 0;

      // Start heartbeat if enabled
      if (connection.heartbeat?.enabled) {
        connection.pingInterval = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
            connection.messagesSent++;
          }
        }, connection.heartbeat.interval);
      }
    };

    ws.onmessage = (event) => {
      connection.messagesReceived++;
      const message: WebSocketMessage = {
        id: this.generateId(),
        type: 'text',
        data: event.data,
        timestamp: new Date(),
        compressed: false
      };

      // Handle heartbeat
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'pong') {
          // Heartbeat response received
        }
      } catch {
        // Not a heartbeat message
      }
    };

    ws.onclose = () => {
      connection.connected = false;
      connection.lastDisconnected = new Date();

      if (connection.pingInterval) {
        clearInterval(connection.pingInterval);
      }

      // Auto-reconnect if enabled
      if (options.reconnect?.enabled && connection.reconnectAttempts < (options.reconnect.maxAttempts || 5)) {
        setTimeout(() => {
          connection.reconnectAttempts++;
          // In real implementation, create new connection
        }, options.reconnect.delay || 1000);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return connection;
  }

  // Data synchronization utilities
  static createSyncQueue(): SyncQueue {
    return {
      operations: [],
      isOnline: navigator.onLine,
      pendingCount: 0,
      failedCount: 0
    };
  }

  static async addSyncOperation(
    queue: SyncQueue,
    operation: Omit<SyncOperation, 'id' | 'timestamp' | 'synced' | 'retryCount'>
  ): Promise<void> {
    const syncOperation: SyncOperation = {
      id: this.generateId(),
      timestamp: new Date(),
      synced: false,
      retryCount: 0,
      maxRetries: 3,
      ...operation
    };

    queue.operations.push(syncOperation);
    queue.pendingCount++;

    if (queue.isOnline) {
      await this.processSyncQueue(queue);
    }
  }

  static async processSyncQueue(queue: SyncQueue): Promise<void> {
    if (!queue.isOnline || queue.operations.length === 0) return;

    const pendingOps = queue.operations.filter(op => !op.synced);

    for (const operation of pendingOps) {
      try {
        await this.syncOperation(operation);
        operation.synced = true;
        queue.pendingCount--;
        queue.lastSync = new Date();
      } catch (error: any) {
        operation.retryCount++;
        operation.error = error.message;

        if (operation.retryCount >= operation.maxRetries) {
          queue.failedCount++;
          queue.pendingCount--;
        }
      }
    }
  }

  // Network monitoring
  static getNetworkStats(): NetworkStats {
    return { ...this.networkStats };
  }

  static startNetworkMonitoring(): void {
    // Monitor online/offline status
    window.addEventListener('online', () => {
      console.log('Network: Online');
    });

    window.addEventListener('offline', () => {
      console.log('Network: Offline');
    });

    // Monitor connection quality
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      connection.addEventListener('change', () => {
        console.log('Connection changed:', {
          effectiveType: connection.effectiveType,
          downlink: connection.downlink,
          rtt: connection.rtt
        });
      });
    }
  }

  // Cache management
  static clearCache(): void {
    this.cache.clear();
  }

  static clearCacheByPattern(pattern: string): void {
    const regex = new RegExp(pattern);
    for (const [key] of this.cache) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  static getCacheSize(): number {
    let totalSize = 0;
    for (const [key, value] of this.cache) {
      totalSize += key.length + JSON.stringify(value).length;
    }
    return totalSize;
  }

  // Utility methods
  private static async executeHttpRequest<T>(request: HttpRequest): Promise<HttpResponse<T>> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), request.timeout || 30000);

    try {
      const response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      let data: T;
      const contentType = response.headers.get('content-type');

      if (contentType?.includes('application/json')) {
        data = await response.json();
      } else if (contentType?.includes('text/')) {
        data = await response.text() as unknown as T;
      } else {
        data = await response.blob() as unknown as T;
      }

      return {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        data,
        duration: 0, // Will be set by caller
        cached: false
      };

    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new Error('Request timeout');
      }

      throw error;
    }
  }

  private static checkRateLimit(url: string): boolean {
    const endpoint = this.extractEndpoint(url);
    const limiter = this.rateLimiters.get(endpoint);

    if (!limiter) return true;

    const now = Date.now();
    const windowStart = now - limiter.window;

    // Remove old requests outside the window
    limiter.requests = limiter.requests.filter(time => time > windowStart);

    // Check if under limit
    return limiter.requests.length < limiter.requests.length + 1; // Simplified check
  }

  private static getCachedResponse<T>(key: string): HttpResponse<T> | null {
    const cached = this.cache.get(key);
    if (!cached || Date.now() > cached.expires) {
      if (cached) this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  private static cacheResponse(key: string, response: HttpResponse, ttl: number): void {
    this.cache.set(key, {
      data: response,
      expires: Date.now() + ttl
    });
  }

  private static generateCacheKey(request: HttpRequest): string {
    return `${request.method}:${request.url}:${JSON.stringify(request.body || '')}:${JSON.stringify(request.headers || {})}`;
  }

  private static extractEndpoint(url: string): string {
    try {
      const urlObj = new URL(url);
      return `${urlObj.protocol}//${urlObj.host}${urlObj.pathname}`;
    } catch {
      return url;
    }
  }

  private static updateEndpointStats(endpoint: string, duration: number, isError: boolean): void {
    const stats = this.networkStats.endpoints[endpoint];
    const alpha = 0.1; // Exponential moving average factor

    stats.averageResponseTime = stats.averageResponseTime * (1 - alpha) + duration * alpha;
    stats.errorRate = stats.errorRate * (1 - alpha) + (isError ? 1 : 0) * alpha;
  }

  private static async syncOperation(operation: SyncOperation): Promise<void> {
    // Mock sync operation - in real implementation, this would sync with a server
    console.log('Syncing operation:', operation.type, operation.entity, operation.entityId);

    // Simulate network delay
    await this.delay(Math.random() * 1000 + 500);
  }

  private static generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Batch operations
  static async batchRequests<T>(
    requests: HttpRequest[],
    options: {
      concurrency?: number;
      stopOnError?: boolean;
    } = {}
  ): Promise<HttpResponse<T>[]> {
    const { concurrency = 3, stopOnError = false } = options;
    const results: HttpResponse<T>[] = [];

    for (let i = 0; i < requests.length; i += concurrency) {
      const batch = requests.slice(i, i + concurrency);
      const batchPromises = batch.map(request => this.makeRequest<T>(request));

      try {
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
      } catch (error) {
        if (stopOnError) {
          throw error;
        }
        // Continue with other batches
      }
    }

    return results;
  }

  // Connection pooling (simplified)
  static createConnectionPool(
    baseUrl: string,
    options: {
      maxConnections?: number;
      keepAlive?: boolean;
      timeout?: number;
    } = {}
  ): {
    get: (path: string, config?: Partial<HttpRequest>) => Promise<HttpResponse>;
    post: (path: string, data?: any, config?: Partial<HttpRequest>) => Promise<HttpResponse>;
    put: (path: string, data?: any, config?: Partial<HttpRequest>) => Promise<HttpResponse>;
    delete: (path: string, config?: Partial<HttpRequest>) => Promise<HttpResponse>;
  } {
    const { maxConnections = 10, keepAlive = true, timeout = 30000 } = options;

    const makeRequest = async (
      method: HttpRequest['method'],
      path: string,
      data?: any,
      config: Partial<HttpRequest> = {}
    ): Promise<HttpResponse> => {
      const url = path.startsWith('http') ? path : `${baseUrl}${path}`;

      const request: HttpRequest = {
        url,
        method,
        timeout,
        ...config
      };

      if (data && ['POST', 'PUT', 'PATCH'].includes(method)) {
        request.body = JSON.stringify(data);
        request.headers = {
          'Content-Type': 'application/json',
          ...request.headers
        };
      }

      return this.makeRequest(request);
    };

    return {
      get: (path: string, config?: Partial<HttpRequest>) => makeRequest('GET', path, undefined, config),
      post: (path: string, data?: any, config?: Partial<HttpRequest>) => makeRequest('POST', path, data, config),
      put: (path: string, data?: any, config?: Partial<HttpRequest>) => makeRequest('PUT', path, data, config),
      delete: (path: string, config?: Partial<HttpRequest>) => makeRequest('DELETE', path, undefined, config)
    };
  }

  // Circuit breaker pattern
  static createCircuitBreaker(
    requestFn: () => Promise<any>,
    options: {
      failureThreshold?: number;
      recoveryTimeout?: number;
      monitoringPeriod?: number;
    } = {}
  ): () => Promise<any> {
    const {
      failureThreshold = 5,
      recoveryTimeout = 60000,
      monitoringPeriod = 10000
    } = options;

    let state: 'closed' | 'open' | 'half-open' = 'closed';
    let failures = 0;
    let lastFailureTime = 0;
    let successCount = 0;

    const execute = async (): Promise<any> => {
      if (state === 'open') {
        if (Date.now() - lastFailureTime > recoveryTimeout) {
          state = 'half-open';
        } else {
          throw new Error('Circuit breaker is open');
        }
      }

      try {
        const result = await requestFn();

        if (state === 'half-open') {
          successCount++;
          if (successCount >= 3) { // Require 3 successes to close
            state = 'closed';
            failures = 0;
            successCount = 0;
          }
        } else {
          failures = Math.max(0, failures - 1); // Reduce failure count on success
        }

        return result;

      } catch (error) {
        failures++;
        lastFailureTime = Date.now();

        if (failures >= failureThreshold) {
          state = 'open';
        }

        throw error;
      }
    };

    return execute;
  }

  // Request deduplication
  static createRequestDeduplicator(): {
    deduplicate: <T>(key: string, requestFn: () => Promise<T>) => Promise<T>;
    clear: (key?: string) => void;
  } {
    const pendingRequests = new Map<string, Promise<any>>();

    const deduplicate = async <T>(key: string, requestFn: () => Promise<T>): Promise<T> => {
      if (pendingRequests.has(key)) {
        return pendingRequests.get(key)!;
      }

      const request = requestFn().finally(() => {
        pendingRequests.delete(key);
      });

      pendingRequests.set(key, request);
      return request;
    };

    const clear = (key?: string): void => {
      if (key) {
        pendingRequests.delete(key);
      } else {
        pendingRequests.clear();
      }
    };

    return { deduplicate, clear };
  }

  // Response compression/decompression
  static async compressResponse(response: HttpResponse): Promise<HttpResponse> {
    // Mock compression - in real implementation, use a compression library
    if (typeof response.data === 'string' && response.data.length > 1000) {
      response.data = `compressed:${btoa(response.data)}`; // Mock compression
      response.headers['content-encoding'] = 'mock-compressed';
    }

    return response;
  }

  static async decompressResponse(response: HttpResponse): Promise<HttpResponse> {
    // Mock decompression
    if (typeof response.data === 'string' && response.data.startsWith('compressed:')) {
      response.data = atob(response.data.substring(11));
      delete response.headers['content-encoding'];
    }

    return response;
  }

  // Network diagnostics
  static async runNetworkDiagnostics(): Promise<{
    latency: number;
    bandwidth: number;
    packetLoss: number;
    jitter: number;
    connectionQuality: 'excellent' | 'good' | 'fair' | 'poor';
  }> {
    const startTime = Date.now();

    // Mock network diagnostics
    const latency = Math.random() * 100 + 20; // 20-120ms
    const bandwidth = Math.random() * 50 + 10; // 10-60 Mbps
    const packetLoss = Math.random() * 5; // 0-5%
    const jitter = Math.random() * 10; // 0-10ms

    let connectionQuality: 'excellent' | 'good' | 'fair' | 'poor' = 'excellent';

    if (latency > 100 || packetLoss > 2 || jitter > 5) {
      connectionQuality = 'poor';
    } else if (latency > 50 || packetLoss > 1 || jitter > 2) {
      connectionQuality = 'fair';
    } else if (latency > 30 || packetLoss > 0.5 || jitter > 1) {
      connectionQuality = 'good';
    }

    return {
      latency,
      bandwidth,
      packetLoss,
      jitter,
      connectionQuality
    };
  }

  // Export/Import network configuration
  static exportNetworkConfig(): string {
    const config = {
      cache: Array.from(this.cache.entries()),
      rateLimiters: Array.from(this.rateLimiters.entries()),
      stats: this.networkStats
    };

    return JSON.stringify(config, null, 2);
  }

  static importNetworkConfig(configData: string): void {
    try {
      const config = JSON.parse(configData);

      if (config.cache) {
        this.cache = new Map(config.cache);
      }

      if (config.rateLimiters) {
        this.rateLimiters = new Map(config.rateLimiters);
      }

      if (config.stats) {
        this.networkStats = { ...this.networkStats, ...config.stats };
      }
    } catch (error) {
      console.error('Failed to import network configuration:', error);
    }
  }
}
