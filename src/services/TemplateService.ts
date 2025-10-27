import { Template, TemplateVariable, Task, Project, Goal, Note } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addWeeks, addMonths, format } from 'date-fns';

export interface TemplateInstance {
  templateId: string;
  variables: Record<string, any>;
  createdItems: Array<{
    type: 'task' | 'project' | 'goal' | 'note';
    id: string;
    title: string;
  }>;
}

export interface TemplateCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  templates: string[]; // template IDs
}

export class TemplateService {
  private templates: Map<string, Template> = new Map();
  private categories: Map<string, TemplateCategory> = new Map();
  private instances: Map<string, TemplateInstance> = new Map();

  constructor() {
    this.initializeBuiltInTemplates();
    this.initializeCategories();
    this.loadCustomTemplates();
  }

  private initializeBuiltInTemplates(): void {
    // Task Templates
    this.createTemplate({
      name: 'Daily Standup',
      description: 'Template for daily standup meetings',
      type: 'task',
      data: {
        title: 'Daily Standup - {{date}}',
        description: 'What did I accomplish yesterday?\nWhat will I work on today?\nAre there any blockers?',
        priority: 'medium',
        estimatedDuration: 15,
        tags: ['meeting', 'standup', 'daily']
      },
      variables: [
        { name: 'date', type: 'date', required: true, defaultValue: new Date() }
      ],
      category: 'meetings'
    });

    this.createTemplate({
      name: 'Code Review',
      description: 'Template for code review tasks',
      type: 'task',
      data: {
        title: 'Review PR: {{pr_title}}',
        description: 'Review pull request for {{project_name}}\n\nChecklist:\n- Code quality\n- Test coverage\n- Documentation\n- Security considerations\n\nNotes: {{notes}}',
        priority: 'high',
        estimatedDuration: 60,
        tags: ['code-review', 'development', '{{project_name}}']
      },
      variables: [
        { name: 'pr_title', type: 'string', required: true },
        { name: 'project_name', type: 'string', required: true },
        { name: 'notes', type: 'string', required: false, defaultValue: '' }
      ],
      category: 'development'
    });

    this.createTemplate({
      name: 'Bug Fix',
      description: 'Template for bug fix tasks',
      type: 'task',
      data: {
        title: 'Fix: {{bug_description}}',
        description: 'Issue: {{bug_description}}\n\nSteps to reproduce:\n{{reproduce_steps}}\n\nExpected behavior: {{expected}}\nActual behavior: {{actual}}\n\nRoot cause: {{root_cause}}\n\nSolution: {{solution}}',
        priority: 'high',
        estimatedDuration: 120,
        tags: ['bug-fix', 'development', 'urgent']
      },
      variables: [
        { name: 'bug_description', type: 'string', required: true },
        { name: 'reproduce_steps', type: 'string', required: true },
        { name: 'expected', type: 'string', required: true },
        { name: 'actual', type: 'string', required: true },
        { name: 'root_cause', type: 'string', required: false },
        { name: 'solution', type: 'string', required: false }
      ],
      category: 'development'
    });

    this.createTemplate({
      name: 'Feature Development',
      description: 'Template for feature development tasks',
      type: 'task',
      data: {
        title: 'Implement: {{feature_name}}',
        description: 'Feature: {{feature_name}}\n\nRequirements:\n{{requirements}}\n\nAcceptance Criteria:\n{{acceptance_criteria}}\n\nTechnical Approach:\n{{technical_approach}}\n\nEstimated effort: {{estimated_effort}}',
        priority: 'medium',
        estimatedDuration: 480, // 8 hours
        tags: ['feature', 'development', '{{feature_type}}']
      },
      variables: [
        { name: 'feature_name', type: 'string', required: true },
        { name: 'requirements', type: 'string', required: true },
        { name: 'acceptance_criteria', type: 'string', required: true },
        { name: 'technical_approach', type: 'string', required: false },
        { name: 'estimated_effort', type: 'string', required: false, defaultValue: 'Medium' },
        { name: 'feature_type', type: 'string', required: false, defaultValue: 'enhancement' }
      ],
      category: 'development'
    });

    // Project Templates
    this.createTemplate({
      name: 'Software Project',
      description: 'Template for software development projects',
      type: 'project',
      data: {
        name: '{{project_name}}',
        description: '{{project_description}}\n\nTech Stack: {{tech_stack}}\nTeam Size: {{team_size}}\nTimeline: {{timeline}}',
        status: 'planning',
        priority: 'high',
        startDate: new Date(),
        targetDate: addMonths(new Date(), 3),
        budget: {{budget}},
        color: '#3b82f6',
        tags: ['software', 'development', '{{industry}}']
      },
      variables: [
        { name: 'project_name', type: 'string', required: true },
        { name: 'project_description', type: 'string', required: true },
        { name: 'tech_stack', type: 'string', required: true },
        { name: 'team_size', type: 'number', required: true },
        { name: 'timeline', type: 'string', required: true },
        { name: 'budget', type: 'number', required: false },
        { name: 'industry', type: 'string', required: false, defaultValue: 'general' }
      ],
      category: 'projects'
    });

    this.createTemplate({
      name: 'Marketing Campaign',
      description: 'Template for marketing campaign projects',
      type: 'project',
      data: {
        name: '{{campaign_name}}',
        description: '{{campaign_description}}\n\nTarget Audience: {{target_audience}}\nGoals: {{campaign_goals}}\nBudget: ${{budget}}\nChannels: {{channels}}',
        status: 'planning',
        priority: 'medium',
        startDate: new Date(),
        targetDate: addWeeks(new Date(), 4),
        budget: {{budget}},
        color: '#8b5cf6',
        tags: ['marketing', 'campaign', '{{campaign_type}}']
      },
      variables: [
        { name: 'campaign_name', type: 'string', required: true },
        { name: 'campaign_description', type: 'string', required: true },
        { name: 'target_audience', type: 'string', required: true },
        { name: 'campaign_goals', type: 'string', required: true },
        { name: 'budget', type: 'number', required: true },
        { name: 'channels', type: 'string', required: true },
        { name: 'campaign_type', type: 'string', required: false, defaultValue: 'digital' }
      ],
      category: 'projects'
    });

    // Goal Templates
    this.createTemplate({
      name: 'Fitness Goal',
      description: 'Template for fitness and health goals',
      type: 'goal',
      data: {
        title: '{{goal_title}}',
        description: '{{goal_description}}\n\nCurrent level: {{current_level}}\nTarget: {{target_level}}\nTimeline: {{timeline}}\n\nMeasurement: {{measurement}}\nMilestones: {{milestones}}',
        type: 'numeric',
        category: 'health',
        targetValue: {{target_value}},
        currentValue: {{current_value}},
        unit: '{{unit}}',
        startDate: new Date(),
        targetDate: addMonths(new Date(), {{timeline_months}}),
        priority: 'medium'
      },
      variables: [
        { name: 'goal_title', type: 'string', required: true },
        { name: 'goal_description', type: 'string', required: true },
        { name: 'current_level', type: 'string', required: true },
        { name: 'target_level', type: 'string', required: true },
        { name: 'timeline', type: 'string', required: true },
        { name: 'measurement', type: 'string', required: true },
        { name: 'milestones', type: 'string', required: false },
        { name: 'target_value', type: 'number', required: true },
        { name: 'current_value', type: 'number', required: false, defaultValue: 0 },
        { name: 'unit', type: 'string', required: true },
        { name: 'timeline_months', type: 'number', required: true }
      ],
      category: 'personal'
    });

    this.createTemplate({
      name: 'Learning Goal',
      description: 'Template for learning and skill development goals',
      type: 'goal',
      data: {
        title: 'Learn {{skill_name}}',
        description: 'Master {{skill_name}} through {{learning_method}}\n\nCurrent skill level: {{current_level}}\nTarget proficiency: {{target_level}}\n\nResources: {{resources}}\nPractice schedule: {{practice_schedule}}\n\nMilestones:\n{{milestones}}',
        type: 'numeric',
        category: 'education',
        targetValue: 100,
        currentValue: {{current_percentage}},
        unit: 'percent',
        startDate: new Date(),
        targetDate: addMonths(new Date(), {{timeline_months}}),
        priority: 'medium'
      },
      variables: [
        { name: 'skill_name', type: 'string', required: true },
        { name: 'learning_method', type: 'string', required: true },
        { name: 'current_level', type: 'string', required: true },
        { name: 'target_level', type: 'string', required: true },
        { name: 'resources', type: 'string', required: true },
        { name: 'practice_schedule', type: 'string', required: true },
        { name: 'milestones', type: 'string', required: true },
        { name: 'current_percentage', type: 'number', required: false, defaultValue: 0 },
        { name: 'timeline_months', type: 'number', required: true }
      ],
      category: 'personal'
    });

    // Note Templates
    this.createTemplate({
      name: 'Meeting Notes',
      description: 'Template for meeting notes and summaries',
      type: 'note',
      data: {
        title: 'Meeting: {{meeting_title}} - {{date}}',
        content: `# {{meeting_title}}\n\n**Date:** {{date}}\n**Time:** {{time}}\n**Location:** {{location}}\n**Attendees:** {{attendees}}\n\n## Agenda\n{{agenda}}\n\n## Discussion\n{{discussion}}\n\n## Action Items\n{{action_items}}\n\n## Decisions\n{{decisions}}\n\n## Next Steps\n{{next_steps}}\n\n## Notes\n{{additional_notes}}`,
        type: 'meeting',
        tags: ['meeting', '{{meeting_type}}', '{{date}}']
      },
      variables: [
        { name: 'meeting_title', type: 'string', required: true },
        { name: 'date', type: 'date', required: true, defaultValue: new Date() },
        { name: 'time', type: 'string', required: true },
        { name: 'location', type: 'string', required: true },
        { name: 'attendees', type: 'string', required: true },
        { name: 'agenda', type: 'string', required: true },
        { name: 'discussion', type: 'string', required: false },
        { name: 'action_items', type: 'string', required: false },
        { name: 'decisions', type: 'string', required: false },
        { name: 'next_steps', type: 'string', required: false },
        { name: 'additional_notes', type: 'string', required: false },
        { name: 'meeting_type', type: 'string', required: false, defaultValue: 'general' }
      ],
      category: 'notes'
    });

    this.createTemplate({
      name: 'Project Retrospective',
      description: 'Template for project retrospective notes',
      type: 'note',
      data: {
        title: 'Retrospective: {{project_name}} - {{date}}',
        content: `# Project Retrospective: {{project_name}}\n\n**Date:** {{date}}\n**Project Duration:** {{project_duration}}\n**Team Size:** {{team_size}}\n\n## What Went Well\n{{went_well}}\n\n## What Could Be Improved\n{{improvements}}\n\n## Action Items\n{{action_items}}\n\n## Lessons Learned\n{{lessons_learned}}\n\n## Metrics\n- Planned vs Actual Duration: {{planned_duration}} → {{actual_duration}}\n- Budget: {{planned_budget}} → {{actual_budget}}\n- Team Satisfaction: {{team_satisfaction}}/10\n\n## Next Time\n{{next_time_improvements}}`,
        type: 'meeting',
        tags: ['retrospective', 'project', '{{project_name}}']
      },
      variables: [
        { name: 'project_name', type: 'string', required: true },
        { name: 'date', type: 'date', required: true, defaultValue: new Date() },
        { name: 'project_duration', type: 'string', required: true },
        { name: 'team_size', type: 'number', required: true },
        { name: 'went_well', type: 'string', required: true },
        { name: 'improvements', type: 'string', required: true },
        { name: 'action_items', type: 'string', required: true },
        { name: 'lessons_learned', type: 'string', required: true },
        { name: 'planned_duration', type: 'string', required: true },
        { name: 'actual_duration', type: 'string', required: true },
        { name: 'planned_budget', type: 'string', required: false },
        { name: 'actual_budget', type: 'string', required: false },
        { name: 'team_satisfaction', type: 'number', required: false },
        { name: 'next_time_improvements', type: 'string', required: false }
      ],
      category: 'notes'
    });
  }

  private initializeCategories(): void {
    const categories: TemplateCategory[] = [
      {
        id: 'tasks',
        name: 'Task Templates',
        description: 'Reusable templates for common task types',
        icon: 'CheckSquare',
        templates: []
      },
      {
        id: 'projects',
        name: 'Project Templates',
        description: 'Templates for different types of projects',
        icon: 'FolderOpen',
        templates: []
      },
      {
        id: 'goals',
        name: 'Goal Templates',
        description: 'Templates for setting and tracking goals',
        icon: 'Target',
        templates: []
      },
      {
        id: 'notes',
        name: 'Note Templates',
        description: 'Templates for different types of notes',
        icon: 'FileText',
        templates: []
      },
      {
        id: 'meetings',
        name: 'Meeting Templates',
        description: 'Templates for meetings and discussions',
        icon: 'Calendar',
        templates: []
      },
      {
        id: 'development',
        name: 'Development Templates',
        description: 'Templates for software development tasks',
        icon: 'Code',
        templates: []
      },
      {
        id: 'personal',
        name: 'Personal Templates',
        description: 'Templates for personal development and habits',
        icon: 'User',
        templates: []
      }
    ];

    categories.forEach(category => {
      this.categories.set(category.id, category);
    });

    // Assign templates to categories
    for (const [templateId, template] of this.templates.entries()) {
      const category = this.categories.get(template.category);
      if (category) {
        category.templates.push(templateId);
      }
    }
  }

  private loadCustomTemplates(): void {
    try {
      const data = localStorage.getItem('customTemplates');
      if (data) {
        const parsed = JSON.parse(data);
        parsed.forEach((template: any) => {
          this.templates.set(template.id, {
            ...template,
            variables: template.variables.map((v: any) => ({
              ...v,
              defaultValue: v.type === 'date' && v.defaultValue ? new Date(v.defaultValue) : v.defaultValue
            }))
          });
        });
      }
    } catch (error) {
      console.error('Failed to load custom templates:', error);
    }
  }

  private saveCustomTemplates(): void {
    try {
      const customTemplates = Array.from(this.templates.values())
        .filter(template => !template.category.startsWith('built-in'));

      localStorage.setItem('customTemplates', JSON.stringify(customTemplates));
    } catch (error) {
      console.error('Failed to save custom templates:', error);
    }
  }

  createTemplate(templateData: Omit<Template, 'id' | 'usageCount'>): Template {
    const template: Template = {
      id: uuidv4(),
      ...templateData,
      usageCount: 0
    };

    this.templates.set(template.id, template);

    // Add to category
    const category = this.categories.get(template.category);
    if (category && !category.templates.includes(template.id)) {
      category.templates.push(template.id);
    }

    this.saveCustomTemplates();
    return template;
  }

  updateTemplate(templateId: string, updates: Partial<Template>): Template | null {
    const template = this.templates.get(templateId);
    if (!template) return null;

    const updatedTemplate = { ...template, ...updates };
    this.templates.set(templateId, updatedTemplate);

    this.saveCustomTemplates();
    return updatedTemplate;
  }

  deleteTemplate(templateId: string): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    // Remove from category
    const category = this.categories.get(template.category);
    if (category) {
      category.templates = category.templates.filter(id => id !== templateId);
    }

    this.templates.delete(templateId);
    this.saveCustomTemplates();
    return true;
  }

  getTemplate(templateId: string): Template | null {
    return this.templates.get(templateId) || null;
  }

  getTemplatesByCategory(categoryId: string): Template[] {
    const category = this.categories.get(categoryId);
    if (!category) return [];

    return category.templates
      .map(id => this.templates.get(id))
      .filter(template => template !== undefined) as Template[];
  }

  getTemplatesByType(type: Template['type']): Template[] {
    return Array.from(this.templates.values())
      .filter(template => template.type === type);
  }

  getAllTemplates(): Template[] {
    return Array.from(this.templates.values());
  }

  getAllCategories(): TemplateCategory[] {
    return Array.from(this.categories.values());
  }

  searchTemplates(query: string): Template[] {
    const lowerQuery = query.toLowerCase();

    return Array.from(this.templates.values())
      .filter(template =>
        template.name.toLowerCase().includes(lowerQuery) ||
        template.description.toLowerCase().includes(lowerQuery) ||
        template.category.toLowerCase().includes(lowerQuery)
      );
  }

  async instantiateTemplate(
    templateId: string,
    variables: Record<string, any>
  ): Promise<TemplateInstance> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    // Validate required variables
    const missingVariables = template.variables
      .filter(variable => variable.required && !(variable.name in variables))
      .map(variable => variable.name);

    if (missingVariables.length > 0) {
      throw new Error(`Missing required variables: ${missingVariables.join(', ')}`);
    }

    // Fill in default values
    const filledVariables = { ...variables };
    template.variables.forEach(variable => {
      if (!(variable.name in filledVariables) && variable.defaultValue !== undefined) {
        filledVariables[variable.name] = variable.defaultValue;
      }
    });

    // Process template data with variables
    const processedData = this.processTemplateData(template.data, filledVariables);

    // Create items based on template type
    const createdItems = await this.createItemsFromTemplate(template.type, processedData);

    // Create instance record
    const instance: TemplateInstance = {
      templateId,
      variables: filledVariables,
      createdItems
    };

    const instanceId = uuidv4();
    this.instances.set(instanceId, instance);

    // Update template usage count
    template.usageCount++;
    this.saveCustomTemplates();

    return instance;
  }

  private processTemplateData(data: any, variables: Record<string, any>): any {
    if (typeof data === 'string') {
      return this.interpolateString(data, variables);
    }

    if (Array.isArray(data)) {
      return data.map(item => this.processTemplateData(item, variables));
    }

    if (typeof data === 'object' && data !== null) {
      const processed: any = {};
      for (const [key, value] of Object.entries(data)) {
        processed[key] = this.processTemplateData(value, variables);
      }
      return processed;
    }

    return data;
  }

  private interpolateString(template: string, variables: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, variableName) => {
      const value = variables[variableName];
      if (value instanceof Date) {
        return format(value, 'yyyy-MM-dd');
      }
      return String(value || '');
    });
  }

  private async createItemsFromTemplate(
    type: Template['type'],
    data: any
  ): Promise<Array<{ type: 'task' | 'project' | 'goal' | 'note'; id: string; title: string }>> {
    const createdItems = [];

    // In a real implementation, these would call the respective services
    // For now, we'll just return mock data
    switch (type) {
      case 'task':
        createdItems.push({
          type: 'task',
          id: uuidv4(),
          title: data.title || 'New Task'
        });
        break;

      case 'project':
        createdItems.push({
          type: 'project',
          id: uuidv4(),
          title: data.name || 'New Project'
        });
        break;

      case 'goal':
        createdItems.push({
          type: 'goal',
          id: uuidv4(),
          title: data.title || 'New Goal'
        });
        break;

      case 'note':
        createdItems.push({
          type: 'note',
          id: uuidv4(),
          title: data.title || 'New Note'
        });
        break;
    }

    return createdItems;
  }

  getTemplateInstances(): TemplateInstance[] {
    return Array.from(this.instances.values());
  }

  getTemplateInstance(instanceId: string): TemplateInstance | null {
    return this.instances.get(instanceId) || null;
  }

  deleteTemplateInstance(instanceId: string): boolean {
    return this.instances.delete(instanceId);
  }

  getPopularTemplates(limit: number = 10): Template[] {
    return Array.from(this.templates.values())
      .sort((a, b) => b.usageCount - a.usageCount)
      .slice(0, limit);
  }

  getRecentlyUsedTemplates(limit: number = 10): Template[] {
    // In a real implementation, we'd track usage timestamps
    // For now, return popular templates
    return this.getPopularTemplates(limit);
  }

  exportTemplates(templateIds?: string[]): string {
    const templatesToExport = templateIds
      ? templateIds.map(id => this.templates.get(id)).filter(Boolean)
      : Array.from(this.templates.values());

    return JSON.stringify({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      templates: templatesToExport
    }, null, 2);
  }

  importTemplates(templateData: string): { imported: number; skipped: number; errors: string[] } {
    try {
      const data = JSON.parse(templateData);

      if (!data.templates || !Array.isArray(data.templates)) {
        throw new Error('Invalid template data format');
      }

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const templateData of data.templates) {
        try {
          // Check if template already exists
          const existing = Array.from(this.templates.values())
            .find(t => t.name === templateData.name && t.type === templateData.type);

          if (existing) {
            skipped++;
            continue;
          }

          // Create new template
          const template = this.createTemplate({
            name: templateData.name,
            description: templateData.description,
            type: templateData.type,
            data: templateData.data,
            variables: templateData.variables || [],
            category: templateData.category || 'custom'
          });

          imported++;
        } catch (error) {
          errors.push(`Failed to import template ${templateData.name}: ${error.message}`);
          skipped++;
        }
      }

      return { imported, skipped, errors };
    } catch (error) {
      return {
        imported: 0,
        skipped: 0,
        errors: [`Import failed: ${error.message}`]
      };
    }
  }

  validateTemplateVariables(templateId: string, variables: Record<string, any>): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const template = this.templates.get(templateId);
    if (!template) {
      return { valid: false, errors: ['Template not found'], warnings: [] };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    for (const variable of template.variables) {
      const value = variables[variable.name];

      // Check required variables
      if (variable.required && (value === undefined || value === null || value === '')) {
        errors.push(`Variable '${variable.name}' is required`);
        continue;
      }

      if (value === undefined || value === null) continue;

      // Type validation
      switch (variable.type) {
        case 'string':
          if (typeof value !== 'string') {
            errors.push(`Variable '${variable.name}' must be a string`);
          }
          break;
        case 'number':
          if (typeof value !== 'number' || isNaN(value)) {
            errors.push(`Variable '${variable.name}' must be a number`);
          }
          break;
        case 'boolean':
          if (typeof value !== 'boolean') {
            errors.push(`Variable '${variable.name}' must be a boolean`);
          }
          break;
        case 'date':
          if (!(value instanceof Date) && isNaN(Date.parse(value))) {
            errors.push(`Variable '${variable.name}' must be a valid date`);
          }
          break;
      }

      // Custom validation could be added here
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  getTemplateSuggestions(type: Template['type'], context?: string): Template[] {
    let templates = this.getTemplatesByType(type);

    // Filter by context if provided
    if (context) {
      const contextLower = context.toLowerCase();
      templates = templates.filter(template =>
        template.name.toLowerCase().includes(contextLower) ||
        template.description.toLowerCase().includes(contextLower) ||
        template.category.toLowerCase().includes(contextLower)
      );
    }

    // Sort by usage count
    return templates.sort((a, b) => b.usageCount - a.usageCount);
  }

  getTemplateStats(): {
    totalTemplates: number;
    templatesByType: Record<string, number>;
    templatesByCategory: Record<string, number>;
    totalUsage: number;
    mostUsedTemplate: Template | null;
  } {
    const templates = Array.from(this.templates.values());

    const templatesByType: Record<string, number> = {};
    const templatesByCategory: Record<string, number> = {};
    let totalUsage = 0;
    let mostUsedTemplate: Template | null = null;

    for (const template of templates) {
      // Count by type
      templatesByType[template.type] = (templatesByType[template.type] || 0) + 1;

      // Count by category
      templatesByCategory[template.category] = (templatesByCategory[template.category] || 0) + 1;

      // Track usage
      totalUsage += template.usageCount;

      // Track most used
      if (!mostUsedTemplate || template.usageCount > mostUsedTemplate.usageCount) {
        mostUsedTemplate = template;
      }
    }

    return {
      totalTemplates: templates.length,
      templatesByType,
      templatesByCategory,
      totalUsage,
      mostUsedTemplate
    };
  }
}
