import { EventEmitter } from 'events';

export interface ConfigurationSchema {
  id: string;
  name: string;
  version: string;
  description: string;
  properties: Record<string, ConfigurationProperty>;
  required?: string[];
  dependencies?: Record<string, string[]>;
  validation?: {
    customValidators: Record<string, (value: any, config: Record<string, any>) => boolean>;
    crossFieldValidation: Array<{
      fields: string[];
      validator: (values: Record<string, any>) => boolean;
      message: string;
    }>;
  };
  migration?: {
    fromVersion: string;
    toVersion: string;
    transform: (oldConfig: Record<string, any>) => Record<string, any>;
  };
}

export interface ConfigurationProperty {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'enum' | 'secret';
  description: string;
  default?: any;
  required?: boolean;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
    enum?: any[];
    custom?: (value: any) => boolean;
  };
  sensitive?: boolean;
  encrypted?: boolean;
  deprecated?: {
    since: string;
    alternative?: string;
    removeIn?: string;
  };
  examples?: any[];
  documentation?: string;
}

export interface ConfigurationProfile {
  id: string;
  name: string;
  description: string;
  extends?: string; // Profile ID to extend
  environment: 'development' | 'staging' | 'production' | 'testing';
  config: Record<string, any>;
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
    version: string;
    checksum: string;
  };
  permissions: {
    read: string[];
    write: string[];
    admin: string[];
  };
}

export interface ConfigurationOverride {
  id: string;
  target: {
    profile?: string;
    environment?: string;
    component?: string;
    instance?: string;
  };
  property: string;
  value: any;
  condition?: {
    environment?: string;
    featureFlag?: string;
    timeRange?: { start: Date; end: Date };
    custom?: (context: Record<string, any>) => boolean;
  };
  priority: number;
  enabled: boolean;
  metadata: {
    createdBy: string;
    createdAt: Date;
    expiresAt?: Date;
  };
}

export interface ConfigurationChange {
  id: string;
  property: string;
  oldValue: any;
  newValue: any;
  source: 'user' | 'system' | 'override' | 'migration' | 'hot_reload';
  timestamp: Date;
  userId?: string;
  reason?: string;
  rollback?: {
    possible: boolean;
    instructions: string;
  };
}

export interface ConfigurationValidation {
  isValid: boolean;
  errors: Array<{
    property: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
    suggestion?: string;
  }>;
  warnings: Array<{
    property: string;
    message: string;
    suggestion?: string;
  }>;
  suggestions: Array<{
    property: string;
    action: string;
    benefit: string;
  }>;
}

export interface ConfigurationSnapshot {
  id: string;
  name: string;
  description?: string;
  profileId: string;
  config: Record<string, any>;
  metadata: {
    createdAt: Date;
    createdBy: string;
    version: string;
    checksum: string;
    size: number;
  };
  tags: string[];
  restorePoint: boolean;
}

export interface ConfigurationWatcher {
  id: string;
  pattern: string; // Property pattern to watch (e.g., "database.*", "security.*")
  callback: (changes: ConfigurationChange[]) => Promise<void>;
  filter?: {
    source?: ConfigurationChange['source'][];
    userId?: string;
    property?: string;
  };
  debounce?: number; // milliseconds
  enabled: boolean;
}

export interface ConfigurationTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  schema: ConfigurationSchema;
  defaultConfig: Record<string, any>;
  examples: Array<{
    name: string;
    description: string;
    config: Record<string, any>;
    useCase: string;
  }>;
  presets: Record<string, Record<string, any>>;
  metadata: {
    author: string;
    version: string;
    tags: string[];
    popularity: number;
  };
}

export class AdvancedConfigurationManager extends EventEmitter {
  private schemas: Map<string, ConfigurationSchema> = new Map();
  private profiles: Map<string, ConfigurationProfile> = new Map();
  private overrides: Map<string, ConfigurationOverride> = new Map();
  private changes: ConfigurationChange[] = [];
  private snapshots: Map<string, ConfigurationSnapshot> = new Map();
  private watchers: Map<string, ConfigurationWatcher> = new Map();
  private templates: Map<string, ConfigurationTemplate> = new Map();

  private currentConfig: Record<string, any> = {};
  private configCache: Map<string, { value: any; expires: number }> = new Map();

  constructor() {
    super();
    this.initializeBuiltInSchemas();
    this.initializeDefaultProfiles();
  }

  // Schema Management
  registerSchema(schema: ConfigurationSchema): void {
    this.schemas.set(schema.id, schema);
  }

  getSchema(schemaId: string): ConfigurationSchema | null {
    return this.schemas.get(schemaId) || null;
  }

  validateConfiguration(config: Record<string, any>, schemaId?: string): ConfigurationValidation {
    const schema = schemaId ? this.schemas.get(schemaId) : null;
    const validation: ConfigurationValidation = {
      isValid: true,
      errors: [],
      warnings: [],
      suggestions: []
    };

    if (!schema) {
      // Basic validation without schema
      return validation;
    }

    // Validate required properties
    if (schema.required) {
      for (const required of schema.required) {
        if (!(required in config)) {
          validation.errors.push({
            property: required,
            message: `${required} is required`,
            severity: 'error'
          });
        }
      }
    }

    // Validate individual properties
    for (const [key, value] of Object.entries(config)) {
      const propertySchema = schema.properties[key];
      if (propertySchema) {
        const propertyValidation = this.validateProperty(key, value, propertySchema);
        validation.errors.push(...propertyValidation.errors);
        validation.warnings.push(...propertyValidation.warnings);
      } else {
        validation.warnings.push({
          property: key,
          message: `${key} is not defined in schema`,
          suggestion: 'Remove this property or add it to the schema'
        });
      }
    }

    // Cross-field validation
    if (schema.validation?.crossFieldValidation) {
      for (const crossValidation of schema.validation.crossFieldValidation) {
        const fieldValues: Record<string, any> = {};
        for (const field of crossValidation.fields) {
          fieldValues[field] = config[field];
        }

        if (!crossValidation.validator(fieldValues)) {
          validation.errors.push({
            property: crossValidation.fields.join(', '),
            message: crossValidation.message,
            severity: 'error'
          });
        }
      }
    }

    validation.isValid = validation.errors.filter(e => e.severity === 'error').length === 0;

    return validation;
  }

  // Profile Management
  async createProfile(profile: Omit<ConfigurationProfile, 'id' | 'metadata'>): Promise<ConfigurationProfile> {
    const fullProfile: ConfigurationProfile = {
      ...profile,
      id: `profile_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      metadata: {
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date(),
        version: '1.0.0',
        checksum: this.calculateChecksum(profile.config)
      }
    };

    // Validate profile configuration
    const validation = this.validateConfiguration(fullProfile.config);
    if (!validation.isValid) {
      throw new Error(`Invalid profile configuration: ${validation.errors.map(e => e.message).join(', ')}`);
    }

    this.profiles.set(fullProfile.id, fullProfile);
    this.emit('profileCreated', fullProfile);

    return fullProfile;
  }

  async updateProfile(profileId: string, updates: Partial<ConfigurationProfile>): Promise<void> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    Object.assign(profile, updates);
    profile.metadata.updatedAt = new Date();

    if (updates.config) {
      profile.metadata.checksum = this.calculateChecksum(updates.config);
    }

    this.emit('profileUpdated', profile);
  }

  getProfile(profileId: string): ConfigurationProfile | null {
    return this.profiles.get(profileId) || null;
  }

  getProfiles(environment?: string): ConfigurationProfile[] {
    const profiles = Array.from(this.profiles.values());
    return environment ? profiles.filter(p => p.environment === environment) : profiles;
  }

  async activateProfile(profileId: string): Promise<void> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    // Load profile configuration
    this.currentConfig = { ...profile.config };

    // Apply overrides
    await this.applyOverrides();

    this.emit('profileActivated', profile);
  }

  // Configuration Access
  get<T = any>(key: string, defaultValue?: T): T {
    const keys = key.split('.');
    let value: any = this.currentConfig;

    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        return defaultValue as T;
      }
    }

    return value as T;
  }

  async set(key: string, value: any, options: {
    userId?: string;
    reason?: string;
    validate?: boolean;
    createSnapshot?: boolean;
  } = {}): Promise<void> {
    const oldValue = this.get(key);

    // Validate if requested
    if (options.validate) {
      const validation = this.validateConfiguration({ [key]: value });
      if (!validation.isValid) {
        throw new Error(`Invalid configuration: ${validation.errors.map(e => e.message).join(', ')}`);
      }
    }

    // Update configuration
    this.setNestedValue(this.currentConfig, key.split('.'), value);

    // Create snapshot if requested
    if (options.createSnapshot) {
      await this.createSnapshot(`Auto-snapshot before ${key} change`, 'current');
    }

    // Record change
    const change: ConfigurationChange = {
      id: `change_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      property: key,
      oldValue,
      newValue: value,
      source: 'user',
      timestamp: new Date(),
      userId: options.userId,
      reason: options.reason
    };

    this.changes.push(change);

    // Notify watchers
    await this.notifyWatchers([change]);

    this.emit('configurationChanged', change);
  }

  has(key: string): boolean {
    try {
      this.get(key);
      return true;
    } catch {
      return false;
    }
  }

  // Override Management
  async createOverride(override: Omit<ConfigurationOverride, 'id' | 'metadata'>): Promise<ConfigurationOverride> {
    const fullOverride: ConfigurationOverride = {
      ...override,
      id: `override_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      metadata: {
        createdBy: 'system',
        createdAt: new Date()
      }
    };

    this.overrides.set(fullOverride.id, fullOverride);

    // Reapply overrides if this affects current config
    await this.applyOverrides();

    this.emit('overrideCreated', fullOverride);
    return fullOverride;
  }

  async removeOverride(overrideId: string): Promise<void> {
    const override = this.overrides.get(overrideId);
    if (!override) return;

    this.overrides.delete(overrideId);
    await this.applyOverrides();

    this.emit('overrideRemoved', override);
  }

  // Snapshot Management
  async createSnapshot(name: string, profileId: string, description?: string): Promise<ConfigurationSnapshot> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    const snapshot: ConfigurationSnapshot = {
      id: `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      description,
      profileId,
      config: JSON.parse(JSON.stringify(profile.config)), // Deep copy
      metadata: {
        createdAt: new Date(),
        createdBy: 'system',
        version: profile.metadata.version,
        checksum: profile.metadata.checksum,
        size: JSON.stringify(profile.config).length
      },
      tags: [],
      restorePoint: true
    };

    this.snapshots.set(snapshot.id, snapshot);
    this.emit('snapshotCreated', snapshot);

    return snapshot;
  }

  async restoreSnapshot(snapshotId: string): Promise<void> {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot ${snapshotId} not found`);
    }

    const profile = this.profiles.get(snapshot.profileId);
    if (!profile) {
      throw new Error(`Profile ${snapshot.profileId} not found`);
    }

    // Create backup snapshot
    await this.createSnapshot(`Backup before restore of ${snapshot.name}`, snapshot.profileId);

    // Restore configuration
    profile.config = JSON.parse(JSON.stringify(snapshot.config));
    profile.metadata.updatedAt = new Date();

    // Reactivate profile if it's current
    if (this.currentConfig === profile.config) {
      this.currentConfig = { ...profile.config };
      await this.applyOverrides();
    }

    this.emit('snapshotRestored', snapshot);
  }

  // Watcher Management
  addWatcher(watcher: Omit<ConfigurationWatcher, 'id'>): string {
    const id = `watcher_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullWatcher: ConfigurationWatcher = {
      ...watcher,
      id
    };

    this.watchers.set(id, fullWatcher);
    return id;
  }

  removeWatcher(watcherId: string): void {
    this.watchers.delete(watcherId);
  }

  // Template Management
  registerTemplate(template: ConfigurationTemplate): void {
    this.templates.set(template.id, template);
  }

  getTemplate(templateId: string): ConfigurationTemplate | null {
    return this.templates.get(templateId) || null;
  }

  getTemplates(category?: string): ConfigurationTemplate[] {
    const templates = Array.from(this.templates.values());
    return category ? templates.filter(t => t.category === category) : templates;
  }

  async instantiateFromTemplate(templateId: string, customizations: Record<string, any> = {}): Promise<ConfigurationProfile> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    // Merge default config with customizations
    const config = { ...template.defaultConfig, ...customizations };

    return this.createProfile({
      name: `${template.name} Instance`,
      description: `Configuration based on ${template.name} template`,
      environment: 'development',
      config,
      permissions: {
        read: ['*'],
        write: ['admin'],
        admin: ['admin']
      }
    });
  }

  // Migration Support
  async migrateConfiguration(profileId: string, targetVersion: string): Promise<void> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    const schema = Array.from(this.schemas.values()).find(s =>
      s.migration && s.migration.toVersion === targetVersion
    );

    if (!schema?.migration) {
      throw new Error(`No migration path found to version ${targetVersion}`);
    }

    // Create backup
    await this.createSnapshot(`Pre-migration backup for ${targetVersion}`, profileId);

    // Apply migration
    const migratedConfig = schema.migration.transform(profile.config);

    // Update profile
    profile.config = migratedConfig;
    profile.metadata.version = targetVersion;
    profile.metadata.updatedAt = new Date();

    // Validate migrated config
    const validation = this.validateConfiguration(migratedConfig, schema.id);
    if (!validation.isValid) {
      throw new Error(`Migration resulted in invalid configuration: ${validation.errors.map(e => e.message).join(', ')}`);
    }

    this.emit('configurationMigrated', { profileId, fromVersion: schema.migration.fromVersion, toVersion: targetVersion });
  }

  // Hot Reload Support
  async hotReload(profileId: string): Promise<void> {
    const profile = this.profiles.get(profileId);
    if (!profile) return;

    const oldConfig = { ...this.currentConfig };

    // Reload configuration
    this.currentConfig = { ...profile.config };
    await this.applyOverrides();

    // Identify changes
    const changes: ConfigurationChange[] = [];
    const allKeys = new Set([...Object.keys(oldConfig), ...Object.keys(this.currentConfig)]);

    for (const key of allKeys) {
      const oldValue = oldConfig[key];
      const newValue = this.currentConfig[key];

      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changes.push({
          id: `hot_reload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          property: key,
          oldValue,
          newValue,
          source: 'hot_reload',
          timestamp: new Date()
        });
      }
    }

    if (changes.length > 0) {
      await this.notifyWatchers(changes);
      this.emit('hotReload', { profileId, changes });
    }
  }

  // Import/Export
  async exportConfiguration(profileId: string, format: 'json' | 'yaml' | 'toml' = 'json'): Promise<string> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    const exportData = {
      profile: {
        id: profile.id,
        name: profile.name,
        environment: profile.environment,
        config: profile.config,
        metadata: profile.metadata
      },
      overrides: Array.from(this.overrides.values()).filter(o =>
        !o.target.profile || o.target.profile === profileId
      ),
      watchers: Array.from(this.watchers.values()),
      schema: Array.from(this.schemas.values()).find(s => true) // Would need proper schema association
    };

    switch (format) {
      case 'json':
        return JSON.stringify(exportData, null, 2);
      case 'yaml':
        // Would implement YAML conversion
        return JSON.stringify(exportData);
      case 'toml':
        // Would implement TOML conversion
        return JSON.stringify(exportData);
      default:
        return JSON.stringify(exportData);
    }
  }

  async importConfiguration(configData: string, format: 'json' | 'yaml' | 'toml' = 'json'): Promise<void> {
    let parsedData: any;

    switch (format) {
      case 'json':
        parsedData = JSON.parse(configData);
        break;
      case 'yaml':
        // Would implement YAML parsing
        parsedData = JSON.parse(configData);
        break;
      case 'toml':
        // Would implement TOML parsing
        parsedData = JSON.parse(configData);
        break;
      default:
        parsedData = JSON.parse(configData);
    }

    // Import profile
    if (parsedData.profile) {
      await this.createProfile(parsedData.profile);
    }

    // Import overrides
    if (parsedData.overrides) {
      for (const override of parsedData.overrides) {
        await this.createOverride(override);
      }
    }

    // Import watchers
    if (parsedData.watchers) {
      for (const watcher of parsedData.watchers) {
        this.addWatcher(watcher);
      }
    }

    this.emit('configurationImported', parsedData);
  }

  // Private helper methods
  private validateProperty(key: string, value: any, schema: ConfigurationProperty): { errors: any[]; warnings: any[] } {
    const errors: any[] = [];
    const warnings: any[] = [];

    // Type validation
    if (!this.validateType(value, schema.type)) {
      errors.push({
        property: key,
        message: `Expected type ${schema.type}, got ${typeof value}`,
        severity: 'error'
      });
    }

    // Validation rules
    if (schema.validation) {
      if (schema.validation.min !== undefined && typeof value === 'number' && value < schema.validation.min) {
        errors.push({
          property: key,
          message: `Value must be at least ${schema.validation.min}`,
          severity: 'error'
        });
      }

      if (schema.validation.max !== undefined && typeof value === 'number' && value > schema.validation.max) {
        errors.push({
          property: key,
          message: `Value must be at most ${schema.validation.max}`,
          severity: 'error'
        });
      }

      if (schema.validation.pattern && typeof value === 'string' && !new RegExp(schema.validation.pattern).test(value)) {
        errors.push({
          property: key,
          message: `Value must match pattern ${schema.validation.pattern}`,
          severity: 'error'
        });
      }

      if (schema.validation.enum && !schema.validation.enum.includes(value)) {
        errors.push({
          property: key,
          message: `Value must be one of: ${schema.validation.enum.join(', ')}`,
          severity: 'error'
        });
      }

      if (schema.validation.custom && !schema.validation.custom(value)) {
        errors.push({
          property: key,
          message: `Value failed custom validation`,
          severity: 'error'
        });
      }
    }

    // Deprecation warnings
    if (schema.deprecated) {
      warnings.push({
        property: key,
        message: `Property is deprecated since ${schema.deprecated.since}${schema.deprecated.alternative ? `. Use ${schema.deprecated.alternative} instead` : ''}`,
        suggestion: schema.deprecated.alternative
      });
    }

    return { errors, warnings };
  }

  private validateType(value: any, type: ConfigurationProperty['type']): boolean {
    switch (type) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number' && !isNaN(value);
      case 'boolean':
        return typeof value === 'boolean';
      case 'array':
        return Array.isArray(value);
      case 'object':
        return typeof value === 'object' && value !== null && !Array.isArray(value);
      case 'enum':
        return true; // Enum validation happens separately
      case 'secret':
        return typeof value === 'string'; // Secrets are stored as strings
      default:
        return false;
    }
  }

  private async applyOverrides(): Promise<void> {
    const applicableOverrides = Array.from(this.overrides.values())
      .filter(o => o.enabled)
      .sort((a, b) => b.priority - a.priority);

    for (const override of applicableOverrides) {
      if (this.evaluateOverrideCondition(override)) {
        this.setNestedValue(this.currentConfig, override.property.split('.'), override.value);
      }
    }
  }

  private evaluateOverrideCondition(override: ConfigurationOverride): boolean {
    if (!override.condition) return true;

    // Environment check
    if (override.condition.environment) {
      // Would check current environment
      return true;
    }

    // Custom condition
    if (override.condition.custom) {
      return override.condition.custom(this.currentConfig);
    }

    return true;
  }

  private setNestedValue(obj: Record<string, any>, keys: string[], value: any): void {
    const lastKey = keys.pop()!;
    const target = keys.reduce((current, key) => {
      if (!(key in current) || typeof current[key] !== 'object') {
        current[key] = {};
      }
      return current[key];
    }, obj);

    target[lastKey] = value;
  }

  private calculateChecksum(config: Record<string, any>): string {
    const data = JSON.stringify(config, Object.keys(config).sort());
    // Simple checksum - would use crypto in real implementation
    return require('crypto').createHash('md5').update(data).digest('hex');
  }

  private async notifyWatchers(changes: ConfigurationChange[]): Promise<void> {
    for (const watcher of this.watchers.values()) {
      if (!watcher.enabled) continue;

      const relevantChanges = changes.filter(change => {
        // Check pattern match
        if (!this.matchesPattern(change.property, watcher.pattern)) continue;

        // Apply filters
        if (watcher.filter) {
          if (watcher.filter.source && !watcher.filter.source.includes(change.source)) continue;
          if (watcher.filter.userId && change.userId !== watcher.filter.userId) continue;
          if (watcher.filter.property && change.property !== watcher.filter.property) continue;
        }

        return true;
      });

      if (relevantChanges.length > 0) {
        try {
          if (watcher.debounce) {
            // Debounced execution would be implemented here
            await watcher.callback(relevantChanges);
          } else {
            await watcher.callback(relevantChanges);
          }
        } catch (error) {
          this.emit('watcherError', { watcherId: watcher.id, error, changes: relevantChanges });
        }
      }
    }
  }

  private matchesPattern(property: string, pattern: string): boolean {
    const regex = new RegExp(pattern.replace(/\*/g, '.*').replace(/\?/g, '.'));
    return regex.test(property);
  }

  private initializeBuiltInSchemas(): void {
    // Database configuration schema
    const databaseSchema: ConfigurationSchema = {
      id: 'database',
      name: 'Database Configuration',
      version: '1.0.0',
      description: 'Configuration for database connections and settings',
      properties: {
        host: {
          type: 'string',
          description: 'Database host',
          default: 'localhost',
          required: true,
          validation: {
            pattern: '^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\\.)+[a-zA-Z]{2,}$|^localhost$|^\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$'
          }
        },
        port: {
          type: 'number',
          description: 'Database port',
          default: 5432,
          required: true,
          validation: { min: 1, max: 65535 }
        },
        database: {
          type: 'string',
          description: 'Database name',
          required: true
        },
        username: {
          type: 'string',
          description: 'Database username',
          required: true
        },
        password: {
          type: 'secret',
          description: 'Database password',
          required: true,
          sensitive: true
        },
        ssl: {
          type: 'boolean',
          description: 'Enable SSL connection',
          default: true
        },
        connectionPool: {
          type: 'object',
          description: 'Connection pool settings',
          properties: {
            min: { type: 'number', default: 2, validation: { min: 1 } },
            max: { type: 'number', default: 10, validation: { min: 1 } },
            idleTimeout: { type: 'number', default: 30000, validation: { min: 1000 } }
          }
        }
      },
      required: ['host', 'port', 'database', 'username', 'password']
    };

    this.registerSchema(databaseSchema);
  }

  private initializeDefaultProfiles(): void {
    // Development profile
    this.createProfile({
      name: 'Development',
      description: 'Development environment configuration',
      environment: 'development',
      config: {
        database: {
          host: 'localhost',
          port: 5432,
          database: 'productivity_dev',
          username: 'dev_user',
          password: 'dev_password',
          ssl: false
        },
        logging: {
          level: 'debug',
          format: 'json'
        },
        features: {
          hotReload: true,
          debugMode: true
        }
      },
      permissions: {
        read: ['*'],
        write: ['developer', 'admin'],
        admin: ['admin']
      }
    });

    // Production profile
    this.createProfile({
      name: 'Production',
      description: 'Production environment configuration',
      environment: 'production',
      config: {
        database: {
          host: 'prod-db.example.com',
          port: 5432,
          database: 'productivity_prod',
          username: 'prod_user',
          password: 'prod_password',
          ssl: true,
          connectionPool: {
            min: 5,
            max: 50,
            idleTimeout: 60000
          }
        },
        logging: {
          level: 'info',
          format: 'json'
        },
        features: {
          hotReload: false,
          debugMode: false
        }
      },
      permissions: {
        read: ['*'],
        write: ['admin'],
        admin: ['admin']
      }
    });
  }

  // Public API methods
  getCurrentConfiguration(): Record<string, any> {
    return { ...this.currentConfig };
  }

  getConfigurationChanges(property?: string, limit: number = 50): ConfigurationChange[] {
    let changes = this.changes;

    if (property) {
      changes = changes.filter(c => c.property === property);
    }

    return changes
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  getSnapshots(profileId?: string): ConfigurationSnapshot[] {
    const snapshots = Array.from(this.snapshots.values());

    if (profileId) {
      return snapshots.filter(s => s.profileId === profileId);
    }

    return snapshots;
  }

  getWatchers(): ConfigurationWatcher[] {
    return Array.from(this.watchers.values());
  }

  async rollbackChange(changeId: string): Promise<void> {
    const change = this.changes.find(c => c.id === changeId);
    if (!change) {
      throw new Error(`Change ${changeId} not found`);
    }

    if (!change.rollback?.possible) {
      throw new Error(`Change ${changeId} cannot be rolled back`);
    }

    await this.set(change.property, change.oldValue, {
      reason: `Rollback of change ${changeId}`,
      createSnapshot: true
    });
  }

  async resetToDefaults(profileId: string): Promise<void> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    // Create backup
    await this.createSnapshot('Pre-reset backup', profileId);

    // Reset to default configuration
    const schema = Array.from(this.schemas.values())[0]; // Would need proper schema association
    if (schema) {
      const defaultConfig: Record<string, any> = {};
      for (const [key, property] of Object.entries(schema.properties)) {
        if (property.default !== undefined) {
          defaultConfig[key] = property.default;
        }
      }

      profile.config = defaultConfig;
      profile.metadata.updatedAt = new Date();
    }

    this.emit('configurationReset', profileId);
  }

  getConfigurationHealth(): {
    status: 'healthy' | 'warning' | 'critical';
    issues: string[];
    recommendations: string[];
  } {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check for deprecated properties
    for (const schema of this.schemas.values()) {
      for (const [key, property] of Object.entries(schema.properties)) {
        if (property.deprecated && this.has(key)) {
          issues.push(`Deprecated property: ${key}`);
          if (property.deprecated.alternative) {
            recommendations.push(`Replace ${key} with ${property.deprecated.alternative}`);
          }
        }
      }
    }

    // Check for missing required properties
    for (const schema of this.schemas.values()) {
      if (schema.required) {
        for (const required of schema.required) {
          if (!this.has(required)) {
            issues.push(`Missing required property: ${required}`);
          }
        }
      }
    }

    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (issues.length > 0) {
      status = issues.length > 5 ? 'critical' : 'warning';
    }

    return { status, issues, recommendations };
  }
}
