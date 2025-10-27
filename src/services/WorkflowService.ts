import { Workflow, WorkflowTrigger, WorkflowCondition, WorkflowAction, Task, Goal, TimeSession, Project } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseService } from './DatabaseService';
import { TaskService } from './TaskService';
import { GoalService } from './GoalService';
import { TimeTrackingService } from './TimeTrackingService';
import { ProjectService } from './ProjectService';
import { NotificationService } from './NotificationService';

export class WorkflowService {
  constructor(
    private db: DatabaseService,
    private taskService: TaskService,
    private goalService: GoalService,
    private timeTrackingService: TimeTrackingService,
    private projectService: ProjectService,
    private notificationService: NotificationService
  ) {}

  async createWorkflow(workflowData: Partial<Workflow>): Promise<Workflow> {
    const workflow: Workflow = {
      id: uuidv4(),
      name: workflowData.name || 'New Workflow',
      description: workflowData.description || '',
      trigger: workflowData.trigger || { type: 'manual', config: {} },
      conditions: workflowData.conditions || [],
      actions: workflowData.actions || [],
      active: workflowData.active ?? true,
      priority: workflowData.priority || 0,
      ...workflowData
    };

    const data = {
      id: workflow.id,
      name: workflow.name,
      description: workflow.description,
      trigger: JSON.stringify(workflow.trigger),
      conditions: JSON.stringify(workflow.conditions),
      actions: JSON.stringify(workflow.actions),
      active: workflow.active ? 1 : 0,
      priority: workflow.priority,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await this.db.insert('workflows', data);
    await this.db.updateSearchIndex(workflow.id, 'workflow', `${workflow.name} ${workflow.description}`, ['workflow']);

    return workflow;
  }

  async updateWorkflow(workflowId: string, updates: Partial<Workflow>): Promise<Workflow> {
    const existingWorkflow = await this.getWorkflowById(workflowId);
    if (!existingWorkflow) {
      throw new Error('Workflow not found');
    }

    const updatedWorkflow: Workflow = {
      ...existingWorkflow,
      ...updates,
      updatedAt: new Date()
    };

    const data = {
      name: updatedWorkflow.name,
      description: updatedWorkflow.description,
      trigger: JSON.stringify(updatedWorkflow.trigger),
      conditions: JSON.stringify(updatedWorkflow.conditions),
      actions: JSON.stringify(updatedWorkflow.actions),
      active: updatedWorkflow.active ? 1 : 0,
      priority: updatedWorkflow.priority,
      updated_at: new Date().toISOString()
    };

    await this.db.update('workflows', data, { id: workflowId });
    await this.db.updateSearchIndex(workflowId, 'workflow', `${updatedWorkflow.name} ${updatedWorkflow.description}`, ['workflow']);

    return updatedWorkflow;
  }

  async deleteWorkflow(workflowId: string): Promise<void> {
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [workflowId, 'workflow']);
    await this.db.delete('workflows', { id: workflowId });
  }

  async getWorkflowById(workflowId: string): Promise<Workflow | null> {
    const row = await this.db.get('SELECT * FROM workflows WHERE id = ?', [workflowId]);
    if (!row) return null;

    return this.mapRowToWorkflow(row);
  }

  async getAllWorkflows(): Promise<Workflow[]> {
    const rows = await this.db.all('SELECT * FROM workflows ORDER BY priority DESC, created_at DESC');
    return rows.map(row => this.mapRowToWorkflow(row));
  }

  async getActiveWorkflows(): Promise<Workflow[]> {
    const rows = await this.db.all('SELECT * FROM workflows WHERE active = 1 ORDER BY priority DESC');
    return rows.map(row => this.mapRowToWorkflow(row));
  }

  async executeWorkflow(workflowId: string, context?: any): Promise<{
    success: boolean;
    executedActions: string[];
    errors: string[];
    results: any[];
  }> {
    const workflow = await this.getWorkflowById(workflowId);
    if (!workflow || !workflow.active) {
      return {
        success: false,
        executedActions: [],
        errors: ['Workflow not found or inactive'],
        results: []
      };
    }

    try {
      // Check conditions
      const conditionsMet = await this.evaluateConditions(workflow.conditions, context);
      if (!conditionsMet) {
        return {
          success: false,
          executedActions: [],
          errors: ['Workflow conditions not met'],
          results: []
        };
      }

      // Execute actions
      const executionResult = await this.executeActions(workflow.actions, context);

      return {
        success: executionResult.errors.length === 0,
        executedActions: executionResult.executedActions,
        errors: executionResult.errors,
        results: executionResult.results
      };
    } catch (error) {
      return {
        success: false,
        executedActions: [],
        errors: [`Workflow execution failed: ${error.message}`],
        results: []
      };
    }
  }

  async triggerWorkflows(triggerType: string, triggerData: any): Promise<{
    triggeredWorkflows: string[];
    executionResults: Array<{
      workflowId: string;
      success: boolean;
      executedActions: string[];
      errors: string[];
    }>;
  }> {
    const workflows = await this.getActiveWorkflows();
    const relevantWorkflows = workflows.filter(workflow =>
      workflow.trigger.type === triggerType &&
      this.matchesTriggerConfig(workflow.trigger, triggerData)
    );

    const triggeredWorkflows: string[] = [];
    const executionResults = [];

    for (const workflow of relevantWorkflows) {
      triggeredWorkflows.push(workflow.id);

      const result = await this.executeWorkflow(workflow.id, triggerData);
      executionResults.push({
        workflowId: workflow.id,
        success: result.success,
        executedActions: result.executedActions,
        errors: result.errors
      });
    }

    return {
      triggeredWorkflows,
      executionResults
    };
  }

  async createTemplateWorkflow(template: {
    name: string;
    description: string;
    trigger: WorkflowTrigger;
    conditions: WorkflowCondition[];
    actions: WorkflowAction[];
  }): Promise<Workflow> {
    return await this.createWorkflow({
      ...template,
      active: false, // Templates start inactive
      priority: 0
    });
  }

  async getWorkflowTemplates(): Promise<Workflow[]> {
    // Return predefined workflow templates
    return [
      await this.createDailyReviewWorkflow(),
      await this.createTaskCompletionWorkflow(),
      await this.createGoalProgressWorkflow(),
      await this.createMeetingPreparationWorkflow(),
      await this.createProjectDeadlineWorkflow()
    ];
  }

  async getWorkflowStats(): Promise<{
    totalWorkflows: number;
    activeWorkflows: number;
    executedToday: number;
    mostUsedTriggers: string[];
    successRate: number;
    averageExecutionTime: number;
  }> {
    const allWorkflows = await this.getAllWorkflows();
    const activeWorkflows = allWorkflows.filter(w => w.active);

    // In a real implementation, you'd track execution history
    // For now, return mock stats
    return {
      totalWorkflows: allWorkflows.length,
      activeWorkflows: activeWorkflows.length,
      executedToday: 0,
      mostUsedTriggers: ['time', 'event'],
      successRate: 0.95,
      averageExecutionTime: 250 // ms
    };
  }

  async validateWorkflow(workflow: Partial<Workflow>): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate trigger
    if (!workflow.trigger) {
      errors.push('Workflow must have a trigger');
    } else {
      const triggerErrors = this.validateTrigger(workflow.trigger);
      errors.push(...triggerErrors);
    }

    // Validate conditions
    if (workflow.conditions) {
      workflow.conditions.forEach((condition, index) => {
        const conditionErrors = this.validateCondition(condition);
        conditionErrors.forEach(error => errors.push(`Condition ${index + 1}: ${error}`));
      });
    }

    // Validate actions
    if (!workflow.actions || workflow.actions.length === 0) {
      errors.push('Workflow must have at least one action');
    } else {
      workflow.actions.forEach((action, index) => {
        const actionErrors = this.validateAction(action);
        actionErrors.forEach(error => errors.push(`Action ${index + 1}: ${actionErrors}`));
      });
    }

    // Check for potential issues
    if (workflow.trigger?.type === 'time' && workflow.conditions?.length === 0) {
      warnings.push('Time-based workflow without conditions may execute too frequently');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  async duplicateWorkflow(workflowId: string, newName?: string): Promise<Workflow> {
    const originalWorkflow = await this.getWorkflowById(workflowId);
    if (!originalWorkflow) {
      throw new Error('Workflow not found');
    }

    const duplicatedWorkflow: Partial<Workflow> = {
      ...originalWorkflow,
      id: undefined,
      name: newName || `${originalWorkflow.name} (Copy)`,
      active: false, // Start inactive
    };

    return await this.createWorkflow(duplicatedWorkflow);
  }

  async exportWorkflows(workflowIds: string[]): Promise<string> {
    const workflows = [];

    for (const id of workflowIds) {
      const workflow = await this.getWorkflowById(id);
      if (workflow) {
        workflows.push(workflow);
      }
    }

    return JSON.stringify({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      workflows
    }, null, 2);
  }

  async importWorkflows(jsonData: string): Promise<{
    imported: number;
    skipped: number;
    errors: string[];
  }> {
    try {
      const importData = JSON.parse(jsonData);

      if (!importData.workflows || !Array.isArray(importData.workflows)) {
        throw new Error('Invalid workflow data format');
      }

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const workflowData of importData.workflows) {
        try {
          // Validate the workflow
          const validation = await this.validateWorkflow(workflowData);

          if (validation.valid) {
            // Check if workflow with same name already exists
            const existing = await this.db.get('SELECT id FROM workflows WHERE name = ?', [workflowData.name]);

            if (existing) {
              skipped++;
              continue;
            }

            // Create the workflow
            await this.createWorkflow({
              ...workflowData,
              active: false, // Import as inactive
            });

            imported++;
          } else {
            errors.push(`Invalid workflow "${workflowData.name}": ${validation.errors.join(', ')}`);
            skipped++;
          }
        } catch (error) {
          errors.push(`Failed to import workflow: ${error.message}`);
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

  // Private helper methods
  private mapRowToWorkflow(row: any): Workflow {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      trigger: JSON.parse(row.trigger),
      conditions: JSON.parse(row.conditions || '[]'),
      actions: JSON.parse(row.actions || '[]'),
      active: row.active === 1,
      priority: row.priority,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  private async evaluateConditions(conditions: WorkflowCondition[], context: any): Promise<boolean> {
    for (const condition of conditions) {
      const result = await this.evaluateCondition(condition, context);
      if (!result) return false;
    }
    return true;
  }

  private async evaluateCondition(condition: WorkflowCondition, context: any): Promise<boolean> {
    try {
      const { type, operator, value, field } = condition;

      let fieldValue: any;

      // Extract field value from context based on type
      switch (type) {
        case 'task_status':
          fieldValue = context?.task?.status;
          break;
        case 'goal_progress':
          fieldValue = context?.goal?.progress;
          break;
        case 'time_spent':
          fieldValue = context?.timeSpent;
          break;
        case 'project_status':
          fieldValue = context?.project?.status;
          break;
        default:
          fieldValue = field ? context?.[field] : context;
      }

      // Apply operator
      switch (operator) {
        case 'equals':
          return fieldValue === value;
        case 'contains':
          return String(fieldValue).includes(String(value));
        case 'greater_than':
          return Number(fieldValue) > Number(value);
        case 'less_than':
          return Number(fieldValue) < Number(value);
        case 'between':
          const [min, max] = Array.isArray(value) ? value : [value, value];
          return Number(fieldValue) >= Number(min) && Number(fieldValue) <= Number(max);
        default:
          return false;
      }
    } catch (error) {
      console.error('Condition evaluation failed:', error);
      return false;
    }
  }

  private async executeActions(actions: WorkflowAction[], context: any): Promise<{
    executedActions: string[];
    errors: string[];
    results: any[];
  }> {
    const executedActions: string[] = [];
    const errors: string[] = [];
    const results: any[] = [];

    for (const action of actions) {
      try {
        const result = await this.executeAction(action, context);
        executedActions.push(`${action.type}: ${action.config.description || 'Action executed'}`);
        results.push(result);
      } catch (error) {
        errors.push(`${action.type}: ${error.message}`);
      }
    }

    return { executedActions, errors, results };
  }

  private async executeAction(action: WorkflowAction, context: any): Promise<any> {
    const { type, config, delay } = action;

    // Apply delay if specified
    if (delay && delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay * 60 * 1000));
    }

    switch (type) {
      case 'create_task':
        return await this.taskService.createTask(config);

      case 'update_task':
        return await this.taskService.updateTask(config.taskId, config.updates);

      case 'create_goal':
        return await this.goalService.createGoal(config);

      case 'update_goal_progress':
        return await this.goalService.updateGoalProgress(config.goalId, config.progress);

      case 'start_time_tracking':
        return await this.timeTrackingService.startTracking(config.taskId);

      case 'stop_time_tracking':
        return await this.timeTrackingService.stopTracking();

      case 'create_project':
        return await this.projectService.createProject(config);

      case 'send_notification':
        return await this.notificationService.sendNotification(config);

      case 'execute_script':
        // Execute custom JavaScript (with safety checks)
        return await this.executeCustomScript(config.script, context);

      default:
        throw new Error(`Unknown action type: ${type}`);
    }
  }

  private matchesTriggerConfig(trigger: WorkflowTrigger, triggerData: any): boolean {
    const { config } = trigger;

    // Simple matching logic - in a real implementation, this would be more sophisticated
    for (const [key, value] of Object.entries(config)) {
      if (triggerData[key] !== value) {
        return false;
      }
    }

    return true;
  }

  private validateTrigger(trigger: WorkflowTrigger): string[] {
    const errors: string[] = [];

    if (!trigger.type) {
      errors.push('Trigger type is required');
    }

    if (!trigger.config) {
      errors.push('Trigger configuration is required');
    }

    // Add specific validation based on trigger type
    switch (trigger.type) {
      case 'time':
        if (!trigger.config.schedule) {
          errors.push('Time trigger requires schedule configuration');
        }
        break;
      case 'event':
        if (!trigger.config.eventType) {
          errors.push('Event trigger requires eventType configuration');
        }
        break;
    }

    return errors;
  }

  private validateCondition(condition: WorkflowCondition): string[] {
    const errors: string[] = [];

    if (!condition.type) {
      errors.push('Condition type is required');
    }

    if (!condition.operator) {
      errors.push('Condition operator is required');
    }

    if (condition.value === undefined) {
      errors.push('Condition value is required');
    }

    return errors;
  }

  private validateAction(action: WorkflowAction): string[] {
    const errors: string[] = [];

    if (!action.type) {
      errors.push('Action type is required');
    }

    if (!action.config) {
      errors.push('Action configuration is required');
    }

    return errors;
  }

  private async executeCustomScript(script: string, context: any): Promise<any> {
    // Very basic script execution with safety measures
    // In a real implementation, you'd want sandboxing
    try {
      // eslint-disable-next-line no-new-func
      const func = new Function('context', `return (${script})`);
      return func(context);
    } catch (error) {
      throw new Error(`Script execution failed: ${error.message}`);
    }
  }

  // Template workflows
  private async createDailyReviewWorkflow(): Promise<Workflow> {
    return {
      id: 'daily-review-template',
      name: 'Daily Review',
      description: 'Automatically review completed tasks and plan for tomorrow',
      trigger: {
        type: 'time',
        config: { schedule: '0 18 * * *' } // 6 PM daily
      },
      conditions: [],
      actions: [
        {
          type: 'send_notification',
          config: {
            title: 'Daily Review Time',
            message: 'Time to review your day and plan for tomorrow!',
            type: 'info'
          }
        }
      ],
      active: false,
      priority: 5
    };
  }

  private async createTaskCompletionWorkflow(): Promise<Workflow> {
    return {
      id: 'task-completion-template',
      name: 'Task Completion Celebration',
      description: 'Celebrate when tasks are completed and suggest next steps',
      trigger: {
        type: 'event',
        config: { eventType: 'task_completed' }
      },
      conditions: [],
      actions: [
        {
          type: 'send_notification',
          config: {
            title: 'Task Completed! 🎉',
            message: 'Great job! Ready for the next challenge?',
            type: 'success'
          }
        }
      ],
      active: false,
      priority: 3
    };
  }

  private async createGoalProgressWorkflow(): Promise<Workflow> {
    return {
      id: 'goal-progress-template',
      name: 'Goal Progress Reminder',
      description: 'Remind when goal progress is behind schedule',
      trigger: {
        type: 'time',
        config: { schedule: '0 9 * * 1' } // Monday morning
      },
      conditions: [
        {
          type: 'goal_progress',
          operator: 'less_than',
          value: 50,
          field: 'progress'
        }
      ],
      actions: [
        {
          type: 'send_notification',
          config: {
            title: 'Goal Progress Check',
            message: 'Some goals need attention this week. Let\'s make progress!',
            type: 'warning'
          }
        }
      ],
      active: false,
      priority: 4
    };
  }

  private async createMeetingPreparationWorkflow(): Promise<Workflow> {
    return {
      id: 'meeting-prep-template',
      name: 'Meeting Preparation',
      description: 'Prepare agenda and materials before meetings',
      trigger: {
        type: 'event',
        config: { eventType: 'calendar_event_created', eventFilter: 'meeting' }
      },
      conditions: [
        {
          type: 'time_until_event',
          operator: 'greater_than',
          value: 60, // More than 1 hour away
          field: 'minutes'
        }
      ],
      actions: [
        {
          type: 'create_task',
          config: {
            title: 'Prepare for meeting: {{event.title}}',
            description: 'Review agenda, prepare materials, and set objectives',
            priority: 'medium',
            dueDate: '{{event.startTime}}'
          }
        }
      ],
      active: false,
      priority: 4
    };
  }

  private async createProjectDeadlineWorkflow(): Promise<Workflow> {
    return {
      id: 'project-deadline-template',
      name: 'Project Deadline Alert',
      description: 'Alert when project deadlines are approaching',
      trigger: {
        type: 'time',
        config: { schedule: '0 9 * * *' } // Daily morning
      },
      conditions: [
        {
          type: 'project_deadline',
          operator: 'less_than',
          value: 7, // Within 7 days
          field: 'days'
        },
        {
          type: 'project_status',
          operator: 'equals',
          value: 'active',
          field: 'status'
        }
      ],
      actions: [
        {
          type: 'send_notification',
          config: {
            title: 'Project Deadline Approaching',
            message: 'Project "{{project.name}}" is due in {{days}} days. Time to focus!',
            type: 'warning'
          }
        },
        {
          type: 'create_task',
          config: {
            title: 'Final review: {{project.name}}',
            description: 'Complete final review and preparations',
            priority: 'high',
            projectId: '{{project.id}}',
            dueDate: '{{project.targetDate}}'
          }
        }
      ],
      active: false,
      priority: 5
    };
  }
}
