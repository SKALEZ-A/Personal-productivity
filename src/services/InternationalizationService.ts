import { format, parseISO, formatDistance, formatRelative, Locale } from 'date-fns';
import { enUS, es, fr, de, it, pt, ru, ja, ko, zhCN, ar } from 'date-fns/locale';

export interface TranslationKey {
  key: string;
  namespace: string;
  description?: string;
  context?: string;
  placeholders?: Record<string, string>;
}

export interface TranslationEntry {
  key: string;
  value: string;
  plural?: Record<string, string>;
  context?: string;
  metadata?: {
    lastUpdated: Date;
    updatedBy: string;
    status: 'translated' | 'needs_review' | 'approved';
    comments?: string[];
  };
}

export interface LocaleDefinition {
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  dateLocale: Locale;
  numberFormat: {
    decimalSeparator: string;
    groupSeparator: string;
    currencySymbol: string;
    currencyPosition: 'before' | 'after';
  };
  pluralRules: {
    plural: (count: number) => string;
    select: (count: number, forms: Record<string, string>) => string;
  };
  fallbackLocales: string[];
}

export interface TranslationBundle {
  locale: string;
  namespace: string;
  translations: Record<string, TranslationEntry>;
  metadata: {
    version: string;
    lastUpdated: Date;
    contributors: string[];
    coverage: number; // percentage
  };
}

export interface InterpolationOptions {
  locale?: string;
  plural?: number;
  context?: string;
  fallback?: string;
  transforms?: Array<{
    type: 'uppercase' | 'lowercase' | 'capitalize' | 'titlecase';
    applyTo?: string[]; // placeholder names
  }>;
}

export interface NumberFormatOptions {
  locale?: string;
  style?: 'decimal' | 'currency' | 'percent' | 'unit';
  currency?: string;
  unit?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  useGrouping?: boolean;
}

export interface DateFormatOptions {
  locale?: string;
  format?: string;
  relative?: boolean;
  distance?: boolean;
  timezone?: string;
}

export interface LocaleDetectionOptions {
  priority: Array<'query' | 'cookie' | 'header' | 'navigator' | 'localStorage' | 'default'>;
  fallback: string;
  supported: string[];
  cookieName?: string;
  queryParam?: string;
  headerName?: string;
}

export interface TranslationMemory {
  sourceText: string;
  translatedText: string;
  sourceLocale: string;
  targetLocale: string;
  context?: string;
  quality: number; // 0-1
  usage: {
    count: number;
    lastUsed: Date;
    createdAt: Date;
  };
}

export interface LocalizationProject {
  id: string;
  name: string;
  description: string;
  sourceLocale: string;
  targetLocales: string[];
  status: 'planning' | 'in_progress' | 'review' | 'completed';
  progress: {
    totalKeys: number;
    translatedKeys: number;
    reviewedKeys: number;
    approvedKeys: number;
  };
  team: {
    translators: Record<string, string[]>; // locale -> userIds
    reviewers: Record<string, string[]>; // locale -> userIds
    managers: string[];
  };
  deadlines: {
    translation: Date;
    review: Date;
    final: Date;
  };
  quality: {
    score: number;
    issues: Array<{
      type: 'inconsistency' | 'terminology' | 'style' | 'accuracy';
      severity: 'low' | 'medium' | 'high';
      description: string;
      suggestions: string[];
    }>;
  };
  createdAt: Date;
  updatedAt: Date;
}

export class InternationalizationService {
  private locales: Map<string, LocaleDefinition> = new Map();
  private translationBundles: Map<string, Map<string, TranslationBundle>> = new Map(); // locale -> namespace -> bundle
  private translationMemory: Map<string, TranslationMemory[]> = new Map(); // sourceLocale_targetLocale -> memories
  private localizationProjects: Map<string, LocalizationProject> = new Map();
  private currentLocale: string = 'en';
  private fallbackLocale: string = 'en';

  constructor() {
    this.initializeLocales();
    this.initializeDefaultTranslations();
  }

  // Locale Management
  registerLocale(definition: LocaleDefinition): void {
    this.locales.set(definition.code, definition);
  }

  unregisterLocale(localeCode: string): void {
    this.locales.delete(localeCode);
    this.translationBundles.delete(localeCode);
  }

  getLocale(localeCode: string): LocaleDefinition | null {
    return this.locales.get(localeCode) || null;
  }

  getAvailableLocales(): LocaleDefinition[] {
    return Array.from(this.locales.values());
  }

  setCurrentLocale(localeCode: string): void {
    if (!this.locales.has(localeCode)) {
      throw new Error(`Locale ${localeCode} is not registered`);
    }
    this.currentLocale = localeCode;
  }

  getCurrentLocale(): string {
    return this.currentLocale;
  }

  detectUserLocale(options: LocaleDetectionOptions): string {
    for (const method of options.priority) {
      let detected: string | null = null;

      switch (method) {
        case 'query':
          detected = this.detectFromQuery(options.queryParam || 'lang');
          break;
        case 'cookie':
          detected = this.detectFromCookie(options.cookieName || 'locale');
          break;
        case 'header':
          detected = this.detectFromHeader(options.headerName || 'accept-language');
          break;
        case 'navigator':
          detected = this.detectFromNavigator();
          break;
        case 'localStorage':
          detected = this.detectFromLocalStorage();
          break;
        case 'default':
          detected = options.fallback;
          break;
      }

      if (detected && this.isSupportedLocale(detected, options.supported)) {
        return detected;
      }
    }

    return options.fallback;
  }

  // Translation Management
  async loadTranslationBundle(locale: string, namespace: string, bundle: TranslationBundle): Promise<void> {
    if (!this.translationBundles.has(locale)) {
      this.translationBundles.set(locale, new Map());
    }

    const localeBundles = this.translationBundles.get(locale)!;
    localeBundles.set(namespace, bundle);
  }

  async addTranslation(locale: string, namespace: string, key: string, entry: TranslationEntry): Promise<void> {
    if (!this.translationBundles.has(locale)) {
      this.translationBundles.set(locale, new Map());
    }

    const localeBundles = this.translationBundles.get(locale)!;

    if (!localeBundles.has(namespace)) {
      localeBundles.set(namespace, {
        locale,
        namespace,
        translations: {},
        metadata: {
          version: '1.0.0',
          lastUpdated: new Date(),
          contributors: [],
          coverage: 0
        }
      });
    }

    const bundle = localeBundles.get(namespace)!;
    bundle.translations[key] = entry;
    bundle.metadata.lastUpdated = new Date();
    bundle.metadata.coverage = this.calculateBundleCoverage(bundle);
  }

  translate(key: string, options: InterpolationOptions = {}): string {
    const locale = options.locale || this.currentLocale;
    const namespace = key.split(':')[0] || 'common';
    const actualKey = key.split(':')[1] || key;

    let translation = this.findTranslation(locale, namespace, actualKey, options.fallback);

    if (!translation) {
      // Fallback to default locale
      translation = this.findTranslation(this.fallbackLocale, namespace, actualKey, options.fallback);

      if (!translation) {
        // Return key if no translation found
        return key;
      }
    }

    // Handle pluralization
    if (options.plural !== undefined && translation.plural) {
      const localeDef = this.locales.get(locale);
      if (localeDef) {
        translation.value = localeDef.pluralRules.select(options.plural, {
          ...translation.plural,
          other: translation.value
        });
      }
    }

    // Apply interpolation
    if (options.placeholders) {
      translation.value = this.interpolateString(translation.value, options.placeholders);
    }

    // Apply transforms
    if (options.transforms) {
      translation.value = this.applyTransforms(translation.value, options.transforms);
    }

    return translation.value;
  }

  // Number and Date Formatting
  formatNumber(value: number, options: NumberFormatOptions = {}): string {
    const locale = options.locale || this.currentLocale;
    const localeDef = this.locales.get(locale);

    if (!localeDef) {
      return value.toString();
    }

    // Simple number formatting - would use Intl.NumberFormat in real implementation
    let formatted = value.toString();

    if (options.style === 'currency') {
      const symbol = options.currency || localeDef.numberFormat.currencySymbol;
      const position = localeDef.numberFormat.currencyPosition;
      formatted = position === 'before' ? `${symbol}${formatted}` : `${formatted}${symbol}`;
    }

    if (options.style === 'percent') {
      formatted = `${formatted}%`;
    }

    return formatted;
  }

  formatDate(date: Date, options: DateFormatOptions = {}): string {
    const locale = options.locale || this.currentLocale;
    const localeDef = this.locales.get(locale);

    if (!localeDef) {
      return date.toISOString();
    }

    if (options.relative) {
      return formatRelative(date, new Date(), { locale: localeDef.dateLocale });
    }

    if (options.distance) {
      return formatDistance(date, new Date(), { locale: localeDef.dateLocale });
    }

    const formatString = options.format || 'PPP p'; // Default format
    return format(date, formatString, { locale: localeDef.dateLocale });
  }

  formatList(items: string[], options: { locale?: string; style?: 'narrow' | 'short' | 'long' } = {}): string {
    const locale = options.locale || this.currentLocale;

    // Simple list formatting - would use Intl.ListFormat in real implementation
    const style = options.style || 'long';

    if (items.length === 0) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) {
      return style === 'long' ? `${items[0]} and ${items[1]}` : `${items[0]}, ${items[1]}`;
    }

    const allButLast = items.slice(0, -1).join(', ');
    const last = items[items.length - 1];

    return style === 'long' ? `${allButLast}, and ${last}` : `${allButLast}, ${last}`;
  }

  // Translation Memory
  async addToTranslationMemory(memory: Omit<TranslationMemory, 'usage'>): Promise<void> {
    const key = `${memory.sourceLocale}_${memory.targetLocale}`;
    if (!this.translationMemory.has(key)) {
      this.translationMemory.set(key, []);
    }

    const memories = this.translationMemory.get(key)!;
    const existingIndex = memories.findIndex(m =>
      m.sourceText === memory.sourceText && m.context === memory.context
    );

    if (existingIndex !== -1) {
      // Update existing
      memories[existingIndex] = {
        ...memories[existingIndex],
        translatedText: memory.translatedText,
        quality: memory.quality,
        usage: {
          ...memories[existingIndex].usage,
          lastUsed: new Date(),
          count: memories[existingIndex].usage.count + 1
        }
      };
    } else {
      // Add new
      memories.push({
        ...memory,
        usage: {
          count: 1,
          lastUsed: new Date(),
          createdAt: new Date()
        }
      });
    }
  }

  searchTranslationMemory(sourceText: string, sourceLocale: string, targetLocale: string, context?: string): TranslationMemory[] {
    const key = `${sourceLocale}_${targetLocale}`;
    const memories = this.translationMemory.get(key) || [];

    return memories
      .filter(memory =>
        memory.sourceText.toLowerCase().includes(sourceText.toLowerCase()) &&
        (!context || memory.context === context)
      )
      .sort((a, b) => b.quality - a.quality)
      .slice(0, 10); // Return top 10 matches
  }

  // Localization Projects
  async createLocalizationProject(project: Omit<LocalizationProject, 'id' | 'createdAt' | 'updatedAt'>): Promise<LocalizationProject> {
    const localizationProject: LocalizationProject = {
      ...project,
      id: `project_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.localizationProjects.set(localizationProject.id, localizationProject);
    return localizationProject;
  }

  async updateProjectProgress(projectId: string, locale: string, progress: { translated: number; reviewed: number; approved: number }): Promise<void> {
    const project = this.localizationProjects.get(projectId);
    if (!project) return;

    // Update progress for specific locale
    // In a real implementation, this would track per-locale progress
    project.progress.translatedKeys = Math.max(project.progress.translatedKeys, progress.translated);
    project.progress.reviewedKeys = Math.max(project.progress.reviewedKeys, progress.reviewed);
    project.progress.approvedKeys = Math.max(project.progress.approvedKeys, progress.approved);
    project.updatedAt = new Date();
  }

  getLocalizationProjects(): LocalizationProject[] {
    return Array.from(this.localizationProjects.values());
  }

  // Translation Quality Assurance
  validateTranslation(sourceText: string, translatedText: string, sourceLocale: string, targetLocale: string): {
    score: number;
    issues: Array<{
      type: string;
      severity: 'low' | 'medium' | 'high';
      description: string;
      suggestion?: string;
    }>;
  } {
    const issues = [];

    // Length validation
    const lengthRatio = translatedText.length / sourceText.length;
    if (lengthRatio < 0.5 || lengthRatio > 2.0) {
      issues.push({
        type: 'length',
        severity: 'medium',
        description: 'Translation length significantly differs from source',
        suggestion: 'Check if all content was translated'
      });
    }

    // Placeholder validation
    const sourcePlaceholders = sourceText.match(/\{\w+\}/g) || [];
    const targetPlaceholders = translatedText.match(/\{\w+\}/g) || [];
    if (sourcePlaceholders.length !== targetPlaceholders.length) {
      issues.push({
        type: 'placeholders',
        severity: 'high',
        description: 'Placeholder mismatch between source and translation',
        suggestion: 'Ensure all placeholders are preserved'
      });
    }

    // Punctuation validation
    const sourceEnding = sourceText.charAt(sourceText.length - 1);
    const targetEnding = translatedText.charAt(translatedText.length - 1);
    if (sourceEnding !== targetEnding && /[.!?]/.test(sourceEnding)) {
      issues.push({
        type: 'punctuation',
        severity: 'low',
        description: 'Punctuation mismatch',
        suggestion: 'Check punctuation consistency'
      });
    }

    const score = Math.max(0, 1 - (issues.length * 0.1));

    return { score, issues };
  }

  // Export and Import
  async exportTranslations(locale: string, namespaces?: string[]): Promise<TranslationBundle[]> {
    const localeBundles = this.translationBundles.get(locale);
    if (!localeBundles) return [];

    const bundles = Array.from(localeBundles.values());

    if (namespaces) {
      return bundles.filter(bundle => namespaces.includes(bundle.namespace));
    }

    return bundles;
  }

  async importTranslations(bundles: TranslationBundle[]): Promise<void> {
    for (const bundle of bundles) {
      await this.loadTranslationBundle(bundle.locale, bundle.namespace, bundle);
    }
  }

  // RTL and Text Direction Support
  getTextDirection(locale?: string): 'ltr' | 'rtl' {
    const localeCode = locale || this.currentLocale;
    const localeDef = this.locales.get(localeCode);
    return localeDef?.direction || 'ltr';
  }

  isRTLLocale(locale?: string): boolean {
    return this.getTextDirection(locale) === 'rtl';
  }

  // Private helper methods
  private initializeLocales(): void {
    const locales: LocaleDefinition[] = [
      {
        code: 'en',
        name: 'English',
        nativeName: 'English',
        direction: 'ltr',
        dateLocale: enUS,
        numberFormat: {
          decimalSeparator: '.',
          groupSeparator: ',',
          currencySymbol: '$',
          currencyPosition: 'before'
        },
        pluralRules: {
          plural: (count: number) => count === 1 ? 'one' : 'other',
          select: (count: number, forms: Record<string, string>) =>
            forms[count === 1 ? 'one' : 'other'] || forms.other || ''
        },
        fallbackLocales: []
      },
      {
        code: 'es',
        name: 'Spanish',
        nativeName: 'Español',
        direction: 'ltr',
        dateLocale: es,
        numberFormat: {
          decimalSeparator: ',',
          groupSeparator: '.',
          currencySymbol: '€',
          currencyPosition: 'after'
        },
        pluralRules: {
          plural: (count: number) => count === 1 ? 'one' : 'other',
          select: (count: number, forms: Record<string, string>) =>
            forms[count === 1 ? 'one' : 'other'] || forms.other || ''
        },
        fallbackLocales: ['en']
      },
      {
        code: 'fr',
        name: 'French',
        nativeName: 'Français',
        direction: 'ltr',
        dateLocale: fr,
        numberFormat: {
          decimalSeparator: ',',
          groupSeparator: ' ',
          currencySymbol: '€',
          currencyPosition: 'after'
        },
        pluralRules: {
          plural: (count: number) => count === 1 ? 'one' : 'other',
          select: (count: number, forms: Record<string, string>) =>
            forms[count === 1 ? 'one' : 'other'] || forms.other || ''
        },
        fallbackLocales: ['en']
      },
      {
        code: 'de',
        name: 'German',
        nativeName: 'Deutsch',
        direction: 'ltr',
        dateLocale: de,
        numberFormat: {
          decimalSeparator: ',',
          groupSeparator: '.',
          currencySymbol: '€',
          currencyPosition: 'after'
        },
        pluralRules: {
          plural: (count: number) => count === 1 ? 'one' : 'other',
          select: (count: number, forms: Record<string, string>) =>
            forms[count === 1 ? 'one' : 'other'] || forms.other || ''
        },
        fallbackLocales: ['en']
      },
      {
        code: 'ar',
        name: 'Arabic',
        nativeName: 'العربية',
        direction: 'rtl',
        dateLocale: ar,
        numberFormat: {
          decimalSeparator: '.',
          groupSeparator: ',',
          currencySymbol: 'ريال',
          currencyPosition: 'after'
        },
        pluralRules: {
          plural: (count: number) => {
            if (count === 0) return 'zero';
            if (count === 1) return 'one';
            if (count === 2) return 'two';
            if (count < 11) return 'few';
            return 'many';
          },
          select: (count: number, forms: Record<string, string>) => {
            const category = this.locales.get('ar')!.pluralRules.plural(count);
            return forms[category] || forms.other || '';
          }
        },
        fallbackLocales: ['en']
      }
      // Add more locales as needed
    ];

    locales.forEach(locale => this.registerLocale(locale));
  }

  private initializeDefaultTranslations(): void {
    // Initialize default English translations
    const defaultTranslations: Record<string, TranslationEntry> = {
      'common:save': {
        key: 'common:save',
        value: 'Save',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'common:cancel': {
        key: 'common:cancel',
        value: 'Cancel',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'common:delete': {
        key: 'common:delete',
        value: 'Delete',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'task:status.todo': {
        key: 'task:status.todo',
        value: 'To Do',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'task:status.in_progress': {
        key: 'task:status.in_progress',
        value: 'In Progress',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'task:status.completed': {
        key: 'task:status.completed',
        value: 'Completed',
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      },
      'habit:streak': {
        key: 'habit:streak',
        value: 'day streak',
        plural: {
          one: 'day streak',
          other: 'day streak'
        },
        metadata: {
          lastUpdated: new Date(),
          updatedBy: 'system',
          status: 'approved'
        }
      }
    };

    // Load default English translations
    const bundle: TranslationBundle = {
      locale: 'en',
      namespace: 'common',
      translations: defaultTranslations,
      metadata: {
        version: '1.0.0',
        lastUpdated: new Date(),
        contributors: ['system'],
        coverage: 100
      }
    };

    this.loadTranslationBundle('en', 'common', bundle);
  }

  private findTranslation(locale: string, namespace: string, key: string, fallback?: string): TranslationEntry | null {
    const localeBundles = this.translationBundles.get(locale);
    if (!localeBundles) return null;

    const bundle = localeBundles.get(namespace);
    if (!bundle) return null;

    const entry = bundle.translations[key];
    if (entry) return entry;

    // Try fallback
    if (fallback) {
      return { key, value: fallback } as TranslationEntry;
    }

    return null;
  }

  private interpolateString(template: string, placeholders: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return placeholders[key] !== undefined ? String(placeholders[key]) : match;
    });
  }

  private applyTransforms(value: string, transforms: InterpolationOptions['transforms']): string {
    for (const transform of transforms) {
      const applyToPlaceholders = transform.applyTo || [];

      if (applyToPlaceholders.length === 0) {
        // Apply to entire string
        value = this.applyTransform(value, transform.type);
      } else {
        // Apply to specific placeholders
        value = value.replace(/\{\{(\w+)\}\}/g, (match, placeholder) => {
          if (applyToPlaceholders.includes(placeholder)) {
            return this.applyTransform(match, transform.type);
          }
          return match;
        });
      }
    }

    return value;
  }

  private applyTransform(text: string, type: InterpolationOptions['transforms'][0]['type']): string {
    switch (type) {
      case 'uppercase':
        return text.toUpperCase();
      case 'lowercase':
        return text.toLowerCase();
      case 'capitalize':
        return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
      case 'titlecase':
        return text.replace(/\w\S*/g, (txt) =>
          txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
        );
      default:
        return text;
    }
  }

  private calculateBundleCoverage(bundle: TranslationBundle): number {
    // Simple coverage calculation
    const totalKeys = Object.keys(bundle.translations).length;
    const translatedKeys = Object.values(bundle.translations).filter(t => t.value && t.value !== t.key).length;

    return totalKeys > 0 ? (translatedKeys / totalKeys) * 100 : 0;
  }

  private detectFromQuery(param: string): string | null {
    // Mock query parameter detection
    return null;
  }

  private detectFromCookie(cookieName: string): string | null {
    // Mock cookie detection
    return null;
  }

  private detectFromHeader(headerName: string): string | null {
    // Mock header detection
    return null;
  }

  private detectFromNavigator(): string | null {
    // Mock navigator detection
    return navigator.language?.split('-')[0] || null;
  }

  private detectFromLocalStorage(): string | null {
    // Mock localStorage detection
    try {
      return localStorage.getItem('locale');
    } catch {
      return null;
    }
  }

  private isSupportedLocale(locale: string, supported: string[]): boolean {
    return supported.includes(locale) || supported.includes(locale.split('-')[0]);
  }

  // Public API methods
  getTranslationKeys(namespace?: string): TranslationKey[] {
    const keys: TranslationKey[] = [];

    for (const [localeCode, localeBundles] of this.translationBundles.entries()) {
      for (const [bundleNamespace, bundle] of localeBundles.entries()) {
        if (!namespace || bundleNamespace === namespace) {
          for (const [key, entry] of Object.entries(bundle.translations)) {
            keys.push({
              key: `${bundleNamespace}:${key}`,
              namespace: bundleNamespace,
              description: entry.metadata?.comments?.join(' ') || entry.context,
              context: entry.context,
              placeholders: entry.placeholders || {}
            });
          }
        }
      }
    }

    return keys;
  }

  getTranslationCoverage(locale: string, namespace?: string): number {
    const bundles = this.exportTranslations(locale, namespace ? [namespace] : undefined);
    if (bundles.length === 0) return 0;

    const totalCoverage = bundles.reduce((sum, bundle) => sum + bundle.metadata.coverage, 0);
    return totalCoverage / bundles.length;
  }

  getMissingTranslations(locale: string, referenceLocale: string = 'en'): TranslationKey[] {
    const referenceKeys = this.getTranslationKeys();
    const localeKeys = new Set(this.getTranslationKeys().map(k => k.key));

    return referenceKeys.filter(key => !localeKeys.has(key));
  }

  async bulkTranslate(sourceLocale: string, targetLocale: string, keys: string[]): Promise<void> {
    // Mock bulk translation using translation memory
    for (const key of keys) {
      const sourceEntry = this.findTranslation(sourceLocale, key.split(':')[0], key.split(':')[1]);
      if (!sourceEntry) continue;

      const memories = this.searchTranslationMemory(sourceEntry.value, sourceLocale, targetLocale);

      if (memories.length > 0) {
        const bestMatch = memories[0];
        await this.addTranslation(targetLocale, key.split(':')[0], key.split(':')[1], {
          key: key.split(':')[1],
          value: bestMatch.translatedText,
          metadata: {
            lastUpdated: new Date(),
            updatedBy: 'auto-translate',
            status: 'needs_review'
          }
        });
      }
    }
  }

  getLocaleStats(): Record<string, {
    totalKeys: number;
    translatedKeys: number;
    coverage: number;
    lastUpdated: Date;
  }> {
    const stats: Record<string, any> = {};

    for (const [locale, bundles] of this.translationBundles.entries()) {
      let totalKeys = 0;
      let translatedKeys = 0;
      let lastUpdated = new Date(0);

      for (const bundle of bundles.values()) {
        totalKeys += Object.keys(bundle.translations).length;
        translatedKeys += Object.values(bundle.translations).filter(t => t.value && t.value !== t.key).length;
        if (bundle.metadata.lastUpdated > lastUpdated) {
          lastUpdated = bundle.metadata.lastUpdated;
        }
      }

      stats[locale] = {
        totalKeys,
        translatedKeys,
        coverage: totalKeys > 0 ? (translatedKeys / totalKeys) * 100 : 0,
        lastUpdated
      };
    }

    return stats;
  }
}
