// Advanced Algorithms Library
// Comprehensive collection of algorithms for productivity applications

export class GraphAlgorithms {
  private adjacencyList: Map<string, string[]> = new Map();

  addVertex(vertex: string): void {
    if (!this.adjacencyList.has(vertex)) {
      this.adjacencyList.set(vertex, []);
    }
  }

  addEdge(vertex1: string, vertex2: string, directed: boolean = false): void {
    this.addVertex(vertex1);
    this.addVertex(vertex2);

    this.adjacencyList.get(vertex1)!.push(vertex2);

    if (!directed) {
      this.adjacencyList.get(vertex2)!.push(vertex1);
    }
  }

  removeEdge(vertex1: string, vertex2: string): void {
    this.adjacencyList.set(
      vertex1,
      this.adjacencyList.get(vertex1)!.filter(v => v !== vertex2)
    );

    this.adjacencyList.set(
      vertex2,
      this.adjacencyList.get(vertex2)!.filter(v => v !== vertex1)
    );
  }

  // Breadth-First Search
  bfs(startVertex: string): { distances: Map<string, number>; predecessors: Map<string, string | null> } {
    const visited = new Set<string>();
    const queue: string[] = [];
    const distances = new Map<string, number>();
    const predecessors = new Map<string, string | null>();

    visited.add(startVertex);
    queue.push(startVertex);
    distances.set(startVertex, 0);
    predecessors.set(startVertex, null);

    while (queue.length > 0) {
      const currentVertex = queue.shift()!;

      for (const neighbor of this.adjacencyList.get(currentVertex) || []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
          distances.set(neighbor, distances.get(currentVertex)! + 1);
          predecessors.set(neighbor, currentVertex);
        }
      }
    }

    return { distances, predecessors };
  }

  // Depth-First Search
  dfs(startVertex: string): { discovery: string[]; finish: string[] } {
    const visited = new Set<string>();
    const discovery: string[] = [];
    const finish: string[] = [];
    let time = 0;

    const dfsVisit = (vertex: string) => {
      visited.add(vertex);
      time++;
      discovery.push(vertex);

      for (const neighbor of this.adjacencyList.get(vertex) || []) {
        if (!visited.has(neighbor)) {
          dfsVisit(neighbor);
        }
      }

      time++;
      finish.push(vertex);
    };

    dfsVisit(startVertex);

    return { discovery, finish };
  }

  // Dijkstra's Shortest Path Algorithm
  dijkstra(startVertex: string, weights: Map<string, Map<string, number>>): {
    distances: Map<string, number>;
    paths: Map<string, string[]>;
  } {
    const distances = new Map<string, number>();
    const visited = new Set<string>();
    const paths = new Map<string, string[]>();
    const priorityQueue: { vertex: string; distance: number }[] = [];

    // Initialize distances
    for (const vertex of this.adjacencyList.keys()) {
      distances.set(vertex, vertex === startVertex ? 0 : Infinity);
      paths.set(vertex, []);
    }

    priorityQueue.push({ vertex: startVertex, distance: 0 });

    while (priorityQueue.length > 0) {
      // Sort by distance and get closest vertex
      priorityQueue.sort((a, b) => a.distance - b.distance);
      const { vertex: currentVertex, distance: currentDistance } = priorityQueue.shift()!;

      if (visited.has(currentVertex) || currentDistance === Infinity) continue;

      visited.add(currentVertex);

      for (const neighbor of this.adjacencyList.get(currentVertex) || []) {
        const edgeWeight = weights.get(currentVertex)?.get(neighbor) || 1;
        const newDistance = currentDistance + edgeWeight;

        if (newDistance < (distances.get(neighbor) || Infinity)) {
          distances.set(neighbor, newDistance);
          paths.set(neighbor, [...paths.get(currentVertex)!, currentVertex]);
          priorityQueue.push({ vertex: neighbor, distance: newDistance });
        }
      }
    }

    return { distances, paths };
  }

  // A* Search Algorithm
  aStar(startVertex: string, goalVertex: string, heuristic: (vertex: string) => number,
        weights: Map<string, Map<string, number>>): {
    path: string[];
    distance: number;
    found: boolean;
  } {
    const openSet = new Set<string>([startVertex]);
    const closedSet = new Set<string>();
    const gScore = new Map<string, number>();
    const fScore = new Map<string, number>();
    const cameFrom = new Map<string, string>();

    gScore.set(startVertex, 0);
    fScore.set(startVertex, heuristic(startVertex));

    while (openSet.size > 0) {
      // Find vertex with lowest fScore
      let current = '';
      let lowestFScore = Infinity;

      for (const vertex of openSet) {
        const score = fScore.get(vertex) || Infinity;
        if (score < lowestFScore) {
          lowestFScore = score;
          current = vertex;
        }
      }

      if (current === goalVertex) {
        // Reconstruct path
        const path: string[] = [];
        let temp = current;
        while (temp) {
          path.unshift(temp);
          temp = cameFrom.get(temp) || '';
        }
        return { path, distance: gScore.get(current) || 0, found: true };
      }

      openSet.delete(current);
      closedSet.add(current);

      for (const neighbor of this.adjacencyList.get(current) || []) {
        if (closedSet.has(neighbor)) continue;

        const edgeWeight = weights.get(current)?.get(neighbor) || 1;
        const tentativeGScore = (gScore.get(current) || 0) + edgeWeight;

        if (!openSet.has(neighbor)) {
          openSet.add(neighbor);
        } else if (tentativeGScore >= (gScore.get(neighbor) || Infinity)) {
          continue;
        }

        cameFrom.set(neighbor, current);
        gScore.set(neighbor, tentativeGScore);
        fScore.set(neighbor, tentativeGScore + heuristic(neighbor));
      }
    }

    return { path: [], distance: 0, found: false };
  }

  // Topological Sort (for dependency management)
  topologicalSort(): string[] {
    const visited = new Set<string>();
    const temp = new Set<string>();
    const result: string[] = [];

    const visit = (vertex: string) => {
      if (temp.has(vertex)) {
        throw new Error('Graph contains a cycle');
      }

      if (!visited.has(vertex)) {
        temp.add(vertex);

        for (const neighbor of this.adjacencyList.get(vertex) || []) {
          visit(neighbor);
        }

        temp.delete(vertex);
        visited.add(vertex);
        result.unshift(vertex);
      }
    };

    for (const vertex of this.adjacencyList.keys()) {
      if (!visited.has(vertex)) {
        visit(vertex);
      }
    }

    return result;
  }

  // Strongly Connected Components (Tarjan's algorithm)
  findStronglyConnectedComponents(): string[][] {
    const index = new Map<string, number>();
    const lowLink = new Map<string, number>();
    const onStack = new Set<string>();
    const stack: string[] = [];
    const components: string[][] = [];

    let idx = 0;

    const strongConnect = (vertex: string) => {
      index.set(vertex, idx);
      lowLink.set(vertex, idx);
      idx++;
      stack.push(vertex);
      onStack.add(vertex);

      for (const neighbor of this.adjacencyList.get(vertex) || []) {
        if (!index.has(neighbor)) {
          strongConnect(neighbor);
          lowLink.set(vertex, Math.min(lowLink.get(vertex)!, lowLink.get(neighbor)!));
        } else if (onStack.has(neighbor)) {
          lowLink.set(vertex, Math.min(lowLink.get(vertex)!, index.get(neighbor)!));
        }
      }

      if (lowLink.get(vertex) === index.get(vertex)) {
        const component: string[] = [];
        let w: string;

        do {
          w = stack.pop()!;
          onStack.delete(w);
          component.push(w);
        } while (w !== vertex);

        components.push(component);
      }
    };

    for (const vertex of this.adjacencyList.keys()) {
      if (!index.has(vertex)) {
        strongConnect(vertex);
      }
    }

    return components;
  }

  // Minimum Spanning Tree (Kruskal's algorithm)
  kruskalMST(weights: Map<string, Map<string, number>>): {
    edges: Array<{ from: string; to: string; weight: number }>;
    totalWeight: number;
  } {
    const edges: Array<{ from: string; to: string; weight: number }> = [];
    const mst: Array<{ from: string; to: string; weight: number }> = [];
    const parent = new Map<string, string>();

    // Initialize Union-Find
    for (const vertex of this.adjacencyList.keys()) {
      parent.set(vertex, vertex);
    }

    const find = (vertex: string): string => {
      if (parent.get(vertex) !== vertex) {
        parent.set(vertex, find(parent.get(vertex)!));
      }
      return parent.get(vertex)!;
    };

    const union = (x: string, y: string): void => {
      const rootX = find(x);
      const rootY = find(y);
      if (rootX !== rootY) {
        parent.set(rootX, rootY);
      }
    };

    // Collect all edges
    for (const [from, neighbors] of this.adjacencyList) {
      for (const to of neighbors) {
        const weight = weights.get(from)?.get(to) || 1;
        edges.push({ from, to, weight });
      }
    }

    // Sort edges by weight
    edges.sort((a, b) => a.weight - b.weight);

    // Kruskal's algorithm
    for (const edge of edges) {
      if (find(edge.from) !== find(edge.to)) {
        mst.push(edge);
        union(edge.from, edge.to);
      }
    }

    const totalWeight = mst.reduce((sum, edge) => sum + edge.weight, 0);

    return { edges: mst, totalWeight };
  }

  // Community Detection (Louvain method - simplified)
  detectCommunities(): Map<string, number> {
    const communities = new Map<string, number>();
    let communityId = 0;

    const visited = new Set<string>();

    for (const vertex of this.adjacencyList.keys()) {
      if (!visited.has(vertex)) {
        // Simple connected component as community
        const community = this.getConnectedComponent(vertex);
        community.forEach(v => {
          communities.set(v, communityId);
          visited.add(v);
        });
        communityId++;
      }
    }

    return communities;
  }

  private getConnectedComponent(startVertex: string): string[] {
    const visited = new Set<string>();
    const component: string[] = [];
    const queue: string[] = [];

    visited.add(startVertex);
    queue.push(startVertex);
    component.push(startVertex);

    while (queue.length > 0) {
      const current = queue.shift()!;

      for (const neighbor of this.adjacencyList.get(current) || []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
          component.push(neighbor);
        }
      }
    }

    return component;
  }
}

export class AdvancedSearchAlgorithms {
  // Binary Search with interpolation
  static interpolationSearch(arr: number[], target: number): number {
    let low = 0;
    let high = arr.length - 1;

    while (low <= high && target >= arr[low] && target <= arr[high]) {
      if (low === high) {
        return arr[low] === target ? low : -1;
      }

      const pos = low + Math.floor(
        ((target - arr[low]) * (high - low)) / (arr[high] - arr[low])
      );

      if (arr[pos] === target) {
        return pos;
      }

      if (arr[pos] < target) {
        low = pos + 1;
      } else {
        high = pos - 1;
      }
    }

    return -1;
  }

  // Ternary Search
  static ternarySearch(arr: number[], target: number): number {
    let left = 0;
    let right = arr.length - 1;

    while (left <= right) {
      const mid1 = left + Math.floor((right - left) / 3);
      const mid2 = right - Math.floor((right - left) / 3);

      if (arr[mid1] === target) return mid1;
      if (arr[mid2] === target) return mid2;

      if (target < arr[mid1]) {
        right = mid1 - 1;
      } else if (target > arr[mid2]) {
        left = mid2 + 1;
      } else {
        left = mid1 + 1;
        right = mid2 - 1;
      }
    }

    return -1;
  }

  // Jump Search
  static jumpSearch(arr: number[], target: number): number {
    const n = arr.length;
    const jump = Math.floor(Math.sqrt(n));

    let prev = 0;
    while (arr[Math.min(jump, n) - 1] < target) {
      prev = jump;
      jump += Math.floor(Math.sqrt(n));

      if (prev >= n) {
        return -1;
      }
    }

    // Linear search in the block
    while (arr[prev] < target) {
      prev++;

      if (prev === Math.min(jump, n)) {
        return -1;
      }
    }

    if (arr[prev] === target) {
      return prev;
    }

    return -1;
  }

  // Exponential Search
  static exponentialSearch(arr: number[], target: number): number {
    if (arr[0] === target) return 0;

    let i = 1;
    while (i < arr.length && arr[i] <= target) {
      i *= 2;
    }

    return this.binarySearch(arr, target, i / 2, Math.min(i, arr.length - 1));
  }

  private static binarySearch(arr: number[], target: number, left: number, right: number): number {
    while (left <= right) {
      const mid = Math.floor((left + right) / 2);

      if (arr[mid] === target) return mid;

      if (arr[mid] < target) {
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    return -1;
  }

  // Fuzzy Search (Levenshtein Distance)
  static fuzzySearch(text: string, pattern: string, maxDistance: number = 2): boolean {
    const distance = this.levenshteinDistance(text.toLowerCase(), pattern.toLowerCase());
    return distance <= maxDistance;
  }

  static levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) {
      matrix[0][i] = i;
    }

    for (let j = 0; j <= str2.length; j++) {
      matrix[j][0] = j;
    }

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  // BK-Tree for approximate string matching
  static createBKTree(words: string[]): BKTree {
    const tree = new BKTree();

    for (const word of words) {
      tree.insert(word);
    }

    return tree;
  }
}

export class BKTree {
  private root: BKTreeNode | null = null;

  insert(word: string): void {
    if (!this.root) {
      this.root = new BKTreeNode(word);
      return;
    }

    let current = this.root;

    while (true) {
      const distance = AdvancedSearchAlgorithms.levenshteinDistance(current.word, word);

      if (distance === 0) return; // Word already exists

      if (!current.children.has(distance)) {
        current.children.set(distance, new BKTreeNode(word));
        return;
      }

      current = current.children.get(distance)!;
    }
  }

  search(query: string, maxDistance: number): string[] {
    const results: string[] = [];
    if (!this.root) return results;

    const queue: BKTreeNode[] = [this.root];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const distance = AdvancedSearchAlgorithms.levenshteinDistance(current.word, query);

      if (distance <= maxDistance) {
        results.push(current.word);
      }

      // Search children within the distance range
      const minDistance = distance - maxDistance;
      const maxSearchDistance = distance + maxDistance;

      for (const [childDistance, child] of current.children) {
        if (childDistance >= minDistance && childDistance <= maxSearchDistance) {
          queue.push(child);
        }
      }
    }

    return results;
  }
}

class BKTreeNode {
  children: Map<number, BKTreeNode> = new Map();

  constructor(public word: string) {}
}

export class OptimizationAlgorithms {
  // Gradient Descent
  static gradientDescent(
    objectiveFunction: (params: number[]) => number,
    gradientFunction: (params: number[]) => number[],
    initialParams: number[],
    learningRate: number = 0.01,
    maxIterations: number = 1000,
    tolerance: number = 1e-6
  ): { params: number[]; converged: boolean; iterations: number } {
    let params = [...initialParams];
    let iterations = 0;
    let converged = false;

    for (let i = 0; i < maxIterations; i++) {
      iterations = i + 1;
      const gradient = gradientFunction(params);

      // Update parameters
      const newParams = params.map((param, index) =>
        param - learningRate * gradient[index]
      );

      // Check convergence
      const maxChange = Math.max(...params.map((param, index) =>
        Math.abs(param - newParams[index])
      ));

      if (maxChange < tolerance) {
        converged = true;
        params = newParams;
        break;
      }

      params = newParams;
    }

    return { params, converged, iterations };
  }

  // Simulated Annealing
  static simulatedAnnealing(
    objectiveFunction: (params: number[]) => number,
    initialParams: number[],
    initialTemperature: number = 100,
    coolingRate: number = 0.95,
    maxIterations: number = 1000,
    neighborFunction?: (params: number[]) => number[]
  ): { params: number[]; bestValue: number; iterations: number } {
    let currentParams = [...initialParams];
    let currentValue = objectiveFunction(currentParams);
    let bestParams = [...currentParams];
    let bestValue = currentValue;
    let temperature = initialTemperature;

    const defaultNeighborFunction = (params: number[]): number[] => {
      return params.map(param => param + (Math.random() - 0.5) * 0.1);
    };

    const getNeighbor = neighborFunction || defaultNeighborFunction;

    for (let i = 0; i < maxIterations; i++) {
      const neighborParams = getNeighbor(currentParams);
      const neighborValue = objectiveFunction(neighborParams);

      const deltaE = neighborValue - currentValue;

      if (deltaE < 0 || Math.random() < Math.exp(-deltaE / temperature)) {
        currentParams = neighborParams;
        currentValue = neighborValue;

        if (currentValue < bestValue) {
          bestParams = [...currentParams];
          bestValue = currentValue;
        }
      }

      temperature *= coolingRate;
    }

    return { params: bestParams, bestValue, iterations: maxIterations };
  }

  // Genetic Algorithm
  static geneticAlgorithm(
    populationSize: number,
    chromosomeLength: number,
    fitnessFunction: (chromosome: number[]) => number,
    generations: number = 100,
    mutationRate: number = 0.01,
    crossoverRate: number = 0.8
  ): { bestChromosome: number[]; bestFitness: number; generation: number } {
    let population = this.initializePopulation(populationSize, chromosomeLength);

    for (let generation = 0; generation < generations; generation++) {
      // Evaluate fitness
      const fitnesses = population.map(fitnessFunction);

      // Selection
      const selected = this.tournamentSelection(population, fitnesses, populationSize);

      // Crossover
      const offspring: number[][] = [];
      for (let i = 0; i < selected.length; i += 2) {
        if (i + 1 < selected.length && Math.random() < crossoverRate) {
          const [child1, child2] = this.crossover(selected[i], selected[i + 1]);
          offspring.push(child1, child2);
        } else {
          offspring.push(selected[i]);
          if (i + 1 < selected.length) offspring.push(selected[i + 1]);
        }
      }

      // Mutation
      offspring.forEach(chromosome => {
        this.mutate(chromosome, mutationRate);
      });

      population = offspring.slice(0, populationSize);
    }

    // Return best solution
    const fitnesses = population.map(fitnessFunction);
    const bestIndex = fitnesses.indexOf(Math.max(...fitnesses));

    return {
      bestChromosome: population[bestIndex],
      bestFitness: fitnesses[bestIndex],
      generation: generations
    };
  }

  private static initializePopulation(size: number, length: number): number[][] {
    return Array.from({ length: size }, () =>
      Array.from({ length: length }, () => Math.random())
    );
  }

  private static tournamentSelection(population: number[][], fitnesses: number[], tournamentSize: number): number[][] {
    const selected: number[][] = [];

    for (let i = 0; i < population.length; i++) {
      const tournament: number[] = [];
      for (let j = 0; j < tournamentSize; j++) {
        const randomIndex = Math.floor(Math.random() * population.length);
        tournament.push(randomIndex);
      }

      const bestInTournament = tournament.reduce((best, current) =>
        fitnesses[current] > fitnesses[best] ? current : best
      );

      selected.push([...population[bestInTournament]]);
    }

    return selected;
  }

  private static crossover(parent1: number[], parent2: number[]): [number[], number[]] {
    const crossoverPoint = Math.floor(Math.random() * parent1.length);

    const child1 = [...parent1.slice(0, crossoverPoint), ...parent2.slice(crossoverPoint)];
    const child2 = [...parent2.slice(0, crossoverPoint), ...parent1.slice(crossoverPoint)];

    return [child1, child2];
  }

  private static mutate(chromosome: number[], mutationRate: number): void {
    for (let i = 0; i < chromosome.length; i++) {
      if (Math.random() < mutationRate) {
        chromosome[i] = Math.random();
      }
    }
  }

  // Linear Programming (Simplex Method - basic implementation)
  static simplexMethod(
    objective: number[],
    constraints: number[][],
    bounds: number[],
    maximize: boolean = true
  ): { solution: number[]; optimalValue: number; feasible: boolean } {
    // This is a simplified implementation of the Simplex method
    // A full implementation would be much more complex

    const m = constraints.length;
    const n = objective.length;

    // Convert to standard form
    let A = constraints.map(row => [...row]);
    let c = maximize ? objective.map(x => -x) : [...objective];
    let b = [...bounds];

    // Add slack variables
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        A[i].push(i === j ? 1 : 0);
      }
    }

    // Initialize basic feasible solution
    let basis = Array.from({ length: m }, (_, i) => n + i);
    let x = new Array(n + m).fill(0);
    basis.forEach((col, row) => x[col] = b[row]);

    // Simplex iterations (simplified)
    const maxIterations = 100;
    for (let iteration = 0; iteration < maxIterations; iteration++) {
      // Calculate reduced costs
      const reducedCosts = c.map((cost, j) => {
        let reducedCost = cost;
        basis.forEach((basicVar, i) => {
          if (basicVar === j) reducedCost = 0;
        });
        return reducedCost;
      });

      // Check optimality
      const enteringVar = reducedCosts.findIndex(cost => cost < -1e-6);
      if (enteringVar === -1) {
        // Optimal solution found
        const solution = x.slice(0, n);
        const optimalValue = objective.reduce((sum, coeff, i) => sum + coeff * solution[i], 0);
        return { solution, optimalValue: maximize ? optimalValue : -optimalValue, feasible: true };
      }

      // Calculate ratios for leaving variable
      const ratios: number[] = [];
      for (let i = 0; i < m; i++) {
        const coeff = A[i][enteringVar];
        if (coeff > 1e-6) {
          ratios.push(x[basis[i]] / coeff);
        } else {
          ratios.push(Infinity);
        }
      }

      const minRatio = Math.min(...ratios);
      if (minRatio === Infinity) {
        // Unbounded problem
        return { solution: [], optimalValue: maximize ? -Infinity : Infinity, feasible: false };
      }

      const leavingVarIndex = ratios.indexOf(minRatio);

      // Perform pivot operation (simplified)
      const pivotRow = leavingVarIndex;
      const pivotCol = enteringVar;
      const pivotElement = A[pivotRow][pivotCol];

      // Update basis
      basis[pivotRow] = pivotCol;

      // Update tableau (simplified)
      for (let i = 0; i < m; i++) {
        if (i !== pivotRow) {
          const factor = A[i][pivotCol] / pivotElement;
          for (let j = 0; j < A[i].length; j++) {
            A[i][j] -= factor * A[pivotRow][j];
          }
          b[i] -= factor * b[pivotRow];
        }
      }

      // Update x
      x = new Array(n + m).fill(0);
      basis.forEach((col, row) => x[col] = b[row]);
    }

    // Max iterations reached
    return { solution: [], optimalValue: 0, feasible: false };
  }
}

export class StringAlgorithms {
  // Knuth-Morris-Pratt (KMP) Algorithm
  static kmpSearch(text: string, pattern: string): number[] {
    const positions: number[] = [];
    const lps = this.computeLPSArray(pattern);

    let i = 0; // index for text
    let j = 0; // index for pattern

    while (i < text.length) {
      if (pattern[j] === text[i]) {
        i++;
        j++;
      }

      if (j === pattern.length) {
        positions.push(i - j);
        j = lps[j - 1];
      } else if (i < text.length && pattern[j] !== text[i]) {
        if (j !== 0) {
          j = lps[j - 1];
        } else {
          i++;
        }
      }
    }

    return positions;
  }

  private static computeLPSArray(pattern: string): number[] {
    const lps: number[] = new Array(pattern.length).fill(0);
    let len = 0;
    let i = 1;

    while (i < pattern.length) {
      if (pattern[i] === pattern[len]) {
        len++;
        lps[i] = len;
        i++;
      } else {
        if (len !== 0) {
          len = lps[len - 1];
        } else {
          lps[i] = 0;
          i++;
        }
      }
    }

    return lps;
  }

  // Rabin-Karp Algorithm
  static rabinKarpSearch(text: string, pattern: string, prime: number = 101): number[] {
    const positions: number[] = [];
    const n = text.length;
    const m = pattern.length;
    const d = 256; // Number of characters in input alphabet

    if (m > n) return positions;

    let patternHash = 0;
    let textHash = 0;
    let h = 1;

    // Calculate h = d^(m-1) % prime
    for (let i = 0; i < m - 1; i++) {
      h = (h * d) % prime;
    }

    // Calculate initial hash values
    for (let i = 0; i < m; i++) {
      patternHash = (d * patternHash + pattern.charCodeAt(i)) % prime;
      textHash = (d * textHash + text.charCodeAt(i)) % prime;
    }

    // Slide the pattern over text
    for (let i = 0; i <= n - m; i++) {
      // Check if current window matches
      if (patternHash === textHash) {
        let match = true;
        for (let j = 0; j < m; j++) {
          if (text[i + j] !== pattern[j]) {
            match = false;
            break;
          }
        }
        if (match) {
          positions.push(i);
        }
      }

      // Calculate hash for next window
      if (i < n - m) {
        textHash = (d * (textHash - text.charCodeAt(i) * h) + text.charCodeAt(i + m)) % prime;

        // Make sure textHash is positive
        if (textHash < 0) {
          textHash += prime;
        }
      }
    }

    return positions;
  }

  // Z-Algorithm for string matching
  static zAlgorithm(text: string, pattern: string): number[] {
    const positions: number[] = [];
    const combined = pattern + '$' + text;
    const z = this.computeZArray(combined);

    for (let i = 0; i < z.length; i++) {
      if (z[i] === pattern.length) {
        positions.push(i - pattern.length - 1);
      }
    }

    return positions;
  }

  private static computeZArray(str: string): number[] {
    const z: number[] = new Array(str.length).fill(0);
    let l = 0;
    let r = 0;

    for (let i = 1; i < str.length; i++) {
      if (i < r) {
        z[i] = Math.min(r - i, z[i - l]);
      }

      while (i + z[i] < str.length && str[z[i]] === str[i + z[i]]) {
        z[i]++;
      }

      if (i + z[i] > r) {
        l = i;
        r = i + z[i];
      }
    }

    return z;
  }

  // Suffix Array Construction (using radix sort)
  static buildSuffixArray(str: string): number[] {
    const n = str.length;
    const suffixes: Array<{ index: number; rank: [number, number] }> = [];

    // Initialize suffixes with first and second characters
    for (let i = 0; i < n; i++) {
      suffixes.push({
        index: i,
        rank: [
          str.charCodeAt(i),
          i + 1 < n ? str.charCodeAt(i + 1) : -1
        ]
      });
    }

    // Sort suffixes
    suffixes.sort((a, b) => {
      if (a.rank[0] !== b.rank[0]) return a.rank[0] - b.rank[0];
      return a.rank[1] - b.rank[1];
    });

    // Build suffix array
    const suffixArray: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
      suffixArray[i] = suffixes[i].index;
    }

    return suffixArray;
  }

  // Longest Common Substring
  static longestCommonSubstring(str1: string, str2: string): string {
    const m = str1.length;
    const n = str2.length;
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

    let maxLength = 0;
    let endIndex = 0;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;

          if (dp[i][j] > maxLength) {
            maxLength = dp[i][j];
            endIndex = i - 1;
          }
        }
      }
    }

    return str1.substring(endIndex - maxLength + 1, endIndex + 1);
  }

  // Edit Distance (Levenshtein Distance with operations)
  static editDistanceWithOperations(str1: string, str2: string): {
    distance: number;
    operations: Array<{ type: 'insert' | 'delete' | 'substitute'; position: number; char?: string }>;
  } {
    const m = str1.length;
    const n = str2.length;
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    const operations: Array<{ type: 'insert' | 'delete' | 'substitute'; position: number; char?: string }> = [];

    // Initialize DP table
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    // Fill DP table
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j - 1] + 1, // substitute
            dp[i][j - 1] + 1,     // insert
            dp[i - 1][j] + 1      // delete
          );
        }
      }
    }

    // Trace back to find operations
    let i = m;
    let j = n;

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && str1[i - 1] === str2[j - 1]) {
        i--;
        j--;
      } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
        operations.unshift({
          type: 'substitute',
          position: i - 1,
          char: str2[j - 1]
        });
        i--;
        j--;
      } else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
        operations.unshift({
          type: 'insert',
          position: i,
          char: str2[j - 1]
        });
        j--;
      } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
        operations.unshift({
          type: 'delete',
          position: i - 1
        });
        i--;
      }
    }

    return { distance: dp[m][n], operations };
  }

  // String Compression (Run-length encoding)
  static compressString(str: string): string {
    let compressed = '';
    let count = 1;

    for (let i = 1; i <= str.length; i++) {
      if (i < str.length && str[i] === str[i - 1]) {
        count++;
      } else {
        compressed += count > 1 ? count + str[i - 1] : str[i - 1];
        count = 1;
      }
    }

    return compressed;
  }

  // String Decompression
  static decompressString(compressed: string): string {
    let decompressed = '';
    let i = 0;

    while (i < compressed.length) {
      let count = '';
      while (i < compressed.length && /\d/.test(compressed[i])) {
        count += compressed[i];
        i++;
      }

      const num = count ? parseInt(count) : 1;
      if (i < compressed.length) {
        decompressed += compressed[i].repeat(num);
        i++;
      }
    }

    return decompressed;
  }
}
