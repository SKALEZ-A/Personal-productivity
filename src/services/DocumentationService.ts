import { Task, Project, Habit, Goal, AnalyticsData } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface APIDocumentation {
  id: string;
  title: string;
  version: string;
  description: string;
  baseUrl: string;
  endpoints: APIEndpoint[];
  schemas: APISchema[];
  authentication: AuthenticationDoc[];
  examples: APIExample[];
  changelog: ChangelogEntry[];
  metadata: {
    generatedAt: Date;
    generatedBy: string;
    format: 'openapi' | 'postman' | 'markdown';
    tags: string[];
    categories: string[];
  };
}

export interface APIEndpoint {
  id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS' | 'HEAD';
  summary: string;
  description: string;
  tags: string[];
  parameters: APIParameter[];
  requestBody?: APIRequestBody;
  responses: APIResponse[];
  security: SecurityRequirement[];
  deprecated: boolean;
  examples: APIExample[];
  metadata: {
    controller: string;
    action: string;
    rateLimit?: RateLimit;
    cache?: CacheInfo;
  };
}

export interface APIParameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description: string;
  required: boolean;
  schema: APISchema;
  example?: any;
  examples?: Record<string, APIExample>;
}

export interface APIRequestBody {
  description: string;
  content: Record<string, APIMediaType>;
  required: boolean;
}

export interface APIMediaType {
  schema: APISchema;
  example?: any;
  examples?: Record<string, APIExample>;
  encoding?: Record<string, Encoding>;
}

export interface Encoding {
  contentType?: string;
  headers?: Record<string, APIParameter>;
  style?: string;
  explode?: boolean;
  allowReserved?: boolean;
}

export interface APIResponse {
  statusCode: number;
  description: string;
  headers?: Record<string, APIParameter>;
  content?: Record<string, APIMediaType>;
  links?: Record<string, APILink>;
}

export interface APILink {
  operationRef?: string;
  operationId?: string;
  parameters?: Record<string, any>;
  requestBody?: any;
  description?: string;
  server?: APIServer;
}

export interface APIServer {
  url: string;
  description?: string;
  variables?: Record<string, APIServerVariable>;
}

export interface APIServerVariable {
  enum?: string[];
  default: string;
  description?: string;
}

export interface APISchema {
  id: string;
  title?: string;
  type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
  description?: string;
  properties?: Record<string, APISchema>;
  items?: APISchema;
  required?: string[];
  enum?: any[];
  format?: string;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  default?: any;
  example?: any;
  examples?: APIExample[];
  discriminator?: Discriminator;
  readOnly?: boolean;
  writeOnly?: boolean;
  xml?: XML;
  externalDocs?: ExternalDocumentation;
  deprecated?: boolean;
  nullable?: boolean;
  oneOf?: APISchema[];
  anyOf?: APISchema[];
  allOf?: APISchema[];
  not?: APISchema;
}

export interface Discriminator {
  propertyName: string;
  mapping?: Record<string, string>;
}

export interface XML {
  name?: string;
  namespace?: string;
  prefix?: string;
  attribute?: boolean;
  wrapped?: boolean;
}

export interface ExternalDocumentation {
  description?: string;
  url: string;
}

export interface AuthenticationDoc {
  id: string;
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect';
  name: string;
  description: string;
  scheme?: string;
  bearerFormat?: string;
  flows?: OAuthFlows;
  openIdConnectUrl?: string;
  in?: 'query' | 'header' | 'cookie';
}

export interface OAuthFlows {
  implicit?: OAuthFlow;
  password?: OAuthFlow;
  clientCredentials?: OAuthFlow;
  authorizationCode?: OAuthFlow;
}

export interface OAuthFlow {
  authorizationUrl?: string;
  tokenUrl?: string;
  refreshUrl?: string;
  scopes: Record<string, string>;
}

export interface SecurityRequirement {
  [name: string]: string[];
}

export interface APIExample {
  id: string;
  summary?: string;
  description?: string;
  value: any;
  externalValue?: string;
}

export interface RateLimit {
  requests: number;
  period: number; // seconds
  strategy: 'fixed' | 'sliding';
}

export interface CacheInfo {
  ttl: number; // seconds
  varyBy?: string[];
  public: boolean;
}

export interface ChangelogEntry {
  version: string;
  date: Date;
  changes: {
    added: string[];
    changed: string[];
    deprecated: string[];
    removed: string[];
    fixed: string[];
    security: string[];
  };
  author: string;
  breaking: boolean;
}

export interface DocumentationPage {
  id: string;
  title: string;
  slug: string;
  content: string;
  category: string;
  tags: string[];
  author: string;
  createdAt: Date;
  updatedAt: Date;
  published: boolean;
  order: number;
  parentId?: string;
  children: DocumentationPage[];
  metadata: {
    views: number;
    helpful: number;
    notHelpful: number;
    lastModifiedBy: string;
  };
}

export interface DocumentationSite {
  id: string;
  name: string;
  description: string;
  version: string;
  baseUrl: string;
  theme: DocumentationTheme;
  navigation: NavigationItem[];
  pages: DocumentationPage[];
  apiDocs: APIDocumentation[];
  searchIndex: SearchIndex;
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    totalPages: number;
    totalViews: number;
    lastGenerated: Date;
  };
}

export interface DocumentationTheme {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  logo?: string;
  favicon?: string;
  customCSS?: string;
  layout: 'single' | 'sidebar' | 'topbar';
}

export interface NavigationItem {
  id: string;
  label: string;
  type: 'page' | 'category' | 'external' | 'divider';
  pageId?: string;
  url?: string;
  children?: NavigationItem[];
  order: number;
  visible: boolean;
}

export interface SearchIndex {
  pages: SearchIndexItem[];
  apiEndpoints: SearchIndexItem[];
  lastUpdated: Date;
}

export interface SearchIndexItem {
  id: string;
  title: string;
  content: string;
  type: 'page' | 'endpoint' | 'schema';
  url: string;
  tags: string[];
  category: string;
  score: number;
}

export interface InteractiveDocumentation {
  id: string;
  title: string;
  description: string;
  type: 'api-explorer' | 'code-sandbox' | 'tutorial' | 'demo';
  config: InteractiveConfig;
  content: InteractiveContent;
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    author: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    duration: number; // minutes
    prerequisites: string[];
  };
}

export interface InteractiveConfig {
  apiBaseUrl?: string;
  authentication?: AuthenticationConfig;
  variables?: Record<string, any>;
  headers?: Record<string, string>;
  environment?: 'development' | 'staging' | 'production';
}

export interface AuthenticationConfig {
  type: 'bearer' | 'basic' | 'apiKey' | 'oauth2';
  token?: string;
  username?: string;
  password?: string;
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
}

export interface InteractiveContent {
  steps: InteractiveStep[];
  examples: InteractiveExample[];
  tests: InteractiveTest[];
  resources: InteractiveResource[];
}

export interface InteractiveStep {
  id: string;
  title: string;
  description: string;
  type: 'instruction' | 'code' | 'api-call' | 'validation' | 'exercise';
  content: string;
  code?: string;
  language?: string;
  expectedResult?: any;
  hints?: string[];
  order: number;
}

export interface InteractiveExample {
  id: string;
  title: string;
  description: string;
  code: string;
  language: string;
  output?: string;
  runnable: boolean;
}

export interface InteractiveTest {
  id: string;
  name: string;
  description: string;
  type: 'unit' | 'integration' | 'e2e';
  code: string;
  expectedResult: any;
  timeout: number;
}

export interface InteractiveResource {
  id: string;
  title: string;
  type: 'link' | 'file' | 'video' | 'image';
  url: string;
  description: string;
}

export class DocumentationService {
  private apiDocs: Map<string, APIDocumentation> = new Map();
  private documentationSites: Map<string, DocumentationSite> = new Map();
  private interactiveDocs: Map<string, InteractiveDocumentation> = new Map();
  private searchIndices: Map<string, SearchIndex> = new Map();
  private documentationCache: Map<string, any> = new Map();

  constructor() {
    this.initializeDocumentationService();
    this.loadDocumentationData();
  }

  // API Documentation Generation
  async generateAPIDocumentation(
    title: string,
    version: string,
    baseUrl: string,
    sourceCode?: string
  ): Promise<APIDocumentation> {
    try {
      // Analyze source code or use reflection to extract API information
      const endpoints = await this.extractAPIEndpoints(sourceCode);
      const schemas = await this.extractAPISchemas(sourceCode);

      const documentation: APIDocumentation = {
        id: uuidv4(),
        title,
        version,
        description: `API documentation for ${title} v${version}`,
        baseUrl,
        endpoints,
        schemas,
        authentication: this.getDefaultAuthentication(),
        examples: [],
        changelog: [],
        metadata: {
          generatedAt: new Date(),
          generatedBy: 'DocumentationService',
          format: 'openapi',
          tags: ['api', 'documentation'],
          categories: ['API Reference']
        }
      };

      // Enhance with additional metadata
      await this.enhanceAPIDocumentation(documentation);

      this.apiDocs.set(documentation.id, documentation);
      this.saveDocumentationData();

      return documentation;
    } catch (error) {
      console.error('Failed to generate API documentation:', error);
      throw new Error(`API documentation generation failed: ${error.message}`);
    }
  }

  async updateAPIDocumentation(
    docId: string,
    updates: Partial<APIDocumentation>
  ): Promise<APIDocumentation> {
    const doc = this.apiDocs.get(docId);
    if (!doc) {
      throw new Error('API documentation not found');
    }

    const updatedDoc = { ...doc, ...updates, metadata: { ...doc.metadata, ...updates.metadata } };
    this.apiDocs.set(docId, updatedDoc);
    this.saveDocumentationData();

    return updatedDoc;
  }

  async exportAPIDocumentation(
    docId: string,
    format: 'openapi' | 'postman' | 'markdown' | 'html'
  ): Promise<string> {
    const doc = this.apiDocs.get(docId);
    if (!doc) {
      throw new Error('API documentation not found');
    }

    switch (format) {
      case 'openapi':
        return this.exportToOpenAPI(doc);
      case 'postman':
        return this.exportToPostman(doc);
      case 'markdown':
        return this.exportToMarkdown(doc);
      case 'html':
        return this.exportToHTML(doc);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  // Documentation Site Management
  createDocumentationSite(
    name: string,
    description: string,
    baseUrl: string
  ): DocumentationSite {
    const site: DocumentationSite = {
      id: uuidv4(),
      name,
      description,
      version: '1.0.0',
      baseUrl,
      theme: this.getDefaultTheme(),
      navigation: [],
      pages: [],
      apiDocs: [],
      searchIndex: {
        pages: [],
        apiEndpoints: [],
        lastUpdated: new Date()
      },
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        totalPages: 0,
        totalViews: 0,
        lastGenerated: new Date()
      }
    };

    this.documentationSites.set(site.id, site);
    this.saveDocumentationData();

    return site;
  }

  async addDocumentationPage(
    siteId: string,
    page: Omit<DocumentationPage, 'id' | 'createdAt' | 'updatedAt' | 'children' | 'metadata'>
  ): Promise<DocumentationPage> {
    const site = this.documentationSites.get(siteId);
    if (!site) {
      throw new Error('Documentation site not found');
    }

    const newPage: DocumentationPage = {
      ...page,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
      children: [],
      metadata: {
        views: 0,
        helpful: 0,
        notHelpful: 0,
        lastModifiedBy: page.author
      }
    };

    site.pages.push(newPage);
    site.metadata.updatedAt = new Date();
    site.metadata.totalPages = site.pages.length;

    // Update parent children if applicable
    if (page.parentId) {
      const parent = site.pages.find(p => p.id === page.parentId);
      if (parent) {
        parent.children.push(newPage);
      }
    }

    this.documentationSites.set(siteId, site);
    this.saveDocumentationData();

    return newPage;
  }

  async updateDocumentationPage(
    siteId: string,
    pageId: string,
    updates: Partial<DocumentationPage>
  ): Promise<DocumentationPage> {
    const site = this.documentationSites.get(siteId);
    if (!site) {
      throw new Error('Documentation site not found');
    }

    const pageIndex = site.pages.findIndex(p => p.id === pageId);
    if (pageIndex === -1) {
      throw new Error('Documentation page not found');
    }

    const page = site.pages[pageIndex];
    const updatedPage = {
      ...page,
      ...updates,
      updatedAt: new Date(),
      metadata: { ...page.metadata, ...updates.metadata }
    };

    site.pages[pageIndex] = updatedPage;
    site.metadata.updatedAt = new Date();

    this.documentationSites.set(siteId, site);
    this.saveDocumentationData();

    return updatedPage;
  }

  // Interactive Documentation
  createInteractiveDocumentation(
    title: string,
    description: string,
    type: InteractiveDocumentation['type']
  ): InteractiveDocumentation {
    const doc: InteractiveDocumentation = {
      id: uuidv4(),
      title,
      description,
      type,
      config: this.getDefaultInteractiveConfig(type),
      content: {
        steps: [],
        examples: [],
        tests: [],
        resources: []
      },
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        author: 'DocumentationService',
        difficulty: 'intermediate',
        duration: 30,
        prerequisites: []
      }
    };

    this.interactiveDocs.set(doc.id, doc);
    this.saveDocumentationData();

    return doc;
  }

  async addInteractiveStep(
    docId: string,
    step: Omit<InteractiveStep, 'id'>
  ): Promise<InteractiveStep> {
    const doc = this.interactiveDocs.get(docId);
    if (!doc) {
      throw new Error('Interactive documentation not found');
    }

    const newStep: InteractiveStep = {
      ...step,
      id: uuidv4()
    };

    doc.content.steps.push(newStep);
    doc.metadata.updatedAt = new Date();

    this.interactiveDocs.set(docId, doc);
    this.saveDocumentationData();

    return newStep;
  }

  // Search and Navigation
  async searchDocumentation(
    siteId: string,
    query: string,
    filters?: {
      category?: string;
      tags?: string[];
      type?: 'page' | 'endpoint' | 'schema';
    }
  ): Promise<SearchIndexItem[]> {
    const site = this.documentationSites.get(siteId);
    if (!site) {
      throw new Error('Documentation site not found');
    }

    const searchIndex = site.searchIndex;
    const results: SearchIndexItem[] = [];

    // Search pages
    searchIndex.pages.forEach(page => {
      if (this.matchesSearch(page, query, filters)) {
        results.push({
          ...page,
          score: this.calculateSearchScore(page, query)
        });
      }
    });

    // Search API endpoints
    searchIndex.apiEndpoints.forEach(endpoint => {
      if (this.matchesSearch(endpoint, query, filters)) {
        results.push({
          ...endpoint,
          score: this.calculateSearchScore(endpoint, query)
        });
      }
    });

    // Sort by relevance
    results.sort((a, b) => b.score - a.score);

    return results.slice(0, 50); // Limit results
  }

  async buildSearchIndex(siteId: string): Promise<void> {
    const site = this.documentationSites.get(siteId);
    if (!site) {
      throw new Error('Documentation site not found');
    }

    const searchIndex: SearchIndex = {
      pages: [],
      apiEndpoints: [],
      lastUpdated: new Date()
    };

    // Index pages
    site.pages.forEach(page => {
      searchIndex.pages.push({
        id: page.id,
        title: page.title,
        content: this.stripMarkdown(page.content),
        type: 'page',
        url: `/docs/${page.slug}`,
        tags: page.tags,
        category: page.category,
        score: 0
      });
    });

    // Index API endpoints
    site.apiDocs.forEach(apiDoc => {
      apiDoc.endpoints.forEach(endpoint => {
        searchIndex.apiEndpoints.push({
          id: endpoint.id,
          title: `${endpoint.method} ${endpoint.path}`,
          content: `${endpoint.summary} ${endpoint.description}`,
          type: 'endpoint',
          url: `/api-docs/${apiDoc.id}#${endpoint.id}`,
          tags: endpoint.tags,
          category: 'API',
          score: 0
        });
      });
    });

    site.searchIndex = searchIndex;
    this.documentationSites.set(siteId, site);
    this.saveDocumentationData();
  }

  // Documentation Generation
  async generateCodeDocumentation(
    sourceFiles: string[],
    outputFormat: 'markdown' | 'html' | 'json'
  ): Promise<string> {
    try {
      const documentation: any = {
        files: [],
        classes: [],
        functions: [],
        types: [],
        generatedAt: new Date()
      };

      for (const file of sourceFiles) {
        const fileDoc = await this.analyzeSourceFile(file);
        documentation.files.push(fileDoc);
      }

      // Extract classes, functions, and types
      documentation.classes = this.extractClasses(documentation.files);
      documentation.functions = this.extractFunctions(documentation.files);
      documentation.types = this.extractTypes(documentation.files);

      switch (outputFormat) {
        case 'markdown':
          return this.generateMarkdownDocumentation(documentation);
        case 'html':
          return this.generateHTMLDocumentation(documentation);
        case 'json':
          return JSON.stringify(documentation, null, 2);
        default:
          throw new Error(`Unsupported output format: ${outputFormat}`);
      }
    } catch (error) {
      console.error('Failed to generate code documentation:', error);
      throw new Error(`Code documentation generation failed: ${error.message}`);
    }
  }

  // Analytics and Feedback
  async recordPageView(siteId: string, pageId: string, userId?: string): Promise<void> {
    const site = this.documentationSites.get(siteId);
    if (!site) return;

    const page = site.pages.find(p => p.id === pageId);
    if (page) {
      page.metadata.views++;
      site.metadata.totalViews++;
      site.metadata.updatedAt = new Date();

      this.documentationSites.set(siteId, site);
      this.saveDocumentationData();
    }
  }

  async recordFeedback(
    siteId: string,
    pageId: string,
    userId: string,
    helpful: boolean,
    comment?: string
  ): Promise<void> {
    const site = this.documentationSites.get(siteId);
    if (!site) return;

    const page = site.pages.find(p => p.id === pageId);
    if (page) {
      if (helpful) {
        page.metadata.helpful++;
      } else {
        page.metadata.notHelpful++;
      }

      site.metadata.updatedAt = new Date();

      this.documentationSites.set(siteId, site);
      this.saveDocumentationData();
    }
  }

  // Private Methods
  private initializeDocumentationService(): void {
    // Set up documentation directories
    this.ensureDocumentationDirectories();

    // Initialize default templates
    this.initializeDocumentationTemplates();
  }

  private ensureDocumentationDirectories(): void {
    // Ensure documentation directories exist
  }

  private initializeDocumentationTemplates(): void {
    // Initialize default documentation templates
  }

  private async extractAPIEndpoints(sourceCode?: string): Promise<APIEndpoint[]> {
    // Extract API endpoints from source code or runtime analysis
    return [];
  }

  private async extractAPISchemas(sourceCode?: string): Promise<APISchema[]> {
    // Extract API schemas from source code or type definitions
    return [];
  }

  private getDefaultAuthentication(): AuthenticationDoc[] {
    return [
      {
        id: 'bearer',
        type: 'http',
        name: 'Bearer Token',
        description: 'Bearer token authentication',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    ];
  }

  private async enhanceAPIDocumentation(doc: APIDocumentation): Promise<void> {
    // Add examples, validation, etc.
  }

  private getDefaultTheme(): DocumentationTheme {
    return {
      primaryColor: '#007acc',
      secondaryColor: '#f5f5f5',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      layout: 'sidebar'
    };
  }

  private getDefaultInteractiveConfig(type: InteractiveDocumentation['type']): InteractiveConfig {
    return {
      apiBaseUrl: 'https://api.example.com',
      authentication: {
        type: 'bearer'
      },
      variables: {},
      headers: {
        'Content-Type': 'application/json'
      },
      environment: 'development'
    };
  }

  private exportToOpenAPI(doc: APIDocumentation): string {
    // Convert to OpenAPI 3.0 format
    const openapi = {
      openapi: '3.0.0',
      info: {
        title: doc.title,
        version: doc.version,
        description: doc.description
      },
      servers: [{
        url: doc.baseUrl
      }],
      paths: this.convertEndpointsToPaths(doc.endpoints),
      components: {
        schemas: this.convertSchemasToOpenAPI(doc.schemas),
        securitySchemes: this.convertAuthToSecuritySchemes(doc.authentication)
      }
    };

    return JSON.stringify(openapi, null, 2);
  }

  private exportToPostman(doc: APIDocumentation): string {
    // Convert to Postman collection format
    const collection = {
      info: {
        name: doc.title,
        description: doc.description,
        version: doc.version
      },
      item: this.convertEndpointsToPostmanItems(doc.endpoints),
      variable: [{
        key: 'baseUrl',
        value: doc.baseUrl
      }]
    };

    return JSON.stringify(collection, null, 2);
  }

  private exportToMarkdown(doc: APIDocumentation): string {
    let markdown = `# ${doc.title} API Documentation\n\n`;
    markdown += `Version: ${doc.version}\n\n`;
    markdown += `${doc.description}\n\n`;

    markdown += `## Base URL\n\n${doc.baseUrl}\n\n`;

    markdown += `## Authentication\n\n`;
    doc.authentication.forEach(auth => {
      markdown += `### ${auth.name}\n\n${auth.description}\n\n`;
    });

    markdown += `## Endpoints\n\n`;
    doc.endpoints.forEach(endpoint => {
      markdown += `### ${endpoint.method} ${endpoint.path}\n\n`;
      markdown += `${endpoint.description}\n\n`;

      if (endpoint.parameters.length > 0) {
        markdown += `**Parameters:**\n\n`;
        endpoint.parameters.forEach(param => {
          markdown += `- \`${param.name}\` (${param.in}) - ${param.description}\n`;
        });
        markdown += '\n';
      }

      if (endpoint.responses.length > 0) {
        markdown += `**Responses:**\n\n`;
        endpoint.responses.forEach(response => {
          markdown += `- ${response.statusCode}: ${response.description}\n`;
        });
        markdown += '\n';
      }
    });

    return markdown;
  }

  private exportToHTML(doc: APIDocumentation): string {
    // Generate HTML documentation
    let html = `
<!DOCTYPE html>
<html>
<head>
    <title>${doc.title} API Documentation</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .endpoint { margin: 20px 0; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
        .method { font-weight: bold; color: #007acc; }
        .path { font-family: monospace; margin-left: 10px; }
        .description { margin: 10px 0; }
        .parameters { margin: 10px 0; }
        .parameter { margin: 5px 0; font-family: monospace; }
    </style>
</head>
<body>
    <h1>${doc.title} API Documentation</h1>
    <p>Version: ${doc.version}</p>
    <p>${doc.description}</p>
    <p><strong>Base URL:</strong> ${doc.baseUrl}</p>`;

    doc.endpoints.forEach(endpoint => {
      html += `
    <div class="endpoint">
        <h3><span class="method">${endpoint.method}</span> <span class="path">${endpoint.path}</span></h3>
        <p class="description">${endpoint.description}</p>`;

      if (endpoint.parameters.length > 0) {
        html += `<div class="parameters"><strong>Parameters:</strong><ul>`;
        endpoint.parameters.forEach(param => {
          html += `<li class="parameter">${param.name} (${param.in}) - ${param.description}</li>`;
        });
        html += `</ul></div>`;
      }

      html += `</div>`;
    });

    html += `
</body>
</html>`;

    return html;
  }

  private convertEndpointsToPaths(endpoints: APIEndpoint[]): Record<string, any> {
    const paths: Record<string, any> = {};

    endpoints.forEach(endpoint => {
      if (!paths[endpoint.path]) {
        paths[endpoint.path] = {};
      }

      paths[endpoint.path][endpoint.method.toLowerCase()] = {
        summary: endpoint.summary,
        description: endpoint.description,
        tags: endpoint.tags,
        parameters: endpoint.parameters.map(param => ({
          name: param.name,
          in: param.in,
          description: param.description,
          required: param.required,
          schema: param.schema
        })),
        responses: this.convertResponsesToOpenAPI(endpoint.responses)
      };
    });

    return paths;
  }

  private convertResponsesToOpenAPI(responses: APIResponse[]): Record<string, any> {
    const openapiResponses: Record<string, any> = {};

    responses.forEach(response => {
      openapiResponses[response.statusCode.toString()] = {
        description: response.description,
        content: response.content
      };
    });

    return openapiResponses;
  }

  private convertSchemasToOpenAPI(schemas: APISchema[]): Record<string, any> {
    const openapiSchemas: Record<string, any> = {};

    schemas.forEach(schema => {
      openapiSchemas[schema.id] = {
        type: schema.type,
        title: schema.title,
        description: schema.description,
        properties: schema.properties,
        items: schema.items,
        required: schema.required,
        enum: schema.enum,
        format: schema.format,
        minimum: schema.minimum,
        maximum: schema.maximum,
        minLength: schema.minLength,
        maxLength: schema.maxLength,
        pattern: schema.pattern,
        default: schema.default,
        example: schema.example
      };
    });

    return openapiSchemas;
  }

  private convertAuthToSecuritySchemes(auth: AuthenticationDoc[]): Record<string, any> {
    const schemes: Record<string, any> = {};

    auth.forEach(a => {
      schemes[a.id] = {
        type: a.type,
        name: a.name,
        description: a.description,
        scheme: a.scheme,
        bearerFormat: a.bearerFormat,
        flows: a.flows,
        openIdConnectUrl: a.openIdConnectUrl,
        in: a.in
      };
    });

    return schemes;
  }

  private convertEndpointsToPostmanItems(endpoints: APIEndpoint[]): any[] {
    return endpoints.map(endpoint => ({
      name: `${endpoint.method} ${endpoint.path}`,
      request: {
        method: endpoint.method,
        header: [],
        url: {
          raw: `{{baseUrl}}${endpoint.path}`,
          host: ['{{baseUrl}}'],
          path: endpoint.path.split('/').filter(p => p)
        }
      },
      response: []
    }));
  }

  private matchesSearch(
    item: SearchIndexItem,
    query: string,
    filters?: { category?: string; tags?: string[]; type?: string }
  ): boolean {
    const queryLower = query.toLowerCase();
    const titleMatch = item.title.toLowerCase().includes(queryLower);
    const contentMatch = item.content.toLowerCase().includes(queryLower);
    const tagMatch = filters?.tags ? filters.tags.some(tag => item.tags.includes(tag)) : true;
    const categoryMatch = !filters?.category || item.category === filters.category;
    const typeMatch = !filters?.type || item.type === filters.type;

    return (titleMatch || contentMatch) && tagMatch && categoryMatch && typeMatch;
  }

  private calculateSearchScore(item: SearchIndexItem, query: string): number {
    const queryLower = query.toLowerCase();
    let score = 0;

    // Title matches get higher score
    if (item.title.toLowerCase().includes(queryLower)) {
      score += 10;
    }

    // Content matches get medium score
    if (item.content.toLowerCase().includes(queryLower)) {
      score += 5;
    }

    // Tag matches get bonus
    if (item.tags.some(tag => tag.toLowerCase().includes(queryLower))) {
      score += 3;
    }

    // Exact matches get bonus
    if (item.title.toLowerCase() === queryLower) {
      score += 20;
    }

    return score;
  }

  private stripMarkdown(content: string): string {
    // Remove markdown formatting for search indexing
    return content
      .replace(/#{1,6}\s*/g, '') // Headers
      .replace(/\*\*(.*?)\*\*/g, '$1') // Bold
      .replace(/\*(.*?)\*/g, '$1') // Italic
      .replace(/`(.*?)`/g, '$1') // Code
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Links
      .replace(/!\[([^\]]+)\]\([^\)]+\)/g, '$1') // Images
      .replace(/^\s*[-*+]\s+/gm, '') // Lists
      .replace(/^\s*\d+\.\s+/gm, '') // Numbered lists
      .replace(/^\s*>+\s*/gm, '') // Blockquotes
      .replace(/```[\s\S]*?```/g, '') // Code blocks
      .replace(/\n+/g, ' ') // Multiple newlines
      .trim();
  }

  private async analyzeSourceFile(filePath: string): any {
    // Analyze source file for documentation
    return {
      path: filePath,
      classes: [],
      functions: [],
      types: [],
      imports: [],
      exports: []
    };
  }

  private extractClasses(files: any[]): any[] {
    // Extract class information from files
    return [];
  }

  private extractFunctions(files: any[]): any[] {
    // Extract function information from files
    return [];
  }

  private extractTypes(files: any[]): any[] {
    // Extract type information from files
    return [];
  }

  private generateMarkdownDocumentation(documentation: any): string {
    let markdown = `# Code Documentation\n\n`;
    markdown += `Generated at: ${documentation.generatedAt}\n\n`;

    // Classes
    if (documentation.classes.length > 0) {
      markdown += `## Classes\n\n`;
      documentation.classes.forEach((cls: any) => {
        markdown += `### ${cls.name}\n\n${cls.description}\n\n`;
      });
    }

    // Functions
    if (documentation.functions.length > 0) {
      markdown += `## Functions\n\n`;
      documentation.functions.forEach((func: any) => {
        markdown += `### ${func.name}\n\n${func.description}\n\n`;
      });
    }

    return markdown;
  }

  private generateHTMLDocumentation(documentation: any): string {
    let html = `
<!DOCTYPE html>
<html>
<head>
    <title>Code Documentation</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .section { margin: 20px 0; }
        .item { margin: 10px 0; padding: 10px; border: 1px solid #ddd; border-radius: 4px; }
        .name { font-weight: bold; color: #007acc; }
        .description { margin: 5px 0; }
    </style>
</head>
<body>
    <h1>Code Documentation</h1>
    <p>Generated at: ${documentation.generatedAt}</p>`;

    // Classes
    if (documentation.classes.length > 0) {
      html += `<div class="section"><h2>Classes</h2>`;
      documentation.classes.forEach((cls: any) => {
        html += `<div class="item">
            <div class="name">${cls.name}</div>
            <div class="description">${cls.description}</div>
        </div>`;
      });
      html += `</div>`;
    }

    html += `</body></html>`;
    return html;
  }

  private saveDocumentationData(): void {
    try {
      const data = {
        apiDocs: Array.from(this.apiDocs.entries()),
        documentationSites: Array.from(this.documentationSites.entries()),
        interactiveDocs: Array.from(this.interactiveDocs.entries()),
        searchIndices: Array.from(this.searchIndices.entries())
      };

      localStorage.setItem('documentationServiceData', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save documentation data:', error);
    }
  }

  private loadDocumentationData(): void {
    try {
      const data = localStorage.getItem('documentationServiceData');
      if (data) {
        const parsed = JSON.parse(data);

        this.apiDocs = new Map(parsed.apiDocs.map(([id, doc]: [string, any]) => [
          id,
          {
            ...doc,
            metadata: {
              ...doc.metadata,
              generatedAt: new Date(doc.metadata.generatedAt)
            }
          }
        ]));

        this.documentationSites = new Map(parsed.documentationSites.map(([id, site]: [string, any]) => [
          id,
          {
            ...site,
            metadata: {
              ...site.metadata,
              createdAt: new Date(site.metadata.createdAt),
              updatedAt: new Date(site.metadata.updatedAt),
              lastGenerated: new Date(site.metadata.lastGenerated)
            },
            searchIndex: {
              ...site.searchIndex,
              lastUpdated: new Date(site.searchIndex.lastUpdated)
            }
          }
        ]));

        this.interactiveDocs = new Map(parsed.interactiveDocs.map(([id, doc]: [string, any]) => [
          id,
          {
            ...doc,
            metadata: {
              ...doc.metadata,
              createdAt: new Date(doc.metadata.createdAt),
              updatedAt: new Date(doc.metadata.updatedAt)
            }
          }
        ]));

        this.searchIndices = new Map(parsed.searchIndices);
      }
    } catch (error) {
      console.error('Failed to load documentation data:', error);
    }
  }

  // Public API Methods
  getAPIDocumentation(docId: string): APIDocumentation | undefined {
    return this.apiDocs.get(docId);
  }

  getAllAPIDocumentation(): APIDocumentation[] {
    return Array.from(this.apiDocs.values());
  }

  getDocumentationSite(siteId: string): DocumentationSite | undefined {
    return this.documentationSites.get(siteId);
  }

  getAllDocumentationSites(): DocumentationSite[] {
    return Array.from(this.documentationSites.values());
  }

  getInteractiveDocumentation(docId: string): InteractiveDocumentation | undefined {
    return this.interactiveDocs.get(docId);
  }

  getAllInteractiveDocumentation(): InteractiveDocumentation[] {
    return Array.from(this.interactiveDocs.values());
  }

  // Cache methods for performance
  private getCacheKey(siteId: string, pageId: string): string {
    return `doc_${siteId}_${pageId}`;
  }

  cacheDocumentation(siteId: string, pageId: string, content: any): void {
    const key = this.getCacheKey(siteId, pageId);
    this.documentationCache.set(key, {
      content,
      timestamp: Date.now()
    });
  }

  getCachedDocumentation(siteId: string, pageId: string): any | null {
    const key = this.getCacheKey(siteId, pageId);
    const cached = this.documentationCache.get(key);

    if (cached && (Date.now() - cached.timestamp) < 3600000) { // 1 hour
      return cached.content;
    }

    return null;
  }

  clearDocumentationCache(): void {
    this.documentationCache.clear();
  }

  // Export/Import methods
  exportDocumentation(siteId: string): any {
    const site = this.documentationSites.get(siteId);
    if (!site) throw new Error('Documentation site not found');

    return {
      site,
      apiDocs: site.apiDocs.map(id => this.apiDocs.get(id)).filter(Boolean),
      interactiveDocs: [], // Would need to link these properly
      exportedAt: new Date()
    };
  }

  importDocumentation(data: any): string {
    const site = data.site;
    site.id = uuidv4(); // Generate new ID

    this.documentationSites.set(site.id, site);

    // Import API docs
    data.apiDocs.forEach((apiDoc: APIDocumentation) => {
      apiDoc.id = uuidv4();
      this.apiDocs.set(apiDoc.id, apiDoc);
    });

    this.saveDocumentationData();
    return site.id;
  }
}
