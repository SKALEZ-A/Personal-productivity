import { AppSettings, User, NotificationPreferences, ProductivitySettings, PrivacySettings, IntegrationSettings } from '../types';

export interface ConfigurationValidation {
  isValid: boolean;
  errors: Array<{
    field: string;
    message: string;
    severity: 'error' | 'warning';
  }>;
  warnings: Array<{
    field: string;
    message: string;
  }>;
}

export interface ConfigurationBackup {
  id: string;
  timestamp: Date;
  version: string;
  settings: AppSettings;
  userPreferences: User['preferences'];
  checksum: string;
}

export interface ConfigurationMigration {
  fromVersion: string;
  toVersion: string;
  changes: Array<{
    type: 'add' | 'remove' | 'modify' | 'rename';
    path: string;
    oldValue?: any;
    newValue?: any;
    description: string;
  }>;
  appliedAt?: Date;
  success: boolean;
}

export interface ConfigurationPreset {
  id: string;
  name: string;
  description: string;
  category: 'productivity' | 'minimal' | 'power_user' | 'creative' | 'business' | 'student';
  settings: Partial<AppSettings>;
  preview: {
    productivity: number; // 1-10 scale
    complexity: number; // 1-10 scale
    customization: number; // 1-10 scale
  };
}

export class ConfigurationManager {
  private settings: AppSettings;
  private userPreferences: User['preferences'];
  private backups: ConfigurationBackup[] = [];
  private migrations: ConfigurationMigration[] = [];
  private presets: ConfigurationPreset[] = [];
  private watchers: Map<string, Array<(config: any) => void>> = new Map();

  constructor() {
    this.settings = this.getDefaultSettings();
    this.userPreferences = this.getDefaultUserPreferences();
    this.initializePresets();
    this.loadConfiguration();
  }

  // Configuration loading and saving
  private loadConfiguration(): void {
    try {
      const settingsData = localStorage.getItem('appSettings');
      if (settingsData) {
        const parsed = JSON.parse(settingsData);
        this.settings = { ...this.settings, ...parsed };
      }

      const preferencesData = localStorage.getItem('userPreferences');
      if (preferencesData) {
        const parsed = JSON.parse(preferencesData);
        this.userPreferences = { ...this.userPreferences, ...parsed };
      }

      const backupsData = localStorage.getItem('configBackups');
      if (backupsData) {
        this.backups = JSON.parse(backupsData).map((backup: any) => ({
          ...backup,
          timestamp: new Date(backup.timestamp)
        }));
      }

      const migrationsData = localStorage.getItem('configMigrations');
      if (migrationsData) {
        this.migrations = JSON.parse(migrationsData).map((migration: any) => ({
          ...migration,
          appliedAt: migration.appliedAt ? new Date(migration.appliedAt) : undefined
        }));
      }
    } catch (error) {
      console.error('Failed to load configuration:', error);
      // Reset to defaults on error
      this.settings = this.getDefaultSettings();
      this.userPreferences = this.getDefaultUserPreferences();
    }
  }

  private saveConfiguration(): void {
    try {
      localStorage.setItem('appSettings', JSON.stringify(this.settings));
      localStorage.setItem('userPreferences', JSON.stringify(this.userPreferences));
      localStorage.setItem('configBackups', JSON.stringify(this.backups));
      localStorage.setItem('configMigrations', JSON.stringify(this.migrations));
    } catch (error) {
      console.error('Failed to save configuration:', error);
    }
  }

  // Settings management
  getSettings(): AppSettings {
    return { ...this.settings };
  }

  getUserPreferences(): User['preferences'] {
    return { ...this.userPreferences };
  }

  async updateSettings(updates: Partial<AppSettings>): Promise<ConfigurationValidation> {
    const newSettings = { ...this.settings, ...updates };
    const validation = this.validateSettings(newSettings);

    if (validation.isValid) {
      // Create backup before updating
      await this.createBackup();

      this.settings = newSettings;
      this.saveConfiguration();

      // Notify watchers
      this.notifyWatchers('settings', this.settings);
    }

    return validation;
  }

  async updateUserPreferences(updates: Partial<User['preferences']>): Promise<ConfigurationValidation> {
    const newPreferences = { ...this.userPreferences, ...updates };
    const validation = this.validateUserPreferences(newPreferences);

    if (validation.isValid) {
      // Create backup before updating
      await this.createBackup();

      this.userPreferences = newPreferences;
      this.saveConfiguration();

      // Notify watchers
      this.notifyWatchers('preferences', this.userPreferences);
    }

    return validation;
  }

  // Configuration presets
  getPresets(): ConfigurationPreset[] {
    return [...this.presets];
  }

  async applyPreset(presetId: string): Promise<boolean> {
    const preset = this.presets.find(p => p.id === presetId);
    if (!preset) return false;

    // Create backup before applying preset
    await this.createBackup();

    // Apply preset settings
    const updatedSettings = { ...this.settings, ...preset.settings };
    const validation = await this.updateSettings(updatedSettings);

    return validation.isValid;
  }

  // Configuration backup and restore
  async createBackup(description?: string): Promise<ConfigurationBackup> {
    const backup: ConfigurationBackup = {
      id: this.generateId(),
      timestamp: new Date(),
      version: this.getCurrentVersion(),
      settings: { ...this.settings },
      userPreferences: { ...this.userPreferences },
      checksum: this.calculateChecksum({ settings: this.settings, userPreferences: this.userPreferences })
    };

    this.backups.push(backup);

    // Keep only last 10 backups
    if (this.backups.length > 10) {
      this.backups = this.backups.slice(-10);
    }

    this.saveConfiguration();

    return backup;
  }

  async restoreBackup(backupId: string): Promise<boolean> {
    const backup = this.backups.find(b => b.id === backupId);
    if (!backup) return false;

    // Validate backup integrity
    const currentChecksum = this.calculateChecksum({
      settings: backup.settings,
      userPreferences: backup.userPreferences
    });

    if (currentChecksum !== backup.checksum) {
      console.error('Backup integrity check failed');
      return false;
    }

    // Create backup of current state before restoring
    await this.createBackup('Auto-backup before restore');

    // Restore from backup
    this.settings = { ...backup.settings };
    this.userPreferences = { ...backup.userPreferences };

    this.saveConfiguration();

    // Notify watchers
    this.notifyWatchers('settings', this.settings);
    this.notifyWatchers('preferences', this.userPreferences);

    return true;
  }

  getBackups(): ConfigurationBackup[] {
    return [...this.backups].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // Configuration validation
  validateSettings(settings: AppSettings): ConfigurationValidation {
    const errors: ConfigurationValidation['errors'] = [];
    const warnings: ConfigurationValidation['warnings'] = [];

    // Theme validation
    if (!['light', 'dark', 'auto'].includes(settings.theme)) {
      errors.push({
        field: 'theme',
        message: 'Theme must be one of: light, dark, auto',
        severity: 'error'
      });
    }

    // Language validation
    if (!this.isValidLanguage(settings.language)) {
      errors.push({
        field: 'language',
        message: 'Invalid language code',
        severity: 'error'
      });
    }

    // Time format validation
    if (!['12h', '24h'].includes(settings.timeFormat)) {
      errors.push({
        field: 'timeFormat',
        message: 'Time format must be either 12h or 24h',
        severity: 'error'
      });
    }

    // Working hours validation
    if (settings.workingHours) {
      const startTime = this.parseTime(settings.workingHours.start);
      const endTime = this.parseTime(settings.workingHours.end);

      if (!startTime || !endTime) {
        errors.push({
          field: 'workingHours',
          message: 'Working hours must be in HH:MM format',
          severity: 'error'
        });
      } else if (startTime >= endTime) {
        errors.push({
          field: 'workingHours',
          message: 'Start time must be before end time',
          severity: 'error'
        });
      }
    }

    // Notification settings validation
    if (settings.notifications) {
      if (settings.notifications.reminderMinutes < 0 || settings.notifications.reminderMinutes > 60) {
        errors.push({
          field: 'notifications.reminderMinutes',
          message: 'Reminder minutes must be between 0 and 60',
          severity: 'error'
        });
      }
    }

    // Productivity settings validation
    if (settings.productivity) {
      const { pomodoroDuration, shortBreakDuration, longBreakDuration, longBreakInterval } = settings.productivity;

      if (pomodoroDuration < 5 || pomodoroDuration > 60) {
        errors.push({
          field: 'productivity.pomodoroDuration',
          message: 'Pomodoro duration must be between 5 and 60 minutes',
          severity: 'error'
        });
      }

      if (shortBreakDuration < 1 || shortBreakDuration > 30) {
        warnings.push({
          field: 'productivity.shortBreakDuration',
          message: 'Short break duration seems unusual (recommended: 5 minutes)'
        });
      }

      if (longBreakDuration < 5 || longBreakDuration > 60) {
        errors.push({
          field: 'productivity.longBreakDuration',
          message: 'Long break duration must be between 5 and 60 minutes',
          severity: 'error'
        });
      }

      if (longBreakInterval < 2 || longBreakInterval > 10) {
        errors.push({
          field: 'productivity.longBreakInterval',
          message: 'Long break interval must be between 2 and 10 pomodoros',
          severity: 'error'
        });
      }
    }

    return {
      isValid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
      warnings
    };
  }

  validateUserPreferences(preferences: User['preferences']): ConfigurationValidation {
    const errors: ConfigurationValidation['errors'] = [];
    const warnings: ConfigurationValidation['warnings'] = [];

    // Theme validation
    if (!['light', 'dark', 'auto'].includes(preferences.theme)) {
      errors.push({
        field: 'theme',
        message: 'Theme must be one of: light, dark, auto',
        severity: 'error'
      });
    }

    // Language validation
    if (!this.isValidLanguage(preferences.language)) {
      errors.push({
        field: 'language',
        message: 'Invalid language code',
        severity: 'error'
      });
    }

    // Date format validation
    if (!this.isValidDateFormat(preferences.dateFormat)) {
      errors.push({
        field: 'dateFormat',
        message: 'Invalid date format',
        severity: 'error'
      });
    }

    // Time format validation
    if (!['12h', '24h'].includes(preferences.timeFormat)) {
      errors.push({
        field: 'timeFormat',
        message: 'Time format must be either 12h or 24h',
        severity: 'error'
      });
    }

    // Notification preferences validation
    if (preferences.notifications) {
      // All notification preferences are optional booleans, no validation needed
    }

    return {
      isValid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
      warnings
    };
  }

  // Configuration watchers
  watchSettings(callback: (settings: AppSettings) => void): string {
    return this.watch('settings', callback);
  }

  watchPreferences(callback: (preferences: User['preferences']) => void): string {
    return this.watch('preferences', callback);
  }

  unwatch(watchId: string): boolean {
    for (const [key, callbacks] of this.watchers) {
      const index = callbacks.findIndex(cb => cb.id === watchId);
      if (index !== -1) {
        callbacks.splice(index, 1);
        return true;
      }
    }
    return false;
  }

  // Configuration import/export
  exportConfiguration(): string {
    const exportData = {
      version: this.getCurrentVersion(),
      exportedAt: new Date().toISOString(),
      settings: this.settings,
      userPreferences: this.userPreferences,
      checksum: this.calculateChecksum({
        settings: this.settings,
        userPreferences: this.userPreferences
      })
    };

    return JSON.stringify(exportData, null, 2);
  }

  async importConfiguration(configData: string): Promise<ConfigurationValidation> {
    try {
      const importData = JSON.parse(configData);

      // Validate import data structure
      if (!importData.settings || !importData.userPreferences) {
        return {
          isValid: false,
          errors: [{
            field: 'import',
            message: 'Invalid configuration file format',
            severity: 'error'
          }],
          warnings: []
        };
      }

      // Validate checksum if present
      if (importData.checksum) {
        const calculatedChecksum = this.calculateChecksum({
          settings: importData.settings,
          userPreferences: importData.userPreferences
        });

        if (calculatedChecksum !== importData.checksum) {
          return {
            isValid: false,
            errors: [{
              field: 'import',
              message: 'Configuration file integrity check failed',
              severity: 'error'
            }],
            warnings: []
          };
        }
      }

      // Validate imported settings
      const settingsValidation = this.validateSettings(importData.settings);
      const preferencesValidation = this.validateUserPreferences(importData.userPreferences);

      const allErrors = [...settingsValidation.errors, ...preferencesValidation.errors];
      const allWarnings = [...settingsValidation.warnings, ...preferencesValidation.warnings];

      if (allErrors.filter(e => e.severity === 'error').length > 0) {
        return {
          isValid: false,
          errors: allErrors,
          warnings: allWarnings
        };
      }

      // Create backup before importing
      await this.createBackup('Auto-backup before import');

      // Apply imported configuration
      this.settings = { ...this.settings, ...importData.settings };
      this.userPreferences = { ...this.userPreferences, ...importData.userPreferences };

      this.saveConfiguration();

      // Notify watchers
      this.notifyWatchers('settings', this.settings);
      this.notifyWatchers('preferences', this.userPreferences);

      return {
        isValid: true,
        errors: [],
        warnings: allWarnings
      };

    } catch (error) {
      return {
        isValid: false,
        errors: [{
          field: 'import',
          message: 'Failed to parse configuration file',
          severity: 'error'
        }],
        warnings: []
      };
    }
  }

  // Configuration migration
  async migrateConfiguration(fromVersion: string, toVersion: string): Promise<boolean> {
    const migration = this.createMigration(fromVersion, toVersion);

    if (!migration) {
      console.warn(`No migration path found from ${fromVersion} to ${toVersion}`);
      return false;
    }

    try {
      // Apply migration changes
      for (const change of migration.changes) {
        this.applyMigrationChange(change);
      }

      migration.appliedAt = new Date();
      migration.success = true;

      this.migrations.push(migration);
      this.saveConfiguration();

      return true;
    } catch (error) {
      console.error('Migration failed:', error);
      migration.success = false;
      this.migrations.push(migration);
      this.saveConfiguration();
      return false;
    }
  }

  // Reset configuration
  async resetToDefaults(): Promise<void> {
    // Create backup before resetting
    await this.createBackup('Auto-backup before reset');

    this.settings = this.getDefaultSettings();
    this.userPreferences = this.getDefaultUserPreferences();

    this.saveConfiguration();

    // Notify watchers
    this.notifyWatchers('settings', this.settings);
    this.notifyWatchers('preferences', this.userPreferences);
  }

  // Private helper methods
  private getDefaultSettings(): AppSettings {
    return {
      theme: 'auto',
      language: 'en',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      dateFormat: 'MM/DD/YYYY',
      timeFormat: '12h',
      workingHours: {
        start: '09:00',
        end: '17:00'
      },
      breakDuration: 15,
      notifications: {
        enabled: true,
        soundEnabled: true,
        desktopEnabled: true,
        reminderMinutes: 15
      },
      productivity: {
        pomodoroDuration: 25,
        shortBreakDuration: 5,
        longBreakDuration: 15,
        longBreakInterval: 4
      },
      privacy: {
        analyticsEnabled: true,
        crashReportingEnabled: true,
        dataSharingEnabled: false
      }
    };
  }

  private getDefaultUserPreferences(): User['preferences'] {
    return {
      theme: 'auto',
      language: 'en',
      dateFormat: 'MM/DD/YYYY',
      timeFormat: '12h',
      notifications: {
        email: true,
        push: true,
        reminders: true
      }
    };
  }

  private initializePresets(): void {
    this.presets = [
      {
        id: 'productivity-max',
        name: 'Productivity Max',
        description: 'Optimized for maximum productivity with frequent breaks and reminders',
        category: 'productivity',
        settings: {
          productivity: {
            pomodoroDuration: 20,
            shortBreakDuration: 5,
            longBreakDuration: 20,
            longBreakInterval: 3
          },
          notifications: {
            enabled: true,
            soundEnabled: true,
            desktopEnabled: true,
            reminderMinutes: 10
          }
        },
        preview: {
          productivity: 9,
          complexity: 7,
          customization: 6
        }
      },
      {
        id: 'minimal-focus',
        name: 'Minimal Focus',
        description: 'Clean, distraction-free environment for deep work',
        category: 'minimal',
        settings: {
          notifications: {
            enabled: false,
            soundEnabled: false,
            desktopEnabled: false,
            reminderMinutes: 30
          },
          productivity: {
            pomodoroDuration: 45,
            shortBreakDuration: 10,
            longBreakDuration: 25,
            longBreakInterval: 5
          }
        },
        preview: {
          productivity: 8,
          complexity: 2,
          customization: 4
        }
      },
      {
        id: 'creative-flow',
        name: 'Creative Flow',
        description: 'Designed for creative work with flexible timing',
        category: 'creative',
        settings: {
          productivity: {
            pomodoroDuration: 60,
            shortBreakDuration: 15,
            longBreakDuration: 30,
            longBreakInterval: 6
          },
          notifications: {
            enabled: true,
            soundEnabled: false,
            desktopEnabled: true,
            reminderMinutes: 20
          }
        },
        preview: {
          productivity: 7,
          complexity: 5,
          customization: 8
        }
      },
      {
        id: 'business-standard',
        name: 'Business Standard',
        description: 'Standard business settings for office environments',
        category: 'business',
        settings: {
          workingHours: {
            start: '08:00',
            end: '18:00'
          },
          notifications: {
            enabled: true,
            soundEnabled: true,
            desktopEnabled: true,
            reminderMinutes: 15
          }
        },
        preview: {
          productivity: 6,
          complexity: 4,
          customization: 5
        }
      },
      {
        id: 'student-life',
        name: 'Student Life',
        description: 'Flexible settings for academic environments',
        category: 'student',
        settings: {
          productivity: {
            pomodoroDuration: 30,
            shortBreakDuration: 10,
            longBreakDuration: 20,
            longBreakInterval: 4
          },
          workingHours: {
            start: '10:00',
            end: '22:00'
          }
        },
        preview: {
          productivity: 7,
          complexity: 3,
          customization: 7
        }
      }
    ];
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private getCurrentVersion(): string {
    return '1.0.0'; // In a real app, this would be dynamic
  }

  private calculateChecksum(data: any): string {
    const crypto = window.crypto || (window as any).msCrypto;
    if (!crypto) return 'no-crypto';

    const str = JSON.stringify(data);
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(str);

    return crypto.subtle.digest('SHA-256', dataBuffer)
      .then(hash => {
        const hashArray = Array.from(new Uint8Array(hash));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      })
      .catch(() => 'checksum-error');
  }

  private isValidLanguage(language: string): boolean {
    // Basic language code validation
    return /^[a-z]{2}(-[A-Z]{2})?$/.test(language);
  }

  private isValidDateFormat(format: string): boolean {
    // Basic date format validation
    const validFormats = ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD', 'MM-DD-YYYY'];
    return validFormats.includes(format);
  }

  private parseTime(time: string): number | null {
    const match = time.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;

    const hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

    return hours * 60 + minutes; // Convert to minutes since midnight
  }

  private watch(key: string, callback: (config: any) => void): string {
    if (!this.watchers.has(key)) {
      this.watchers.set(key, []);
    }

    const watchId = this.generateId();
    (callback as any).id = watchId;

    this.watchers.get(key)!.push(callback);
    return watchId;
  }

  private notifyWatchers(key: string, data: any): void {
    const callbacks = this.watchers.get(key);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Configuration watcher error:', error);
        }
      });
    }
  }

  private createMigration(fromVersion: string, toVersion: string): ConfigurationMigration | null {
    // Mock migration creation - in a real app, this would have predefined migrations
    const changes = [];

    // Example migration from 0.9.0 to 1.0.0
    if (fromVersion === '0.9.0' && toVersion === '1.0.0') {
      changes.push({
        type: 'add',
        path: 'privacy.analyticsEnabled',
        newValue: true,
        description: 'Added analytics preference setting'
      });
    }

    if (changes.length === 0) return null;

    return {
      fromVersion,
      toVersion,
      changes,
      success: false
    };
  }

  private applyMigrationChange(change: ConfigurationMigration['changes'][0]): void {
    const { type, path, oldValue, newValue } = change;

    switch (type) {
      case 'add':
        this.setNestedProperty(this.settings, path, newValue);
        break;
      case 'remove':
        this.deleteNestedProperty(this.settings, path);
        break;
      case 'modify':
        this.setNestedProperty(this.settings, path, newValue);
        break;
      case 'rename':
        const value = this.getNestedProperty(this.settings, path);
        this.deleteNestedProperty(this.settings, path);
        this.setNestedProperty(this.settings, path.replace(/[^.]+\./, ''), value);
        break;
    }
  }

  private getNestedProperty(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private setNestedProperty(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }

  private deleteNestedProperty(obj: any, path: string): void {
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    const target = keys.reduce((current, key) => current?.[key], obj);
    if (target) delete target[lastKey];
  }
}