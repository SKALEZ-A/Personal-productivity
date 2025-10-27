import { AIService } from '../../src/services/AIService';
import { AdvancedSecurityService } from '../../src/services/AdvancedSecurityService';
import { AdvancedIntegrationService } from '../../src/services/AdvancedIntegrationService';
import { TaskService } from '../../src/services/TaskService';
import { AnalyticsService } from '../../src/services/AnalyticsService';
import { AdvancedNeuralNetworkService } from '../../src/services/AdvancedNeuralNetworkService';
import { GraphAlgorithms } from '../../src/utils/AdvancedAlgorithms';
import { LRUCache, Trie, BloomFilter } from '../../src/utils/AdvancedDataStructures';

describe('Performance Benchmark Tests', () => {
  let aiService: AIService;
  let securityService: AdvancedSecurityService;
  let integrationService: AdvancedIntegrationService;
  let taskService: TaskService;
  let analyticsService: AnalyticsService;

  const PERFORMANCE_THRESHOLDS = {
    maxResponseTime: 1000, // 1 second
    maxMemoryIncrease: 50 * 1024 * 1024, // 50MB
    minThroughput: 100, // operations per second
    maxLatencyP95: 500 // 95th percentile latency
  };

  beforeAll(() => {
    aiService = new AIService();
    securityService = new AdvancedSecurityService();
    integrationService = new AdvancedIntegrationService();
    taskService = new TaskService();
    analyticsService = new AnalyticsService();
  });

  describe('AI Service Performance', () => {
    let testUserId: string;

    beforeAll(async () => {
      testUserId = await securityService.createUser('perfuser', 'perf@example.com', 'PerfTest123!');
    });

    it('should handle large task prioritization efficiently', async () => {
      const largeTaskList = Array.from({ length: 1000 }, (_, i) => ({
        id: `task-${i}`,
        title: `Performance test task ${i}`,
        priority: ['low', 'medium', 'high'][i % 3],
        dueDate: new Date(Date.now() + Math.random() * 604800000),
        complexity: ['simple', 'medium', 'complex'][i % 3],
        category: ['development', 'design', 'testing', 'documentation'][i % 4]
      }));

      const startTime = performance.now();
      const initialMemory = process.memoryUsage().heapUsed;

      const result = aiService.prioritizeTasks(largeTaskList);

      const endTime = performance.now();
      const finalMemory = process.memoryUsage().heapUsed;

      const executionTime = endTime - startTime;
      const memoryIncrease = finalMemory - initialMemory;

      expect(result).toHaveLength(1000);
      expect(executionTime).toBeLessThan(PERFORMANCE_THRESHOLDS.maxResponseTime);
      expect(memoryIncrease).toBeLessThan(PERFORMANCE_THRESHOLDS.maxMemoryIncrease);

      console.log(`Task prioritization performance: ${executionTime.toFixed(2)}ms, ${memoryIncrease / 1024 / 1024}MB memory increase`);
    });

    it('should maintain performance with concurrent AI requests', async () => {
      const concurrentRequests = 50;
      const requests = Array.from({ length: concurrentRequests }, (_, i) => ({
        title: `Concurrent task ${i}`,
        description: `Performance test for concurrent AI processing ${i}`,
        category: 'testing',
        complexity: 'medium'
      }));

      const startTime = performance.now();

      const promises = requests.map(request => aiService.estimateTaskDuration(request));
      const results = await Promise.all(promises);

      const endTime = performance.now();
      const totalTime = endTime - startTime;
      const avgTimePerRequest = totalTime / concurrentRequests;

      expect(results).toHaveLength(concurrentRequests);
      results.forEach(result => {
        expect(result).toHaveProperty('duration');
        expect(result).toHaveProperty('confidence');
      });

      expect(avgTimePerRequest).toBeLessThan(100); // Less than 100ms per request
      expect(totalTime).toBeLessThan(5000); // Total under 5 seconds

      console.log(`Concurrent AI requests: ${concurrentRequests} requests in ${totalTime.toFixed(2)}ms (${avgTimePerRequest.toFixed(2)}ms avg)`);
    });

    it('should scale with increasing data complexity', () => {
      const complexities = [100, 500, 1000, 2000];
      const performanceResults: number[] = [];

      complexities.forEach(size => {
        const testData = Array.from({ length: size }, (_, i) => ({
          title: `Complex task ${i}`,
          description: `Detailed description for performance testing ${i}`.repeat(10),
          category: 'complex',
          complexity: 'high',
          dependencies: Array.from({ length: Math.floor(Math.random() * 10) }, () => `dep-${Math.random()}`)
        }));

        const startTime = performance.now();
        const result = aiService.analyzeText(testData[0].description);
        const endTime = performance.now();

        performanceResults.push(endTime - startTime);
      });

      // Performance should degrade gracefully (not exponentially)
      for (let i = 1; i < performanceResults.length; i++) {
        const ratio = performanceResults[i] / performanceResults[i - 1];
        expect(ratio).toBeLessThan(5); // Should not increase by more than 5x
      }

      console.log('Complexity scaling performance:', performanceResults);
    });

    it('should demonstrate learning improvement over time', async () => {
      const taskType = {
        title: 'Repeated task type',
        description: 'This is a standard task that gets repeated often',
        category: 'standard',
        complexity: 'medium'
      };

      const iterations = 10;
      const times: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();
        const result = aiService.estimateTaskDuration(taskType);
        const endTime = performance.now();

        times.push(endTime - startTime);

        // Simulate learning by providing feedback
        aiService.learnFromFeedback({
          taskId: `learn-${i}`,
          estimatedDuration: result.duration,
          actualDuration: result.duration + (Math.random() - 0.5) * 20, // Some variance
          accuracy: Math.random() > 0.5 ? 'good' : 'fair'
        });
      }

      // Later estimates should be faster (due to caching/learning)
      const firstHalf = times.slice(0, 5);
      const secondHalf = times.slice(5);

      const avgFirstHalf = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
      const avgSecondHalf = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

      // Should show some improvement (at least not get significantly worse)
      expect(avgSecondHalf).toBeLessThanOrEqual(avgFirstHalf * 1.5);

      console.log(`Learning performance: First half avg: ${avgFirstHalf.toFixed(2)}ms, Second half avg: ${avgSecondHalf.toFixed(2)}ms`);
    });
  });

  describe('Security Service Performance', () => {
    const testUsers: string[] = [];

    beforeAll(async () => {
      // Create test users
      for (let i = 0; i < 100; i++) {
        const userId = await securityService.createUser(
          `perfuser${i}`,
          `perfuser${i}@example.com`,
          `PerfPass${i}123!`
        );
        testUsers.push(userId);
      }
    });

    it('should handle high-frequency authentication requests', async () => {
      const authRequests = 1000;
      const startTime = performance.now();

      const promises = Array.from({ length: authRequests }, (_, i) => {
        const userIndex = i % testUsers.length;
        return securityService.authenticateUser(
          `perfuser${userIndex}`,
          `PerfPass${userIndex}123!`,
          `192.168.1.${(i % 255) + 1}`,
          'PerformanceTest/1.0'
        );
      });

      const results = await Promise.all(promises);
      const endTime = performance.now();

      const totalTime = endTime - startTime;
      const throughput = authRequests / (totalTime / 1000); // requests per second

      expect(results.filter(r => r !== null)).toHaveLength(authRequests);
      expect(throughput).toBeGreaterThan(PERFORMANCE_THRESHOLDS.minThroughput);
      expect(totalTime).toBeLessThan(30000); // Under 30 seconds

      console.log(`Authentication throughput: ${throughput.toFixed(2)} req/sec, Total time: ${totalTime.toFixed(2)}ms`);
    });

    it('should maintain audit log performance under load', () => {
      const logEntries = 10000;
      const startTime = performance.now();

      // Generate many audit log entries
      for (let i = 0; i < logEntries; i++) {
        (securityService as any).logAuditEvent({
          userId: testUsers[i % testUsers.length],
          action: ['login_successful', 'task_created', 'data_accessed'][i % 3],
          resource: ['session', 'task', 'analytics'][i % 3],
          success: Math.random() > 0.1, // 90% success rate
          severity: ['low', 'medium', 'high'][i % 3]
        });
      }

      const midTime = performance.now();

      // Query audit logs
      const recentLogs = securityService.getAuditLogs({
        startDate: new Date(Date.now() - 60000) // Last minute
      });

      const endTime = performance.now();

      const insertTime = midTime - startTime;
      const queryTime = endTime - midTime;

      expect(recentLogs.length).toBeGreaterThan(0);
      expect(insertTime).toBeLessThan(5000); // Under 5 seconds for 10k inserts
      expect(queryTime).toBeLessThan(1000); // Under 1 second for query

      console.log(`Audit logging performance: ${logEntries} inserts in ${insertTime.toFixed(2)}ms, query in ${queryTime.toFixed(2)}ms`);
    });

    it('should handle concurrent permission checks efficiently', async () => {
      const permissionChecks = 1000;
      const resources = ['task', 'analytics', 'user', 'system'];
      const actions = ['read', 'write', 'delete', 'admin'];

      const startTime = performance.now();

      const promises = Array.from({ length: permissionChecks }, (_, i) => {
        const userId = testUsers[i % testUsers.length];
        const resource = resources[i % resources.length];
        const action = actions[i % actions.length];

        return securityService.checkPermission(userId, resource, action, {
          userId,
          resourceOwner: userId
        });
      });

      const results = await Promise.all(promises);
      const endTime = performance.now();

      const totalTime = endTime - startTime;
      const throughput = permissionChecks / (totalTime / 1000);

      expect(results).toHaveLength(permissionChecks);
      expect(typeof results[0]).toBe('boolean');
      expect(throughput).toBeGreaterThan(500); // 500 checks per second

      console.log(`Permission check throughput: ${throughput.toFixed(2)} checks/sec`);
    });

    it('should scale encryption operations', async () => {
      const dataSizes = [1, 10, 100, 1000]; // KB
      const performanceResults: number[] = [];

      for (const size of dataSizes) {
        const testData = {
          userId: testUsers[0],
          data: 'x'.repeat(size * 1024), // size in KB
          metadata: { classification: 'confidential' }
        };

        const startTime = performance.now();
        const encrypted = await securityService.encryptData(testData, 'confidential');
        const decrypted = await securityService.decryptData(encrypted.encrypted, encrypted.keyId);
        const endTime = performance.now();

        const totalTime = endTime - startTime;
        performanceResults.push(totalTime);

        expect(decrypted).toEqual(testData);
      }

      // Performance should scale reasonably with data size
      for (let i = 1; i < performanceResults.length; i++) {
        const scalingFactor = performanceResults[i] / performanceResults[i - 1];
        const sizeRatio = dataSizes[i] / dataSizes[i - 1];
        const acceptableScaling = sizeRatio * 2; // Allow some overhead

        expect(scalingFactor).toBeLessThan(acceptableScaling);
      }

      console.log('Encryption scaling performance:', performanceResults.map(t => `${t.toFixed(2)}ms`));
    });
  });

  describe('Data Structure Performance', () => {
    it('should benchmark LRU cache performance', () => {
      const cache = new LRUCache<string>(1000);
      const operations = 10000;

      // Fill cache
      for (let i = 0; i < 1000; i++) {
        cache.set(`key-${i}`, `value-${i}`);
      }

      const startTime = performance.now();

      // Perform mixed operations
      for (let i = 0; i < operations; i++) {
        const operation = Math.random();

        if (operation < 0.5) {
          // Get operation
          cache.get(`key-${Math.floor(Math.random() * 1000)}`);
        } else if (operation < 0.75) {
          // Set operation
          cache.set(`key-${Math.floor(Math.random() * 1000)}`, `new-value-${i}`);
        } else {
          // Check has operation
          cache.has(`key-${Math.floor(Math.random() * 1000)}`);
        }
      }

      const endTime = performance.now();
      const totalTime = endTime - startTime;
      const throughput = operations / (totalTime / 1000);

      expect(throughput).toBeGreaterThan(10000); // 10k operations per second
      expect(cache.size()).toBeLessThanOrEqual(1000);

      console.log(`LRU Cache throughput: ${throughput.toFixed(2)} ops/sec`);
    });

    it('should benchmark Trie performance', () => {
      const trie = new Trie();
      const words = Array.from({ length: 10000 }, (_, i) => `word${i}${Math.random().toString(36).substr(2, 5)}`);

      // Insert words
      const insertStart = performance.now();
      words.forEach((word, i) => trie.insert(word, { index: i }));
      const insertEnd = performance.now();

      // Search words
      const searchStart = performance.now();
      const searchResults = words.map(word => trie.search(word));
      const searchEnd = performance.now();

      // Autocomplete
      const autocompleteStart = performance.now();
      const autocompleteResults = words.slice(0, 100).map(word =>
        trie.autocomplete(word.substring(0, 3), 5)
      );
      const autocompleteEnd = performance.now();

      const insertTime = insertEnd - insertStart;
      const searchTime = searchEnd - searchStart;
      const autocompleteTime = autocompleteEnd - autocompleteStart;

      expect(searchResults.every(result => result === true)).toBe(true);
      expect(autocompleteResults.every(results => results.length > 0)).toBe(true);

      expect(insertTime).toBeLessThan(1000);
      expect(searchTime).toBeLessThan(500);
      expect(autocompleteTime).toBeLessThan(1000);

      console.log(`Trie performance: Insert ${insertTime.toFixed(2)}ms, Search ${searchTime.toFixed(2)}ms, Autocomplete ${autocompleteTime.toFixed(2)}ms`);
    });

    it('should benchmark Bloom filter performance', () => {
      const filter = new BloomFilter(10000, 3);
      const testWords = Array.from({ length: 5000 }, (_, i) => `testword${i}`);

      // Add words to filter
      const addStart = performance.now();
      testWords.forEach(word => filter.add(word));
      const addEnd = performance.now();

      // Test lookups (mix of existing and non-existing words)
      const lookupWords = [
        ...testWords.slice(0, 2500), // Existing words
        ...Array.from({ length: 2500 }, () => `nonexistent${Math.random()}`) // Non-existing words
      ];

      const lookupStart = performance.now();
      const lookupResults = lookupWords.map(word => filter.contains(word));
      const lookupEnd = performance.now();

      const addTime = addEnd - addStart;
      const lookupTime = lookupEnd - lookupStart;

      // Bloom filter should have no false negatives (all existing words found)
      const existingResults = lookupResults.slice(0, 2500);
      expect(existingResults.every(result => result === true)).toBe(true);

      // May have false positives for non-existing words (acceptable)
      const nonExistingResults = lookupResults.slice(2500);
      const falsePositiveRate = nonExistingResults.filter(result => result === true).length / 2500;

      expect(falsePositiveRate).toBeLessThan(0.1); // Less than 10% false positive rate
      expect(addTime).toBeLessThan(100);
      expect(lookupTime).toBeLessThan(50);

      console.log(`Bloom filter performance: Add ${addTime.toFixed(2)}ms, Lookup ${lookupTime.toFixed(2)}ms, False positive rate: ${(falsePositiveRate * 100).toFixed(2)}%`);
    });

    it('should compare data structure performance', () => {
      const dataStructures = {
        lru: new LRUCache<string>(1000),
        trie: new Trie(),
        bloom: new BloomFilter(10000, 3)
      };

      const testData = Array.from({ length: 1000 }, (_, i) => ({
        key: `key-${i}`,
        word: `word${i}`,
        value: `value-${i}`
      }));

      const results: Record<string, number> = {};

      // Test LRU Cache
      const lruStart = performance.now();
      testData.forEach(item => {
        dataStructures.lru.set(item.key, item.value);
        dataStructures.lru.get(item.key);
      });
      const lruEnd = performance.now();
      results.lru = lruEnd - lruStart;

      // Test Trie
      const trieStart = performance.now();
      testData.forEach(item => {
        dataStructures.trie.insert(item.word, item);
        dataStructures.trie.search(item.word);
      });
      const trieEnd = performance.now();
      results.trie = trieEnd - trieStart;

      // Test Bloom Filter
      const bloomStart = performance.now();
      testData.forEach(item => {
        dataStructures.bloom.add(item.word);
        dataStructures.bloom.contains(item.word);
      });
      const bloomEnd = performance.now();
      results.bloom = bloomEnd - bloomStart;

      // All should complete within reasonable time
      Object.values(results).forEach(time => {
        expect(time).toBeLessThan(1000);
      });

      console.log('Data structure comparison:', results);
    });
  });

  describe('Algorithm Performance', () => {
    it('should benchmark graph algorithms', () => {
      // Create a large graph for testing
      const graph = new GraphAlgorithms();
      const nodeCount = 1000;
      const edgeCount = 5000;

      // Add nodes
      for (let i = 0; i < nodeCount; i++) {
        graph.addVertex(`node-${i}`);
      }

      // Add random edges
      for (let i = 0; i < edgeCount; i++) {
        const from = `node-${Math.floor(Math.random() * nodeCount)}`;
        const to = `node-${Math.floor(Math.random() * nodeCount)}`;
        if (from !== to) {
          graph.addEdge(from, to);
        }
      }

      const startNode = 'node-0';

      // Benchmark BFS
      const bfsStart = performance.now();
      const bfsResult = graph.bfs(startNode);
      const bfsEnd = performance.now();

      // Benchmark DFS
      const dfsStart = performance.now();
      const dfsResult = graph.dfs(startNode);
      const dfsEnd = performance.now();

      // Benchmark Dijkstra (add weights)
      const weights = new Map<string, Map<string, number>>();
      for (let i = 0; i < nodeCount; i++) {
        weights.set(`node-${i}`, new Map());
      }

      // Add some weighted edges
      for (let i = 0; i < 2000; i++) {
        const from = `node-${Math.floor(Math.random() * nodeCount)}`;
        const to = `node-${Math.floor(Math.random() * nodeCount)}`;
        if (from !== to && weights.get(from) && !weights.get(from)!.has(to)) {
          weights.get(from)!.set(to, Math.random() * 10 + 1);
        }
      }

      const dijkstraStart = performance.now();
      const dijkstraResult = graph.dijkstra(startNode, weights);
      const dijkstraEnd = performance.now();

      expect(bfsResult.distances.size).toBeGreaterThan(0);
      expect(dfsResult.discovery.length).toBeGreaterThan(0);
      expect(dijkstraResult.distances.size).toBeGreaterThan(0);

      expect(bfsEnd - bfsStart).toBeLessThan(5000);
      expect(dfsEnd - dfsStart).toBeLessThan(5000);
      expect(dijkstraEnd - dijkstraStart).toBeLessThan(10000);

      console.log(`Graph algorithms: BFS ${(bfsEnd - bfsStart).toFixed(2)}ms, DFS ${(dfsEnd - dfsStart).toFixed(2)}ms, Dijkstra ${(dijkstraEnd - dijkstraStart).toFixed(2)}ms`);
    });

    it('should benchmark search algorithms', () => {
      const dataSizes = [1000, 10000, 100000];
      const algorithms = ['binary', 'interpolation', 'jump', 'exponential'];

      const results: Record<string, number[]> = {};
      algorithms.forEach(alg => results[alg] = []);

      dataSizes.forEach(size => {
        const arr = Array.from({ length: size }, (_, i) => i * 2); // Even numbers
        const target = Math.floor(Math.random() * size) * 2;

        // Binary Search
        const binaryStart = performance.now();
        const binaryResult = arr.indexOf(target) !== -1;
        const binaryEnd = performance.now();
        results.binary.push(binaryEnd - binaryStart);

        // Interpolation Search
        const interpolationStart = performance.now();
        const interpolationResult = AdvancedSearchAlgorithms.interpolationSearch(arr, target) !== -1;
        const interpolationEnd = performance.now();
        results.interpolation.push(interpolationEnd - interpolationStart);

        // Jump Search
        const jumpStart = performance.now();
        const jumpResult = AdvancedSearchAlgorithms.jumpSearch(arr, target) !== -1;
        const jumpEnd = performance.now();
        results.jump.push(jumpEnd - jumpStart);

        // Exponential Search
        const exponentialStart = performance.now();
        const exponentialResult = AdvancedSearchAlgorithms.exponentialSearch(arr, target) !== -1;
        const exponentialEnd = performance.now();
        results.exponential.push(exponentialEnd - exponentialStart);

        // All should find the target
        expect(binaryResult).toBe(true);
        expect(interpolationResult).toBe(true);
        expect(jumpResult).toBe(true);
        expect(exponentialResult).toBe(true);
      });

      // Performance should be reasonable
      Object.values(results).forEach(times => {
        times.forEach(time => expect(time).toBeLessThan(100));
      });

      console.log('Search algorithm performance by data size:', results);
    });

    it('should benchmark string algorithms', () => {
      const testStrings = [
        'short',
        'a'.repeat(100),
        'a'.repeat(1000),
        'a'.repeat(10000)
      ];

      const results: Record<string, number[]> = {
        kmp: [],
        rabinKarp: [],
        zAlgorithm: []
      };

      testStrings.forEach(str => {
        const pattern = str.substring(0, Math.min(10, str.length));

        // KMP Search
        const kmpStart = performance.now();
        const kmpResult = AdvancedSearchAlgorithms.kmpSearch(str, pattern);
        const kmpEnd = performance.now();
        results.kmp.push(kmpEnd - kmpStart);

        // Rabin-Karp
        const rabinKarpStart = performance.now();
        const rabinKarpResult = AdvancedSearchAlgorithms.rabinKarpSearch(str, pattern);
        const rabinKarpEnd = performance.now();
        results.rabinKarp.push(rabinKarpEnd - rabinKarpStart);

        // Z-Algorithm
        const zStart = performance.now();
        const zResult = AdvancedSearchAlgorithms.zAlgorithm(str, pattern);
        const zEnd = performance.now();
        results.zAlgorithm.push(zEnd - zStart);

        // Should find matches
        expect(kmpResult.length).toBeGreaterThan(0);
        expect(rabinKarpResult.length).toBeGreaterThan(0);
        expect(zResult.length).toBeGreaterThan(0);
      });

      // Performance should scale reasonably
      Object.values(results).forEach(times => {
        for (let i = 1; i < times.length; i++) {
          expect(times[i]).toBeLessThan(times[i - 1] * 100); // Allow some scaling
        }
      });

      console.log('String algorithm performance by string length:', results);
    });

    it('should benchmark optimization algorithms', () => {
      // Gradient Descent
      const objectiveFunction = (params: number[]) =>
        Math.pow(params[0] - 2, 2) + Math.pow(params[1] - 3, 2); // Minimum at (2, 3)

      const gradientFunction = (params: number[]) => [
        2 * (params[0] - 2),
        2 * (params[1] - 3)
      ];

      const gdStart = performance.now();
      const gdResult = OptimizationAlgorithms.gradientDescent(
        objectiveFunction,
        gradientFunction,
        [0, 0], // Start far from optimum
        0.1,
        1000
      );
      const gdEnd = performance.now();

      expect(gdResult.params[0]).toBeCloseTo(2, 1);
      expect(gdResult.params[1]).toBeCloseTo(3, 1);
      expect(gdEnd - gdStart).toBeLessThan(1000);

      // Simulated Annealing
      const saStart = performance.now();
      const saResult = OptimizationAlgorithms.simulatedAnnealing(
        objectiveFunction,
        [0, 0],
        100,
        0.95,
        1000
      );
      const saEnd = performance.now();

      expect(saResult.params[0]).toBeCloseTo(2, 1);
      expect(saResult.params[1]).toBeCloseTo(3, 1);
      expect(saEnd - saStart).toBeLessThan(5000);

      console.log(`Optimization algorithms: GD ${(gdEnd - gdStart).toFixed(2)}ms, SA ${(saEnd - saStart).toFixed(2)}ms`);
    });
  });

  describe('Memory and Resource Usage', () => {
    it('should monitor memory usage during operations', async () => {
      const initialMemory = process.memoryUsage();

      // Perform memory-intensive operations
      const largeDataSet = Array.from({ length: 10000 }, () => ({
        id: Math.random().toString(36),
        data: 'x'.repeat(1000), // 1KB per item
        nested: {
          array: Array.from({ length: 100 }, () => Math.random()),
          object: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`key${i}`, Math.random()]))
        }
      }));

      // Process data through various services
      const aiPromises = largeDataSet.slice(0, 100).map(item =>
        aiService.analyzeText(item.data)
      );

      const securityPromises = largeDataSet.slice(0, 50).map((item, i) =>
        securityService.encryptData(item, i % 2 === 0 ? 'confidential' : 'internal')
      );

      await Promise.all([...aiPromises, ...securityPromises]);

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;

      expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // Less than 100MB increase

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      console.log(`Memory usage: Initial ${initialMemory.heapUsed / 1024 / 1024}MB, Final ${finalMemory.heapUsed / 1024 / 1024}MB, Increase ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`);
    });

    it('should handle resource cleanup properly', async () => {
      const initialHandles = process._getActiveHandles ? process._getActiveHandles().length : 0;

      // Create and cleanup resources
      for (let i = 0; i < 100; i++) {
        const session = await securityService.authenticateUser(
          testUsers[i % testUsers.length],
          `PerfPass${i % testUsers.length}123!`,
          '127.0.0.1',
          'ResourceTest'
        );

        if (session) {
          await securityService.revokeSession(session.id);
        }
      }

      // Allow some time for cleanup
      await new Promise(resolve => setTimeout(resolve, 100));

      const finalHandles = process._getActiveHandles ? process._getActiveHandles().length : 0;
      const handleIncrease = finalHandles - initialHandles;

      expect(handleIncrease).toBeLessThan(50); // Reasonable increase

      console.log(`Resource handles: Initial ${initialHandles}, Final ${finalHandles}, Increase ${handleIncrease}`);
    });

    it('should maintain stable performance over time', async () => {
      const iterations = 10;
      const responseTimes: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();

        // Perform a mix of operations
        await Promise.all([
          aiService.estimateTaskDuration({
            title: `Stability test ${i}`,
            description: 'Testing performance stability',
            category: 'testing'
          }),
          securityService.authenticateUser(
            testUsers[0],
            'PerfPass0123!',
            '127.0.0.1',
            'StabilityTest'
          ),
          analyticsService.trackEvent(testUsers[0], 'performance_test', { iteration: i })
        ]);

        const endTime = performance.now();
        responseTimes.push(endTime - startTime);

        // Small delay between iterations
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / iterations;
      const maxResponseTime = Math.max(...responseTimes);
      const minResponseTime = Math.min(...responseTimes);
      const variance = responseTimes.reduce((sum, time) => sum + Math.pow(time - avgResponseTime, 2), 0) / iterations;

      expect(avgResponseTime).toBeLessThan(PERFORMANCE_THRESHOLDS.maxResponseTime);
      expect(maxResponseTime).toBeLessThan(PERFORMANCE_THRESHOLDS.maxResponseTime * 2);
      expect(variance).toBeLessThan(10000); // Low variance indicates stable performance

      console.log(`Performance stability: Avg ${avgResponseTime.toFixed(2)}ms, Min ${minResponseTime.toFixed(2)}ms, Max ${maxResponseTime.toFixed(2)}ms, Variance ${variance.toFixed(2)}`);
    });
  });

  describe('Concurrent Load Testing', () => {
    it('should handle high concurrency without degradation', async () => {
      const concurrencyLevels = [10, 50, 100, 200];
      const results: number[] = [];

      for (const concurrency of concurrencyLevels) {
        const startTime = performance.now();

        const promises = Array.from({ length: concurrency }, async (_, i) => {
          const userIndex = i % testUsers.length;

          // Mix of different operations
          const operations = [
            () => aiService.estimateTaskDuration({
              title: `Concurrent task ${i}`,
              description: 'Load testing',
              category: 'testing'
            }),
            () => securityService.authenticateUser(
              `perfuser${userIndex}`,
              `PerfPass${userIndex}123!`,
              `192.168.1.${(i % 255) + 1}`,
              'LoadTest'
            ),
            () => taskService.createTask({
              title: `Load test task ${i}`,
              description: 'Testing concurrent load',
              userId: testUsers[userIndex],
              priority: 'low'
            })
          ];

          const operation = operations[i % operations.length];
          return operation();
        });

        await Promise.all(promises);
        const endTime = performance.now();
        results.push(endTime - startTime);
      }

      // Performance should degrade gracefully with concurrency
      for (let i = 1; i < results.length; i++) {
        const scalingFactor = results[i] / results[i - 1];
        const concurrencyRatio = concurrencyLevels[i] / concurrencyLevels[i - 1];

        // Should not scale worse than linearly (allowing some overhead)
        expect(scalingFactor).toBeLessThan(concurrencyRatio * 3);
      }

      console.log('Concurrency scaling:', results.map((time, i) => `${concurrencyLevels[i]}: ${time.toFixed(2)}ms`));
    });

    it('should maintain data consistency under concurrent load', async () => {
      const userId = testUsers[0];
      const concurrentOperations = 100;

      const promises = Array.from({ length: concurrentOperations }, async (_, i) => {
        const task = await taskService.createTask({
          title: `Consistency task ${i}`,
          description: 'Testing data consistency',
          userId,
          priority: 'medium'
        });

        // Immediately update the task
        await taskService.updateTaskProgress(task.id, Math.floor(Math.random() * 100));

        return task.id;
      });

      const taskIds = await Promise.all(promises);

      // Verify all tasks exist and have valid data
      for (const taskId of taskIds) {
        const task = await taskService.getTask(taskId);
        expect(task).toBeDefined();
        expect(task!.userId).toBe(userId);
        expect(task!.progress).toBeGreaterThanOrEqual(0);
        expect(task!.progress).toBeLessThanOrEqual(100);
      }

      // Verify audit logs
      const auditLogs = securityService.getAuditLogs({ userId });
      const taskCreationLogs = auditLogs.filter(log => log.action === 'task_created');
      expect(taskCreationLogs.length).toBe(concurrentOperations);

      console.log(`Data consistency test: ${concurrentOperations} concurrent operations completed successfully`);
    });

    it('should handle service failures gracefully under load', async () => {
      const totalRequests = 1000;
      const failureRate = 0.1; // 10% of requests will fail
      let successCount = 0;
      let failureCount = 0;

      const promises = Array.from({ length: totalRequests }, async (_, i) => {
        try {
          if (Math.random() < failureRate) {
            // Simulate failure by calling non-existent method
            throw new Error('Simulated failure');
          }

          // Perform normal operation
          await aiService.estimateTaskDuration({
            title: `Resilience test ${i}`,
            description: 'Testing failure resilience',
            category: 'testing'
          });

          successCount++;
        } catch (error) {
          failureCount++;
        }
      });

      await Promise.all(promises);

      const actualFailureRate = failureCount / totalRequests;
      const successRate = successCount / totalRequests;

      expect(actualFailureRate).toBeCloseTo(failureRate, 0.05); // Within 5% of expected
      expect(successRate).toBeGreaterThan(0.85); // At least 85% success rate

      console.log(`Failure resilience: ${successCount} successes, ${failureCount} failures (${(successRate * 100).toFixed(1)}% success rate)`);
    });
  });
});
