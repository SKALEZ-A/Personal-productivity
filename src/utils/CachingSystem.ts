export interface CacheEntry<T = any> {
  key: string;
  value: T;
  timestamp: Date;
  expiresAt?: Date;
  accessCount: number;
  lastAccessed: Date;
  size: number; // Approximate size in bytes
  tags: string[];
  metadata?: Record<string, any>;
}

export interface CacheConfig {
  maxSize: number; // Maximum cache size in bytes
  defaultTTL: number; // Default time to live in milliseconds
  cleanupInterval: number; // Cleanup interval in milliseconds
  evictionPolicy: 'lru' | 'lfu' | 'fifo' | 'size-based';
  compressionEnabled: boolean;
  persistenceEnabled: boolean;
  namespace?: string;
}

export interface CacheStats {
  totalEntries: number;
  totalSize: number;
  hitRate: number;
  missRate: number;
  evictionCount: number;
  averageAccessTime: number;
  compressionRatio: number;
  cacheUtilization: number;
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  expirations: number;
}

export interface CacheQuery {
  tags?: string[];
  pattern?: string; // Regex pattern for keys
  minAccessCount?: number;
  maxAge?: number; // Maximum age in milliseconds
  metadata?: Record<string, any>;
}

export class CachingSystem<T = any> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private config: CacheConfig;
  private stats: CacheStats;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private observers: Array<(event: CacheEvent) => void> = [];
  private namespaces: Map<string, Set<string>> = new Map();

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = {
      maxSize: 50 * 1024 * 1024, // 50MB default
      defaultTTL: 30 * 60 * 1000, // 30 minutes default
      cleanupInterval: 5 * 60 * 1000, // 5 minutes default
      evictionPolicy: 'lru',
      compressionEnabled: false,
      persistenceEnabled: true,
      ...config
    };

    this.stats = {
      totalEntries: 0,
      totalSize: 0,
      hitRate: 0,
      missRate: 0,
      evictionCount: 0,
      averageAccessTime: 0,
      compressionRatio: 1,
      cacheUtilization: 0,
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      expirations: 0
    };

    this.loadPersistedCache();
    this.startCleanupInterval();
  }

  // Core cache operations
  async set(
    key: string,
    value: T,
    options: {
      ttl?: number;
      tags?: string[];
      metadata?: Record<string, any>;
    } = {}
  ): Promise<void> {
    const { ttl, tags = [], metadata } = options;

    // Check if we need to evict entries to make room
    const entrySize = this.calculateEntrySize(key, value, tags, metadata);
    await this.ensureCapacity(entrySize);

    // Remove existing entry if it exists
    this.delete(key);

    const entry: CacheEntry<T> = {
      key,
      value,
      timestamp: new Date(),
      expiresAt: ttl ? new Date(Date.now() + ttl) : ttl === 0 ? undefined : new Date(Date.now() + this.config.defaultTTL),
      accessCount: 0,
      lastAccessed: new Date(),
      size: entrySize,
      tags,
      metadata
    };

    this.cache.set(key, entry);
    this.stats.sets++;

    // Update namespace tracking
    if (this.config.namespace) {
      if (!this.namespaces.has(this.config.namespace)) {
        this.namespaces.set(this.config.namespace, new Set());
      }
      this.namespaces.get(this.config.namespace)!.add(key);
    }

    // Add tags to entry
    tags.forEach(tag => {
      if (!this.namespaces.has(`tag:${tag}`)) {
        this.namespaces.set(`tag:${tag}`, new Set());
      }
      this.namespaces.get(`tag:${tag}`)!.add(key);
    });

    this.updateStats();
    this.notifyObservers({ type: 'set', key, entry });

    // Persist if enabled
    if (this.config.persistenceEnabled) {
      this.persistCache();
    }
  }

  async get(key: string): Promise<T | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      this.updateStats();
      this.notifyObservers({ type: 'miss', key });
      return null;
    }

    // Check if entry has expired
    if (entry.expiresAt && entry.expiresAt < new Date()) {
      this.delete(key);
      this.stats.expirations++;
      this.stats.misses++;
      this.updateStats();
      this.notifyObservers({ type: 'expiration', key, entry });
      return null;
    }

    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = new Date();

    this.stats.hits++;
    this.updateStats();
    this.notifyObservers({ type: 'hit', key, entry });

    return entry.value;
  }

  async getMultiple(keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();

    for (const key of keys) {
      const value = await this.get(key);
      if (value !== null) {
        results.set(key, value);
      }
    }

    return results;
  }

  async delete(key: string): Promise<boolean> {
    const entry = this.cache.get(key);

    if (!entry) {
      return false;
    }

    this.cache.delete(key);
    this.stats.deletes++;

    // Remove from namespaces
    this.namespaces.forEach(namespaceKeys => {
      namespaceKeys.delete(key);
    });

    this.updateStats();
    this.notifyObservers({ type: 'delete', key, entry });

    if (this.config.persistenceEnabled) {
      this.persistCache();
    }

    return true;
  }

  async clear(): Promise<void> {
    const entries = Array.from(this.cache.entries());
    this.cache.clear();

    // Clear namespaces
    this.namespaces.clear();

    this.stats.deletes += entries.length;
    this.updateStats();

    entries.forEach(([key, entry]) => {
      this.notifyObservers({ type: 'delete', key, entry });
    });

    if (this.config.persistenceEnabled) {
      this.persistCache();
    }
  }

  async clearByTags(tags: string[]): Promise<number> {
    const keysToDelete = new Set<string>();

    tags.forEach(tag => {
      const tagNamespace = `tag:${tag}`;
      const tagKeys = this.namespaces.get(tagNamespace);
      if (tagKeys) {
        tagKeys.forEach(key => keysToDelete.add(key));
      }
    });

    let deletedCount = 0;
    for (const key of keysToDelete) {
      if (await this.delete(key)) {
        deletedCount++;
      }
    }

    return deletedCount;
  }

  // Query operations
  async query(query: CacheQuery): Promise<CacheEntry<T>[]> {
    let entries = Array.from(this.cache.values());

    // Filter by tags
    if (query.tags && query.tags.length > 0) {
      const requiredKeys = new Set<string>();

      query.tags.forEach(tag => {
        const tagKeys = this.namespaces.get(`tag:${tag}`);
        if (tagKeys) {
          tagKeys.forEach(key => requiredKeys.add(key));
        }
      });

      entries = entries.filter(entry => requiredKeys.has(entry.key));
    }

    // Filter by pattern
    if (query.pattern) {
      const regex = new RegExp(query.pattern);
      entries = entries.filter(entry => regex.test(entry.key));
    }

    // Filter by access count
    if (query.minAccessCount !== undefined) {
      entries = entries.filter(entry => entry.accessCount >= query.minAccessCount!);
    }

    // Filter by age
    if (query.maxAge !== undefined) {
      const cutoffTime = Date.now() - query.maxAge;
      entries = entries.filter(entry => entry.timestamp.getTime() >= cutoffTime);
    }

    // Filter by metadata
    if (query.metadata) {
      entries = entries.filter(entry => {
        if (!entry.metadata) return false;

        return Object.entries(query.metadata).every(([key, value]) => {
          return entry.metadata![key] === value;
        });
      });
    }

    return entries;
  }

  // Cache maintenance
  async cleanup(): Promise<{
    expired: number;
    evicted: number;
    compressed: number;
  }> {
    const results = {
      expired: 0,
      evicted: 0,
      compressed: 0
    };

    const now = new Date();
    const entries = Array.from(this.cache.entries());

    // Remove expired entries
    for (const [key, entry] of entries) {
      if (entry.expiresAt && entry.expiresAt < now) {
        this.cache.delete(key);
        results.expired++;
        this.stats.expirations++;
        this.notifyObservers({ type: 'expiration', key, entry });
      }
    }

    // Evict entries based on policy if over capacity
    const totalSize = Array.from(this.cache.values()).reduce((sum, entry) => sum + entry.size, 0);
    if (totalSize > this.config.maxSize) {
      results.evicted = await this.evictEntries(totalSize - this.config.maxSize);
    }

    // Compress entries if enabled
    if (this.config.compressionEnabled) {
      results.compressed = await this.compressEntries();
    }

    this.updateStats();

    if (this.config.persistenceEnabled) {
      this.persistCache();
    }

    return results;
  }

  private async evictEntries(bytesToFree: number): Promise<number> {
    let freedBytes = 0;
    let evictedCount = 0;

    // Sort entries based on eviction policy
    let entries = Array.from(this.cache.entries());

    switch (this.config.evictionPolicy) {
      case 'lru':
        entries.sort(([,a], [,b]) => a.lastAccessed.getTime() - b.lastAccessed.getTime());
        break;
      case 'lfu':
        entries.sort(([,a], [,b]) => a.accessCount - b.accessCount);
        break;
      case 'fifo':
        entries.sort(([,a], [,b]) => a.timestamp.getTime() - b.timestamp.getTime());
        break;
      case 'size-based':
        entries.sort(([,a], [,b]) => b.size - a.size);
        break;
    }

    // Evict entries until we have enough space
    for (const [key, entry] of entries) {
      if (freedBytes >= bytesToFree) break;

      this.cache.delete(key);
      freedBytes += entry.size;
      evictedCount++;
      this.stats.evictionCount++;

      this.notifyObservers({ type: 'eviction', key, entry });
    }

    return evictedCount;
  }

  private async compressEntries(): Promise<number> {
    // Mock compression - in real implementation, you'd use a compression library
    let compressedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.size > 1024) { // Only compress entries larger than 1KB
        // Mock compression by reducing size by 30%
        const originalSize = entry.size;
        entry.size = Math.floor(entry.size * 0.7);
        this.stats.totalSize -= (originalSize - entry.size);
        compressedCount++;
      }
    }

    return compressedCount;
  }

  // Statistics and monitoring
  getStats(): CacheStats {
    return { ...this.stats };
  }

  getEntry(key: string): CacheEntry<T> | null {
    return this.cache.get(key) || null;
  }

  getAllEntries(): CacheEntry<T>[] {
    return Array.from(this.cache.values());
  }

  getEntriesByTag(tag: string): CacheEntry<T>[] {
    const tagKeys = this.namespaces.get(`tag:${tag}`);
    if (!tagKeys) return [];

    return Array.from(tagKeys)
      .map(key => this.cache.get(key))
      .filter(entry => entry !== undefined) as CacheEntry<T>[];
  }

  // Observer pattern
  addObserver(callback: (event: CacheEvent) => void): string {
    const id = this.generateId();
    (callback as any).id = id;
    this.observers.push(callback);
    return id;
  }

  removeObserver(observerId: string): boolean {
    const index = this.observers.findIndex(observer => (observer as any).id === observerId);
    if (index !== -1) {
      this.observers.splice(index, 1);
      return true;
    }
    return false;
  }

  // Bulk operations
  async setMultiple(entries: Array<{
    key: string;
    value: T;
    ttl?: number;
    tags?: string[];
    metadata?: Record<string, any>;
  }>): Promise<void> {
    for (const entry of entries) {
      await this.set(entry.key, entry.value, {
        ttl: entry.ttl,
        tags: entry.tags,
        metadata: entry.metadata
      });
    }
  }

  async deleteMultiple(keys: string[]): Promise<number> {
    let deletedCount = 0;

    for (const key of keys) {
      if (await this.delete(key)) {
        deletedCount++;
      }
    }

    return deletedCount;
  }

  // Cache warming
  async warmCache(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<void> {
    await this.setMultiple(entries);
  }

  // Cache prefetching
  async prefetch(keys: string[]): Promise<void> {
    // Mock prefetching - in real implementation, you'd fetch from a data source
    for (const key of keys) {
      if (!this.cache.has(key)) {
        // Simulate fetching data
        await new Promise(resolve => setTimeout(resolve, 10));
        // This would actually fetch the data and cache it
      }
    }
  }

  // Configuration management
  updateConfig(newConfig: Partial<CacheConfig>): void {
    this.config = { ...this.config, ...newConfig };

    if (newConfig.cleanupInterval) {
      this.restartCleanupInterval();
    }

    this.persistConfig();
  }

  getConfig(): CacheConfig {
    return { ...this.config };
  }

  // Private helper methods
  private calculateEntrySize(key: string, value: T, tags: string[], metadata?: Record<string, any>): number {
    // Rough estimation of memory usage
    const keySize = key.length * 2; // UTF-16 characters
    const valueSize = JSON.stringify(value).length * 2;
    const tagsSize = tags.join('').length * 2;
    const metadataSize = metadata ? JSON.stringify(metadata).length * 2 : 0;

    // Add overhead for the entry object structure
    const overhead = 200; // Rough estimate for object overhead

    return keySize + valueSize + tagsSize + metadataSize + overhead;
  }

  private async ensureCapacity(requiredSize: number): Promise<void> {
    const totalSize = Array.from(this.cache.values()).reduce((sum, entry) => sum + entry.size, 0);

    if (totalSize + requiredSize > this.config.maxSize) {
      const bytesToFree = (totalSize + requiredSize) - this.config.maxSize;
      await this.evictEntries(bytesToFree);
    }
  }

  private updateStats(): void {
    this.stats.totalEntries = this.cache.size;
    this.stats.totalSize = Array.from(this.cache.values()).reduce((sum, entry) => sum + entry.size, 0);
    this.stats.cacheUtilization = (this.stats.totalSize / this.config.maxSize) * 100;

    const totalRequests = this.stats.hits + this.stats.misses;
    if (totalRequests > 0) {
      this.stats.hitRate = (this.stats.hits / totalRequests) * 100;
      this.stats.missRate = (this.stats.misses / totalRequests) * 100;
    }
  }

  private notifyObservers(event: CacheEvent): void {
    this.observers.forEach(observer => {
      try {
        observer(event);
      } catch (error) {
        console.error('Cache observer error:', error);
      }
    });
  }

  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private restartCleanupInterval(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.startCleanupInterval();
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Persistence methods
  private persistCache(): void {
    try {
      const cacheData = Array.from(this.cache.entries()).map(([key, entry]) => ({
        key,
        value: entry.value,
        timestamp: entry.timestamp.toISOString(),
        expiresAt: entry.expiresAt?.toISOString(),
        accessCount: entry.accessCount,
        lastAccessed: entry.lastAccessed.toISOString(),
        size: entry.size,
        tags: entry.tags,
        metadata: entry.metadata
      }));

      const dataToStore = {
        config: this.config,
        cache: cacheData,
        namespaces: Array.from(this.namespaces.entries()).map(([ns, keys]) => ({
          namespace: ns,
          keys: Array.from(keys)
        })),
        stats: this.stats
      };

      localStorage.setItem(`cache_${this.config.namespace || 'default'}`, JSON.stringify(dataToStore));
    } catch (error) {
      console.error('Failed to persist cache:', error);
    }
  }

  private loadPersistedCache(): void {
    try {
      const data = localStorage.getItem(`cache_${this.config.namespace || 'default'}`);
      if (!data) return;

      const parsed = JSON.parse(data);

      // Load cache entries
      parsed.cache.forEach((item: any) => {
        const entry: CacheEntry<T> = {
          key: item.key,
          value: item.value,
          timestamp: new Date(item.timestamp),
          expiresAt: item.expiresAt ? new Date(item.expiresAt) : undefined,
          accessCount: item.accessCount,
          lastAccessed: new Date(item.lastAccessed),
          size: item.size,
          tags: item.tags,
          metadata: item.metadata
        };

        // Check if entry has expired
        if (!entry.expiresAt || entry.expiresAt > new Date()) {
          this.cache.set(entry.key, entry);
        }
      });

      // Load namespaces
      parsed.namespaces.forEach((ns: any) => {
        this.namespaces.set(ns.namespace, new Set(ns.keys));
      });

      // Load stats
      if (parsed.stats) {
        this.stats = { ...this.stats, ...parsed.stats };
      }

    } catch (error) {
      console.error('Failed to load persisted cache:', error);
    }
  }

  private persistConfig(): void {
    try {
      localStorage.setItem(`cache_config_${this.config.namespace || 'default'}`, JSON.stringify(this.config));
    } catch (error) {
      console.error('Failed to persist cache config:', error);
    }
  }

  // Lifecycle management
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    this.observers.length = 0;
    this.cache.clear();
    this.namespaces.clear();
  }
}

// Type definitions for events
export interface CacheEvent {
  type: 'set' | 'get' | 'hit' | 'miss' | 'delete' | 'eviction' | 'expiration';
  key: string;
  entry?: CacheEntry;
}

// Utility functions
export class CacheUtils {
  static createMemoryCache<T>(config?: Partial<CacheConfig>): CachingSystem<T> {
    return new CachingSystem<T>({
      persistenceEnabled: false,
      ...config
    });
  }

  static createPersistentCache<T>(namespace: string, config?: Partial<CacheConfig>): CachingSystem<T> {
    return new CachingSystem<T>({
      namespace,
      persistenceEnabled: true,
      ...config
    });
  }

  static createLRUCache<T>(maxSize: number, config?: Partial<CacheConfig>): CachingSystem<T> {
    return new CachingSystem<T>({
      maxSize,
      evictionPolicy: 'lru',
      ...config
    });
  }

  static createTTLCache<T>(defaultTTL: number, config?: Partial<CacheConfig>): CachingSystem<T> {
    return new CachingSystem<T>({
      defaultTTL,
      ...config
    });
  }

  static async preloadCache<T>(
    cache: CachingSystem<T>,
    dataLoader: () => Promise<Array<{ key: string; value: T; ttl?: number }>>
  ): Promise<void> {
    const data = await dataLoader();
    await cache.warmCache(data);
  }

  static async migrateCache<T>(
    fromCache: CachingSystem<T>,
    toCache: CachingSystem<T>,
    transformKey?: (key: string) => string
  ): Promise<number> {
    const entries = fromCache.getAllEntries();
    let migratedCount = 0;

    for (const entry of entries) {
      const key = transformKey ? transformKey(entry.key) : entry.key;
      await toCache.set(key, entry.value, {
        ttl: entry.expiresAt ? entry.expiresAt.getTime() - Date.now() : undefined,
        tags: entry.tags,
        metadata: entry.metadata
      });
      migratedCount++;
    }

    return migratedCount;
  }
}