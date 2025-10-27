import { AIService } from '../../src/services/AIService';
import { AdvancedSecurityService } from '../../src/services/AdvancedSecurityService';
import { AdvancedIntegrationService } from '../../src/services/AdvancedIntegrationService';
import { TaskService } from '../../src/services/TaskService';
import { AnalyticsService } from '../../src/services/AnalyticsService';

describe('Service Integration Tests', () => {
  let aiService: AIService;
  let securityService: AdvancedSecurityService;
  let integrationService: AdvancedIntegrationService;
  let taskService: TaskService;
  let analyticsService: AnalyticsService;

  let testUserId: string;

  beforeAll(async () => {
    // Initialize all services
    aiService = new AIService();
    securityService = new AdvancedSecurityService();
    integrationService = new AdvancedIntegrationService();
    taskService = new TaskService();
    analyticsService = new AnalyticsService();

    // Create test user
    testUserId = await securityService.createUser('integrationtest', 'integration@example.com', 'Integration123!');
  });

  describe('AI and Task Management Integration', () => {
    it('should create tasks based on AI recommendations', async () => {
      const aiSuggestion = {
        title: 'Review quarterly reports',
        description: 'Analyze Q1 performance metrics and prepare summary',
        category: 'analysis',
        priority: 'high',
        estimatedDuration: 120
      };

      // AI service suggests a task
      const prioritizedTasks = aiService.prioritizeTasks([aiSuggestion]);

      // Task service creates the task
      const createdTask = await taskService.createTask({
        ...prioritizedTasks[0],
        userId: testUserId,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 1 week from now
      });

      expect(createdTask).toBeDefined();
      expect(createdTask.title).toBe(aiSuggestion.title);
      expect(createdTask.userId).toBe(testUserId);
    });

    it('should update task progress and notify AI service', async () => {
      // Create a task
      const task = await taskService.createTask({
        title: 'Integration test task',
        description: 'Testing service integration',
        userId: testUserId,
        priority: 'medium',
        status: 'in_progress'
      });

      // Update progress
      await taskService.updateTaskProgress(task.id, 75);

      // AI service should be able to analyze this data
      const productivityData = await analyticsService.getUserProductivityMetrics(testUserId);
      expect(productivityData).toHaveProperty('taskCompletionRate');
      expect(productivityData.taskCompletionRate).toBeGreaterThanOrEqual(0);
    });

    it('should generate productivity insights from task data', async () => {
      // Create multiple tasks with different statuses
      const tasks = [
        { title: 'Completed task 1', status: 'completed', completedAt: new Date() },
        { title: 'Completed task 2', status: 'completed', completedAt: new Date() },
        { title: 'In progress task', status: 'in_progress' },
        { title: 'Pending task', status: 'pending' }
      ];

      for (const taskData of tasks) {
        await taskService.createTask({
          ...taskData,
          userId: testUserId,
          description: 'Integration test'
        });
      }

      // AI service analyzes productivity
      const insights = aiService.generateProductivityInsights({
        userId: testUserId,
        timeRange: 'week'
      });

      expect(insights).toHaveProperty('completedTasks');
      expect(insights).toHaveProperty('averageCompletionTime');
      expect(insights).toHaveProperty('productivityTrends');
      expect(insights.completedTasks).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Security and Analytics Integration', () => {
    it('should track user activity securely', async () => {
      // User performs an action
      await taskService.createTask({
        title: 'Security audit task',
        description: 'Testing security integration',
        userId: testUserId
      });

      // Analytics should track this without compromising security
      const activityLog = await analyticsService.getUserActivityLog(testUserId, 'day');
      expect(activityLog).toBeDefined();
      expect(activityLog.length).toBeGreaterThan(0);

      // Security service should have audit logs
      const auditLogs = securityService.getAuditLogs({ userId: testUserId });
      expect(auditLogs.length).toBeGreaterThan(0);
    });

    it('should enforce security policies on analytics data', async () => {
      // Regular user should not access admin analytics
      const canAccessAdminAnalytics = await securityService.checkPermission(testUserId, 'analytics', 'read', {
        resourceOwner: 'admin'
      });
      expect(canAccessAdminAnalytics).toBe(false);

      // User should access their own analytics
      const canAccessOwnAnalytics = await securityService.checkPermission(testUserId, 'analytics', 'read', {
        resourceOwner: testUserId
      });
      expect(canAccessOwnAnalytics).toBe(true);
    });

    it('should encrypt sensitive analytics data', async () => {
      const sensitiveData = {
        userId: testUserId,
        personalMetrics: {
          workPatterns: 'detailed analysis',
          locationData: 'office coordinates',
          healthMetrics: 'stress levels'
        }
      };

      // Data should be encrypted when stored
      const encrypted = await securityService.encryptData(sensitiveData, 'confidential');
      expect(encrypted.encrypted).not.toBe(JSON.stringify(sensitiveData));

      // Should be decryptable
      const decrypted = await securityService.decryptData(encrypted.encrypted, encrypted.keyId);
      expect(decrypted).toEqual(sensitiveData);
    });
  });

  describe('Integration Service and External APIs', () => {
    it('should integrate with calendar APIs', async () => {
      // Set up a mock calendar integration
      const calendarEndpointId = await integrationService.createAPIEndpoint({
        id: 'test-calendar',
        name: 'Test Calendar API',
        url: 'https://api.calendar.example.com/events',
        method: 'GET',
        headers: {},
        authentication: { type: 'bearer', credentials: { token: 'test-token' } },
        rateLimit: { requests: 100, period: 60000, strategy: 'fixed_window' },
        timeout: 30000,
        retries: 3,
        cache: { enabled: true, ttl: 300000, maxSize: 100, strategy: 'lru' }
      });

      // Create integration job
      const jobId = await integrationService.createIntegrationJob({
        id: 'calendar-sync',
        name: 'Calendar Synchronization',
        source: { id: calendarEndpointId } as any,
        target: { id: 'local-calendar' } as any,
        transformation: {
          id: 'calendar-transform',
          name: 'Calendar Event Transform',
          inputSchema: { type: 'object' },
          outputSchema: { type: 'object' },
          mappings: [],
          validations: []
        },
        schedule: '0 */6 * * *' // Every 6 hours
      });

      expect(jobId).toBeDefined();

      // Test the integration (mock response)
      const testResult = await integrationService.testIntegrationJob(jobId);
      expect(testResult).toHaveProperty('overallSuccess');
    });

    it('should handle webhook integrations', async () => {
      // Create a webhook configuration
      const webhookId = await integrationService.createWebhook({
        id: 'task-updates',
        name: 'Task Update Webhook',
        url: 'https://webhook.example.com/task-updates',
        events: ['task_created', 'task_completed'],
        headers: { 'Content-Type': 'application/json' },
        authentication: { type: 'bearer', credentials: { token: 'webhook-token' } },
        retryPolicy: {
          maxRetries: 3,
          backoffMultiplier: 2,
          initialDelay: 1000,
          maxDelay: 30000
        },
        filters: [
          { field: 'userId', operator: 'eq', value: testUserId }
        ]
      });

      // Simulate webhook trigger
      await integrationService.triggerWebhook(webhookId, 'task_created', {
        taskId: 'test-task-123',
        userId: testUserId,
        title: 'Test task',
        timestamp: new Date().toISOString()
      });

      // Webhook should be triggered (in real scenario, would send HTTP request)
      expect(webhookId).toBeDefined();
    });

    it('should transform data between different formats', async () => {
      // Create a data transformation
      const transformId = await integrationService.createDataTransformation({
        id: 'task-to-calendar',
        name: 'Task to Calendar Event',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            dueDate: { type: 'string' },
            priority: { type: 'string' }
          }
        },
        outputSchema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            start: { type: 'object' },
            end: { type: 'object' }
          }
        },
        mappings: [
          { sourceField: 'title', targetField: 'summary', required: true },
          { sourceField: 'dueDate', targetField: 'start.dateTime', transformation: 'date', required: true },
          { sourceField: 'dueDate', targetField: 'end.dateTime', transformation: 'date', required: true }
        ],
        validations: [
          { field: 'title', rule: 'required', message: 'Title is required', severity: 'error' },
          { field: 'dueDate', rule: 'required', message: 'Due date is required', severity: 'error' }
        ]
      });

      // Test transformation
      const inputData = {
        title: 'Complete project review',
        dueDate: '2024-02-15T10:00:00Z',
        priority: 'high'
      };

      const transformedData = await integrationService.transformData(transformId, inputData);

      expect(transformedData).toHaveProperty('summary');
      expect(transformedData).toHaveProperty('start.dateTime');
      expect(transformedData).toHaveProperty('end.dateTime');
      expect(transformedData.summary).toBe('Complete project review');
    });
  });

  describe('End-to-End Workflow Integration', () => {
    it('should support complete task lifecycle with all services', async () => {
      // 1. AI suggests a task
      const taskSuggestion = {
        title: 'Write integration tests',
        description: 'Create comprehensive integration tests for all services',
        category: 'development',
        priority: 'high'
      };

      // 2. AI prioritizes the task
      const prioritizedTasks = aiService.prioritizeTasks([taskSuggestion]);
      expect(prioritizedTasks[0].priority).toBe('high');

      // 3. Task service creates the task
      const task = await taskService.createTask({
        ...prioritizedTasks[0],
        userId: testUserId,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
      });

      // 4. Analytics tracks the creation
      await analyticsService.trackEvent(testUserId, 'task_created', { taskId: task.id });

      // 5. Security audits the action
      const auditLogs = securityService.getAuditLogs({
        userId: testUserId,
        action: 'task_created'
      });
      expect(auditLogs.length).toBeGreaterThan(0);

      // 6. Update task progress
      await taskService.updateTaskProgress(task.id, 50);

      // 7. AI analyzes productivity
      const insights = aiService.generateProductivityInsights({
        userId: testUserId,
        timeRange: 'day'
      });

      expect(insights).toHaveProperty('tasksInProgress');
      expect(insights.tasksInProgress).toBeGreaterThanOrEqual(1);

      // 8. Complete the task
      await taskService.updateTaskStatus(task.id, 'completed');

      // 9. Analytics tracks completion
      await analyticsService.trackEvent(testUserId, 'task_completed', {
        taskId: task.id,
        completionTime: 120 // minutes
      });

      // 10. Verify final state
      const finalTask = await taskService.getTask(task.id);
      expect(finalTask.status).toBe('completed');

      const finalMetrics = await analyticsService.getUserProductivityMetrics(testUserId);
      expect(finalMetrics).toHaveProperty('completedTasks');
      expect(finalMetrics.completedTasks).toBeGreaterThanOrEqual(1);
    });

    it('should handle service failures gracefully', async () => {
      // Simulate AI service failure
      const originalPredict = aiService.prioritizeTasks;
      (aiService as any).prioritizeTasks = () => { throw new Error('AI service unavailable'); };

      // Task creation should still work with fallback prioritization
      const task = await taskService.createTask({
        title: 'Fallback test task',
        description: 'Testing fallback behavior',
        userId: testUserId,
        priority: 'medium'
      });

      expect(task).toBeDefined();
      expect(task.priority).toBe('medium');

      // Restore original function
      (aiService as any).prioritizeTasks = originalPredict;
    });

    it('should maintain data consistency across services', async () => {
      // Create a task
      const task = await taskService.createTask({
        title: 'Consistency test task',
        description: 'Testing data consistency',
        userId: testUserId,
        priority: 'low'
      });

      // Verify task exists in task service
      const taskFromService = await taskService.getTask(task.id);
      expect(taskFromService).toBeDefined();
      expect(taskFromService!.id).toBe(task.id);

      // Verify analytics has tracked it
      const activityLog = await analyticsService.getUserActivityLog(testUserId, 'hour');
      const taskCreationEvent = activityLog.find(event =>
        event.type === 'task_created' && event.data.taskId === task.id
      );
      expect(taskCreationEvent).toBeDefined();

      // Verify security audit log
      const securityLogs = securityService.getAuditLogs({
        userId: testUserId,
        resource: 'task'
      });
      expect(securityLogs.length).toBeGreaterThan(0);
    });
  });

  describe('Performance Integration Tests', () => {
    it('should handle concurrent operations efficiently', async () => {
      const startTime = Date.now();

      // Create multiple tasks concurrently
      const taskPromises = Array.from({ length: 10 }, (_, i) =>
        taskService.createTask({
          title: `Concurrent task ${i}`,
          description: `Testing concurrent operations ${i}`,
          userId: testUserId,
          priority: 'medium'
        })
      );

      const tasks = await Promise.all(taskPromises);
      const endTime = Date.now();

      expect(tasks).toHaveLength(10);
      tasks.forEach(task => {
        expect(task).toBeDefined();
        expect(task.userId).toBe(testUserId);
      });

      // Should complete within reasonable time
      expect(endTime - startTime).toBeLessThan(5000);
    });

    it('should maintain performance under load', async () => {
      const loadTestTasks = Array.from({ length: 50 }, (_, i) => ({
        title: `Load test task ${i}`,
        description: `Performance testing task ${i}`,
        userId: testUserId,
        priority: ['low', 'medium', 'high'][i % 3]
      }));

      const startTime = Date.now();

      // Batch create tasks
      for (const taskData of loadTestTasks) {
        await taskService.createTask(taskData);
      }

      // Batch retrieve tasks
      const allTasks = await taskService.getUserTasks(testUserId);
      const endTime = Date.now();

      expect(allTasks.length).toBeGreaterThanOrEqual(50);
      expect(endTime - startTime).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should optimize database queries', async () => {
      // Create tasks with different statuses
      const testTasks = [
        { status: 'pending', priority: 'high' },
        { status: 'in_progress', priority: 'medium' },
        { status: 'completed', priority: 'low' },
        { status: 'cancelled', priority: 'low' }
      ];

      for (const taskData of testTasks) {
        await taskService.createTask({
          title: `Query test task`,
          description: 'Testing query optimization',
          userId: testUserId,
          ...taskData
        });
      }

      const startTime = Date.now();

      // Test different query patterns
      const pendingTasks = await taskService.getUserTasks(testUserId, { status: 'pending' });
      const highPriorityTasks = await taskService.getUserTasks(testUserId, { priority: 'high' });
      const completedTasks = await taskService.getUserTasks(testUserId, { status: 'completed' });

      const endTime = Date.now();

      expect(pendingTasks.length).toBeGreaterThanOrEqual(1);
      expect(highPriorityTasks.length).toBeGreaterThanOrEqual(1);
      expect(completedTasks.length).toBeGreaterThanOrEqual(1);

      // Queries should be fast
      expect(endTime - startTime).toBeLessThan(2000);
    });
  });

  describe('Cross-Service Data Synchronization', () => {
    it('should synchronize data between services', async () => {
      // Create a task
      const task = await taskService.createTask({
        title: 'Sync test task',
        description: 'Testing data synchronization',
        userId: testUserId,
        priority: 'medium'
      });

      // Update task in task service
      await taskService.updateTaskProgress(task.id, 100);
      await taskService.updateTaskStatus(task.id, 'completed');

      // Analytics should reflect the changes
      const metrics = await analyticsService.getUserProductivityMetrics(testUserId);

      // Should show increased completion rate
      expect(metrics).toHaveProperty('completedTasks');
      expect(metrics.completedTasks).toBeGreaterThan(0);

      // Security should have audit trail
      const auditLogs = securityService.getAuditLogs({
        userId: testUserId,
        resource: 'task'
      });

      const updateLogs = auditLogs.filter(log => log.action.includes('update'));
      expect(updateLogs.length).toBeGreaterThan(0);
    });

    it('should handle service synchronization conflicts', async () => {
      // Simulate concurrent updates
      const task = await taskService.createTask({
        title: 'Conflict test task',
        description: 'Testing conflict resolution',
        userId: testUserId,
        priority: 'medium'
      });

      // Update from different "sources" (simulated)
      await Promise.all([
        taskService.updateTaskProgress(task.id, 50),
        taskService.updateTaskStatus(task.id, 'in_progress')
      ]);

      // Task should be in a consistent state
      const finalTask = await taskService.getTask(task.id);
      expect(finalTask).toBeDefined();
      expect(finalTask!.status).toBe('in_progress');
      expect(finalTask!.progress).toBe(50);
    });

    it('should maintain referential integrity', async () => {
      // Create a task
      const task = await taskService.createTask({
        title: 'Referential integrity test',
        description: 'Testing data relationships',
        userId: testUserId,
        priority: 'low'
      });

      // Analytics should reference the task correctly
      const activityLog = await analyticsService.getUserActivityLog(testUserId, 'day');
      const taskEvents = activityLog.filter(event => event.data?.taskId === task.id);

      expect(taskEvents.length).toBeGreaterThan(0);

      // All events should reference the same task ID
      taskEvents.forEach(event => {
        expect(event.data.taskId).toBe(task.id);
      });

      // Security logs should also reference correctly
      const securityLogs = securityService.getAuditLogs({
        userId: testUserId,
        resourceId: task.id
      });

      expect(securityLogs.length).toBeGreaterThan(0);
    });
  });
});
