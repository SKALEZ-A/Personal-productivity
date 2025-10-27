// Advanced Data Structures Library
// Comprehensive collection of advanced data structures for productivity applications

export class Trie {
  private root: TrieNode;
  private wordCount: number = 0;

  constructor() {
    this.root = new TrieNode();
  }

  insert(word: string, data?: any): void {
    let current = this.root;

    for (const char of word) {
      if (!current.children.has(char)) {
        current.children.set(char, new TrieNode());
      }
      current = current.children.get(char)!;
    }

    current.isEndOfWord = true;
    current.data = data;
    this.wordCount++;
  }

  search(word: string): boolean {
    const node = this.getNode(word);
    return node !== null && node.isEndOfWord;
  }

  startsWith(prefix: string): boolean {
    return this.getNode(prefix) !== null;
  }

  getData(word: string): any {
    const node = this.getNode(word);
    return node && node.isEndOfWord ? node.data : null;
  }

  autocomplete(prefix: string, maxResults: number = 10): string[] {
    const node = this.getNode(prefix);
    if (!node) return [];

    const results: string[] = [];
    this.collectWords(node, prefix, results, maxResults);
    return results;
  }

  private collectWords(node: TrieNode, currentWord: string, results: string[], maxResults: number): void {
    if (results.length >= maxResults) return;

    if (node.isEndOfWord) {
      results.push(currentWord);
    }

    for (const [char, childNode] of node.children) {
      this.collectWords(childNode, currentWord + char, results, maxResults);
    }
  }

  delete(word: string): boolean {
    return this.deleteHelper(this.root, word, 0);
  }

  private deleteHelper(node: TrieNode, word: string, index: number): boolean {
    if (index === word.length) {
      if (!node.isEndOfWord) return false;
      node.isEndOfWord = false;
      this.wordCount--;
      return node.children.size === 0;
    }

    const char = word[index];
    const child = node.children.get(char);
    if (!child) return false;

    const shouldDeleteChild = this.deleteHelper(child, word, index + 1);

    if (shouldDeleteChild) {
      node.children.delete(char);
      return node.children.size === 0 && !node.isEndOfWord;
    }

    return false;
  }

  getWordCount(): number {
    return this.wordCount;
  }

  getAllWords(): string[] {
    const words: string[] = [];
    this.collectWords(this.root, '', words, Infinity);
    return words;
  }

  private getNode(word: string): TrieNode | null {
    let current = this.root;

    for (const char of word) {
      if (!current.children.has(char)) {
        return null;
      }
      current = current.children.get(char)!;
    }

    return current;
  }
}

class TrieNode {
  children: Map<string, TrieNode> = new Map();
  isEndOfWord: boolean = false;
  data?: any;
}

export class BloomFilter {
  private bitArray: boolean[];
  private hashFunctions: ((item: string) => number)[];

  constructor(size: number, numHashFunctions: number = 3) {
    this.bitArray = new Array(size).fill(false);
    this.hashFunctions = this.generateHashFunctions(numHashFunctions, size);
  }

  private generateHashFunctions(count: number, size: number): ((item: string) => number)[] {
    const functions: ((item: string) => number)[] = [];

    for (let i = 0; i < count; i++) {
      functions.push((item: string) => {
        let hash = 0;
        for (let j = 0; j < item.length; j++) {
          const char = item.charCodeAt(j);
          hash = ((hash << 5) - hash + char) & 0xffffffff;
          hash = Math.abs(hash);
        }
        return hash % size;
      });
    }

    return functions;
  }

  add(item: string): void {
    for (const hashFunction of this.hashFunctions) {
      const index = hashFunction(item);
      this.bitArray[index] = true;
    }
  }

  contains(item: string): boolean {
    for (const hashFunction of this.hashFunctions) {
      const index = hashFunction(item);
      if (!this.bitArray[index]) {
        return false;
      }
    }
    return true;
  }

  // Estimate of false positive rate
  estimateFalsePositiveRate(expectedItems: number): number {
    const m = this.bitArray.length;
    const k = this.hashFunctions.length;
    return Math.pow(1 - Math.exp(-k * expectedItems / m), k);
  }
}

export class LRUCache<T> {
  private cache: Map<string, T> = new Map();
  private maxSize: number;

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get(key: string): T | undefined {
    if (!this.cache.has(key)) return undefined;

    const value = this.cache.get(key)!;
    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, value);

    return value;
  }

  set(key: string, value: T): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Remove least recently used (first item)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, value);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  values(): T[] {
    return Array.from(this.cache.values());
  }
}

export class LFUCache<T> {
  private cache: Map<string, T> = new Map();
  private frequency: Map<string, number> = new Map();
  private maxSize: number;
  private minFrequency: number = 0;
  private frequencyLists: Map<number, string[]> = new Map();

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get(key: string): T | undefined {
    if (!this.cache.has(key)) return undefined;

    const freq = this.frequency.get(key)!;
    this.frequency.set(key, freq + 1);

    // Move to next frequency list
    this.moveToNextFrequency(key, freq);

    return this.cache.get(key);
  }

  set(key: string, value: T): void {
    if (this.cache.has(key)) {
      this.cache.set(key, value);
      this.get(key); // Update frequency
      return;
    }

    if (this.cache.size >= this.maxSize) {
      this.evictLFU();
    }

    this.cache.set(key, value);
    this.frequency.set(key, 1);

    if (!this.frequencyLists.has(1)) {
      this.frequencyLists.set(1, []);
    }
    this.frequencyLists.get(1)!.push(key);

    this.minFrequency = 1;
  }

  private moveToNextFrequency(key: string, currentFreq: number): void {
    const currentList = this.frequencyLists.get(currentFreq)!;
    const index = currentList.indexOf(key);
    if (index > -1) {
      currentList.splice(index, 1);
    }

    const newFreq = currentFreq + 1;
    if (!this.frequencyLists.has(newFreq)) {
      this.frequencyLists.set(newFreq, []);
    }
    this.frequencyLists.get(newFreq)!.push(key);

    if (currentList.length === 0) {
      this.frequencyLists.delete(currentFreq);
      if (this.minFrequency === currentFreq) {
        this.minFrequency = newFreq;
      }
    }
  }

  private evictLFU(): void {
    const minFreqList = this.frequencyLists.get(this.minFrequency)!;
    const keyToEvict = minFreqList.shift()!;

    if (minFreqList.length === 0) {
      this.frequencyLists.delete(this.minFrequency);
    }

    this.cache.delete(keyToEvict);
    this.frequency.delete(keyToEvict);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  delete(key: string): boolean {
    if (!this.cache.has(key)) return false;

    const freq = this.frequency.get(key)!;
    const freqList = this.frequencyLists.get(freq)!;
    const index = freqList.indexOf(key);

    if (index > -1) {
      freqList.splice(index, 1);
      if (freqList.length === 0) {
        this.frequencyLists.delete(freq);
        if (this.minFrequency === freq) {
          this.minFrequency = Math.min(...this.frequencyLists.keys());
        }
      }
    }

    this.cache.delete(key);
    this.frequency.delete(key);

    return true;
  }

  size(): number {
    return this.cache.size;
  }
}

export class SkipList<T> {
  private head: SkipListNode<T>;
  private maxLevel: number;
  private probability: number;

  constructor(maxLevel: number = 16, probability: number = 0.5) {
    this.maxLevel = maxLevel;
    this.probability = probability;
    this.head = new SkipListNode<T>(null, maxLevel);
  }

  private randomLevel(): number {
    let level = 1;
    while (Math.random() < this.probability && level < this.maxLevel) {
      level++;
    }
    return level;
  }

  insert(key: number, value: T): void {
    const update: SkipListNode<T>[] = new Array(this.maxLevel).fill(this.head);
    let current = this.head;

    for (let i = this.maxLevel - 1; i >= 0; i--) {
      while (current.forward[i] && current.forward[i].key! < key) {
        current = current.forward[i];
      }
      update[i] = current;
    }

    current = current.forward[0];

    if (current && current.key === key) {
      current.value = value;
      return;
    }

    const newLevel = this.randomLevel();
    const newNode = new SkipListNode<T>(key, newLevel, value);

    for (let i = 0; i < newLevel; i++) {
      newNode.forward[i] = update[i].forward[i];
      update[i].forward[i] = newNode;
    }
  }

  search(key: number): T | null {
    let current = this.head;

    for (let i = this.maxLevel - 1; i >= 0; i--) {
      while (current.forward[i] && current.forward[i].key! < key) {
        current = current.forward[i];
      }
    }

    current = current.forward[0];

    if (current && current.key === key) {
      return current.value;
    }

    return null;
  }

  delete(key: number): boolean {
    const update: SkipListNode<T>[] = new Array(this.maxLevel).fill(this.head);
    let current = this.head;

    for (let i = this.maxLevel - 1; i >= 0; i--) {
      while (current.forward[i] && current.forward[i].key! < key) {
        current = current.forward[i];
      }
      update[i] = current;
    }

    current = current.forward[0];

    if (!current || current.key !== key) {
      return false;
    }

    for (let i = 0; i < this.maxLevel; i++) {
      if (update[i].forward[i] !== current) break;
      update[i].forward[i] = current.forward[i];
    }

    return true;
  }

  *iterate(): IterableIterator<{ key: number; value: T }> {
    let current = this.head.forward[0];

    while (current) {
      yield { key: current.key!, value: current.value! };
      current = current.forward[0];
    }
  }
}

class SkipListNode<T> {
  forward: SkipListNode<T>[];
  key: number | null;
  value: T | null;

  constructor(key: number | null, level: number = 1, value: T | null = null) {
    this.key = key;
    this.value = value;
    this.forward = new Array(level).fill(null);
  }
}

export class SegmentTree {
  private tree: number[];
  private n: number;

  constructor(arr: number[]) {
    this.n = arr.length;
    this.tree = new Array(4 * this.n).fill(0);
    this.build(arr, 0, 0, this.n - 1);
  }

  private build(arr: number[], node: number, start: number, end: number): void {
    if (start === end) {
      this.tree[node] = arr[start];
      return;
    }

    const mid = Math.floor((start + end) / 2);
    this.build(arr, 2 * node + 1, start, mid);
    this.build(arr, 2 * node + 2, mid + 1, end);

    this.tree[node] = this.tree[2 * node + 1] + this.tree[2 * node + 2];
  }

  update(index: number, value: number): void {
    this.updateHelper(0, 0, this.n - 1, index, value);
  }

  private updateHelper(node: number, start: number, end: number, index: number, value: number): void {
    if (start === end) {
      this.tree[node] = value;
      return;
    }

    const mid = Math.floor((start + end) / 2);

    if (index <= mid) {
      this.updateHelper(2 * node + 1, start, mid, index, value);
    } else {
      this.updateHelper(2 * node + 2, mid + 1, end, index, value);
    }

    this.tree[node] = this.tree[2 * node + 1] + this.tree[2 * node + 2];
  }

  query(left: number, right: number): number {
    return this.queryHelper(0, 0, this.n - 1, left, right);
  }

  private queryHelper(node: number, start: number, end: number, left: number, right: number): number {
    if (right < start || end < left) return 0;

    if (left <= start && end <= right) return this.tree[node];

    const mid = Math.floor((start + end) / 2);
    const leftSum = this.queryHelper(2 * node + 1, start, mid, left, right);
    const rightSum = this.queryHelper(2 * node + 2, mid + 1, end, left, right);

    return leftSum + rightSum;
  }
}

export class FenwickTree {
  private tree: number[];
  private n: number;

  constructor(size: number) {
    this.n = size;
    this.tree = new Array(size + 1).fill(0);
  }

  update(index: number, delta: number): void {
    index++; // 1-based indexing

    while (index <= this.n) {
      this.tree[index] += delta;
      index += index & -index;
    }
  }

  query(index: number): number {
    index++; // 1-based indexing
    let sum = 0;

    while (index > 0) {
      sum += this.tree[index];
      index -= index & -index;
    }

    return sum;
  }

  rangeQuery(left: number, right: number): number {
    return this.query(right) - this.query(left - 1);
  }
}

export class DisjointSet {
  private parent: number[];
  private rank: number[];

  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, i) => i);
    this.rank = new Array(size).fill(0);
  }

  find(x: number): number {
    if (this.parent[x] !== x) {
      this.parent[x] = this.find(this.parent[x]); // Path compression
    }
    return this.parent[x];
  }

  union(x: number, y: number): void {
    const rootX = this.find(x);
    const rootY = this.find(y);

    if (rootX !== rootY) {
      // Union by rank
      if (this.rank[rootX] < this.rank[rootY]) {
        this.parent[rootX] = rootY;
      } else if (this.rank[rootX] > this.rank[rootY]) {
        this.parent[rootY] = rootX;
      } else {
        this.parent[rootY] = rootX;
        this.rank[rootX]++;
      }
    }
  }

  connected(x: number, y: number): boolean {
    return this.find(x) === this.find(y);
  }

  getComponents(): number[][] {
    const components: Map<number, number[]> = new Map();

    for (let i = 0; i < this.parent.length; i++) {
      const root = this.find(i);
      if (!components.has(root)) {
        components.set(root, []);
      }
      components.get(root)!.push(i);
    }

    return Array.from(components.values());
  }
}

export class PriorityQueue<T> {
  private heap: { priority: number; value: T }[] = [];

  enqueue(value: T, priority: number = 0): void {
    this.heap.push({ priority, value });
    this.bubbleUp(this.heap.length - 1);
  }

  dequeue(): T | null {
    if (this.isEmpty()) return null;

    const root = this.heap[0];
    const last = this.heap.pop()!;

    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.sinkDown(0);
    }

    return root.value;
  }

  peek(): T | null {
    return this.isEmpty() ? null : this.heap[0].value;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  size(): number {
    return this.heap.length;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);

      if (this.heap[index].priority >= this.heap[parentIndex].priority) break;

      [this.heap[index], this.heap[parentIndex]] = [this.heap[parentIndex], this.heap[index]];
      index = parentIndex;
    }
  }

  private sinkDown(index: number): void {
    const left = 2 * index + 1;
    const right = 2 * index + 2;
    let smallest = index;

    if (left < this.heap.length && this.heap[left].priority < this.heap[smallest].priority) {
      smallest = left;
    }

    if (right < this.heap.length && this.heap[right].priority < this.heap[smallest].priority) {
      smallest = right;
    }

    if (smallest !== index) {
      [this.heap[index], this.heap[smallest]] = [this.heap[smallest], this.heap[index]];
      this.sinkDown(smallest);
    }
  }
}

export class RedBlackTree<T> {
  private root: RBTreeNode<T> | null = null;

  insert(key: number, value: T): void {
    const newNode = new RBTreeNode<T>(key, value);

    if (!this.root) {
      this.root = newNode;
      this.root.isRed = false;
      return;
    }

    let current = this.root;
    let parent: RBTreeNode<T> | null = null;

    while (current) {
      parent = current;
      if (key < current.key) {
        current = current.left;
      } else if (key > current.key) {
        current = current.right;
      } else {
        // Update existing value
        current.value = value;
        return;
      }
    }

    newNode.parent = parent;

    if (key < parent!.key) {
      parent!.left = newNode;
    } else {
      parent!.right = newNode;
    }

    this.fixInsert(newNode);
  }

  private fixInsert(node: RBTreeNode<T>): void {
    while (node.parent?.isRed) {
      const parent = node.parent;
      const grandparent = parent.parent;

      if (parent === grandparent?.left) {
        const uncle = grandparent.right;

        if (uncle?.isRed) {
          parent.isRed = false;
          uncle.isRed = false;
          grandparent.isRed = true;
          node = grandparent;
        } else {
          if (node === parent.right) {
            node = parent;
            this.rotateLeft(node);
          }

          parent.isRed = false;
          grandparent!.isRed = true;
          this.rotateRight(grandparent!);
        }
      } else {
        const uncle = grandparent!.left;

        if (uncle?.isRed) {
          parent.isRed = false;
          uncle.isRed = false;
          grandparent!.isRed = true;
          node = grandparent!;
        } else {
          if (node === parent.left) {
            node = parent;
            this.rotateRight(node);
          }

          parent.isRed = false;
          grandparent!.isRed = true;
          this.rotateLeft(grandparent!);
        }
      }
    }

    this.root!.isRed = false;
  }

  private rotateLeft(node: RBTreeNode<T>): void {
    const rightChild = node.right!;
    node.right = rightChild.left;

    if (rightChild.left) {
      rightChild.left.parent = node;
    }

    rightChild.parent = node.parent;

    if (!node.parent) {
      this.root = rightChild;
    } else if (node === node.parent.left) {
      node.parent.left = rightChild;
    } else {
      node.parent.right = rightChild;
    }

    rightChild.left = node;
    node.parent = rightChild;
  }

  private rotateRight(node: RBTreeNode<T>): void {
    const leftChild = node.left!;
    node.left = leftChild.right;

    if (leftChild.right) {
      leftChild.right.parent = node;
    }

    leftChild.parent = node.parent;

    if (!node.parent) {
      this.root = leftChild;
    } else if (node === node.parent.right) {
      node.parent.right = leftChild;
    } else {
      node.parent.left = leftChild;
    }

    leftChild.right = node;
    node.parent = leftChild;
  }

  search(key: number): T | null {
    let current = this.root;

    while (current) {
      if (key === current.key) {
        return current.value;
      } else if (key < current.key) {
        current = current.left;
      } else {
        current = current.right;
      }
    }

    return null;
  }

  *inOrderTraversal(): IterableIterator<{ key: number; value: T }> {
    function* traverse(node: RBTreeNode<T> | null): IterableIterator<{ key: number; value: T }> {
      if (!node) return;

      yield* traverse(node.left);
      yield { key: node.key, value: node.value };
      yield* traverse(node.right);
    }

    yield* traverse(this.root);
  }
}

class RBTreeNode<T> {
  key: number;
  value: T;
  left: RBTreeNode<T> | null = null;
  right: RBTreeNode<T> | null = null;
  parent: RBTreeNode<T> | null = null;
  isRed: boolean = true;

  constructor(key: number, value: T) {
    this.key = key;
    this.value = value;
  }
}

export class ConcurrentHashMap<T> {
  private buckets: Map<string, { key: string; value: T; version: number }>[] = [];
  private size: number = 0;
  private bucketCount: number;
  private locks: Map<number, boolean> = new Map();

  constructor(bucketCount: number = 16) {
    this.bucketCount = bucketCount;
    this.buckets = Array.from({ length: bucketCount }, () => new Map());
  }

  private getBucketIndex(key: string): number {
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = ((hash << 5) - hash + key.charCodeAt(i)) & 0xffffffff;
    }
    return Math.abs(hash) % this.bucketCount;
  }

  private async acquireLock(bucketIndex: number): Promise<void> {
    while (this.locks.get(bucketIndex)) {
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    this.locks.set(bucketIndex, true);
  }

  private releaseLock(bucketIndex: number): void {
    this.locks.set(bucketIndex, false);
  }

  async set(key: string, value: T): Promise<void> {
    const bucketIndex = this.getBucketIndex(key);
    await this.acquireLock(bucketIndex);

    try {
      const bucket = this.buckets[bucketIndex];
      const existing = bucket.get(key);

      if (!existing) {
        this.size++;
      }

      bucket.set(key, { key, value, version: Date.now() });
    } finally {
      this.releaseLock(bucketIndex);
    }
  }

  async get(key: string): Promise<T | undefined> {
    const bucketIndex = this.getBucketIndex(key);
    await this.acquireLock(bucketIndex);

    try {
      const bucket = this.buckets[bucketIndex];
      return bucket.get(key)?.value;
    } finally {
      this.releaseLock(bucketIndex);
    }
  }

  async has(key: string): Promise<boolean> {
    const bucketIndex = this.getBucketIndex(key);
    await this.acquireLock(bucketIndex);

    try {
      const bucket = this.buckets[bucketIndex];
      return bucket.has(key);
    } finally {
      this.releaseLock(bucketIndex);
    }
  }

  async delete(key: string): Promise<boolean> {
    const bucketIndex = this.getBucketIndex(key);
    await this.acquireLock(bucketIndex);

    try {
      const bucket = this.buckets[bucketIndex];
      const existed = bucket.has(key);

      if (existed) {
        bucket.delete(key);
        this.size--;
      }

      return existed;
    } finally {
      this.releaseLock(bucketIndex);
    }
  }

  getSize(): number {
    return this.size;
  }

  async *entries(): AsyncIterableIterator<[string, T]> {
    for (let i = 0; i < this.bucketCount; i++) {
      await this.acquireLock(i);
      try {
        for (const [, entry] of this.buckets[i]) {
          yield [entry.key, entry.value];
        }
      } finally {
        this.releaseLock(i);
      }
    }
  }
}
