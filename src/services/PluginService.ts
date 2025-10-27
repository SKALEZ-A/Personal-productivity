import { DatabaseService } from './DatabaseService';
import { Plugin, PluginHook } from '../types';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { v4 as uuidv4 } from 'uuid';

interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  main: string;
  permissions: string[];
  hooks: PluginHook[];
  settings?: Record<string, any>;
}

interface PluginInstance {
  manifest: PluginManifest;
  module: any;
  hooks: Map<string, Function>;
}

export class PluginService {
  private pluginsDir: string;
  private loadedPlugins: Map<string, PluginInstance> = new Map();
  private hooks: Map<string, Function[]> = new Map();

  constructor(private db: DatabaseService) {
    this.pluginsDir = path.join(app.getPath('userData'), 'plugins');
    this.ensurePluginsDirectory();
  }

  private ensurePluginsDirectory() {
    if (!fs.existsSync(this.pluginsDir)) {
      fs.mkdirSync(this.pluginsDir, { recursive: true });
    }
  }

  async loadPlugin(pluginPath: string): Promise<Plugin> {
    try {
      // Check if it's a directory with manifest
      const manifestPath = path.join(pluginPath, 'package.json');

      if (!fs.existsSync(manifestPath)) {
        throw new Error('Plugin manifest not found');
      }

      // Read manifest
      const manifestContent = fs.readFileSync(manifestPath, 'utf8');
      const manifest: PluginManifest = JSON.parse(manifestContent);

      // Validate manifest
      this.validateManifest(manifest);

      // Load main module
      const mainPath = path.join(pluginPath, manifest.main);
      if (!fs.existsSync(mainPath)) {
        throw new Error('Plugin main file not found');
      }

      // Load the plugin module
      const pluginModule = require(mainPath);

      // Create plugin instance
      const pluginInstance: PluginInstance = {
        manifest,
        module: pluginModule,
        hooks: new Map()
      };

      // Register hooks
      for (const hook of manifest.hooks) {
        if (pluginModule[hook.handler]) {
          pluginInstance.hooks.set(hook.event, pluginModule[hook.handler].bind(pluginModule));
          this.registerHook(hook.event, pluginModule[hook.handler].bind(pluginModule));
        }
      }

      // Initialize plugin if it has an init method
      if (pluginModule.init) {
        await pluginModule.init({
          database: this.db,
          settings: manifest.settings || {},
          api: this.createPluginAPI(manifest)
        });
      }

      // Store plugin
      this.loadedPlugins.set(manifest.id, pluginInstance);

      // Save to database
      const pluginData = {
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        description: manifest.description,
        author: manifest.author,
        permissions: JSON.stringify(manifest.permissions),
        hooks: JSON.stringify(manifest.hooks),
        settings: JSON.stringify(manifest.settings || {}),
        active: 1,
        installed_at: new Date().toISOString()
      };

      await this.db.run(
        'INSERT OR REPLACE INTO plugins (id, name, version, description, author, permissions, hooks, settings, active, installed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          pluginData.id, pluginData.name, pluginData.version, pluginData.description,
          pluginData.author, pluginData.permissions, pluginData.hooks, pluginData.settings,
          pluginData.active, pluginData.installed_at
        ]
      );

      return {
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        description: manifest.description,
        author: manifest.author,
        permissions: manifest.permissions,
        hooks: manifest.hooks,
        settings: manifest.settings || {},
        active: true
      };

    } catch (error) {
      throw new Error(`Failed to load plugin: ${error.message}`);
    }
  }

  async unloadPlugin(pluginId: string): Promise<void> {
    const pluginInstance = this.loadedPlugins.get(pluginId);
    if (!pluginInstance) {
      throw new Error('Plugin not found');
    }

    try {
      // Call cleanup method if available
      if (pluginInstance.module.cleanup) {
        await pluginInstance.module.cleanup();
      }

      // Unregister hooks
      for (const [event, handler] of pluginInstance.hooks) {
        this.unregisterHook(event, handler);
      }

      // Remove from loaded plugins
      this.loadedPlugins.delete(pluginId);

      // Update database
      await this.db.run('UPDATE plugins SET active = 0 WHERE id = ?', [pluginId]);

    } catch (error) {
      throw new Error(`Failed to unload plugin: ${error.message}`);
    }
  }

  async getLoadedPlugins(): Promise<Plugin[]> {
    const plugins: Plugin[] = [];

    for (const [id, instance] of this.loadedPlugins) {
      plugins.push({
        id: instance.manifest.id,
        name: instance.manifest.name,
        version: instance.manifest.version,
        description: instance.manifest.description,
        author: instance.manifest.author,
        permissions: instance.manifest.permissions,
        hooks: instance.manifest.hooks,
        settings: instance.manifest.settings || {},
        active: true
      });
    }

    return plugins;
  }

  async getInstalledPlugins(): Promise<Plugin[]> {
    const rows = await this.db.all('SELECT * FROM plugins ORDER BY name');

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      version: row.version,
      description: row.description,
      author: row.author,
      permissions: JSON.parse(row.permissions || '[]'),
      hooks: JSON.parse(row.hooks || '[]'),
      settings: JSON.parse(row.settings || '{}'),
      active: row.active === 1
    }));
  }

  async updatePluginSettings(pluginId: string, settings: Record<string, any>): Promise<void> {
    const pluginInstance = this.loadedPlugins.get(pluginId);
    if (pluginInstance) {
      // Update in memory
      pluginInstance.manifest.settings = { ...pluginInstance.manifest.settings, ...settings };

      // Call settings update method if available
      if (pluginInstance.module.onSettingsUpdate) {
        await pluginInstance.module.onSettingsUpdate(settings);
      }
    }

    // Update in database
    await this.db.run(
      'UPDATE plugins SET settings = ? WHERE id = ?',
      [JSON.stringify(settings), pluginId]
    );
  }

  async triggerHook(event: string, ...args: any[]): Promise<any[]> {
    const results: any[] = [];
    const handlers = this.hooks.get(event) || [];

    for (const handler of handlers) {
      try {
        const result = await handler(...args);
        if (result !== undefined) {
          results.push(result);
        }
      } catch (error) {
        console.error(`Plugin hook error for event '${event}':`, error);
      }
    }

    return results;
  }

  async installPluginFromUrl(url: string): Promise<Plugin> {
    // This would download and install a plugin from a URL
    // For now, return a placeholder
    throw new Error('Plugin installation from URL not implemented yet');
  }

  async checkForUpdates(): Promise<Record<string, string>> {
    // This would check for plugin updates
    // For now, return empty
    return {};
  }

  private validateManifest(manifest: PluginManifest): void {
    const required = ['id', 'name', 'version', 'main'];

    for (const field of required) {
      if (!manifest[field]) {
        throw new Error(`Plugin manifest missing required field: ${field}`);
      }
    }

    if (!Array.isArray(manifest.permissions)) {
      throw new Error('Plugin permissions must be an array');
    }

    if (!Array.isArray(manifest.hooks)) {
      throw new Error('Plugin hooks must be an array');
    }
  }

  private registerHook(event: string, handler: Function): void {
    if (!this.hooks.has(event)) {
      this.hooks.set(event, []);
    }
    this.hooks.get(event)!.push(handler);
  }

  private unregisterHook(event: string, handler: Function): void {
    const handlers = this.hooks.get(event);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  private createPluginAPI(manifest: PluginManifest) {
    // Create a safe API for plugins to use
    return {
      // Database access (with permission checks)
      database: this.createDatabaseAPI(manifest),

      // Hook system
      hooks: {
        trigger: (event: string, ...args: any[]) => this.triggerHook(event, ...args)
      },

      // Utility functions
      utils: {
        generateId: () => uuidv4(),
        formatDate: (date: Date) => date.toISOString(),
        validateEmail: (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      },

      // Plugin communication
      broadcast: (event: string, data: any) => {
        // Send message to other plugins
        this.triggerHook('plugin:message', {
          from: manifest.id,
          event,
          data
        });
      }
    };
  }

  private createDatabaseAPI(manifest: PluginManifest) {
    // Create database API with permission checks
    const allowedTables = manifest.permissions.includes('database:full') ? '*' :
                         manifest.permissions.includes('database:read') ? 'read' : null;

    return {
      query: async (sql: string, params: any[] = []) => {
        if (!allowedTables) {
          throw new Error('Plugin does not have database permissions');
        }

        // Basic SQL injection protection
        if (sql.toLowerCase().includes('drop') || sql.toLowerCase().includes('delete')) {
          if (!manifest.permissions.includes('database:write')) {
            throw new Error('Plugin does not have write permissions');
          }
        }

        return await this.db.all(sql, params);
      },

      insert: async (table: string, data: any) => {
        if (!manifest.permissions.includes('database:write')) {
          throw new Error('Plugin does not have write permissions');
        }
        return await this.db.insert(table, data);
      },

      update: async (table: string, data: any, where: any) => {
        if (!manifest.permissions.includes('database:write')) {
          throw new Error('Plugin does not have write permissions');
        }
        return await this.db.update(table, data, where);
      }
    };
  }

  // Plugin marketplace functions
  async getPluginMarketplace(): Promise<any[]> {
    // This would fetch available plugins from a marketplace
    // For now, return some example plugins
    return [
      {
        id: 'calendar-integration',
        name: 'Calendar Integration',
        description: 'Sync with Google Calendar and Outlook',
        version: '1.0.0',
        author: 'Productivity Toolkit',
        category: 'integration',
        downloads: 1250,
        rating: 4.5
      },
      {
        name: 'Pomodoro Timer',
        description: 'Enhanced Pomodoro timer with statistics',
        version: '2.1.0',
        author: 'Focus Masters',
        category: 'productivity',
        downloads: 2100,
        rating: 4.8
      },
      {
        name: 'Data Export',
        description: 'Export data to various formats and cloud services',
        version: '1.2.0',
        author: 'Data Wizards',
        category: 'utility',
        downloads: 890,
        rating: 4.2
      }
    ];
  }

  async getPluginDetails(pluginId: string): Promise<any> {
    // This would fetch detailed plugin information
    const marketplace = await this.getPluginMarketplace();
    return marketplace.find(p => p.id === pluginId);
  }
}
