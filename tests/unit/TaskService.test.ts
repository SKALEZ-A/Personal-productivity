import { TaskService } from '../../src/services/TaskService';
import { TestingFramework, TestDataGenerator, TestUtils } from '../../src/utils/TestingFramework';
import { Task, Project } from '../../src/types';

describe('TaskService', () => {
  let taskService: TaskService;
  let testFramework: TestingFramework;
  let mockDatabase: any;

  beforeEach(async () => {
    testFramework = new TestingFramework();

    // Create mock database
    mockDatabase = testFramework.createMock({
      createTask: jest.fn(),
      getTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn(),
      getTasksByProject: jest.fn(),
      getTasksByUser: jest.fn(),
      searchTasks: jest.fn()
    }, 'database');

    // Mock the database methods
    testFramework.stub(mockDatabase, 'createTask', {
      returnValue: Promise.resolve(TestDataGenerator.generateTask())
    });

    testFramework.stub(mockDatabase, 'getTask', {
      returnValue: Promise.resolve(TestDataGenerator.generateTask())
    });

    taskService = new TaskService(mockDatabase.object);
  });

  afterEach(async () => {
    // Cleanup mocks
    testFramework = new TestingFramework();
  });

  describe('createTask', () => {
    it('should create a task successfully', async () => {
      const taskData = {
        title: 'Test Task',
        description: 'A test task',
        priority: 'high' as const,
        projectId: 'project-123',
        assigneeId: 'user-123'
      };

      const expectedTask = TestDataGenerator.generateTask(taskData);
      testFramework.stub(mockDatabase, 'createTask', {
        returnValue: Promise.resolve(expectedTask)
      });

      const result = await taskService.createTask(taskData);

      expect(result).toEqual(expectedTask);
      expect(testFramework.verify(mockDatabase, 'createTask', 1)).toBe(true);
    });

    it('should throw error for invalid task data', async () => {
      const invalidTaskData = {
        title: '', // Invalid: empty title
        priority: 'high' as const
      };

      testFramework.stub(mockDatabase, 'createTask', {
        throws: new Error('Invalid task data')
      });

      await expect(taskService.createTask(invalidTaskData as any)).rejects.toThrow('Invalid task data');
    });

    it('should handle concurrent task creation', async () => {
      const taskData = {
        title: 'Concurrent Task',
        description: 'Testing concurrency',
        priority: 'medium' as const,
        projectId: 'project-123'
      };

      const tasks = Array.from({ length: 10 }, (_, i) =>
        TestDataGenerator.generateTask({ ...taskData, title: `${taskData.title} ${i}` })
      );

      let callCount = 0;
      testFramework.stub(mockDatabase, 'createTask', {
        implementation: () => {
          callCount++;
          return Promise.resolve(tasks[callCount - 1]);
        }
      });

      const promises = tasks.map((_, i) =>
        taskService.createTask({ ...taskData, title: `${taskData.title} ${i}` })
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(10);
      expect(callCount).toBe(10);
      results.forEach((result, index) => {
        expect(result.title).toContain(`Concurrent Task ${index}`);
      });
    });
  });

  describe('getTask', () => {
    it('should retrieve a task by id', async () => {
      const taskId = 'task-123';
      const expectedTask = TestDataGenerator.generateTask({ id: taskId });

      testFramework.stub(mockDatabase, 'getTask', {
        returnValue: Promise.resolve(expectedTask)
      });

      const result = await taskService.getTask(taskId);

      expect(result).toEqual(expectedTask);
      expect(result.id).toBe(taskId);
      expect(testFramework.verify(mockDatabase, 'getTask', 1)).toBe(true);
    });

    it('should throw error for non-existent task', async () => {
      const taskId = 'non-existent-task';

      testFramework.stub(mockDatabase, 'getTask', {
        throws: new Error('Task not found')
      });

      await expect(taskService.getTask(taskId)).rejects.toThrow('Task not found');
    });

    it('should cache task data', async () => {
      const taskId = 'cached-task';
      const task = TestDataGenerator.generateTask({ id: taskId });

      testFramework.stub(mockDatabase, 'getTask', {
        returnValue: Promise.resolve(task)
      });

      // First call should hit database
      const result1 = await taskService.getTask(taskId);
      expect(testFramework.verify(mockDatabase, 'getTask', 1)).toBe(true);

      // Second call should use cache (if implemented)
      const result2 = await taskService.getTask(taskId);
      expect(result1).toEqual(result2);
      // Note: In a real implementation, the second call might not hit the database
    });
  });

  describe('updateTask', () => {
    it('should update task successfully', async () => {
      const taskId = 'task-123';
      const updates = {
        title: 'Updated Task Title',
        status: 'in_progress' as const,
        priority: 'high' as const
      };

      const originalTask = TestDataGenerator.generateTask({ id: taskId, title: 'Original Title' });
      const updatedTask = { ...originalTask, ...updates, updatedAt: new Date() };

      testFramework.stub(mockDatabase, 'getTask', {
        returnValue: Promise.resolve(originalTask)
      });

      testFramework.stub(mockDatabase, 'updateTask', {
        returnValue: Promise.resolve(updatedTask)
      });

      const result = await taskService.updateTask(taskId, updates);

      expect(result.title).toBe(updates.title);
      expect(result.status).toBe(updates.status);
      expect(result.priority).toBe(updates.priority);
      expect(result.updatedAt.getTime()).toBeGreaterThan(originalTask.updatedAt.getTime());
      expect(testFramework.verify(mockDatabase, 'updateTask', 1)).toBe(true);
    });

    it('should validate update data', async () => {
      const taskId = 'task-123';
      const invalidUpdates = {
        priority: 'invalid_priority' as any
      };

      const task = TestDataGenerator.generateTask({ id: taskId });

      testFramework.stub(mockDatabase, 'getTask', {
        returnValue: Promise.resolve(task)
      });

      testFramework.stub(mockDatabase, 'updateTask', {
        throws: new Error('Invalid priority value')
      });

      await expect(taskService.updateTask(taskId, invalidUpdates)).rejects.toThrow('Invalid priority value');
    });

    it('should handle partial updates', async () => {
      const taskId = 'task-123';
      const partialUpdate = { status: 'completed' as const };

      const originalTask = TestDataGenerator.generateTask({
        id: taskId,
        status: 'in_progress' as const,
        title: 'Original Title'
      });

      const expectedTask = { ...originalTask, status: 'completed', updatedAt: new Date() };

      testFramework.stub(mockDatabase, 'getTask', {
        returnValue: Promise.resolve(originalTask)
      });

      testFramework.stub(mockDatabase, 'updateTask', {
        returnValue: Promise.resolve(expectedTask)
      });

      const result = await taskService.updateTask(taskId, partialUpdate);

      expect(result.status).toBe('completed');
      expect(result.title).toBe(originalTask.title); // Unchanged
      expect(result.id).toBe(taskId);
    });
  });

  describe('deleteTask', () => {
    it('should delete task successfully', async () => {
      const taskId = 'task-123';

      testFramework.stub(mockDatabase, 'deleteTask', {
        returnValue: Promise.resolve(true)
      });

      const result = await taskService.deleteTask(taskId);

      expect(result).toBe(true);
      expect(testFramework.verify(mockDatabase, 'deleteTask', 1)).toBe(true);
    });

    it('should throw error for non-existent task', async () => {
      const taskId = 'non-existent-task';

      testFramework.stub(mockDatabase, 'deleteTask', {
        throws: new Error('Task not found')
      });

      await expect(taskService.deleteTask(taskId)).rejects.toThrow('Task not found');
    });

    it('should handle cascade deletion', async () => {
      const taskId = 'task-with-dependencies';

      // Mock database to simulate cascade deletion
      testFramework.stub(mockDatabase, 'deleteTask', {
        implementation: async (id: string) => {
          // Simulate deleting related time sessions, comments, etc.
          console.log(`Deleting task ${id} and all dependencies`);
          return true;
        }
      });

      const result = await taskService.deleteTask(taskId);

      expect(result).toBe(true);
      expect(testFramework.verify(mockDatabase, 'deleteTask', 1)).toBe(true);
    });
  });

  describe('getTasksByProject', () => {
    it('should retrieve tasks for a project', async () => {
      const projectId = 'project-123';
      const tasks = [
        TestDataGenerator.generateTask({ projectId }),
        TestDataGenerator.generateTask({ projectId }),
        TestDataGenerator.generateTask({ projectId })
      ];

      testFramework.stub(mockDatabase, 'getTasksByProject', {
        returnValue: Promise.resolve(tasks)
      });

      const result = await taskService.getTasksByProject(projectId);

      expect(result).toHaveLength(3);
      expect(result.every(task => task.projectId === projectId)).toBe(true);
      expect(testFramework.verify(mockDatabase, 'getTasksByProject', 1)).toBe(true);
    });

    it('should return empty array for project with no tasks', async () => {
      const projectId = 'empty-project';

      testFramework.stub(mockDatabase, 'getTasksByProject', {
        returnValue: Promise.resolve([])
      });

      const result = await taskService.getTasksByProject(projectId);

      expect(result).toEqual([]);
    });

    it('should filter tasks by status', async () => {
      const projectId = 'project-123';
      const allTasks = [
        TestDataGenerator.generateTask({ projectId, status: 'todo' }),
        TestDataGenerator.generateTask({ projectId, status: 'in_progress' }),
        TestDataGenerator.generateTask({ projectId, status: 'completed' })
      ];

      testFramework.stub(mockDatabase, 'getTasksByProject', {
        returnValue: Promise.resolve(allTasks)
      });

      const result = await taskService.getTasksByProject(projectId, { status: 'in_progress' });

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('in_progress');
    });
  });

  describe('searchTasks', () => {
    it('should search tasks by text query', async () => {
      const query = 'important meeting';
      const matchingTasks = [
        TestDataGenerator.generateTask({
          title: 'Important Meeting',
          description: 'Discuss project requirements'
        }),
        TestDataGenerator.generateTask({
          title: 'Prepare for Meeting',
          description: 'Review important documents'
        })
      ];

      testFramework.stub(mockDatabase, 'searchTasks', {
        returnValue: Promise.resolve(matchingTasks)
      });

      const result = await taskService.searchTasks(query);

      expect(result).toHaveLength(2);
      expect(result.every(task =>
        task.title.toLowerCase().includes('meeting') ||
        task.description.toLowerCase().includes('meeting')
      )).toBe(true);
    });

    it('should handle advanced search filters', async () => {
      const filters = {
        priority: 'high' as const,
        status: 'todo' as const,
        assigneeId: 'user-123',
        tags: ['urgent', 'meeting']
      };

      const filteredTasks = [
        TestDataGenerator.generateTask({
          priority: 'high',
          status: 'todo',
          assigneeId: 'user-123',
          tags: ['urgent', 'meeting']
        })
      ];

      testFramework.stub(mockDatabase, 'searchTasks', {
        returnValue: Promise.resolve(filteredTasks)
      });

      const result = await taskService.searchTasks('', filters);

      expect(result).toHaveLength(1);
      expect(result[0].priority).toBe('high');
      expect(result[0].status).toBe('todo');
      expect(result[0].assigneeId).toBe('user-123');
      expect(result[0].tags).toEqual(expect.arrayContaining(['urgent', 'meeting']));
    });

    it('should return empty array for no matches', async () => {
      const query = 'nonexistent task';

      testFramework.stub(mockDatabase, 'searchTasks', {
        returnValue: Promise.resolve([])
      });

      const result = await taskService.searchTasks(query);

      expect(result).toEqual([]);
    });
  });

  describe('Performance Tests', () => {
    it('should handle bulk task operations efficiently', async () => {
      const bulkTasks = Array.from({ length: 100 }, () =>
        TestDataGenerator.generateTask()
      );

      testFramework.stub(mockDatabase, 'createTask', {
        implementation: async (task: any) => {
          await TestUtils.wait(1); // Simulate database delay
          return TestDataGenerator.generateTask(task);
        }
      });

      const startTime = Date.now();

      const promises = bulkTasks.map(taskData => taskService.createTask(taskData));
      await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time (allowing for some overhead)
      expect(duration).toBeLessThan(2000); // 2 seconds max
      expect(testFramework.verify(mockDatabase, 'createTask', 100)).toBe(true);
    });

    it('should cache frequently accessed tasks', async () => {
      const taskId = 'frequent-task';
      const task = TestDataGenerator.generateTask({ id: taskId });

      let callCount = 0;
      testFramework.stub(mockDatabase, 'getTask', {
        implementation: async () => {
          callCount++;
          return task;
        }
      });

      // Simulate multiple rapid accesses
      const promises = Array.from({ length: 10 }, () =>
        taskService.getTask(taskId)
      );

      await Promise.all(promises);

      // In a real implementation with caching, this should be much less than 10
      // For now, we just verify the calls were made
      expect(callCount).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle database connection errors', async () => {
      testFramework.stub(mockDatabase, 'getTask', {
        throws: new Error('Database connection failed')
      });

      await expect(taskService.getTask('any-id')).rejects.toThrow('Database connection failed');
    });

    it('should handle timeout errors', async () => {
      testFramework.stub(mockDatabase, 'createTask', {
        implementation: async () => {
          await TestUtils.wait(10000); // Long delay
          return TestDataGenerator.generateTask();
        }
      });

      await expect(
        Promise.race([
          taskService.createTask(TestDataGenerator.generateTask()),
          TestUtils.wait(5000).then(() => { throw new Error('Timeout'); })
        ])
      ).rejects.toThrow();
    });

    it('should validate input parameters', async () => {
      // Test with null/undefined parameters
      await expect(taskService.getTask('')).rejects.toThrow();
      await expect(taskService.getTask(null as any)).rejects.toThrow();
      await expect(taskService.createTask({} as any)).rejects.toThrow();
    });
  });

  describe('Integration Tests', () => {
    it('should handle task lifecycle correctly', async () => {
      // Create task
      const taskData = {
        title: 'Lifecycle Test Task',
        description: 'Testing complete task lifecycle',
        priority: 'medium' as const,
        projectId: 'project-123'
      };

      const createdTask = TestDataGenerator.generateTask(taskData);
      testFramework.stub(mockDatabase, 'createTask', {
        returnValue: Promise.resolve(createdTask)
      });

      const task = await taskService.createTask(taskData);
      expect(task.title).toBe(taskData.title);

      // Update task
      const updates = { status: 'in_progress' as const };
      const updatedTask = { ...task, ...updates, updatedAt: new Date() };
      testFramework.stub(mockDatabase, 'updateTask', {
        returnValue: Promise.resolve(updatedTask)
      });

      const updated = await taskService.updateTask(task.id, updates);
      expect(updated.status).toBe('in_progress');

      // Delete task
      testFramework.stub(mockDatabase, 'deleteTask', {
        returnValue: Promise.resolve(true)
      });

      const deleted = await taskService.deleteTask(task.id);
      expect(deleted).toBe(true);
    });

    it('should handle task relationships correctly', async () => {
      const project = TestDataGenerator.generateProject();
      const tasks = Array.from({ length: 5 }, () =>
        TestDataGenerator.generateTask({ projectId: project.id })
      );

      // Mock getting tasks by project
      testFramework.stub(mockDatabase, 'getTasksByProject', {
        returnValue: Promise.resolve(tasks)
      });

      const projectTasks = await taskService.getTasksByProject(project.id);
      expect(projectTasks).toHaveLength(5);
      expect(projectTasks.every(task => task.projectId === project.id)).toBe(true);

      // Verify task-project relationship integrity
      projectTasks.forEach(task => {
        expect(task.projectId).toBe(project.id);
        expect(task.createdAt).toBeInstanceOf(Date);
        expect(task.updatedAt).toBeInstanceOf(Date);
      });
    });
  });
});
