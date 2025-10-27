import { Task, Project, Habit, Goal, User, TimeSession, AnalyticsData } from '../types';
import { EventEmitter } from 'events';
import { format, parseISO, addMinutes, addHours, addDays } from 'date-fns';

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  category: 'task_management' | 'habit_tracking' | 'goal_achievement' | 'time_management' | 'productivity' | 'automation' | 'notification';
  triggers: WorkflowTrigger[];
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  variables: Record<string, any>;
  settings: {
    enabled: boolean;
    priority: 'low' | 'medium' | 'high' | 'critical';
    timeout: number; // seconds
    retryPolicy: {
      maxAttempts: number;
      backoffMultiplier: number;
      maxDelay: number;
    };
    errorHandling: 'stop' | 'continue' | 'retry';
    logging: boolean;
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
    tags: string[];
    usage: {
      executions: number;
      successes: number;
      failures: number;
      averageExecutionTime: number;
    };
  };
}

export interface WorkflowTrigger {
  id: string;
  type: 'event' | 'schedule' | 'condition' | 'manual' | 'webhook' | 'api';
  config: {
    eventType?: string;
    schedule?: {
      type: 'cron' | 'interval' | 'once';
      expression?: string; // cron expression
      interval?: number; // seconds
      at?: Date;
    };
    condition?: WorkflowCondition;
    webhook?: {
      url: string;
      method: 'GET' | 'POST' | 'PUT' | 'DELETE';
      headers: Record<string, string>;
    };
    api?: {
      endpoint: string;
      method: string;
      parameters: Record<string, any>;
    };
  };
  filters?: Record<string, any>;
}

export interface WorkflowCondition {
  id: string;
  type: 'task_status' | 'habit_streak' | 'goal_progress' | 'time_condition' | 'user_condition' | 'data_condition' | 'custom';
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'matches' | 'between' | 'in' | 'not_in';
    field: string;
  value: any;
  conjunction: 'and' | 'or';
  negate: boolean;
  children?: WorkflowCondition[];
}

export interface WorkflowAction {
  id: string;
  type: 'create_task' | 'update_task' | 'delete_task' | 'create_habit' | 'update_habit' | 'create_goal' | 'update_goal' | 'send_notification' | 'send_email' | 'api_call' | 'run_script' | 'update_variable' | 'conditional_action' | 'delay' | 'parallel_actions';
  config: Record<string, any>;
  dependsOn?: string[]; // Action IDs this action depends on
  timeout?: number;
  retry?: boolean;
  onError?: 'stop' | 'continue' | 'retry';
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  instanceId: string; // For recurring workflows
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timeout';
  trigger: {
    type: string;
    data: any;
    timestamp: Date;
  };
  context: {
    variables: Map<string, any>;
    input: Record<string, any>;
    output: Record<string, any>;
  };
  execution: {
    startedAt: Date;
    completedAt?: Date;
    duration?: number;
    currentAction?: string;
    progress: {
      completed: number;
      total: number;
      percentage: number;
    };
  };
  results: {
    actions: Array<{
      actionId: string;
      status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
      startedAt?: Date;
      completedAt?: Date;
      duration?: number;
      result?: any;
      error?: string;
    }>;
  };
  error?: {
    message: string;
    action?: string;
    stackTrace?: string;
  };
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  definition: Omit<WorkflowDefinition, 'id' | 'metadata'>;
  parameters: Array<{
    name: string;
    type: 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object';
    description: string;
    required: boolean;
    default?: any;
    validation?: {
      min?: number;
      max?: number;
      pattern?: string;
      enum?: any[];
    };
  }>;
  usage: {
    popularity: number;
    rating: number;
    installs: number;
  };
  metadata: {
    author: string;
    version: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

export interface WorkflowScheduler {
  id: string;
  workflowId: string;
  schedule: {
    type: 'cron' | 'interval' | 'once';
    expression?: string;
    interval?: number;
    at?: Date;
    timezone?: string;
  };
  enabled: boolean;
  lastRun?: Date;
  nextRun: Date;
  executions: number;
  status: 'active' | 'paused' | 'disabled';
}

export interface WorkflowAnalytics {
  workflowId: string;
  period: { start: Date; end: Date };
  metrics: {
    executions: {
      total: number;
      successful: number;
      failed: number;
      cancelled: number;
      averageDuration: number;
      minDuration: number;
      maxDuration: number;
    };
    performance: {
      p95Duration: number;
      p99Duration: number;
      throughput: number; // executions per hour
      errorRate: number;
    };
    triggers: Record<string, number>;
    actions: Record<string, {
      executions: number;
      successRate: number;
      averageDuration: number;
    }>;
    bottlenecks: Array<{
      action: string;
      averageDuration: number;
      failureRate: number;
    }>;
  };
  trends: {
    daily: Array<{ date: string; executions: number; errors: number }>;
    hourly: Array<{ hour: number; executions: number; errors: number }>;
  };
  recommendations: Array<{
    type: 'optimization' | 'reliability' | 'performance';
    priority: 'low' | 'medium' | 'high';
    title: string;
  description: string;
    action: string;
  }>;
}

export class WorkflowAutomationService extends EventEmitter {
  private workflows: Map<string, WorkflowDefinition> = new Map();
  private executions: Map<string, WorkflowExecution> = new Map();
  private schedulers: Map<string, WorkflowScheduler> = new Map();
  private templates: Map<string, WorkflowTemplate> = new Map();
  private activeExecutions: Set<string> = new Set();

  constructor() {
    super();
    this.initializeBuiltInWorkflows();
    this.startScheduler();
  }

  // Workflow Management
  async createWorkflow(definition: Omit<WorkflowDefinition, 'id' | 'metadata'>): Promise<WorkflowDefinition> {
    const workflow: WorkflowDefinition = {
      ...definition,
      id: `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      metadata: {
        createdBy: 'system',
      createdAt: new Date(),
      updatedAt: new Date(),
        tags: [],
        usage: {
          executions: 0,
          successes: 0,
          failures: 0,
          averageExecutionTime: 0
        }
      }
    };

    // Validate workflow
    await this.validateWorkflow(workflow);

    this.workflows.set(workflow.id, workflow);
    this.emit('workflowCreated', workflow);

    return workflow;
  }

  async updateWorkflow(workflowId: string, updates: Partial<WorkflowDefinition>): Promise<WorkflowDefinition> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    const updatedWorkflow = {
      ...workflow,
      ...updates,
      metadata: {
        ...workflow.metadata,
      updatedAt: new Date()
      }
    };

    // Validate updated workflow
    await this.validateWorkflow(updatedWorkflow);

    this.workflows.set(workflowId, updatedWorkflow);
    this.emit('workflowUpdated', updatedWorkflow);

    return updatedWorkflow;
  }

  async deleteWorkflow(workflowId: string): Promise<void> {
    if (!this.workflows.has(workflowId)) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    // Stop any active executions
    for (const [executionId, execution] of this.executions.entries()) {
      if (execution.workflowId === workflowId && this.activeExecutions.has(executionId)) {
        await this.cancelExecution(executionId);
      }
    }

    // Remove schedulers
    for (const [schedulerId, scheduler] of this.schedulers.entries()) {
      if (scheduler.workflowId === workflowId) {
        this.schedulers.delete(schedulerId);
      }
    }

    this.workflows.delete(workflowId);
    this.emit('workflowDeleted', workflowId);
  }

  // Workflow Execution
  async executeWorkflow(workflowId: string, input: Record<string, any> = {}, trigger?: any): Promise<WorkflowExecution> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    if (!workflow.settings.enabled) {
      throw new Error(`Workflow ${workflowId} is disabled`);
    }

    const executionId = `execution_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const execution: WorkflowExecution = {
      id: executionId,
        workflowId,
      instanceId: `${workflowId}_${Date.now()}`,
      status: 'pending',
      trigger: {
        type: trigger?.type || 'manual',
        data: trigger?.data || {},
        timestamp: new Date()
      },
      context: {
        variables: new Map(Object.entries(workflow.variables || {})),
        input,
        output: {}
      },
      execution: {
        startedAt: new Date(),
        progress: {
          completed: 0,
          total: workflow.actions.length,
          percentage: 0
        }
      },
      results: {
        actions: workflow.actions.map(action => ({
          actionId: action.id,
          status: 'pending' as const
        }))
      }
    };

    this.executions.set(executionId, execution);
    this.activeExecutions.add(executionId);

      // Execute workflow asynchronously
    this.executeWorkflowAsync(execution);

    this.emit('workflowExecutionStarted', execution);
    return execution;
  }

  async cancelExecution(executionId: string): Promise<void> {
    const execution = this.executions.get(executionId);
    if (!execution) {
      return;
    }

    if (this.activeExecutions.has(executionId)) {
      execution.status = 'cancelled';
      execution.execution.completedAt = new Date();
      execution.execution.duration = execution.execution.completedAt.getTime() - execution.execution.startedAt.getTime();

      this.activeExecutions.delete(executionId);
      this.emit('workflowExecutionCancelled', execution);
    }
  }

  getExecutionStatus(executionId: string): WorkflowExecution | null {
    return this.executions.get(executionId) || null;
  }

  getActiveExecutions(): WorkflowExecution[] {
    return Array.from(this.activeExecutions).map(id => this.executions.get(id)!);
  }

  // Workflow Templates
  async createTemplate(template: Omit<WorkflowTemplate, 'id' | 'usage' | 'metadata'>): Promise<WorkflowTemplate> {
    const workflowTemplate: WorkflowTemplate = {
      ...template,
      id: `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      usage: {
        popularity: 0,
        rating: 0,
        installs: 0
      },
      metadata: {
        author: 'system',
        version: '1.0.0',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    };

    this.templates.set(workflowTemplate.id, workflowTemplate);
    return workflowTemplate;
  }

  async instantiateFromTemplate(templateId: string, parameters: Record<string, any>): Promise<WorkflowDefinition> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    // Validate parameters
    this.validateTemplateParameters(template, parameters);

    // Create workflow from template
    const definition = this.interpolateTemplate(template.definition, parameters);

    const workflow = await this.createWorkflow(definition);

    // Update template usage
    template.usage.installs++;
    template.metadata.updatedAt = new Date();

    return workflow;
  }

  getTemplates(category?: string): WorkflowTemplate[] {
    const templates = Array.from(this.templates.values());

    if (category) {
      return templates.filter(t => t.category === category);
    }

    return templates;
  }

  // Scheduling
  async scheduleWorkflow(workflowId: string, schedule: WorkflowScheduler['schedule']): Promise<WorkflowScheduler> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    const scheduler: WorkflowScheduler = {
      id: `scheduler_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      workflowId,
      schedule,
      enabled: true,
      nextRun: this.calculateNextRun(schedule),
      executions: 0,
      status: 'active'
    };

    this.schedulers.set(scheduler.id, scheduler);
    this.emit('workflowScheduled', scheduler);

    return scheduler;
  }

  // Event Handling
  async handleEvent(eventType: string, eventData: any): Promise<void> {
    // Find workflows triggered by this event
    for (const workflow of this.workflows.values()) {
      if (!workflow.settings.enabled) continue;

      for (const trigger of workflow.triggers) {
        if (trigger.type === 'event' && trigger.config.eventType === eventType) {
          // Check filters
          if (this.matchesTriggerFilters(trigger, eventData)) {
            await this.executeWorkflow(workflow.id, { eventData }, { type: 'event', data: eventData });
          }
        }
      }
    }
  }

  // Analytics and Monitoring
  async getWorkflowAnalytics(workflowId: string, period: { start: Date; end: Date }): Promise<WorkflowAnalytics> {
    const executions = Array.from(this.executions.values())
      .filter(e => e.workflowId === workflowId &&
                   e.execution.startedAt >= period.start &&
                   e.execution.startedAt <= period.end);

    const analytics: WorkflowAnalytics = {
      workflowId,
      period,
      metrics: {
        executions: {
          total: executions.length,
          successful: executions.filter(e => e.status === 'completed').length,
          failed: executions.filter(e => e.status === 'failed').length,
          cancelled: executions.filter(e => e.status === 'cancelled').length,
          averageDuration: executions
            .filter(e => e.execution.duration)
            .reduce((sum, e) => sum + e.execution.duration!, 0) / executions.length || 0,
          minDuration: Math.min(...executions.map(e => e.execution.duration || 0)),
          maxDuration: Math.max(...executions.map(e => e.execution.duration || 0))
        },
        performance: {
          p95Duration: this.calculatePercentile(executions.map(e => e.execution.duration || 0), 95),
          p99Duration: this.calculatePercentile(executions.map(e => e.execution.duration || 0), 99),
          throughput: executions.length / ((period.end.getTime() - period.start.getTime()) / (1000 * 60 * 60)),
          errorRate: (executions.filter(e => e.status === 'failed').length / executions.length) * 100
        },
        triggers: {},
        actions: {},
        bottlenecks: []
      },
      trends: {
        daily: [],
        hourly: []
      },
      recommendations: []
    };

    // Calculate trigger distribution
    executions.forEach(execution => {
      const triggerType = execution.trigger.type;
      analytics.metrics.triggers[triggerType] = (analytics.metrics.triggers[triggerType] || 0) + 1;
    });

    // Calculate action performance
    const workflow = this.workflows.get(workflowId);
    if (workflow) {
      workflow.actions.forEach(action => {
        const actionResults = executions.flatMap(e =>
          e.results.actions.filter(a => a.actionId === action.id)
        );

        analytics.metrics.actions[action.id] = {
          executions: actionResults.length,
          successRate: (actionResults.filter(a => a.status === 'completed').length / actionResults.length) * 100,
          averageDuration: actionResults
            .filter(a => a.duration)
            .reduce((sum, a) => sum + a.duration!, 0) / actionResults.length || 0
        };
      });

      // Identify bottlenecks
      analytics.metrics.bottlenecks = Object.entries(analytics.metrics.actions)
        .filter(([, metrics]) => metrics.averageDuration > 1000 || metrics.successRate < 90)
        .map(([actionId, metrics]) => ({
          action: actionId,
          averageDuration: metrics.averageDuration,
          failureRate: 100 - metrics.successRate
        }))
        .sort((a, b) => b.averageDuration - a.averageDuration);
    }

    // Generate recommendations
    analytics.recommendations = this.generateWorkflowRecommendations(analytics);

    return analytics;
  }

  // Private helper methods
  private async validateWorkflow(workflow: WorkflowDefinition): Promise<void> {
    // Validate triggers
    for (const trigger of workflow.triggers) {
      if (!this.isValidTrigger(trigger)) {
        throw new Error(`Invalid trigger: ${trigger.type}`);
      }
    }

    // Validate conditions
    for (const condition of workflow.conditions) {
      if (!this.isValidCondition(condition)) {
        throw new Error(`Invalid condition: ${condition.type}`);
      }
    }

    // Validate actions
    for (const action of workflow.actions) {
      if (!this.isValidAction(action)) {
        throw new Error(`Invalid action: ${action.type}`);
      }
    }

    // Check for circular dependencies in actions
    this.detectCircularDependencies(workflow.actions);
  }

  private async executeWorkflowAsync(execution: WorkflowExecution): Promise<void> {
    const workflow = this.workflows.get(execution.workflowId)!;

    try {
      execution.status = 'running';

      // Evaluate conditions
      const conditionsMet = await this.evaluateConditions(workflow.conditions, execution.context);
      if (!conditionsMet) {
        execution.status = 'completed';
        execution.execution.completedAt = new Date();
        execution.execution.duration = execution.execution.completedAt.getTime() - execution.execution.startedAt.getTime();
        this.activeExecutions.delete(execution.id);
        this.emit('workflowExecutionCompleted', execution);
        return;
      }

      // Execute actions
      await this.executeActions(workflow.actions, execution);

      execution.status = 'completed';
      execution.execution.completedAt = new Date();
      execution.execution.duration = execution.execution.completedAt.getTime() - execution.execution.startedAt.getTime();

      // Update workflow usage statistics
      workflow.metadata.usage.executions++;
      workflow.metadata.usage.successes++;
      workflow.metadata.usage.averageExecutionTime =
        ((workflow.metadata.usage.averageExecutionTime * (workflow.metadata.usage.executions - 1)) + execution.execution.duration) /
        workflow.metadata.usage.executions;

    } catch (error) {
      execution.status = 'failed';
      execution.error = {
        message: error instanceof Error ? error.message : 'Unknown error',
        stackTrace: error instanceof Error ? error.stack : undefined
      };
      execution.execution.completedAt = new Date();
      execution.execution.duration = execution.execution.completedAt.getTime() - execution.execution.startedAt.getTime();

      // Update workflow usage statistics
      workflow.metadata.usage.executions++;
      workflow.metadata.usage.failures++;

      this.emit('workflowExecutionFailed', execution);
    } finally {
      this.activeExecutions.delete(execution.id);
    }
  }

  private async evaluateConditions(conditions: WorkflowCondition[], context: WorkflowExecution['context']): Promise<boolean> {
    // Simple condition evaluation - would be more complex in real implementation
    return conditions.length === 0 || conditions.every(condition => {
      // Mock condition evaluation
    return true;
    });
  }

  private async executeActions(actions: WorkflowAction[], execution: WorkflowExecution): Promise<void> {
    // Sort actions by dependencies
    const sortedActions = this.topologicalSort(actions);

    for (const action of sortedActions) {
      const actionResult = execution.results.actions.find(a => a.actionId === action.id)!;
      actionResult.status = 'running';
      actionResult.startedAt = new Date();

      execution.execution.currentAction = action.id;

      try {
        const result = await this.executeAction(action, execution.context);
        actionResult.status = 'completed';
        actionResult.result = result;
      } catch (error) {
        actionResult.status = 'failed';
        actionResult.error = error instanceof Error ? error.message : 'Unknown error';

        if (action.onError === 'stop') {
          throw error;
        } else if (action.onError === 'retry' && action.retry) {
          // Retry logic would go here
        }
        // Continue for 'continue' or after retry failure
      }

      actionResult.completedAt = new Date();
      actionResult.duration = actionResult.completedAt.getTime() - (actionResult.startedAt?.getTime() || 0);

      execution.execution.progress.completed++;
      execution.execution.progress.percentage = (execution.execution.progress.completed / execution.execution.progress.total) * 100;
    }
  }

  private async executeAction(action: WorkflowAction, context: WorkflowExecution['context']): Promise<any> {
    switch (action.type) {
      case 'create_task':
        return this.executeCreateTaskAction(action.config, context);
      case 'send_notification':
        return this.executeSendNotificationAction(action.config, context);
      case 'delay':
        return this.executeDelayAction(action.config, context);
      case 'update_variable':
        return this.executeUpdateVariableAction(action.config, context);
      // Add more action types as needed
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  private async executeCreateTaskAction(config: any, context: WorkflowExecution['context']): Promise<Task> {
    // Mock task creation
    return {
      id: `task_${Date.now()}`,
      title: config.title || 'Auto-created task',
      description: config.description || '',
      priority: config.priority || 'medium',
      status: 'todo',
      createdAt: new Date(),
      updatedAt: new Date(),
      tags: config.tags || [],
      projectId: config.projectId,
      assigneeId: config.assigneeId,
      estimatedDuration: config.estimatedDuration || 60
    };
  }

  private async executeSendNotificationAction(config: any, context: WorkflowExecution['context']): Promise<void> {
    // Mock notification sending
    console.log(`Sending notification: ${config.message}`);
  }

  private async executeDelayAction(config: any, context: WorkflowExecution['context']): Promise<void> {
    const delay = config.duration || 1000;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  private async executeUpdateVariableAction(config: any, context: WorkflowExecution['context']): Promise<void> {
    context.variables.set(config.variable, config.value);
  }

  private topologicalSort(actions: WorkflowAction[]): WorkflowAction[] {
    // Simple topological sort - would be more robust in real implementation
    return actions;
  }

  private calculateNextRun(schedule: WorkflowScheduler['schedule']): Date {
    const now = new Date();

    switch (schedule.type) {
      case 'cron':
        // Simple cron parsing - would use a proper cron library
        return addMinutes(now, 60); // Default to hourly
      case 'interval':
        return addMinutes(now, (schedule.interval || 60) / 60);
      case 'once':
        return schedule.at || addMinutes(now, 1);
      default:
        return addMinutes(now, 60);
    }
  }

  private startScheduler(): void {
    // Check for scheduled workflows every minute
    setInterval(async () => {
      const now = new Date();

      for (const scheduler of this.schedulers.values()) {
        if (!scheduler.enabled || scheduler.status !== 'active') continue;

        if (scheduler.nextRun <= now) {
          try {
            await this.executeWorkflow(scheduler.workflowId, {}, { type: 'schedule', data: scheduler });
            scheduler.lastRun = now;
            scheduler.nextRun = this.calculateNextRun(scheduler.schedule);
            scheduler.executions++;
          } catch (error) {
            console.error(`Failed to execute scheduled workflow ${scheduler.workflowId}:`, error);
          }
        }
      }
    }, 60000); // Check every minute
  }

  private initializeBuiltInWorkflows(): void {
    // Initialize built-in workflow templates
    const templates: Omit<WorkflowTemplate, 'id' | 'usage' | 'metadata'>[] = [
      {
        name: 'Daily Task Review',
        description: 'Automatically review and organize tasks at the end of each day',
        category: 'task_management',
        tags: ['daily', 'review', 'organization'],
        definition: {
          version: '1.0.0',
          category: 'task_management',
          triggers: [{
            id: 'daily_trigger',
            type: 'schedule',
            config: {
              schedule: {
                type: 'cron',
                expression: '0 18 * * *' // 6 PM daily
              }
            }
          }],
          conditions: [],
          actions: [
            {
              id: 'review_overdue',
              type: 'run_script',
              config: {
                script: 'find_overdue_tasks',
                parameters: { userId: '{{userId}}' }
              }
            },
            {
              id: 'send_reminder',
              type: 'send_notification',
              config: {
                title: 'Daily Task Review',
                message: 'You have {{overdueCount}} overdue tasks to review',
                priority: 'medium'
              },
              dependsOn: ['review_overdue']
            }
          ],
          variables: {},
          settings: {
            enabled: true,
            priority: 'medium',
            timeout: 300,
            retryPolicy: { maxAttempts: 3, backoffMultiplier: 2, maxDelay: 300 },
            errorHandling: 'continue',
            logging: true
          }
        },
        parameters: [
          {
            name: 'userId',
            type: 'string',
            description: 'User ID to review tasks for',
            required: true
          }
        ]
      }
      // Add more built-in templates
    ];

    templates.forEach(template => {
      this.createTemplate(template);
    });
  }

  private isValidTrigger(trigger: WorkflowTrigger): boolean {
    const validTypes = ['event', 'schedule', 'condition', 'manual', 'webhook', 'api'];
    return validTypes.includes(trigger.type);
  }

  private isValidCondition(condition: WorkflowCondition): boolean {
    const validTypes = ['task_status', 'habit_streak', 'goal_progress', 'time_condition', 'user_condition', 'data_condition', 'custom'];
    return validTypes.includes(condition.type);
  }

  private isValidAction(action: WorkflowAction): boolean {
    const validTypes = ['create_task', 'update_task', 'delete_task', 'create_habit', 'update_habit', 'create_goal', 'update_goal', 'send_notification', 'send_email', 'api_call', 'run_script', 'update_variable', 'conditional_action', 'delay', 'parallel_actions'];
    return validTypes.includes(action.type);
  }

  private detectCircularDependencies(actions: WorkflowAction[]): void {
    // Simple circular dependency detection
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (actionId: string): boolean => {
      if (recursionStack.has(actionId)) return true;
      if (visited.has(actionId)) return false;

      visited.add(actionId);
      recursionStack.add(actionId);

      const action = actions.find(a => a.id === actionId);
      if (action?.dependsOn) {
        for (const dep of action.dependsOn) {
          if (hasCycle(dep)) return true;
        }
      }

      recursionStack.delete(actionId);
        return false;
    };

    for (const action of actions) {
      if (hasCycle(action.id)) {
        throw new Error(`Circular dependency detected involving action ${action.id}`);
      }
    }
  }

  private matchesTriggerFilters(trigger: WorkflowTrigger, eventData: any): boolean {
    if (!trigger.filters) return true;

    // Simple filter matching
    for (const [key, value] of Object.entries(trigger.filters)) {
      if (eventData[key] !== value) {
        return false;
      }
    }

    return true;
  }

  private validateTemplateParameters(template: WorkflowTemplate, parameters: Record<string, any>): void {
    for (const param of template.parameters) {
      if (param.required && !(param.name in parameters)) {
        throw new Error(`Required parameter missing: ${param.name}`);
      }

      // Type validation would go here
    }
  }

  private interpolateTemplate(definition: WorkflowTemplate['definition'], parameters: Record<string, any>): WorkflowTemplate['definition'] {
    // Simple template interpolation
    const interpolated = JSON.stringify(definition);
    const result = interpolated.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return parameters[key] !== undefined ? parameters[key] : match;
    });

    return JSON.parse(result);
  }

  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;

    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  private generateWorkflowRecommendations(analytics: WorkflowAnalytics): WorkflowAnalytics['recommendations'] {
    const recommendations = [];

    // Performance recommendations
    if (analytics.metrics.performance.errorRate > 10) {
      recommendations.push({
        type: 'reliability',
        priority: 'high',
        title: 'High Error Rate Detected',
        description: `Workflow has ${analytics.metrics.performance.errorRate.toFixed(1)}% error rate`,
        action: 'Review error handling and add retry logic'
      });
    }

    if (analytics.metrics.performance.p95Duration > 5000) {
      recommendations.push({
        type: 'performance',
        priority: 'medium',
        title: 'Slow Execution Times',
        description: '95th percentile execution time exceeds 5 seconds',
        action: 'Optimize slow actions and consider parallel execution'
      });
    }

    // Bottleneck recommendations
    analytics.metrics.bottlenecks.slice(0, 3).forEach(bottleneck => {
      recommendations.push({
        type: 'optimization',
            priority: 'medium',
        title: `Optimize Action: ${bottleneck.action}`,
        description: `Action takes ${bottleneck.averageDuration}ms on average`,
        action: 'Review and optimize the slow action'
      });
    });

    return recommendations;
  }

  // Public API methods
  getWorkflows(): WorkflowDefinition[] {
    return Array.from(this.workflows.values());
  }

  getWorkflow(workflowId: string): WorkflowDefinition | null {
    return this.workflows.get(workflowId) || null;
  }

  getExecutions(workflowId?: string): WorkflowExecution[] {
    const executions = Array.from(this.executions.values());

    if (workflowId) {
      return executions.filter(e => e.workflowId === workflowId);
    }

    return executions;
  }

  getSchedulers(): WorkflowScheduler[] {
    return Array.from(this.schedulers.values());
  }

  async triggerWorkflow(workflowId: string, input?: Record<string, any>): Promise<WorkflowExecution> {
    return this.executeWorkflow(workflowId, input, { type: 'manual' });
  }

  async stopScheduler(schedulerId: string): Promise<void> {
    const scheduler = this.schedulers.get(schedulerId);
    if (scheduler) {
      scheduler.enabled = false;
      scheduler.status = 'disabled';
    }
  }

  getWorkflowTemplates(): WorkflowTemplate[] {
    return Array.from(this.templates.values());
  }

  async importWorkflow(definition: WorkflowDefinition): Promise<WorkflowDefinition> {
    return this.createWorkflow(definition);
  }

  async exportWorkflow(workflowId: string): Promise<WorkflowDefinition | null> {
    return this.getWorkflow(workflowId);
  }
}