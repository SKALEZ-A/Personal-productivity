import { TestingFramework, TestDataGenerator, TestUtils } from '../../src/utils/TestingFramework';
import { TaskService } from '../../src/services/TaskService';
import { ProjectService } from '../../src/services/ProjectManagementService';
import { HabitService } from '../../src/services/HabitService';
import { GoalService } from '../../src/services/GoalService';
import { TimeTrackingService } from '../../src/services/TimeTrackingService';
import { User, Task, Project, Habit, Goal, TimeSession } from '../../src/types';

describe('User Workflow Integration Tests', () => {
  let testFramework: TestingFramework;
  let taskService: TaskService;
  let projectService: ProjectService;
  let habitService: HabitService;
  let goalService: GoalService;
  let timeTrackingService: TimeTrackingService;

  let testUser: User;
  let testProject: Project;
  let testGoal: Goal;

  beforeEach(async () => {
    testFramework = new TestingFramework();

    // Create mock services
    const mockDatabase = testFramework.createMock({
      // Task operations
      createTask: jest.fn(),
      getTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn(),
      getTasksByProject: jest.fn(),
      getTasksByUser: jest.fn(),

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
      getTotalTimeForTask: jest.fn()
    }, 'database');

    // Initialize services with mocked database
    taskService = new TaskService(mockDatabase.object);
    projectService = new ProjectService(mockDatabase.object);
    habitService = new HabitService(mockDatabase.object);
    goalService = new GoalService(mockDatabase.object);
    timeTrackingService = new TimeTrackingService(mockDatabase.object);

    // Create test data
    testUser = TestDataGenerator.generateUser();
    testProject = TestDataGenerator.generateProject({ ownerId: testUser.id });
    testGoal = TestDataGenerator.generateGoal({ userId: testUser.id });
  });

  describe('Complete Project Management Workflow', () => {
    it('should handle complete project lifecycle from creation to completion', async () => {
      // Step 1: Create project
      const projectData = {
        name: 'Website Redesign',
        description: 'Complete redesign of company website',
        priority: 'high' as const,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        ownerId: testUser.id,
        budget: 50000
      };

      testFramework.stub(testFramework.mocks.get('database')!, 'createProject', {
        returnValue: Promise.resolve(TestDataGenerator.generateProject(projectData))
      });

      const project = await projectService.createProject(projectData);
      expect(project.name).toBe(projectData.name);
      expect(project.ownerId).toBe(testUser.id);

      // Step 2: Create tasks for the project
      const tasksData = [
        {
          title: 'Design mockups',
          description: 'Create wireframes and mockups',
          priority: 'high' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 120
        },
        {
          title: 'Implement responsive design',
          description: 'Make website mobile-friendly',
          priority: 'medium' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 240
        },
        {
          title: 'Testing and QA',
          description: 'Cross-browser testing and quality assurance',
          priority: 'medium' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 180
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

      for (const taskData of tasksData) {
        const task = await taskService.createTask(taskData);
        tasks.push(task);
      }

      expect(tasks).toHaveLength(3);
      expect(tasks.every(task => task.projectId === project.id)).toBe(true);

      // Step 3: Start working on tasks with time tracking
      for (const task of tasks) {
        // Start time session
        testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
          returnValue: Promise.resolve({
            id: `session_${task.id}`,
            taskId: task.id,
            userId: testUser.id,
            startTime: new Date(),
            endTime: null,
            duration: 0
          })
        });

        const session = await timeTrackingService.startTimeSession(task.id, testUser.id);

        // Simulate work time
        await TestUtils.wait(1000); // Simulate 1 second of work

        // Stop time session
        const endTime = new Date();
        const duration = 60; // 1 minute

        testFramework.stub(testFramework.mocks.get('database')!, 'stopTimeSession', {
          returnValue: Promise.resolve({
            ...session,
            endTime,
            duration
          })
        });

        const completedSession = await timeTrackingService.stopTimeSession(session.id);
        expect(completedSession.duration).toBeGreaterThan(0);

        // Update task status
        testFramework.stub(testFramework.mocks.get('database')!, 'updateTask', {
          returnValue: Promise.resolve({
            ...task,
            status: 'completed' as const,
            actualDuration: duration,
            updatedAt: new Date()
          })
        });

        const updatedTask = await taskService.updateTask(task.id, {
          status: 'completed',
          actualDuration: duration
        });

        expect(updatedTask.status).toBe('completed');
        expect(updatedTask.actualDuration).toBe(duration);
      }

      // Step 4: Update project progress
      testFramework.stub(testFramework.mocks.get('database')!, 'getTasksByProject', {
        returnValue: Promise.resolve(tasks.map(t => ({ ...t, status: 'completed' })))
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'updateProject', {
        returnValue: Promise.resolve({
          ...project,
          progress: 100,
          status: 'completed' as const,
          updatedAt: new Date()
        })
      });

      const updatedProject = await projectService.updateProject(project.id, {
        progress: 100,
        status: 'completed'
      });

      expect(updatedProject.progress).toBe(100);
      expect(updatedProject.status).toBe('completed');
    });
  });

  describe('Daily Productivity Routine', () => {
    it('should handle complete daily routine workflow', async () => {
      // Step 1: Create daily habits
      const dailyHabits = [
        {
          name: 'Morning Exercise',
          description: '30 minutes of exercise',
          frequency: 'daily' as const,
          target: 1,
          category: 'health' as const,
          difficulty: 'medium' as const
        },
        {
          name: 'Read for 30 minutes',
          description: 'Read educational material',
          frequency: 'daily' as const,
          target: 1,
          category: 'learning' as const,
          difficulty: 'easy' as const
        },
        {
          name: 'Review goals',
          description: 'Review and update personal goals',
          frequency: 'daily' as const,
          target: 1,
          category: 'productivity' as const,
          difficulty: 'easy' as const
        }
      ];

      const habits: Habit[] = [];
      testFramework.stub(testFramework.mocks.get('database')!, 'createHabit', {
        implementation: (habitData: any) => {
          const habit = TestDataGenerator.generateHabit(habitData);
          habits.push(habit);
          return Promise.resolve(habit);
        }
      });

      for (const habitData of dailyHabits) {
        const habit = await habitService.createHabit(testUser.id, habitData);
        habits.push(habit);
      }

      expect(habits).toHaveLength(3);

      // Step 2: Create daily tasks
      const dailyTasks = [
        {
          title: 'Check emails',
          description: 'Review and respond to important emails',
          priority: 'high' as const,
          estimatedDuration: 30
        },
        {
          title: 'Team standup',
          description: 'Daily team synchronization meeting',
          priority: 'high' as const,
          estimatedDuration: 15
        },
        {
          title: 'Code review',
          description: 'Review pull requests and provide feedback',
          priority: 'medium' as const,
          estimatedDuration: 60
        }
      ];

      const tasks: Task[] = [];
      testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
        implementation: (taskData: any) => {
          const task = TestDataGenerator.generateTask({
            ...taskData,
            assigneeId: testUser.id
          });
          tasks.push(task);
          return Promise.resolve(task);
        }
      });

      for (const taskData of dailyTasks) {
        const task = await taskService.createTask({
          ...taskData,
          assigneeId: testUser.id
        });
        tasks.push(task);
      }

      expect(tasks).toHaveLength(3);

      // Step 3: Start work day with time tracking
      const workStartTime = new Date();

      testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
        returnValue: Promise.resolve({
          id: 'workday_session',
          taskId: null,
          userId: testUser.id,
          startTime: workStartTime,
          endTime: null,
          duration: 0,
          description: 'Daily work session'
        })
      });

      const workdaySession = await timeTrackingService.startTimeSession(null, testUser.id, 'Daily work session');

      // Step 4: Complete morning routine
      for (const habit of habits.slice(0, 2)) { // Exercise and reading
        testFramework.stub(testFramework.mocks.get('database')!, 'completeHabit', {
          returnValue: Promise.resolve({
            ...habit,
            current: habit.current + 1,
            streak: habit.streak + 1,
            lastCompleted: new Date(),
            updatedAt: new Date()
          })
        });

        const completedHabit = await habitService.completeHabit(habit.id);
        expect(completedHabit.current).toBe(habit.current + 1);
        expect(completedHabit.streak).toBe(habit.streak + 1);
      }

      // Step 5: Work on tasks
      for (const task of tasks) {
        // Start task-specific time tracking
        testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
          returnValue: Promise.resolve({
            id: `task_session_${task.id}`,
            taskId: task.id,
            userId: testUser.id,
            startTime: new Date(),
            endTime: null,
            duration: 0
          })
        });

        const taskSession = await timeTrackingService.startTimeSession(task.id, testUser.id);

        // Simulate task work
        await TestUtils.wait(500);

        // Complete task
        testFramework.stub(testFramework.mocks.get('database')!, 'updateTask', {
          returnValue: Promise.resolve({
            ...task,
            status: 'completed' as const,
            actualDuration: task.estimatedDuration,
            updatedAt: new Date()
          })
        });

        const completedTask = await taskService.updateTask(task.id, {
          status: 'completed',
          actualDuration: task.estimatedDuration
        });

        // Stop task session
        const endTime = new Date();
        testFramework.stub(testFramework.mocks.get('database')!, 'stopTimeSession', {
          returnValue: Promise.resolve({
            ...taskSession,
            endTime,
            duration: task.estimatedDuration
          })
        });

        await timeTrackingService.stopTimeSession(taskSession.id);
      }

      // Step 6: End workday
      const workEndTime = new Date();
      const totalWorkDuration = Math.floor((workEndTime.getTime() - workStartTime.getTime()) / (1000 * 60)); // minutes

      testFramework.stub(testFramework.mocks.get('database')!, 'stopTimeSession', {
        returnValue: Promise.resolve({
          ...workdaySession,
          endTime: workEndTime,
          duration: totalWorkDuration
        })
      });

      const completedWorkday = await timeTrackingService.stopTimeSession(workdaySession.id);
      expect(completedWorkday.duration).toBe(totalWorkDuration);

      // Step 7: Complete remaining habits
      const remainingHabit = habits[2]; // Goal review
      testFramework.stub(testFramework.mocks.get('database')!, 'completeHabit', {
        returnValue: Promise.resolve({
          ...remainingHabit,
          current: remainingHabit.current + 1,
          streak: remainingHabit.streak + 1,
          lastCompleted: new Date(),
          updatedAt: new Date()
        })
      });

      await habitService.completeHabit(remainingHabit.id);
    });
  });

  describe('Goal Achievement Workflow', () => {
    it('should handle complete goal achievement process', async () => {
      // Step 1: Create long-term goal
      const goalData = {
        title: 'Learn Advanced TypeScript',
        description: 'Master advanced TypeScript features and patterns',
        type: 'learning' as const,
        priority: 'high' as const,
        targetValue: 100,
        unit: 'hours',
        deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
        milestones: [
          { title: 'Complete basic course', targetValue: 20, currentValue: 0 },
          { title: 'Build practice projects', targetValue: 40, currentValue: 0 },
          { title: 'Master advanced patterns', targetValue: 20, currentValue: 0 },
          { title: 'Contribute to open source', targetValue: 20, currentValue: 0 }
        ]
      };

      testFramework.stub(testFramework.mocks.get('database')!, 'createGoal', {
        returnValue: Promise.resolve(TestDataGenerator.generateGoal({
          ...goalData,
          userId: testUser.id
        }))
      });

      const goal = await goalService.createGoal(testUser.id, goalData);
      expect(goal.title).toBe(goalData.title);
      expect(goal.milestones).toHaveLength(4);

      // Step 2: Create project to support goal
      const projectData = {
        name: 'TypeScript Mastery Project',
        description: 'Practical projects to learn advanced TypeScript',
        priority: 'high' as const,
        dueDate: goal.deadline,
        ownerId: testUser.id,
        budget: 0
      };

      testFramework.stub(testFramework.mocks.get('database')!, 'createProject', {
        returnValue: Promise.resolve(TestDataGenerator.generateProject(projectData))
      });

      const project = await projectService.createProject(projectData);

      // Step 3: Break down goal into tasks
      const goalTasks = [
        {
          title: 'Complete TypeScript Fundamentals Course',
          description: 'Finish Udemy TypeScript course',
          priority: 'high' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 240, // 4 hours
          tags: ['learning', 'typescript', 'course']
        },
        {
          title: 'Build React + TypeScript Todo App',
          description: 'Create a fully typed todo application',
          priority: 'high' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 480, // 8 hours
          tags: ['typescript', 'react', 'project']
        },
        {
          title: 'Implement Advanced Patterns',
          description: 'Study and implement decorators, mixins, etc.',
          priority: 'medium' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 360, // 6 hours
          tags: ['typescript', 'advanced', 'patterns']
        },
        {
          title: 'Contribute to TypeScript Library',
          description: 'Make PR to open source TypeScript project',
          priority: 'medium' as const,
          projectId: project.id,
          assigneeId: testUser.id,
          estimatedDuration: 300, // 5 hours
          tags: ['typescript', 'open-source', 'contribution']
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

      for (const taskData of goalTasks) {
        const task = await taskService.createTask(taskData);
        tasks.push(task);
      }

      // Step 4: Track progress over time
      let totalHoursLogged = 0;

      for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];

        // Start working on task
        testFramework.stub(testFramework.mocks.get('database')!, 'startTimeSession', {
          returnValue: Promise.resolve({
            id: `goal_session_${task.id}`,
            taskId: task.id,
            userId: testUser.id,
            startTime: new Date(),
            endTime: null,
            duration: 0
          })
        });

        const session = await timeTrackingService.startTimeSession(task.id, testUser.id);

        // Simulate completing the task over multiple sessions
        const sessions = Math.ceil(task.estimatedDuration / 120); // 2-hour sessions
        let taskDuration = 0;

        for (let j = 0; j < sessions; j++) {
          const sessionDuration = Math.min(120, task.estimatedDuration - taskDuration);
          taskDuration += sessionDuration;
          totalHoursLogged += sessionDuration / 60; // Convert to hours

          await TestUtils.wait(100); // Simulate work time
        }

        // Complete the task
        testFramework.stub(testFramework.mocks.get('database')!, 'updateTask', {
          returnValue: Promise.resolve({
            ...task,
            status: 'completed' as const,
            actualDuration: taskDuration,
            updatedAt: new Date()
          })
        });

        await taskService.updateTask(task.id, {
          status: 'completed',
          actualDuration: taskDuration
        });

        // Update goal progress
        const milestoneIndex = Math.floor(i / (tasks.length / goal.milestones.length));
        const progressIncrement = task.estimatedDuration / 60; // Convert to hours

        testFramework.stub(testFramework.mocks.get('database')!, 'updateGoal', {
          returnValue: Promise.resolve({
            ...goal,
            currentValue: Math.min(goal.targetValue, totalHoursLogged),
            progress: Math.min(100, (totalHoursLogged / goal.targetValue) * 100),
            milestones: goal.milestones.map((milestone, index) =>
              index <= milestoneIndex
                ? { ...milestone, currentValue: milestone.targetValue }
                : milestone
            ),
            updatedAt: new Date()
          })
        });

        const updatedGoal = await goalService.updateGoal(goal.id, {
          currentValue: Math.min(goal.targetValue, totalHoursLogged),
          progress: Math.min(100, (totalHoursLogged / goal.targetValue) * 100)
        });

        goal = updatedGoal; // Update local reference
      }

      // Step 5: Verify goal completion
      expect(goal.progress).toBe(100);
      expect(goal.currentValue).toBe(goal.targetValue);
      expect(goal.milestones.every(m => m.currentValue === m.targetValue)).toBe(true);

      // Step 6: Mark goal as completed
      testFramework.stub(testFramework.mocks.get('database')!, 'updateGoal', {
        returnValue: Promise.resolve({
          ...goal,
          status: 'completed' as const,
          updatedAt: new Date()
        })
      });

      const completedGoal = await goalService.updateGoal(goal.id, {
        status: 'completed'
      });

      expect(completedGoal.status).toBe('completed');
    });
  });

  describe('Cross-Service Data Consistency', () => {
    it('should maintain data consistency across services', async () => {
      // Create a user
      const user = TestDataGenerator.generateUser();

      // Create related data
      const project = TestDataGenerator.generateProject({ ownerId: user.id });
      const goal = TestDataGenerator.generateGoal({ userId: user.id });
      const tasks = Array.from({ length: 3 }, () =>
        TestDataGenerator.generateTask({
          assigneeId: user.id,
          projectId: project.id
        })
      );
      const habits = Array.from({ length: 2 }, () =>
        TestDataGenerator.generateHabit()
      );

      // Mock all service methods to return consistent data
      testFramework.stub(testFramework.mocks.get('database')!, 'getTasksByUser', {
        returnValue: Promise.resolve(tasks)
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'getProjectsByUser', {
        returnValue: Promise.resolve([project])
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'getGoalsByUser', {
        returnValue: Promise.resolve([goal])
      });

      testFramework.stub(testFramework.mocks.get('database')!, 'getHabitsByUser', {
        returnValue: Promise.resolve(habits)
      });

      // Verify data consistency
      const userTasks = await taskService.getTasksByUser(user.id);
      const userProjects = await projectService.getProjectsByUser(user.id);
      const userGoals = await goalService.getGoalsByUser(user.id);
      const userHabits = await habitService.getHabitsByUser(user.id);

      // All tasks should belong to the user
      expect(userTasks.every(task => task.assigneeId === user.id)).toBe(true);

      // All projects should be owned by the user
      expect(userProjects.every(project => project.ownerId === user.id)).toBe(true);

      // All goals should belong to the user
      expect(userGoals.every(goal => goal.userId === user.id)).toBe(true);

      // Verify project-task relationships
      const projectTasks = userTasks.filter(task => task.projectId === project.id);
      expect(projectTasks).toHaveLength(tasks.filter(t => t.projectId === project.id).length);

      // Verify cross-references are valid
      for (const task of userTasks) {
        if (task.projectId) {
          const taskProject = userProjects.find(p => p.id === task.projectId);
          expect(taskProject).toBeDefined();
          expect(taskProject?.ownerId).toBe(user.id);
        }
      }
    });
  });

  describe('Performance and Load Testing', () => {
    it('should handle concurrent user operations efficiently', async () => {
      const concurrentUsers = 10;
      const operationsPerUser = 5;

      const startTime = Date.now();

      // Simulate concurrent operations
      const promises = Array.from({ length: concurrentUsers }, async (_, userIndex) => {
        const user = TestDataGenerator.generateUser();
        const userTasks: Task[] = [];

        // Create tasks for this user
        testFramework.stub(testFramework.mocks.get('database')!, 'createTask', {
          implementation: async (taskData: any) => {
            await TestUtils.wait(Math.random() * 10); // Random delay
            const task = TestDataGenerator.generateTask({
              ...taskData,
              assigneeId: user.id
            });
            userTasks.push(task);
            return task;
          }
        });

        // Perform operations for this user
        const userPromises = Array.from({ length: operationsPerUser }, async () => {
          const taskData = {
            title: `Task ${userIndex}-${Math.random()}`,
            description: 'Concurrent operation test',
            priority: 'medium' as const,
            assigneeId: user.id
          };

          return taskService.createTask(taskData);
        });

        return Promise.all(userPromises);
      });

      await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time
      expect(duration).toBeLessThan(5000); // 5 seconds max for concurrent operations
    });

    it('should handle memory efficiently under load', async () => {
      const initialMemory = process.memoryUsage();

      // Create many objects
      const objects = Array.from({ length: 1000 }, () => ({
        task: TestDataGenerator.generateTask(),
        project: TestDataGenerator.generateProject(),
        habit: TestDataGenerator.generateHabit(),
        goal: TestDataGenerator.generateGoal()
      }));

      const afterCreationMemory = process.memoryUsage();

      // Clean up
      // (In real scenario, this would trigger garbage collection)
      objects.length = 0;

      const afterCleanupMemory = process.memoryUsage();

      // Memory usage should be reasonable
      const memoryIncrease = afterCreationMemory.heapUsed - initialMemory.heapUsed;
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024); // 50MB max increase

      // Memory should be reclaimed (approximately)
      const memoryAfterCleanup = afterCleanupMemory.heapUsed;
      expect(memoryAfterCleanup).toBeLessThan(afterCreationMemory.heapUsed);
    });
  });
});
