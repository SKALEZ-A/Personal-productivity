import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  license: string;
  homepage?: string;
  repository?: string;
  keywords: string[];
  categories: string[];
  dependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
  engines: {
    node: string;
    productivityToolkit: string;
  };
  main: string;
  types?: string;
  activationEvents: string[];
  contributes: PluginContributions;
  capabilities: PluginCapabilities;
  security: PluginSecurity;
  marketplace: MarketplaceInfo;
}

export interface PluginContributions {
  commands: CommandContribution[];
  menus: MenuContribution[];
  views: ViewContribution[];
  keybindings: KeybindingContribution[];
  languages: LanguageContribution[];
  themes: ThemeContribution[];
  snippets: SnippetContribution[];
  configuration: ConfigurationContribution[];
  taskDefinitions: TaskDefinitionContribution[];
}

export interface CommandContribution {
  command: string;
  title: string;
  category?: string;
  icon?: string;
  enablement?: string;
}

export interface MenuContribution {
  id: string;
  label: string;
  command: string;
  when?: string;
  group?: string;
}

export interface ViewContribution {
  id: string;
  name: string;
  type: 'tree' | 'webview';
  icon?: string;
  contextualTitle?: string;
}

export interface KeybindingContribution {
  key: string;
  command: string;
  when?: string;
  mac?: string;
  linux?: string;
  win?: string;
}

export interface LanguageContribution {
  id: string;
  extensions: string[];
  aliases: string[];
  configuration: string;
}

export interface ThemeContribution {
  label: string;
  uiTheme: 'vs' | 'vs-dark' | 'hc-black';
  path: string;
}

export interface SnippetContribution {
  language: string;
  path: string;
}

export interface ConfigurationContribution {
  title: string;
  properties: Record<string, ConfigurationProperty>;
}

export interface ConfigurationProperty {
  type: string | string[];
  default?: any;
  description?: string;
  enum?: any[];
  enumDescriptions?: string[];
  minimum?: number;
  maximum?: number;
    pattern?: string;
}

export interface TaskDefinitionContribution {
  type: string;
  required: string[];
  properties: Record<string, ConfigurationProperty>;
}

export interface PluginCapabilities {
  authentication: boolean;
  filesystem: boolean;
  network: boolean;
  database: boolean;
  ui: boolean;
  notifications: boolean;
  system: boolean;
  privileged: boolean;
}

export interface PluginSecurity {
  permissions: string[];
  trustedDomains: string[];
  sandbox: boolean;
  allowUnsafeEval: boolean;
  allowExternalURIs: boolean;
}

export interface MarketplaceInfo {
  publisher: string;
  downloadUrl: string;
  repositoryUrl?: string;
  licenseUrl?: string;
  iconUrl?: string;
  galleryBanner?: {
    color?: string;
    theme?: string;
  };
  badges?: MarketplaceBadge[];
  preview?: boolean;
  preRelease?: boolean;
}

export interface MarketplaceBadge {
  url: string;
  href: string;
  description: string;
}

export interface PluginInstance {
  manifest: PluginManifest;
  module: any;
  context: PluginContext;
  activated: boolean;
  activationPromise?: Promise<void>;
}

export interface PluginContext {
  subscriptions: Disposable[];
  workspaceState: Map<string, any>;
  globalState: Map<string, any>;
  secrets: Map<string, string>;
  extensionPath: string;
  extensionUri: string;
  environmentVariableCollection: Map<string, string>;
  log(level: 'info' | 'warn' | 'error', message: string, ...args: any[]): void;
}

export interface Disposable {
  dispose(): void;
}

export interface PluginActivationContext {
  extension: PluginContext;
}

export interface PluginHost {
  registerCommand(command: string, handler: (...args: any[]) => any): Disposable;
  registerMenu(menuId: string, contribution: MenuContribution): Disposable;
  registerView(viewId: string, provider: ViewProvider): Disposable;
  registerLanguage(language: LanguageContribution): Disposable;
  registerTheme(theme: ThemeContribution): Disposable;
  showNotification(type: 'info' | 'warning' | 'error', message: string): void;
  executeCommand(command: string, ...args: any[]): Promise<any>;
}

export interface ViewProvider {
  resolveWebviewView?(webviewView: WebviewView): void;
  getTreeItem?(element: any): TreeItem;
  getChildren?(element?: any): any[];
}

export interface WebviewView {
  webview: Webview;
  show(): void;
}

export interface Webview {
  html: string;
  onDidReceiveMessage: EventEmitter;
  postMessage(message: any): void;
}

export interface TreeItem {
  label: string;
  icon?: string;
  children?: TreeItem[];
  command?: string;
  contextValue?: string;
}

export interface MarketplacePlugin {
  manifest: PluginManifest;
  stats: {
    downloads: number;
    rating: number;
    reviews: number;
    trending: boolean;
    verified: boolean;
  };
  versions: PluginVersion[];
  reviews: PluginReview[];
}

export interface PluginVersion {
  version: string;
  downloadUrl: string;
  size: number;
  publishedAt: Date;
  minimumToolkitVersion: string;
  changelog?: string;
}

export interface PluginReview {
  userId: string;
  rating: number;
  comment: string;
  createdAt: Date;
  verified: boolean;
}

export class AdvancedPluginService extends EventEmitter {
  private plugins: Map<string, PluginInstance> = new Map();
  private pluginHost: PluginHost;
  private pluginDirectory: string;
  private marketplacePlugins: Map<string, MarketplacePlugin> = new Map();
  private activePlugins: Set<string> = new Map();
  private pluginCache: Map<string, any> = new Map();
  private securityManager: PluginSecurityManager;

  constructor(pluginHost: PluginHost, pluginDirectory: string = './plugins') {
    super();
    this.pluginHost = pluginHost;
    this.pluginDirectory = pluginDirectory;
    this.securityManager = new PluginSecurityManager();
    this.initializePluginSystem();
  }

  private initializePluginSystem(): void {
    // Ensure plugin directory exists
    if (!fs.existsSync(this.pluginDirectory)) {
      fs.mkdirSync(this.pluginDirectory, { recursive: true });
    }

    // Load built-in plugins
    this.loadBuiltinPlugins();

    // Set up plugin monitoring
    this.setupPluginMonitoring();

    this.emit('pluginSystemInitialized');
  }

  private loadBuiltinPlugins(): void {
    // Load core productivity plugins
    const builtinPlugins = [
      'task-manager',
      'calendar-integration',
      'focus-timer',
      'analytics-dashboard',
      'notification-center'
    ];

    builtinPlugins.forEach(pluginId => {
      try {
        this.loadPluginFromDirectory(path.join(this.pluginDirectory, 'builtin', pluginId));
      } catch (error) {
        console.warn(`Failed to load builtin plugin ${pluginId}:`, error);
      }
    });
  }

  private setupPluginMonitoring(): void {
    // Monitor plugin performance and health
    setInterval(() => {
      this.monitorPluginHealth();
    }, 30000); // Check every 30 seconds

    // Monitor plugin usage
    setInterval(() => {
      this.collectPluginMetrics();
    }, 60000); // Collect metrics every minute
  }

  async installPlugin(pluginId: string, version?: string): Promise<void> {
    try {
      this.emit('pluginInstalling', { pluginId, version });

      // Get plugin from marketplace
      const marketplacePlugin = this.marketplacePlugins.get(pluginId);
      if (!marketplacePlugin) {
        throw new Error(`Plugin ${pluginId} not found in marketplace`);
      }

      const pluginVersion = version
        ? marketplacePlugin.versions.find(v => v.version === version)
        : marketplacePlugin.versions[0];

      if (!pluginVersion) {
        throw new Error(`Version ${version} not found for plugin ${pluginId}`);
      }

      // Download and install plugin
      await this.downloadPlugin(pluginVersion.downloadUrl, pluginId);

      // Validate plugin
      await this.validatePlugin(pluginId);

      // Load plugin
      await this.loadPlugin(pluginId);

      this.emit('pluginInstalled', { pluginId, version: pluginVersion.version });

    } catch (error) {
      this.emit('pluginInstallFailed', { pluginId, version, error });
      throw error;
    }
  }

  async uninstallPlugin(pluginId: string): Promise<void> {
    try {
      this.emit('pluginUninstalling', { pluginId });

      // Deactivate plugin if active
      if (this.activePlugins.has(pluginId)) {
        await this.deactivatePlugin(pluginId);
      }

      // Remove plugin files
      const pluginPath = path.join(this.pluginDirectory, pluginId);
      if (fs.existsSync(pluginPath)) {
        fs.rmSync(pluginPath, { recursive: true, force: true });
      }

      // Clean up plugin data
      this.plugins.delete(pluginId);
      this.pluginCache.delete(pluginId);

      this.emit('pluginUninstalled', { pluginId });

    } catch (error) {
      this.emit('pluginUninstallFailed', { pluginId, error });
      throw error;
    }
  }

  async activatePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    if (plugin.activated) {
      return; // Already activated
    }

    try {
      this.emit('pluginActivating', { pluginId });

      // Check dependencies
      await this.checkDependencies(plugin.manifest);

      // Create activation context
      const context = this.createPluginContext(plugin);

      // Activate plugin
      plugin.activationPromise = this.activatePluginModule(plugin, context);
      await plugin.activationPromise;

      plugin.activated = true;
      this.activePlugins.add(pluginId);

      this.emit('pluginActivated', { pluginId });

    } catch (error) {
      this.emit('pluginActivationFailed', { pluginId, error });
      throw error;
    }
  }

  async deactivatePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || !plugin.activated) {
      return;
    }

    try {
      this.emit('pluginDeactivating', { pluginId });

      // Call deactivation method if available
      if (plugin.module.deactivate) {
        await plugin.module.deactivate();
      }

      // Dispose subscriptions
      plugin.context.subscriptions.forEach(sub => sub.dispose());

      plugin.activated = false;
      this.activePlugins.delete(pluginId);

      this.emit('pluginDeactivated', { pluginId });

    } catch (error) {
      this.emit('pluginDeactivationFailed', { pluginId, error });
      throw error;
    }
  }

  async updatePlugin(pluginId: string, targetVersion: string): Promise<void> {
    try {
      this.emit('pluginUpdating', { pluginId, targetVersion });

      // Deactivate current version
      await this.deactivatePlugin(pluginId);

      // Install new version
      await this.installPlugin(pluginId, targetVersion);

      // Activate new version
      await this.activatePlugin(pluginId);

      this.emit('pluginUpdated', { pluginId, version: targetVersion });

    } catch (error) {
      this.emit('pluginUpdateFailed', { pluginId, targetVersion, error });
      throw error;
    }
  }

  getPlugin(pluginId: string): PluginInstance | null {
    return this.plugins.get(pluginId) || null;
  }

  getAllPlugins(): PluginInstance[] {
    return Array.from(this.plugins.values());
  }

  getActivePlugins(): PluginInstance[] {
    return Array.from(this.activePlugins)
      .map(id => this.plugins.get(id))
      .filter(p => p) as PluginInstance[];
  }

  async executePluginCommand(pluginId: string, command: string, ...args: any[]): Promise<any> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || !plugin.activated) {
      throw new Error(`Plugin ${pluginId} not active`);
    }

    // Check if command is allowed
    if (!this.securityManager.isCommandAllowed(plugin.manifest, command)) {
      throw new Error(`Command ${command} not allowed for plugin ${pluginId}`);
    }

    try {
      return await this.pluginHost.executeCommand(command, ...args);
    } catch (error) {
      this.emit('pluginCommandFailed', { pluginId, command, error });
      throw error;
    }
  }

  private async loadPlugin(pluginId: string): Promise<void> {
    const pluginPath = path.join(this.pluginDirectory, pluginId);
    const manifestPath = path.join(pluginPath, 'package.json');

    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Plugin manifest not found: ${manifestPath}`);
    }

    const manifest: PluginManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    // Validate manifest
    this.validateManifest(manifest);

    // Load plugin module
    const mainPath = path.join(pluginPath, manifest.main);
    const pluginModule = require(mainPath);

    // Create plugin instance
    const plugin: PluginInstance = {
      manifest,
      module: pluginModule,
      context: this.createPluginContext({ manifest } as PluginInstance),
      activated: false
    };

    this.plugins.set(pluginId, plugin);
  }

  private async loadPluginFromDirectory(pluginPath: string): Promise<void> {
    const manifestPath = path.join(pluginPath, 'package.json');

    if (!fs.existsSync(manifestPath)) {
      return; // Not a plugin directory
    }

    const manifest: PluginManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const pluginId = manifest.id;

    await this.loadPlugin(pluginId);
  }

  private validateManifest(manifest: PluginManifest): void {
    const requiredFields = ['id', 'name', 'version', 'main', 'engines'];
    const missingFields = requiredFields.filter(field => !manifest[field]);

    if (missingFields.length > 0) {
      throw new Error(`Invalid plugin manifest: missing fields ${missingFields.join(', ')}`);
    }

    // Validate capabilities
    if (manifest.capabilities.privileged && !this.securityManager.isPrivilegedAllowed(manifest)) {
      throw new Error('Privileged capabilities not allowed for this plugin');
    }
  }

  private async checkDependencies(manifest: PluginManifest): Promise<void> {
    for (const [depId, version] of Object.entries(manifest.dependencies)) {
      const dependency = this.plugins.get(depId);
      if (!dependency) {
        throw new Error(`Required dependency ${depId} not found`);
      }

      if (!this.isVersionCompatible(dependency.manifest.version, version)) {
        throw new Error(`Dependency ${depId} version ${dependency.manifest.version} not compatible with ${version}`);
      }
    }
  }

  private isVersionCompatible(currentVersion: string, requiredVersion: string): boolean {
    // Simple version checking - in production, use semver library
    return currentVersion === requiredVersion ||
           currentVersion.startsWith(requiredVersion.split('.')[0]);
  }

  private createPluginContext(plugin: Partial<PluginInstance>): PluginContext {
    const context: PluginContext = {
      subscriptions: [],
      workspaceState: new Map(),
      globalState: new Map(),
      secrets: new Map(),
      extensionPath: path.join(this.pluginDirectory, plugin.manifest!.id),
      extensionUri: `plugin://${plugin.manifest!.id}`,
      environmentVariableCollection: new Map(),
      log: (level: 'info' | 'warn' | 'error', message: string, ...args: any[]) => {
        console[level](`[${plugin.manifest!.id}] ${message}`, ...args);
      }
    };

    return context;
  }

  private async activatePluginModule(plugin: PluginInstance, context: PluginContext): Promise<void> {
    if (plugin.module.activate) {
      await plugin.module.activate(context);
    }

    // Register contributions
    this.registerPluginContributions(plugin);
  }

  private registerPluginContributions(plugin: PluginInstance): void {
    const { contributes } = plugin.manifest;

    // Register commands
    contributes.commands?.forEach(command => {
      const disposable = this.pluginHost.registerCommand(command.command, async (...args) => {
        try {
          return await plugin.module.executeCommand?.(command.command, ...args);
      } catch (error) {
          plugin.context.log('error', `Command ${command.command} failed:`, error);
          throw error;
        }
      });
      plugin.context.subscriptions.push(disposable);
    });

    // Register menus
    contributes.menus?.forEach(menu => {
      const disposable = this.pluginHost.registerMenu(menu.id, menu);
      plugin.context.subscriptions.push(disposable);
    });

    // Register views
    contributes.views?.forEach(view => {
      const disposable = this.pluginHost.registerView(view.id, {
        resolveWebviewView: plugin.module.resolveWebviewView?.bind(plugin.module),
        getTreeItem: plugin.module.getTreeItem?.bind(plugin.module),
        getChildren: plugin.module.getChildren?.bind(plugin.module)
      });
      plugin.context.subscriptions.push(disposable);
    });

    // Register languages
    contributes.languages?.forEach(language => {
      const disposable = this.pluginHost.registerLanguage(language);
      plugin.context.subscriptions.push(disposable);
    });

    // Register themes
    contributes.themes?.forEach(theme => {
      const disposable = this.pluginHost.registerTheme(theme);
      plugin.context.subscriptions.push(disposable);
    });
  }

  private async downloadPlugin(downloadUrl: string, pluginId: string): Promise<void> {
    // In a real implementation, this would download from the marketplace
    // For now, simulate download
    const pluginPath = path.join(this.pluginDirectory, pluginId);
    if (!fs.existsSync(pluginPath)) {
      fs.mkdirSync(pluginPath, { recursive: true });
    }

    // Create mock plugin files
    const manifest: Partial<PluginManifest> = {
      id: pluginId,
      name: pluginId,
      version: '1.0.0',
      main: 'index.js',
      engines: { node: '>=14.0.0', productivityToolkit: '>=1.0.0' }
    };

    fs.writeFileSync(path.join(pluginPath, 'package.json'), JSON.stringify(manifest, null, 2));
    fs.writeFileSync(path.join(pluginPath, 'index.js'), `
      module.exports = {
        activate: function(context) {
          console.log('Plugin ${pluginId} activated');
        },
        deactivate: function() {
          console.log('Plugin ${pluginId} deactivated');
        }
      };
    `);
  }

  private async validatePlugin(pluginId: string): Promise<void> {
    // Security validation
    const pluginPath = path.join(this.pluginDirectory, pluginId);
    const files = this.getAllFiles(pluginPath);

    for (const file of files) {
      if (path.extname(file) === '.js') {
        const content = fs.readFileSync(file, 'utf8');

        // Check for dangerous patterns
        const dangerousPatterns = [
          /eval\s*\(/,
          /Function\s*\(/,
          /setTimeout\s*\(/,
          /setInterval\s*\(/,
          /require\s*\(\s*['"`]fs['"`]\s*\)/,
          /require\s*\(\s*['"`]child_process['"`]\s*\)/
        ];

        for (const pattern of dangerousPatterns) {
          if (pattern.test(content)) {
            throw new Error(`Plugin ${pluginId} contains potentially dangerous code: ${pattern}`);
          }
        }
      }
    }
  }

  private getAllFiles(dirPath: string): string[] {
    const files: string[] = [];

    function traverse(currentPath: string) {
      const items = fs.readdirSync(currentPath);

      for (const item of items) {
        const fullPath = path.join(currentPath, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          traverse(fullPath);
        } else {
          files.push(fullPath);
        }
      }
    }

    traverse(dirPath);
    return files;
  }

  private monitorPluginHealth(): void {
    for (const [pluginId, plugin] of this.plugins) {
      if (plugin.activated) {
        try {
          // Check if plugin is still responsive
          // In a real implementation, this might involve health checks

          this.emit('pluginHealthCheck', {
            pluginId,
            status: 'healthy',
            lastActivity: new Date()
          });
    } catch (error) {
          this.emit('pluginHealthCheck', {
            pluginId,
            status: 'unhealthy',
            error: error.message
          });
        }
      }
    }
  }

  private collectPluginMetrics(): void {
    const metrics = {
      totalPlugins: this.plugins.size,
      activePlugins: this.activePlugins.size,
      pluginUsage: {} as Record<string, number>,
      memoryUsage: process.memoryUsage(),
      timestamp: new Date()
    };

    // Collect usage metrics for active plugins
    for (const pluginId of this.activePlugins) {
      metrics.pluginUsage[pluginId] = (metrics.pluginUsage[pluginId] || 0) + 1;
    }

    this.emit('pluginMetricsCollected', metrics);
  }

  // Marketplace methods
  async searchMarketplace(query: string, category?: string): Promise<MarketplacePlugin[]> {
    // In a real implementation, this would search a marketplace API
    const results: MarketplacePlugin[] = [];

    for (const [pluginId, plugin] of this.marketplacePlugins) {
      if (plugin.manifest.name.toLowerCase().includes(query.toLowerCase()) ||
          plugin.manifest.description.toLowerCase().includes(query.toLowerCase())) {
        if (!category || plugin.manifest.categories.includes(category)) {
          results.push(plugin);
        }
      }
    }

    return results.sort((a, b) => b.stats.downloads - a.stats.downloads);
  }

  async getMarketplacePlugin(pluginId: string): Promise<MarketplacePlugin | null> {
    return this.marketplacePlugins.get(pluginId) || null;
  }

  async publishPlugin(manifest: PluginManifest, packagePath: string): Promise<void> {
    // In a real implementation, this would upload to marketplace
    const marketplacePlugin: MarketplacePlugin = {
      manifest,
      stats: {
        downloads: 0,
        rating: 0,
        reviews: 0,
        trending: false,
        verified: false
      },
      versions: [{
        version: manifest.version,
        downloadUrl: `https://marketplace.example.com/plugins/${manifest.id}/${manifest.version}.zip`,
        size: fs.statSync(packagePath).size,
        publishedAt: new Date(),
        minimumToolkitVersion: manifest.engines.productivityToolkit
      }],
      reviews: []
    };

    this.marketplacePlugins.set(manifest.id, marketplacePlugin);
    this.emit('pluginPublished', { pluginId: manifest.id, version: manifest.version });
  }

  async reviewPlugin(pluginId: string, userId: string, rating: number, comment: string): Promise<void> {
    const plugin = this.marketplacePlugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found in marketplace`);
    }

    const review: PluginReview = {
      userId,
      rating,
      comment,
      createdAt: new Date(),
      verified: false
    };

    plugin.reviews.push(review);

    // Update average rating
    const totalRating = plugin.reviews.reduce((sum, r) => sum + r.rating, 0);
    plugin.stats.rating = totalRating / plugin.reviews.length;
    plugin.stats.reviews = plugin.reviews.length;

    this.emit('pluginReviewed', { pluginId, userId, rating });
  }

  // Plugin development tools
  async createPluginTemplate(templateType: 'basic' | 'advanced' | 'theme' | 'language'): Promise<string> {
    const templates = {
      basic: {
        manifest: {
          id: 'my-plugin',
          name: 'My Plugin',
          version: '0.1.0',
          description: 'A basic productivity plugin',
          author: 'Developer',
          license: 'MIT',
          keywords: ['productivity'],
          categories: ['other'],
          dependencies: {},
          peerDependencies: {},
          engines: { node: '>=14.0.0', productivityToolkit: '>=1.0.0' },
          main: 'index.js',
          activationEvents: ['onCommand:myPlugin.helloWorld'],
          contributes: {
            commands: [{
              command: 'myPlugin.helloWorld',
              title: 'Hello World'
            }]
          },
          capabilities: {
            authentication: false,
            filesystem: false,
            network: false,
            database: false,
            ui: true,
            notifications: false,
            system: false,
            privileged: false
          },
          security: {
            permissions: [],
            trustedDomains: [],
            sandbox: true,
            allowUnsafeEval: false,
            allowExternalURIs: false
          }
        },
        code: `
          module.exports = {
            activate: function(context) {
              const disposable = context.registerCommand('myPlugin.helloWorld', () => {
                context.showInformationMessage('Hello World from My Plugin!');
              });

              context.subscriptions.push(disposable);
            },

            deactivate: function() {
              // Cleanup
            }
          };
        `
      }
    };

    const template = templates[templateType] || templates.basic;
    const pluginPath = path.join(this.pluginDirectory, 'templates', templateType);

    if (!fs.existsSync(pluginPath)) {
      fs.mkdirSync(pluginPath, { recursive: true });
    }

    fs.writeFileSync(path.join(pluginPath, 'package.json'), JSON.stringify(template.manifest, null, 2));
    fs.writeFileSync(path.join(pluginPath, 'index.js'), template.code);

    return pluginPath;
  }

  async testPlugin(pluginId: string): Promise<{ passed: boolean; results: any[] }> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    const results: any[] = [];

    // Basic functionality tests
    try {
      // Test activation
      await this.activatePlugin(pluginId);
      results.push({ test: 'activation', passed: true });

      // Test deactivation
      await this.deactivatePlugin(pluginId);
      results.push({ test: 'deactivation', passed: true });

      // Test security
      const securityCheck = this.securityManager.validatePluginSecurity(plugin.manifest);
      results.push({ test: 'security', passed: securityCheck });

    } catch (error) {
      results.push({ test: 'general', passed: false, error: error.message });
    }

    const passed = results.every(r => r.passed);

    return { passed, results };
  }

  getPluginAnalytics(pluginId: string): any {
    // Return usage analytics for a plugin
    return {
      activationCount: 0,
      errorCount: 0,
      averageResponseTime: 0,
      memoryUsage: 0,
      lastUsed: new Date()
    };
  }

  exportPluginConfiguration(): string {
    const config = {
      plugins: Array.from(this.plugins.entries()).map(([id, plugin]) => ({
        id,
        manifest: plugin.manifest,
        activated: plugin.activated
      })),
      activePlugins: Array.from(this.activePlugins),
      marketplacePlugins: Array.from(this.marketplacePlugins.entries())
    };

    return JSON.stringify(config, null, 2);
  }

  importPluginConfiguration(configJson: string): void {
    const config = JSON.parse(configJson);

    // Restore plugin states
    config.plugins.forEach((pluginConfig: any) => {
      if (this.plugins.has(pluginConfig.id)) {
        const plugin = this.plugins.get(pluginConfig.id)!;
        plugin.activated = pluginConfig.activated;

        if (plugin.activated) {
          this.activePlugins.add(pluginConfig.id);
        }
      }
    });

    // Restore marketplace data
    this.marketplacePlugins = new Map(config.marketplacePlugins || []);
  }
}

class PluginSecurityManager {
  private privilegedPlugins: Set<string> = new Set(['core', 'admin', 'system']);

  isCommandAllowed(manifest: PluginManifest, command: string): boolean {
    // Check if command is in allowed list
    const allowedCommands = manifest.contributes.commands?.map(c => c.command) || [];
    return allowedCommands.includes(command);
  }

  isPrivilegedAllowed(manifest: PluginManifest): boolean {
    return this.privilegedPlugins.has(manifest.author) ||
           manifest.security.permissions.includes('privileged');
  }

  validatePluginSecurity(manifest: PluginManifest): boolean {
    // Check security constraints
    if (manifest.capabilities.privileged && !this.isPrivilegedAllowed(manifest)) {
      return false;
    }

    if (manifest.security.allowUnsafeEval && !manifest.capabilities.privileged) {
      return false;
    }

    if (manifest.capabilities.system && !manifest.capabilities.privileged) {
      return false;
    }

    return true;
  }

  sandboxPlugin(pluginId: string): boolean {
    // Determine if plugin should be sandboxed
    // In a real implementation, this would create isolated execution context
    return true;
  }
}

// Plugin Host implementation (simplified)
export class DefaultPluginHost implements PluginHost {
  private commands: Map<string, (...args: any[]) => any> = new Map();
  private menus: Map<string, MenuContribution[]> = new Map();
  private views: Map<string, ViewProvider> = new Map();
  private languages: Set<LanguageContribution> = new Set();
  private themes: Set<ThemeContribution> = new Set();

  registerCommand(command: string, handler: (...args: any[]) => any): Disposable {
    this.commands.set(command, handler);
    return {
      dispose: () => this.commands.delete(command)
    };
  }

  registerMenu(menuId: string, contribution: MenuContribution): Disposable {
    if (!this.menus.has(menuId)) {
      this.menus.set(menuId, []);
    }
    this.menus.get(menuId)!.push(contribution);
    return {
      dispose: () => {
        const menu = this.menus.get(menuId);
        if (menu) {
          const index = menu.indexOf(contribution);
          if (index > -1) menu.splice(index, 1);
        }
      }
    };
  }

  registerView(viewId: string, provider: ViewProvider): Disposable {
    this.views.set(viewId, provider);
    return {
      dispose: () => this.views.delete(viewId)
    };
  }

  registerLanguage(language: LanguageContribution): Disposable {
    this.languages.add(language);
    return {
      dispose: () => this.languages.delete(language)
    };
  }

  registerTheme(theme: ThemeContribution): Disposable {
    this.themes.add(theme);
    return {
      dispose: () => this.themes.delete(theme)
    };
  }

  showNotification(type: 'info' | 'warning' | 'error', message: string): void {
    console.log(`[${type.toUpperCase()}] ${message}`);
  }

  async executeCommand(command: string, ...args: any[]): Promise<any> {
    const handler = this.commands.get(command);
    if (!handler) {
      throw new Error(`Command ${command} not found`);
    }
    return await handler(...args);
  }

  getRegisteredCommands(): string[] {
    return Array.from(this.commands.keys());
  }

  getRegisteredMenus(): Record<string, MenuContribution[]> {
    return Object.fromEntries(this.menus);
  }

  getRegisteredViews(): string[] {
    return Array.from(this.views.keys());
  }
}