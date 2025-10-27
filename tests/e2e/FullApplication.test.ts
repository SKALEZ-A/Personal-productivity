import { TestingFramework, TestDataGenerator, TestUtils } from '../../src/utils/TestingFramework';
import { TaskService } from '../../src/services/TaskService';
import { ProjectService } from '../../src/services/ProjectManagementService';
import { HabitService } from '../../src/services/HabitService';
import { GoalService } from '../../src/services/GoalService';
import { TimeTrackingService } from '../../src/services/TimeTrackingService';
import { AnalyticsService } from '../../src/services/AnalyticsService';
import { NotificationService } from '../../src/services/NotificationService';
import { User, Task, Project, Habit, Goal } from '../../src/types';

describe('Full Application E2E Tests', () => {
  let testFramework: TestingFramework;
  let taskService: TaskService;
  let projectService: ProjectService;
  let habitService: HabitService;
  let goalService: GoalService;
  let timeTrackingService: TimeTrackingService;
  let analyticsService: AnalyticsService;
  let notificationService: NotificationService;

  let testUser: User;

  beforeEach(async () => {
    testFramework = new TestingFramework();

    // Create comprehensive mock database
    const mockDatabase = testFramework.createMock({
      // User operations
      createUser: jest.fn(),
      getUser: jest.fn(),
      updateUser: jest.fn(),

      // Task operations
      createTask: jest.fn(),
      getTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn(),
      getTasksByProject: jest.fn(),
      getTasksByUser: jest.fn(),
      searchTasks: jest.fn(),

      // Project operations
      createProject: jest.fn(),
      getProject: jest.fn(),
      updateProject: jest.fn(),
      deleteProject: jest.fn(),
      getProjectsByUser: jest.fn(),

      // Habit operations
      createHabit: jest.fn(),
      getHabit: jest.fn(),
      updateHabit: jest.fn(),
      completeHabit: jest.fn(),
      getHabitsByUser: jest.fn(),

      // Goal operations
      createGoal: jest.fn(),
      getGoal: jest.fn(),
      updateGoal: jest.fn(),
      getGoalsByUser: jest.fn(),

      // Time tracking operations
      startTimeSession: jest.fn(),
      stopTimeSession: jest.fn(),
      getTimeSessions: jest.fn(),
      getTotalTimeForTask: jest.fn(),
      getTimeSessionsByUser: jest.fn(),

      // Analytics operations
      getProductivityMetrics: jest.fn(),
      getHabitAnalytics: jest.fn(),
      getGoalProgress: jest.fn(),
      generateReport: jest.fn(),

      // Notification operations
      createNotification: jest.fn(),
      getNotifications: jest.fn(),
      markAsRead: jest.fn(),
      deleteNotification: jest.fn()
    }, 'database');

    // Initialize all services
    taskService = new TaskService(mockDatabase.object);
    projectService = new ProjectService(mockDatabase.object);
    habitService = new HabitService(mockDatabase.object);
    goalService = new GoalService(mockDatabase.object);
    timeTrackingService = new TimeTrackingService(mockDatabase.object);
    analyticsService = new AnalyticsService(mockDatabase.object);
    notificationService = new NotificationService(mockDatabase.object);

    // Create test user
    testUser = TestDataGenerator.generateUser();
    testFramework.stub(mockDatabase, 'createUser', {
      returnValue: Promise.resolve(testUser)
    });
    testFramework.stub(mockDatabase, 'getUser', {
      returnValue: Promise.resolve(testUser)
    });
  });

  describe('Complete User Journey', () => {
    it('should handle new user onboarding to productivity mastery', async () => {
      // Phase 1: User Registration and Setup
      const user = await testFramework.mocks.get('database')!.object.createUser(testUser);
      expect(user.email).toBe(testUser.email);
      expect(user.isActive).toBe(true);

      // Phase 2: Initial Goal Setting
      const initialGoals = [
        {
          title: 'Improve Daily Productivity',
          description: 'Establish productive daily routines',
          type: 'personal' as const,
          priority: 'high' as const,
          targetValue: 30,
          unit: 'days',
          deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        },
        {
          title: 'Learn New Skills',
          description: 'Dedicate time to skill development',
          type: 'learning' as const,
          priority: 'medium' as const,
          targetValue: 50,
          unit: 'hours',
          deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
        }
      ];

      const goals: Goal[] = [];
      testFramework.stub(testFramework.mocks.get('database')!, 'createGoal', {
        implementation: (userId: string, goalData: any) => {
          const goal = TestDataGenerator.generateGoal({ ...goalData, userId });
          goals.push(goal);
          return Promise.resolve(goal);
        }
      });

      for (const goalData of initialGoals) {
        const goal = await goalService.createGoal(testUser.id, goalData);
        goals.push(goal);
      }

      expect(goals).toHaveLength(2);

      // Phase 3: Habit Formation Setup
      const coreHabits = [
        {
          name: 'Morning Planning',
          description: 'Plan the day every morning',
          frequency: 'daily' as const,
          target: 1,
          category: 'productivity' as const,
          difficulty: 'easy' as const
        },
        {
          name: 'Exercise',
          description: 'Physical activity for 30 minutes',
          frequency: 'daily' as const,
          target: 1,
          category: 'health' as const,
          difficulty: 'medium' as const
        },
        {
          name: 'Learning Time',
          description: 'Dedicated learning session',
          frequency: 'daily' as const,
          target: 1,
          category: 'learning' as const,
          difficulty: 'medium' as const
        }
      ];

      const habits: Habit[] = [];
      testFramework.stub(testFramework.mocks.get('database')!, 'createHabit', {
        implementation: (userId: string, habitData: any) => {
          const habit = TestDataGenerator.generateHabit(habitData);
          habits.push(habit);
          return Promise.resolve(habit);
        }
      });

      for (const habitData of coreHabits) {
        const habit = await habitService.createHabit(testUser.id, habitData);
        habits.push(habit);
      }

      expect(habits).toHaveLength(3);

      // Phase 4: Project Creation and Task Breakdown
      const firstProject = {
        name: 'Personal Development Initiative',
        description: 'Comprehensive personal growth project',
        priority: 'high' as const,
        dueDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        ownerId: testUser.id,
        budget: 0
      };

      testFramework.stub(testFramework.mocks.get('database')!, 'createProject', {
        returnValue: Promise.resolve(TestDataGenerator.generateProject(firstProject))
      });

      const project = await projectService.createProject(firstProject);

      const projectTasks = [
        {
          title: 'Set up learning environment',
          description: 'Organize workspace and learning materials',
          priority: 'high' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 120,
          tags: ['setup', 'organization']
        },
        {
          title: 'Create weekly schedule',
          description: 'Design a balanced weekly routine',
          priority: 'high' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 90,
          tags: ['planning', 'routine']
        },
        {
          title: 'Set up tracking systems',
          description: 'Configure habit and goal tracking',
          priority: 'medium' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 60,
          tags: ['tracking', 'tools']
        }
      ];

      const tasks: Task[] = [];
      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: (taskData: any) => {
          const task = TestDataGenerator.generateTask(taskData);
          tasks.push(task);
          return Promise.resolve(task);
        }
      });

      for (const taskData of projectTasks) {
        const task = await taskService.createTask(taskData);
        tasks.push(task);
      }

      // Phase 5: Daily Routine Execution (Simulate 7 days)
      const dailyProgress: any[] = [];

      for (let day = 1; day <= 7; day++) {
        const dayStart = new Date();
        dayStart.setDate(dayStart.getDate() + day - 1);

        // Morning routine
        for (const habit of habits) {
          testFramework.stub(testFramework.mocks.get('database')!, 'completeHabit', {
            returnValue: Promise.resolve({
              ...habit,
              current: habit.current + 1,
              streak: habit.streak + 1,
              lastCompleted: dayStart,
              updatedAt: dayStart
            })
          });

          await habitService.completeHabit(habit.id);
        }

        // Work on tasks
        for (const task of tasks) {
          if (task.status !== 'completed') {
            // Start time session
            testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
              returnValue: Promise.resolve({
                id: `session_${task.id}_day${day}`,
                taskId: task.id,
                userId: testUser.id,
                startTime: dayStart,
                endTime: null,
                duration: 0
              })
            });

            const session = await timeTrackingService.startTimeSession(task.id, testUser.id);

            // Simulate work
            await TestUtils.wait(200);
            const workDuration = Math.min(60, task.estimatedDuration - (task.actualDuration || 0));

            // Complete task if enough work done
            if ((task.actualDuration || 0) + workDuration >= task.estimatedDuration) {
              testFramework.stub(testFramework.mocks.get('database')!, 'updateTask', {
                returnValue: Promise.resolve({
                  ...task,
                  status: 'completed' as const,
                  actualDuration: task.estimatedDuration,
                  updatedAt: dayStart
                })
              });

              await taskService.updateTask(task.id, {
                status: 'completed',
                actualDuration: task.estimatedDuration
              });
            }

            // Stop session
            const endTime = new Date(dayStart.getTime() + workDuration * 60 * 1000);
            testFramework.stub(testFramework.mocks.get('database')!, 'stopTimeSession', {
              returnValue: Promise.resolve({
                ...session,
                endTime,
                duration: workDuration
              })
            });

            await timeTrackingService.stopTimeSession(session.id);
          }
        }

        // Record daily progress
        dailyProgress.push({
          day,
          habitsCompleted: habits.length,
          tasksWorkedOn: tasks.filter(t => t.status === 'in_progress').length,
          totalTimeTracked: habits.length * 30 + tasks.filter(t => t.status === 'in_progress').length * 60
        });
      }

      // Phase 6: Progress Review and Analytics
      testFramework.stub(testFramework.mocks.get('database')!, 'getProductivityMetrics', {
        returnValue: Promise.resolve({
          totalTasksCompleted: tasks.filter(t => t.status === 'completed').length,
          totalTimeTracked: dailyProgress.reduce((sum, day) => sum + day.totalTimeTracked, 0),
          averageProductivity: 85,
          streakDays: 7,
          habitsCompleted: habits.length * 7,
          goalsProgress: 35
        })
      });

      const metrics = await analyticsService.getProductivityMetrics(testUser.id, 7);
      expect(metrics.totalTasksCompleted).toBeGreaterThan(0);
      expect(metrics.habitsCompleted).toBeGreaterThan(0);

      // Phase 7: Goal Progress Updates
      for (const goal of goals) {
        const progressIncrement = goal.type === 'personal' ? 7 : 5; // Days or hours

        testFramework.stub(testFramework.mocks.get('database')!, 'updateGoal', {
          returnValue: Promise.resolve({
            ...goal,
            currentValue: Math.min(goal.targetValue, goal.currentValue + progressIncrement),
            progress: Math.min(100, ((goal.currentValue + progressIncrement) / goal.targetValue) * 100),
            updatedAt: new Date()
          })
        });

        await goalService.updateGoal(goal.id, {
          currentValue: Math.min(goal.targetValue, goal.currentValue + progressIncrement)
        });
      }

      // Phase 8: Notification System
      const achievementNotification = {
        userId: testUser.id,
        type: 'achievement' as const,
        title: 'Week 1 Complete!',
        message: 'Congratulations on completing your first week of productivity tracking!',
        priority: 'medium' as const,
        data: { week: 1, achievements: ['7_day_streak', 'habits_formed', 'goals_progressed'] }
      };

      testFramework.stub(testFramework.mocks.get('database')!, 'createNotification', {
        returnValue: Promise.resolve({
          ...achievementNotification,
          id: 'notification_1',
          read: false,
          createdAt: new Date()
        })
      });

      await notificationService.createNotification(achievementNotification);

      // Phase 9: Generate Comprehensive Report
      testFramework.stub(testFramework.mocks.get('database')!, 'generateReport', {
        returnValue: Promise.resolve({
          userId: testUser.id,
          period: { start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), end: new Date() },
          summary: {
            totalTasks: tasks.length,
            completedTasks: tasks.filter(t => t.status === 'completed').length,
            totalHabits: habits.length,
            habitCompletionRate: 100,
            totalTimeTracked: dailyProgress.reduce((sum, day) => sum + day.totalTimeTracked, 0),
            goalsProgress: 35,
            overallProductivity: 88
          },
          achievements: [
            'Completed first week',
            'Formed 3 daily habits',
            'Made progress on 2 goals',
            'Tracked time consistently'
          ],
          recommendations: [
            'Continue building on current momentum',
            'Consider adding one more learning habit',
            'Set specific milestones for goals'
          ]
        })
      });

      const report = await analyticsService.generateReport(testUser.id, 7);
      expect(report.summary.totalTasks).toBe(tasks.length);
      expect(report.achievements).toHaveLength(4);

      // Final Verification: User has made significant progress
      expect(dailyProgress).toHaveLength(7);
      expect(tasks.some(t => t.status === 'completed')).toBe(true);
      expect(habits.every(h => h.streak > 0)).toBe(true);
      expect(goals.every(g => g.progress > 0)).toBe(true);
    });
  });

  describe('System Stress Testing', () => {
    it('should handle high concurrent load gracefully', async () => {
      const concurrentUsers = 50;
      const actionsPerUser = 20;

      const startTime = Date.now();

      // Simulate many users performing various actions concurrently
      const userPromises = Array.from({ length: concurrentUsers }, async (_, userIndex) => {
        const user = TestDataGenerator.generateUser({ email: `user${userIndex}@test.com` });

        const userActions = Array.from({ length: actionsPerUser }, async (_, actionIndex) => {
          const actionType = actionIndex % 4;

          switch (actionType) {
            case 0: // Create task
              const taskData = {
                title: `Task ${userIndex}-${actionIndex}`,
                description: 'Load test task',
                priority: 'medium' as const,
                assigneeId: user.id
              };

              testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
                implementation: async (data: any) => {
                  await TestUtils.wait(Math.random() * 5); // Random delay
                  return TestDataGenerator.generateTask(data);
                }
              });

              return taskService.createTask(taskData);

            case 1: // Create habit
              const habitData = {
                name: `Habit ${userIndex}-${actionIndex}`,
                description: 'Load test habit',
                frequency: 'daily' as const,
                target: 1,
                category: 'productivity' as const
              };

              testFramework.stub(testFramework.mocks.get('database')!, 'createHabit', {
                implementation: async (userId: string, data: any) => {
                  await TestUtils.wait(Math.random() * 5);
                  return TestDataGenerator.generateHabit(data);
                }
              });

              return habitService.createHabit(user.id, habitData);

            case 2: // Start time session
              testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
                implementation: async (taskId: string | null, userId: string) => {
                  await TestUtils.wait(Math.random() * 3);
                  return {
                    id: `session_${userId}_${actionIndex}`,
                    taskId,
                    userId,
                    startTime: new Date(),
                    endTime: null,
                    duration: 0
                  };
                }
              });

              return timeTrackingService.startTimeSession(null, user.id);

            case 3: // Get analytics
              testFramework.stub(testFramework.mocks.get('database')!, 'getProductivityMetrics', {
                implementation: async (userId: string, days: number) => {
                  await TestUtils.wait(Math.random() * 10);
                  return {
                    totalTasksCompleted: Math.floor(Math.random() * 10),
                    totalTimeTracked: Math.floor(Math.random() * 1000),
                    averageProductivity: Math.floor(Math.random() * 40) + 60
                  };
                }
              });

              return analyticsService.getProductivityMetrics(user.id, 7);
          }
        });

        return Promise.all(userActions);
      });

      await Promise.all(userPromises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time (allowing for some overhead)
      expect(duration).toBeLessThan(30000); // 30 seconds max for heavy load
    });

    it('should maintain data integrity under concurrent operations', async () => {
      const testTask = TestDataGenerator.generateTask();
      let updateCount = 0;

      testFramework.stub(testFramework.mocks.get('database')!, 'getTask', {
        returnValue: Promise.resolve(testTask)
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'updateTask', {
        implementation: async (id: string, updates: any) => {
          updateCount++;
          return {
            ...testTask,
            ...updates,
            updatedAt: new Date(),
            version: updateCount // Simulate optimistic locking
          };
        }
      });

      // Simulate concurrent updates to the same task
      const concurrentUpdates = Array.from({ length: 10 }, async (_, index) => {
        const updates = {
          title: `Updated Title ${index}`,
          status: index % 2 === 0 ? 'in_progress' as const : 'completed' as const
        };

        return taskService.updateTask(testTask.id, updates);
      });

      const results = await Promise.all(concurrentUpdates);

      // All updates should succeed (no race conditions)
      expect(results).toHaveLength(10);
      expect(updateCount).toBe(10);

      // Final state should be from the last update
      const finalResult = results[results.length - 1];
      expect(finalResult.title).toContain('Updated Title');
    });

    it('should handle memory usage efficiently during extended operations', async () => {
      const initialMemory = process.memoryUsage();

      // Simulate extended usage with many objects
      const operations = [];

      for (let i = 0; i < 100; i++) {
        operations.push(
          // Create many tasks
          ...Array.from({ length: 10 }, () => {
            const task = TestDataGenerator.generateTask();
            const project = TestDataGenerator.generateProject();
            const habit = TestDataGenerator.generateHabit();
            const goal = TestDataGenerator.generateGoal();

            return { task, project, habit, goal };
          })
        );
      }

      // Process operations
      const processedData = operations.map((data, index) => ({
        ...data,
        processed: true,
        index
      }));

      const afterProcessingMemory = process.memoryUsage();

      // Clean up
      operations.length = 0;
      processedData.length = 0;

      const afterCleanupMemory = process.memoryUsage();

      // Memory usage should be reasonable
      const memoryIncrease = afterProcessingMemory.heapUsed - initialMemory.heapUsed;
      expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // 100MB max increase

      // Memory should decrease after cleanup
      expect(afterCleanupMemory.heapUsed).toBeLessThan(afterProcessingMemory.heapUsed * 1.1); // Allow 10% margin
    });
  });

  describe('Error Recovery and Resilience', () => {
    it('should recover gracefully from service failures', async () => {
      let failureCount = 0;
      let successCount = 0;

      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: async (taskData: any) => {
          if (Math.random() < 0.3) { // 30% failure rate
            failureCount++;
            throw new Error('Temporary service failure');
          }

          successCount++;
          return TestDataGenerator.generateTask(taskData);
        }
      });

      // Attempt many operations with failures
      const operations = Array.from({ length: 20 }, async () => {
        const taskData = {
          title: `Resilient Task ${Math.random()}`,
          description: 'Testing error recovery',
          priority: 'medium' as const,
          assigneeId: testUser.id
        };

        try {
          return await taskService.createTask(taskData);
        } catch (error) {
          // Retry logic
          await TestUtils.wait(100);
          try {
            return await taskService.createTask(taskData);
          } catch (retryError) {
            return null; // Failed after retry
          }
        }
      });

      const results = await Promise.all(operations);

      // Should have some failures but also successes
      expect(failureCount).toBeGreaterThan(0);
      expect(successCount).toBeGreaterThan(0);
      expect(results.filter(r => r !== null)).toHaveLength(successCount);
    });

    it('should maintain system stability during cascading failures', async () => {
      // Simulate a cascading failure scenario
      let databaseDown = false;
      let notificationServiceDown = false;

      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: async (taskData: any) => {
          if (Math.random() < 0.5) { // 50% chance of database failure
            databaseDown = true;
            throw new Error('Database connection lost');
          }

          if (databaseDown) {
            throw new Error('Database still unavailable');
          }

          return TestDataGenerator.generateTask(taskData);
        }
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'createNotification', {
        implementation: async (notification: any) => {
          if (notificationServiceDown || Math.random() < 0.3) {
            notificationServiceDown = true;
            throw new Error('Notification service unavailable');
          }

          return {
            ...notification,
            id: `notification_${Date.now()}`,
            read: false,
            createdAt: new Date()
          };
        }
      });

      // Attempt operations during potential cascading failures
      const operations = Array.from({ length: 15 }, async (_, index) => {
        const taskData = {
          title: `Cascading Test Task ${index}`,
          description: 'Testing cascading failure recovery',
          priority: 'medium' as const,
          assigneeId: testUser.id
        };

        try {
          const task = await taskService.createTask(taskData);

          // Try to create notification (may fail if service is down)
          try {
            await notificationService.createNotification({
              userId: testUser.id,
              type: 'task_created' as const,
              title: 'Task Created',
              message: `Task "${task.title}" has been created`,
              priority: 'low' as const,
              data: { taskId: task.id }
            });
          } catch (notificationError) {
            // Notification failure shouldn't prevent task creation
            console.log('Notification failed, but task was created');
          }

          return { task, notificationSuccess: true };
        } catch (error) {
          return { error: error instanceof Error ? error.message : 'Unknown error', notificationSuccess: false };
        }
      });

      const results = await Promise.all(operations);

      // System should remain functional even with some failures
      const successfulTasks = results.filter(r => r.task && !r.error);
      const failedTasks = results.filter(r => r.error);

      expect(successfulTasks.length).toBeGreaterThan(0);
      expect(failedTasks.length).toBeLessThan(results.length); // Not all should fail
    });
  });

  describe('Data Consistency and Integrity', () => {
    it('should maintain referential integrity across services', async () => {
      // Create a project
      const project = TestDataGenerator.generateProject({ ownerId: testUser.id });
      testFramework.stub(testFramework.mocks.get('database')!, 'createProject', {
        returnValue: Promise.resolve(project)
      });

      await projectService.createProject(project);

      // Create tasks for the project
      const tasks = Array.from({ length: 5 }, () =>
        TestDataGenerator.generateTask({
          projectId: project.id,
          assigneeId: testUser.id
        })
      );

      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: (taskData: any) => Promise.resolve(TestDataGenerator.generateTask(taskData))
      });

      for (const task of tasks) {
        await taskService.createTask(task);
      }

      // Verify project-task relationships
      testFramework.stub(testFramework.mocks.get('database')!, 'getTasksByProject', {
        returnValue: Promise.resolve(tasks)
      });

      const projectTasks = await taskService.getTasksByProject(project.id);
      expect(projectTasks).toHaveLength(5);
      expect(projectTasks.every(task => task.projectId === project.id)).toBe(true);

      // Delete project and verify cascade or referential integrity
      testFramework.stub(testFramework.mocks.get('database')!, 'deleteProject', {
        returnValue: Promise.resolve(true)
      });

      await projectService.deleteProject(project.id);

      // Tasks should either be deleted (cascade) or have their projectId set to null
      // but should not reference a non-existent project
      testFramework.stub(testFramework.mocks.get('database')!, 'getTasksByProject', {
        returnValue: Promise.resolve([])
      });

      const tasksAfterDeletion = await taskService.getTasksByProject(project.id);
      expect(tasksAfterDeletion).toHaveLength(0); // Assuming cascade delete
    });

    it('should handle transaction rollback on failures', async () => {
      let transactionActive = false;
      const createdItems: any[] = [];

      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: async (taskData: any) => {
          transactionActive = true;
          const task = TestDataGenerator.generateTask(taskData);
          createdItems.push({ type: 'task', data: task });

          // Simulate failure on third item
          if (createdItems.length === 3) {
            transactionActive = false;
            createdItems.length = 0; // Rollback
            throw new Error('Transaction failed, rolling back');
          }

          return task;
        }
      });

      // Attempt to create multiple tasks in a "transaction"
      const taskPromises = Array.from({ length: 5 }, async (_, index) => {
        const taskData = {
          title: `Transaction Task ${index}`,
          description: 'Testing transaction rollback',
          priority: 'medium' as const,
          assigneeId: testUser.id
        };

        return taskService.createTask(taskData);
      });

      // Should fail on third task and rollback previous creations
      await expect(Promise.all(taskPromises)).rejects.toThrow('Transaction failed, rolling back');

      // Verify rollback - no items should persist
      expect(createdItems).toHaveLength(0);
      expect(transactionActive).toBe(false);
    });
  });
});
