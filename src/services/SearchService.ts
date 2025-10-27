import { Task, Goal, Project, Note, CalendarEvent, SearchResult, FilterOptions, SortOptions, PaginationOptions } from '../types';
import { format, isAfter, isBefore, isEqual, startOfDay, endOfDay } from 'date-fns';

export interface SearchQuery {
  query: string;
  entityTypes?: Array<'task' | 'goal' | 'project' | 'note' | 'event'>;
  filters?: FilterOptions;
  sort?: SortOptions;
  pagination?: PaginationOptions;
  fuzzy?: boolean;
  caseSensitive?: boolean;
}

export interface SearchIndex {
  entityId: string;
  entityType: 'task' | 'goal' | 'project' | 'note' | 'event';
  content: string;
  title: string;
  tags: string[];
  metadata: Record<string, any>;
  indexedAt: Date;
  lastModified: Date;
}

export interface SearchSuggestions {
  queries: string[];
  filters: string[];
  entities: SearchResult[];
}

export class SearchService {
  private index: Map<string, SearchIndex> = new Map();
  private recentSearches: string[] = [];
  private maxRecentSearches = 50;

  constructor() {
    this.loadIndex();
    this.loadRecentSearches();
  }

  // Index management
  async indexEntity(
    entityId: string,
    entityType: 'task' | 'goal' | 'project' | 'note' | 'event',
    content: string,
    title: string,
    tags: string[] = [],
    metadata: Record<string, any> = {}
  ): Promise<void> {
    const searchIndex: SearchIndex = {
      entityId,
      entityType,
      content: content.toLowerCase(),
      title: title.toLowerCase(),
      tags: tags.map(tag => tag.toLowerCase()),
      metadata,
      indexedAt: new Date(),
      lastModified: new Date()
    };

    this.index.set(`${entityType}_${entityId}`, searchIndex);
    this.saveIndex();
  }

  async updateEntity(
    entityId: string,
    entityType: 'task' | 'goal' | 'project' | 'note' | 'event',
    content?: string,
    title?: string,
    tags?: string[],
    metadata?: Record<string, any>
  ): Promise<void> {
    const key = `${entityType}_${entityId}`;
    const existing = this.index.get(key);

    if (existing) {
      if (content !== undefined) existing.content = content.toLowerCase();
      if (title !== undefined) existing.title = title.toLowerCase();
      if (tags !== undefined) existing.tags = tags.map(tag => tag.toLowerCase());
      if (metadata !== undefined) existing.metadata = { ...existing.metadata, ...metadata };
      existing.lastModified = new Date();

      this.saveIndex();
    }
  }

  async removeEntity(entityId: string, entityType: 'task' | 'goal' | 'project' | 'note' | 'event'): Promise<void> {
    const key = `${entityType}_${entityId}`;
    this.index.delete(key);
    this.saveIndex();
  }

  async search(query: SearchQuery): Promise<{
    results: SearchResult[];
    total: number;
    hasMore: boolean;
    executionTime: number;
  }> {
    const startTime = Date.now();

    try {
      let results = this.performSearch(query);

      // Apply filters
      if (query.filters) {
        results = this.applyFilters(results, query.filters);
      }

      // Apply sorting
      if (query.sort) {
        results = this.applySorting(results, query.sort);
      }

      // Calculate relevance scores
      results = this.calculateRelevanceScores(results, query.query);

      // Apply pagination
      const total = results.length;
      if (query.pagination) {
        const { page = 1, limit = 20, offset } = query.pagination;
        const startIndex = offset !== undefined ? offset : (page - 1) * limit;
        const endIndex = startIndex + limit;
        results = results.slice(startIndex, endIndex);
      }

      // Add to recent searches
      this.addRecentSearch(query.query);

      const executionTime = Date.now() - startTime;
      const hasMore = query.pagination ? total > (query.pagination.offset || 0) + (query.pagination.limit || 20) : false;

      return {
        results,
        total,
        hasMore,
        executionTime
      };
    } catch (error) {
      console.error('Search failed:', error);
      return {
        results: [],
        total: 0,
        hasMore: false,
        executionTime: Date.now() - startTime
      };
    }
  }

  private performSearch(query: SearchQuery): SearchResult[] {
    const { query: searchQuery, entityTypes, fuzzy = true, caseSensitive = false } = query;
    const searchTerms = this.tokenizeQuery(searchQuery);
    const results: SearchResult[] = [];

    for (const [key, indexedEntity] of this.index.entries()) {
      // Filter by entity type
      if (entityTypes && !entityTypes.includes(indexedEntity.entityType)) {
        continue;
      }

      const relevance = this.calculateEntityRelevance(indexedEntity, searchTerms, fuzzy, caseSensitive);

      if (relevance > 0) {
        results.push({
          id: indexedEntity.entityId,
          type: indexedEntity.entityType,
          title: indexedEntity.title,
          preview: this.generatePreview(indexedEntity.content, searchTerms),
          relevance,
          tags: indexedEntity.tags,
          createdAt: indexedEntity.lastModified
        });
      }
    }

    return results;
  }

  private tokenizeQuery(query: string): string[] {
    // Split query into terms, handling quotes for phrases
    const terms: string[] = [];
    const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let match;

    while ((match = regex.exec(query)) !== null) {
      const term = match[1] || match[2] || match[3];
      if (term) {
        terms.push(term.toLowerCase());
      }
    }

    return terms;
  }

  private calculateEntityRelevance(
    entity: SearchIndex,
    searchTerms: string[],
    fuzzy: boolean,
    caseSensitive: boolean
  ): number {
    let relevance = 0;
    const content = caseSensitive ? entity.content : entity.content.toLowerCase();
    const title = caseSensitive ? entity.title : entity.title.toLowerCase();

    for (const term of searchTerms) {
      let termRelevance = 0;

      // Title matches (highest weight)
      if (title.includes(term)) {
        const titleIndex = title.indexOf(term);
        termRelevance += 100;

        // Bonus for matches at the beginning
        if (titleIndex === 0) termRelevance += 50;

        // Bonus for exact matches
        if (title === term) termRelevance += 100;
      }

      // Content matches
      if (content.includes(term)) {
        const occurrences = (content.match(new RegExp(term, 'g')) || []).length;
        termRelevance += occurrences * 10;

        // Proximity bonus for multiple terms
        if (searchTerms.length > 1) {
          const termPositions = this.findTermPositions(content, searchTerms);
          if (termPositions.length > 1) {
            const proximityBonus = this.calculateProximityBonus(termPositions);
            termRelevance += proximityBonus;
          }
        }
      }

      // Tag matches
      if (entity.tags.some(tag => tag.includes(term))) {
        termRelevance += 50;
      }

      // Fuzzy matching
      if (fuzzy && termRelevance === 0) {
        const fuzzyRelevance = this.calculateFuzzyRelevance(content, term);
        termRelevance += fuzzyRelevance;
      }

      relevance += termRelevance;
    }

    // Recency bonus (newer items get slight boost)
    const daysSinceModified = (Date.now() - entity.lastModified.getTime()) / (1000 * 60 * 60 * 24);
    const recencyBonus = Math.max(0, 10 - daysSinceModified);
    relevance += recencyBonus;

    return relevance;
  }

  private calculateFuzzyRelevance(text: string, term: string): number {
    // Simple fuzzy matching using Levenshtein distance
    const words = text.split(/\s+/);
    let maxSimilarity = 0;

    for (const word of words) {
      const similarity = this.calculateSimilarity(word, term);
      maxSimilarity = Math.max(maxSimilarity, similarity);
    }

    // Convert similarity to relevance score (0-30)
    return maxSimilarity > 0.8 ? Math.round(maxSimilarity * 30) : 0;
  }

  private calculateSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  private findTermPositions(text: string, terms: string[]): number[] {
    const positions: number[] = [];

    for (const term of terms) {
      let index = text.indexOf(term);
      while (index !== -1) {
        positions.push(index);
        index = text.indexOf(term, index + 1);
      }
    }

    return positions.sort((a, b) => a - b);
  }

  private calculateProximityBonus(positions: number[]): number {
    if (positions.length < 2) return 0;

    let totalDistance = 0;
    for (let i = 1; i < positions.length; i++) {
      totalDistance += positions[i] - positions[i - 1];
    }

    const averageDistance = totalDistance / (positions.length - 1);

    // Bonus decreases as average distance increases
    return Math.max(0, 20 - Math.log10(averageDistance + 1) * 5);
  }

  private generatePreview(content: string, searchTerms: string[]): string {
    // Find the first occurrence of any search term
    let bestMatch = '';
    let bestScore = 0;

    for (const term of searchTerms) {
      const index = content.indexOf(term);
      if (index !== -1) {
        // Extract context around the match
        const start = Math.max(0, index - 50);
        const end = Math.min(content.length, index + term.length + 50);
        const preview = content.substring(start, end);

        // Score based on term position and length
        const score = (index === 0 ? 10 : 0) + term.length;

        if (score > bestScore) {
          bestScore = score;
          bestMatch = preview;
        }
      }
    }

    // Highlight search terms
    let highlightedPreview = bestMatch;
    for (const term of searchTerms) {
      const regex = new RegExp(`(${this.escapeRegExp(term)})`, 'gi');
      highlightedPreview = highlightedPreview.replace(regex, '**$1**');
    }

    return highlightedPreview || content.substring(0, 100) + (content.length > 100 ? '...' : '');
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private applyFilters(results: SearchResult[], filters: FilterOptions): SearchResult[] {
    return results.filter(result => {
      // Status filter
      if (filters.status && filters.status.length > 0) {
        // This would need entity-specific status checking
        // For now, we'll skip this filter
      }

      // Priority filter
      if (filters.priority && filters.priority.length > 0) {
        // Similar to status
      }

      // Tags filter
      if (filters.tags && filters.tags.length > 0) {
        const hasMatchingTag = filters.tags.some(filterTag =>
          result.tags.some(resultTag => resultTag.includes(filterTag.toLowerCase()))
        );
        if (!hasMatchingTag) return false;
      }

      // Date range filter
      if (filters.dateRange) {
        const resultDate = result.createdAt;
        if (resultDate < filters.dateRange.start || resultDate > filters.dateRange.end) {
          return false;
        }
      }

      return true;
    });
  }

  private applySorting(results: SearchResult[], sort: SortOptions): SearchResult[] {
    return results.sort((a, b) => {
      const aValue = (a as any)[sort.field];
      const bValue = (b as any)[sort.field];

      if (aValue < bValue) return sort.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sort.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }

  private calculateRelevanceScores(results: SearchResult[], query: string): SearchResult[] {
    // Scores are already calculated during search
    return results.sort((a, b) => b.relevance - a.relevance);
  }

  // Suggestions and autocomplete
  async getSuggestions(query: string, limit: number = 10): Promise<SearchSuggestions> {
    const suggestions: SearchSuggestions = {
      queries: [],
      filters: [],
      entities: []
    };

    if (query.length === 0) {
      // Return recent searches and popular entities
      suggestions.queries = this.recentSearches.slice(0, 5);
      suggestions.entities = this.getPopularEntities(limit);
      return suggestions;
    }

    // Query suggestions based on recent searches
    suggestions.queries = this.recentSearches
      .filter(search => search.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 5);

    // Filter suggestions
    suggestions.filters = this.generateFilterSuggestions(query);

    // Entity suggestions
    const searchQuery: SearchQuery = {
      query,
      pagination: { limit, page: 1 }
    };

    const searchResult = await this.search(searchQuery);
    suggestions.entities = searchResult.results.slice(0, limit);

    return suggestions;
  }

  private getPopularEntities(limit: number): SearchResult[] {
    // Return most recently modified entities
    const entities = Array.from(this.index.values())
      .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime())
      .slice(0, limit)
      .map(entity => ({
        id: entity.entityId,
        type: entity.entityType,
        title: entity.title,
        preview: entity.content.substring(0, 100) + '...',
        relevance: 50,
        tags: entity.tags,
        createdAt: entity.lastModified
      }));

    return entities;
  }

  private generateFilterSuggestions(query: string): string[] {
    const filters: string[] = [];

    // Common filter patterns
    if (query.includes('status:')) {
      filters.push('status:completed', 'status:in_progress', 'status:pending');
    }

    if (query.includes('priority:')) {
      filters.push('priority:high', 'priority:medium', 'priority:low');
    }

    if (query.includes('date:')) {
      filters.push('date:today', 'date:week', 'date:month');
    }

    if (query.includes('type:')) {
      filters.push('type:task', 'type:note', 'type:project', 'type:goal');
    }

    // General filters
    if (filters.length === 0) {
      filters.push(
        'status:completed',
        'priority:high',
        'date:today',
        'type:task',
        'tag:urgent'
      );
    }

    return filters;
  }

  // Recent searches
  private addRecentSearch(query: string): void {
    // Remove if already exists
    const index = this.recentSearches.indexOf(query);
    if (index > -1) {
      this.recentSearches.splice(index, 1);
    }

    // Add to beginning
    this.recentSearches.unshift(query);

    // Limit size
    if (this.recentSearches.length > this.maxRecentSearches) {
      this.recentSearches = this.recentSearches.slice(0, this.maxRecentSearches);
    }

    this.saveRecentSearches();
  }

  getRecentSearches(limit?: number): string[] {
    return limit ? this.recentSearches.slice(0, limit) : [...this.recentSearches];
  }

  clearRecentSearches(): void {
    this.recentSearches = [];
    this.saveRecentSearches();
  }

  // Advanced search features
  async searchSimilar(entityId: string, entityType: 'task' | 'goal' | 'project' | 'note' | 'event', limit: number = 10): Promise<SearchResult[]> {
    const entity = this.index.get(`${entityType}_${entityId}`);
    if (!entity) return [];

    // Extract key terms from the entity's content and tags
    const terms = [...entity.tags, ...entity.content.split(/\s+/).slice(0, 10)];

    const query: SearchQuery = {
      query: terms.join(' '),
      entityTypes: [entityType],
      pagination: { limit: limit + 1, page: 1 } // +1 to account for the original entity
    };

    const results = await this.search(query);

    // Remove the original entity from results
    return results.results.filter(result => result.id !== entityId);
  }

  async searchByDateRange(
    startDate: Date,
    endDate: Date,
    entityTypes?: Array<'task' | 'goal' | 'project' | 'note' | 'event'>,
    limit?: number
  ): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    for (const [key, entity] of this.index.entries()) {
      if (entityTypes && !entityTypes.includes(entity.entityType)) continue;

      if (entity.lastModified >= startDate && entity.lastModified <= endDate) {
        results.push({
          id: entity.entityId,
          type: entity.entityType,
          title: entity.title,
          preview: entity.content.substring(0, 100) + '...',
          relevance: 50,
          tags: entity.tags,
          createdAt: entity.lastModified
        });
      }
    }

    return results
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async searchByTags(
    tags: string[],
    entityTypes?: Array<'task' | 'goal' | 'project' | 'note' | 'event'>,
    limit?: number
  ): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    for (const [key, entity] of this.index.entries()) {
      if (entityTypes && !entityTypes.includes(entity.entityType)) continue;

      const hasMatchingTag = tags.some(searchTag =>
        entity.tags.some(entityTag => entityTag.includes(searchTag.toLowerCase()))
      );

      if (hasMatchingTag) {
        results.push({
          id: entity.entityId,
          type: entity.entityType,
          title: entity.title,
          preview: entity.content.substring(0, 100) + '...',
          relevance: 60,
          tags: entity.tags,
          createdAt: entity.lastModified
        });
      }
    }

    return results
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, limit);
  }

  // Analytics
  getSearchAnalytics(): {
    totalSearches: number;
    popularQueries: Array<{ query: string; count: number }>;
    searchTrends: Array<{ date: string; searches: number }>;
    averageResults: number;
    noResultsQueries: string[];
  } {
    // This would track search analytics in a real implementation
    return {
      totalSearches: this.recentSearches.length,
      popularQueries: [],
      searchTrends: [],
      averageResults: 0,
      noResultsQueries: []
    };
  }

  // Persistence
  private saveIndex(): void {
    try {
      const indexData = Array.from(this.index.entries());
      localStorage.setItem('searchIndex', JSON.stringify(indexData));
    } catch (error) {
      console.error('Failed to save search index:', error);
    }
  }

  private loadIndex(): void {
    try {
      const data = localStorage.getItem('searchIndex');
      if (data) {
        const parsed = JSON.parse(data);
        this.index = new Map(
          parsed.map(([key, value]: [string, any]) => [
            key,
            {
              ...value,
              indexedAt: new Date(value.indexedAt),
              lastModified: new Date(value.lastModified)
            }
          ])
        );
      }
    } catch (error) {
      console.error('Failed to load search index:', error);
      this.index = new Map();
    }
  }

  private saveRecentSearches(): void {
    try {
      localStorage.setItem('recentSearches', JSON.stringify(this.recentSearches));
    } catch (error) {
      console.error('Failed to save recent searches:', error);
    }
  }

  private loadRecentSearches(): void {
    try {
      const data = localStorage.getItem('recentSearches');
      if (data) {
        this.recentSearches = JSON.parse(data);
      }
    } catch (error) {
      console.error('Failed to load recent searches:', error);
      this.recentSearches = [];
    }
  }

  // Maintenance
  cleanupIndex(): void {
    // Remove old entries or optimize index
    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 6); // Keep last 6 months

    const keysToDelete: string[] = [];

    for (const [key, entity] of this.index.entries()) {
      if (entity.lastModified < cutoffDate) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.index.delete(key));

    if (keysToDelete.length > 0) {
      console.log(`Cleaned up ${keysToDelete.length} old search index entries`);
      this.saveIndex();
    }
  }

  rebuildIndex(): void {
    // This would rebuild the entire index from the database
    console.log('Rebuilding search index...');
    // Implementation would iterate through all entities and re-index them
  }

  getIndexStats(): {
    totalEntries: number;
    totalSize: number;
    averageEntrySize: number;
    oldestEntry: Date | null;
    newestEntry: Date | null;
    entriesByType: Record<string, number>;
  } {
    const entries = Array.from(this.index.values());

    if (entries.length === 0) {
      return {
        totalEntries: 0,
        totalSize: 0,
        averageEntrySize: 0,
        oldestEntry: null,
        newestEntry: null,
        entriesByType: {}
      };
    }

    const totalSize = entries.reduce((sum, entry) =>
      sum + JSON.stringify(entry).length, 0
    );

    const entriesByType: Record<string, number> = {};
    entries.forEach(entry => {
      entriesByType[entry.entityType] = (entriesByType[entry.entityType] || 0) + 1;
    });

    const timestamps = entries.map(entry => entry.indexedAt.getTime());
    const oldestTimestamp = Math.min(...timestamps);
    const newestTimestamp = Math.max(...timestamps);

    return {
      totalEntries: entries.length,
      totalSize,
      averageEntrySize: totalSize / entries.length,
      oldestEntry: new Date(oldestTimestamp),
      newestEntry: new Date(newestTimestamp),
      entriesByType
    };
  }
}
