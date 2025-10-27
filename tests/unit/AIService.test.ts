import { AIService } from '../../src/services/AIService';
import { AdvancedNeuralNetworkService } from '../../src/services/AdvancedNeuralNetworkService';
import { AdvancedNLPService } from '../../src/services/AdvancedNLPService';

describe('AIService', () => {
  let aiService: AIService;
  let mockNeuralNetwork: jest.Mocked<AdvancedNeuralNetworkService>;
  let mockNLPService: jest.Mocked<AdvancedNLPService>;

  beforeEach(() => {
    mockNeuralNetwork = {
      predict: jest.fn(),
      train: jest.fn(),
      saveModel: jest.fn(),
      loadModel: jest.fn(),
    } as any;

    mockNLPService = {
      analyzeText: jest.fn(),
      classifyIntent: jest.fn(),
      generateResponse: jest.fn(),
    } as any;

    aiService = new AIService();
    // Mock the internal services
    (aiService as any).neuralNetwork = mockNeuralNetwork;
    (aiService as any).nlpService = mockNLPService;
  });

  describe('Task Prioritization', () => {
    it('should prioritize tasks based on urgency and importance', () => {
      const tasks = [
        { id: '1', title: 'Urgent bug fix', priority: 'high', dueDate: new Date() },
        { id: '2', title: 'Feature request', priority: 'medium', dueDate: new Date(Date.now() + 86400000) },
        { id: '3', title: 'Documentation', priority: 'low', dueDate: new Date(Date.now() + 604800000) }
      ];

      mockNeuralNetwork.predict.mockReturnValue({
        prediction: [0.9, 0.7, 0.3],
        confidence: 0.85,
        probabilities: [0.9, 0.7, 0.3],
        featureImportance: new Map()
      });

      const result = aiService.prioritizeTasks(tasks);

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe('1'); // Most urgent should be first
      expect(mockNeuralNetwork.predict).toHaveBeenCalled();
    });

    it('should handle empty task list', () => {
      const result = aiService.prioritizeTasks([]);
      expect(result).toEqual([]);
    });

    it('should consider deadline proximity in prioritization', () => {
      const tasks = [
        { id: '1', title: 'Task due tomorrow', priority: 'medium', dueDate: new Date(Date.now() + 86400000) },
        { id: '2', title: 'Task due next week', priority: 'high', dueDate: new Date(Date.now() + 604800000) }
      ];

      mockNeuralNetwork.predict.mockReturnValue({
        prediction: [0.8, 0.6],
        confidence: 0.75,
        probabilities: [0.8, 0.6],
        featureImportance: new Map()
      });

      const result = aiService.prioritizeTasks(tasks);

      expect(result[0].id).toBe('1'); // Closer deadline should rank higher
    });
  });

  describe('Time Estimation', () => {
    it('should estimate task duration based on historical data', () => {
      const task = {
        title: 'Write unit tests',
        description: 'Create comprehensive unit tests for the authentication module',
        category: 'development',
        complexity: 'medium'
      };

      mockNeuralNetwork.predict.mockReturnValue({
        prediction: [120], // 120 minutes
        confidence: 0.8,
        probabilities: [120],
        featureImportance: new Map([['complexity', 0.6], ['category', 0.3]])
      });

      const estimate = aiService.estimateTaskDuration(task);

      expect(estimate.duration).toBe(120);
      expect(estimate.confidence).toBe(0.8);
      expect(estimate.unit).toBe('minutes');
    });

    it('should handle complex tasks with high uncertainty', () => {
      const complexTask = {
        title: 'Implement machine learning pipeline',
        description: 'Build end-to-end ML pipeline with data preprocessing, model training, and deployment',
        category: 'ml',
        complexity: 'high'
      };

      mockNeuralNetwork.predict.mockReturnValue({
        prediction: [480], // 8 hours
        confidence: 0.6,
        probabilities: [480],
        featureImportance: new Map([['complexity', 0.8], ['category', 0.5]])
      });

      const estimate = aiService.estimateTaskDuration(complexTask);

      expect(estimate.duration).toBe(480);
      expect(estimate.confidence).toBe(0.6);
      expect(estimate.range).toBeDefined();
    });
  });

  describe('Productivity Insights', () => {
    it('should generate productivity insights from user data', () => {
      const userData = {
        dailyStats: [
          { date: '2024-01-01', tasksCompleted: 5, focusTime: 240, breaks: 3 },
          { date: '2024-01-02', tasksCompleted: 7, focusTime: 300, breaks: 2 },
          { date: '2024-01-03', tasksCompleted: 3, focusTime: 180, breaks: 4 }
        ],
        preferences: {
          workStartTime: '09:00',
          workEndTime: '17:00',
          preferredTaskDuration: 60
        }
      };

      const insights = aiService.generateProductivityInsights(userData);

      expect(insights).toHaveProperty('peakProductivityHours');
      expect(insights).toHaveProperty('averageTasksPerDay');
      expect(insights).toHaveProperty('focusTimeEfficiency');
      expect(insights).toHaveProperty('recommendations');
      expect(insights.recommendations).toBeInstanceOf(Array);
    });

    it('should identify productivity patterns', () => {
      const timeTrackingData = [
        { hour: 9, productivity: 0.8, tasks: 3 },
        { hour: 10, productivity: 0.9, tasks: 4 },
        { hour: 11, productivity: 0.7, tasks: 2 },
        { hour: 14, productivity: 0.85, tasks: 3 },
        { hour: 15, productivity: 0.75, tasks: 2 }
      ];

      const patterns = aiService.identifyProductivityPatterns(timeTrackingData);

      expect(patterns).toHaveProperty('peakHours');
      expect(patterns).toHaveProperty('slumpHours');
      expect(patterns).toHaveProperty('optimalBreakFrequency');
      expect(patterns.peakHours).toContain(10);
    });

    it('should suggest optimal work schedules', () => {
      const historicalData = {
        workSessions: [
          { startTime: '09:00', duration: 90, productivity: 0.85, dayOfWeek: 1 },
          { startTime: '14:00', duration: 60, productivity: 0.75, dayOfWeek: 1 },
          { startTime: '10:00', duration: 120, productivity: 0.9, dayOfWeek: 2 }
        ]
      };

      const schedule = aiService.suggestOptimalSchedule(historicalData);

      expect(schedule).toHaveProperty('recommendedStartTime');
      expect(schedule).toHaveProperty('recommendedSessionLength');
      expect(schedule).toHaveProperty('breakRecommendations');
      expect(schedule.recommendedStartTime).toBeDefined();
    });
  });

  describe('Smart Scheduling', () => {
    it('should schedule tasks optimally based on user patterns', () => {
      const tasks = [
        { id: '1', title: 'Code review', duration: 60, priority: 'high', category: 'development' },
        { id: '2', title: 'Team meeting', duration: 30, priority: 'medium', category: 'meeting' },
        { id: '3', title: 'Documentation', duration: 90, priority: 'low', category: 'writing' }
      ];

      const userAvailability = {
        workHours: { start: '09:00', end: '17:00' },
        preferredTimes: { meetings: ['10:00', '15:00'], focus: ['09:00', '14:00'] },
        blockedTimes: ['12:00-13:00'] // Lunch break
      };

      const schedule = aiService.createOptimalSchedule(tasks, userAvailability);

      expect(schedule).toHaveProperty('scheduledTasks');
      expect(schedule.scheduledTasks).toHaveLength(3);
      expect(schedule.scheduledTasks[0]).toHaveProperty('scheduledTime');
      expect(schedule.scheduledTasks[0]).toHaveProperty('confidence');
    });

    it('should respect user constraints and preferences', () => {
      const task = { id: '1', title: 'Deep work session', duration: 120, priority: 'high', category: 'development' };
      const constraints = {
        workHours: { start: '09:00', end: '17:00' },
        preferredTimes: { focus: ['09:00', '14:00'] },
        blockedTimes: ['12:00-13:00']
      };

      const scheduledTask = aiService.scheduleSingleTask(task, constraints);

      expect(scheduledTask).toHaveProperty('scheduledTime');
      expect(scheduledTask).toHaveProperty('reasoning');
      // Should not schedule during lunch break
      expect(scheduledTask.scheduledTime).not.toContain('12:00-13:00');
    });

    it('should handle scheduling conflicts', () => {
      const existingTasks = [
        { startTime: '09:00', endTime: '10:00', title: 'Meeting 1' },
        { startTime: '14:00', endTime: '15:00', title: 'Meeting 2' }
      ];

      const newTask = { id: '3', title: 'New task', duration: 60, priority: 'medium' };

      const result = aiService.resolveSchedulingConflict(newTask, existingTasks);

      expect(result).toHaveProperty('suggestedTime');
      expect(result).toHaveProperty('alternatives');
      expect(result).toHaveProperty('conflictAnalysis');
    });
  });

  describe('Context Awareness', () => {
    it('should detect user context and suggest actions', () => {
      const contextData = {
        currentTime: '14:30',
        currentTask: { title: 'Writing documentation', category: 'writing', duration: 45 },
        recentActivities: [
          { type: 'task_completed', time: '14:15', taskId: '1' },
          { type: 'break_taken', time: '14:00', duration: 15 }
        ],
        environmentFactors: {
          noiseLevel: 'quiet',
          location: 'office',
          device: 'laptop'
        }
      };

      const context = aiService.detectUserContext(contextData);

      expect(context).toHaveProperty('focusLevel');
      expect(context).toHaveProperty('energyLevel');
      expect(context).toHaveProperty('suggestedActions');
      expect(context).toHaveProperty('optimalTaskType');
    });

    it('should adapt recommendations based on context', () => {
      const context = {
        timeOfDay: 'afternoon',
        energyLevel: 'low',
        recentBreaks: 1,
        currentStreak: 120 // minutes of continuous work
      };

      const recommendations = aiService.generateContextualRecommendations(context);

      expect(recommendations).toHaveProperty('immediateActions');
      expect(recommendations).toHaveProperty('shortTermGoals');
      expect(recommendations).toHaveProperty('breakSuggestions');
      expect(recommendations.breakSuggestions).toContain('short break');
    });
  });

  describe('Learning and Adaptation', () => {
    it('should learn from user feedback', () => {
      const feedback = {
        taskId: '123',
        estimatedDuration: 60,
        actualDuration: 45,
        accuracy: 'good',
        userRating: 4,
        notes: 'Completed faster than expected'
      };

      aiService.learnFromFeedback(feedback);

      // Verify that the learning was recorded
      expect(aiService.getLearningHistory()).toContainEqual(
        expect.objectContaining({
          type: 'duration_estimate',
          taskId: '123',
          accuracy: 'good'
        })
      );
    });

    it('should improve predictions over time', () => {
      const task = { title: 'Similar task', complexity: 'medium', category: 'development' };

      // First prediction
      mockNeuralNetwork.predict.mockReturnValueOnce({
        prediction: [90],
        confidence: 0.7,
        probabilities: [90],
        featureImportance: new Map()
      });

      const firstEstimate = aiService.estimateTaskDuration(task);

      // After learning from feedback
      aiService.learnFromFeedback({
        taskId: 'learn1',
        estimatedDuration: 90,
        actualDuration: 75,
        accuracy: 'close'
      });

      // Second prediction should be more accurate
      mockNeuralNetwork.predict.mockReturnValueOnce({
        prediction: [82],
        confidence: 0.8,
        probabilities: [82],
        featureImportance: new Map()
      });

      const secondEstimate = aiService.estimateTaskDuration(task);

      expect(secondEstimate.confidence).toBeGreaterThan(firstEstimate.confidence);
    });

    it('should adapt to user preferences', () => {
      const preferences = {
        preferredWorkHours: { start: '08:00', end: '16:00' },
        breakFrequency: 60, // minutes
        taskSwitchingPenalty: 15, // minutes
        focusSessionLength: 90 // minutes
      };

      aiService.adaptToUserPreferences(preferences);

      const schedule = aiService.createOptimalSchedule([], { workHours: preferences.preferredWorkHours });

      expect(schedule).toHaveProperty('workHours');
      expect(schedule.workHours.start).toBe('08:00');
    });
  });

  describe('Error Handling and Resilience', () => {
    it('should handle neural network prediction failures gracefully', () => {
      mockNeuralNetwork.predict.mockImplementation(() => {
        throw new Error('Neural network prediction failed');
      });

      const tasks = [{ id: '1', title: 'Test task', priority: 'medium' }];

      // Should not throw, should return fallback prioritization
      expect(() => aiService.prioritizeTasks(tasks)).not.toThrow();
      const result = aiService.prioritizeTasks(tasks);
      expect(result).toHaveLength(1);
    });

    it('should provide fallback responses when AI services are unavailable', () => {
      mockNLPService.analyzeText.mockImplementation(() => {
        throw new Error('NLP service unavailable');
      });

      const text = 'Schedule a meeting tomorrow at 3 PM';

      // Should not throw, should return basic analysis
      expect(() => aiService.analyzeText(text)).not.toThrow();
      const result = aiService.analyzeText(text);
      expect(result).toHaveProperty('sentiment');
      expect(result).toHaveProperty('intent');
    });

    it('should validate input data and provide meaningful error messages', () => {
      const invalidTask = { id: null, title: '', priority: 'invalid' };

      expect(() => aiService.prioritizeTasks([invalidTask as any])).toThrow();
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large task lists efficiently', () => {
      const largeTaskList = Array.from({ length: 1000 }, (_, i) => ({
        id: `task-${i}`,
        title: `Task ${i}`,
        priority: ['low', 'medium', 'high'][i % 3],
        dueDate: new Date(Date.now() + Math.random() * 604800000)
      }));

      const startTime = Date.now();
      const result = aiService.prioritizeTasks(largeTaskList);
      const endTime = Date.now();

      expect(result).toHaveLength(1000);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should cache frequently used predictions', () => {
      const task = { title: 'Frequent task', category: 'development', complexity: 'medium' };

      // First call
      mockNeuralNetwork.predict.mockReturnValueOnce({
        prediction: [60],
        confidence: 0.8,
        probabilities: [60],
        featureImportance: new Map()
      });

      aiService.estimateTaskDuration(task);

      // Second call with same task should use cache
      aiService.estimateTaskDuration(task);

      // Neural network should only be called once due to caching
      expect(mockNeuralNetwork.predict).toHaveBeenCalledTimes(1);
    });

    it('should optimize memory usage for large datasets', () => {
      const largeDataset = Array.from({ length: 10000 }, () => ({
        features: Array.from({ length: 50 }, () => Math.random()),
        label: Math.random()
      }));

      const initialMemory = process.memoryUsage().heapUsed;

      // Process large dataset
      aiService.processBulkData(largeDataset);

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
    });
  });

  describe('Integration with Other Services', () => {
    it('should integrate with calendar service for scheduling', () => {
      const mockCalendarService = {
        getAvailability: jest.fn().mockReturnValue([
          { start: '09:00', end: '17:00', available: true },
          { start: '12:00', end: '13:00', available: false }
        ]),
        createEvent: jest.fn()
      };

      (aiService as any).calendarService = mockCalendarService;

      const task = { id: '1', title: 'Meeting', duration: 60 };
      const result = aiService.scheduleWithCalendarIntegration(task);

      expect(mockCalendarService.getAvailability).toHaveBeenCalled();
      expect(result).toHaveProperty('scheduledTime');
    });

    it('should integrate with notification service for alerts', () => {
      const mockNotificationService = {
        scheduleNotification: jest.fn(),
        sendImmediateNotification: jest.fn()
      };

      (aiService as any).notificationService = mockNotificationService;

      aiService.scheduleSmartNotification('Task reminder', '14:00');

      expect(mockNotificationService.scheduleNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Task reminder',
          scheduledTime: '14:00'
        })
      );
    });

    it('should integrate with analytics service for insights', () => {
      const mockAnalyticsService = {
        trackEvent: jest.fn(),
        getUserMetrics: jest.fn().mockReturnValue({
          avgTaskCompletionTime: 45,
          productivityScore: 0.85,
          focusTime: 300
        })
      };

      (aiService as any).analyticsService = mockAnalyticsService;

      const insights = aiService.generateAdvancedInsights();

      expect(mockAnalyticsService.getUserMetrics).toHaveBeenCalled();
      expect(insights).toHaveProperty('productivityTrends');
      expect(insights).toHaveProperty('personalizedRecommendations');
    });
  });
});
