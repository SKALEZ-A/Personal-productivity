import { EventEmitter } from 'events';

export interface NeuralNetworkConfig {
  inputSize: number;
  hiddenLayers: number[];
  outputSize: number;
  learningRate: number;
  activationFunction: 'sigmoid' | 'tanh' | 'relu' | 'leakyRelu';
  regularization: 'l1' | 'l2' | 'dropout' | 'none';
  regularizationRate: number;
}

export interface TrainingData {
  inputs: number[][];
  outputs: number[][];
  epochs: number;
  batchSize: number;
  validationSplit: number;
}

export interface ModelMetrics {
  accuracy: number;
  loss: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: number[][];
}

export interface PredictionResult {
  prediction: number[];
  confidence: number;
  probabilities: number[];
  featureImportance: Map<string, number>;
}

export class AdvancedNeuralNetworkService extends EventEmitter {
  private weights: number[][][] = [];
  private biases: number[][] = [];
  private config: NeuralNetworkConfig;
  private trained: boolean = false;
  private trainingHistory: ModelMetrics[] = [];
  private featureNames: string[] = [];

  constructor(config: NeuralNetworkConfig) {
    super();
    this.config = config;
    this.initializeNetwork();
  }

  private initializeNetwork(): void {
    const layers = [this.config.inputSize, ...this.config.hiddenLayers, this.config.outputSize];

    for (let i = 0; i < layers.length - 1; i++) {
      const layerWeights: number[][] = [];
      for (let j = 0; j < layers[i + 1]; j++) {
        const neuronWeights: number[] = [];
        for (let k = 0; k < layers[i]; k++) {
          neuronWeights.push(this.randomWeight());
        }
        layerWeights.push(neuronWeights);
      }
      this.weights.push(layerWeights);
      this.biases.push(new Array(layers[i + 1]).fill(0).map(() => this.randomWeight()));
    }
  }

  private randomWeight(): number {
    return (Math.random() - 0.5) * 2 / Math.sqrt(this.config.inputSize);
  }

  private activationFunction(x: number): number {
    switch (this.config.activationFunction) {
      case 'sigmoid':
        return 1 / (1 + Math.exp(-x));
      case 'tanh':
        return Math.tanh(x);
      case 'relu':
        return Math.max(0, x);
      case 'leakyRelu':
        return x > 0 ? x : 0.01 * x;
      default:
        return x;
    }
  }

  private activationDerivative(x: number): number {
    switch (this.config.activationFunction) {
      case 'sigmoid':
        const sig = this.activationFunction(x);
        return sig * (1 - sig);
      case 'tanh':
        const tanh = this.activationFunction(x);
        return 1 - tanh * tanh;
      case 'relu':
        return x > 0 ? 1 : 0;
      case 'leakyRelu':
        return x > 0 ? 1 : 0.01;
      default:
        return 1;
    }
  }

  private forwardPropagation(input: number[]): number[] {
    let currentActivation = input;

    for (let layerIndex = 0; layerIndex < this.weights.length; layerIndex++) {
      const nextActivation: number[] = [];

      for (let neuronIndex = 0; neuronIndex < this.weights[layerIndex].length; neuronIndex++) {
        let sum = this.biases[layerIndex][neuronIndex];

        for (let weightIndex = 0; weightIndex < this.weights[layerIndex][neuronIndex].length; weightIndex++) {
          sum += currentActivation[weightIndex] * this.weights[layerIndex][neuronIndex][weightIndex];
        }

        nextActivation.push(this.activationFunction(sum));
      }

      currentActivation = nextActivation;
    }

    return currentActivation;
  }

  private backPropagation(input: number[], target: number[], learningRate: number): void {
    const activations: number[][] = [input];
    const weightedInputs: number[][] = [];

    // Forward pass to collect activations
    let currentActivation = input;
    for (let layerIndex = 0; layerIndex < this.weights.length; layerIndex++) {
      const layerWeightedInputs: number[] = [];
      const nextActivation: number[] = [];

      for (let neuronIndex = 0; neuronIndex < this.weights[layerIndex].length; neuronIndex++) {
        let sum = this.biases[layerIndex][neuronIndex];

        for (let weightIndex = 0; weightIndex < this.weights[layerIndex][neuronIndex].length; weightIndex++) {
          sum += currentActivation[weightIndex] * this.weights[layerIndex][neuronIndex][weightIndex];
        }

        layerWeightedInputs.push(sum);
        nextActivation.push(this.activationFunction(sum));
      }

      weightedInputs.push(layerWeightedInputs);
      activations.push(nextActivation);
      currentActivation = nextActivation;
    }

    // Backward pass
    const outputLayer = this.weights.length - 1;
    const outputErrors: number[] = [];

    for (let i = 0; i < target.length; i++) {
      outputErrors.push(target[i] - activations[outputLayer + 1][i]);
    }

    let currentErrors = outputErrors;

    for (let layerIndex = outputLayer; layerIndex >= 0; layerIndex--) {
      const nextErrors: number[] = new Array(activations[layerIndex].length).fill(0);

      for (let neuronIndex = 0; neuronIndex < this.weights[layerIndex].length; neuronIndex++) {
        const error = currentErrors[neuronIndex];
        const weightedInput = weightedInputs[layerIndex][neuronIndex];

        // Calculate regularization penalty
        let regularizationPenalty = 0;
        if (this.config.regularization === 'l2') {
          regularizationPenalty = this.config.regularizationRate * this.weights[layerIndex][neuronIndex].reduce((sum, w) => sum + w * w, 0);
        } else if (this.config.regularization === 'l1') {
          regularizationPenalty = this.config.regularizationRate * this.weights[layerIndex][neuronIndex].reduce((sum, w) => sum + Math.abs(w), 0);
        }

        const delta = error * this.activationDerivative(weightedInput) + regularizationPenalty;

        // Update bias
        this.biases[layerIndex][neuronIndex] += learningRate * delta;

        // Update weights and calculate next layer errors
        for (let prevNeuronIndex = 0; prevNeuronIndex < this.weights[layerIndex][neuronIndex].length; prevNeuronIndex++) {
          nextErrors[prevNeuronIndex] += delta * this.weights[layerIndex][neuronIndex][prevNeuronIndex];
          this.weights[layerIndex][neuronIndex][prevNeuronIndex] += learningRate * delta * activations[layerIndex][prevNeuronIndex];
        }
      }

      currentErrors = nextErrors;
    }
  }

  async train(data: TrainingData): Promise<ModelMetrics> {
    const { inputs, outputs, epochs, batchSize, validationSplit } = data;

    const validationSize = Math.floor(inputs.length * validationSplit);
    const trainSize = inputs.length - validationSize;

    const trainInputs = inputs.slice(0, trainSize);
    const trainOutputs = outputs.slice(0, trainSize);
    const valInputs = inputs.slice(trainSize);
    const valOutputs = outputs.slice(trainSize);

    for (let epoch = 0; epoch < epochs; epoch++) {
      // Shuffle training data
      const indices = Array.from({ length: trainSize }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }

      // Train in batches
      for (let batchStart = 0; batchStart < trainSize; batchStart += batchSize) {
        const batchEnd = Math.min(batchStart + batchSize, trainSize);

        for (let i = batchStart; i < batchEnd; i++) {
          const index = indices[i];
          this.backPropagation(trainInputs[index], trainOutputs[index], this.config.learningRate);
        }
      }

      // Calculate metrics
      const metrics = this.evaluate(valInputs, valOutputs);
      this.trainingHistory.push(metrics);

      this.emit('epochComplete', {
        epoch: epoch + 1,
        metrics,
        progress: (epoch + 1) / epochs
      });

      // Early stopping check
      if (epoch > 10 && this.checkEarlyStopping()) {
        break;
      }
    }

    this.trained = true;
    return this.trainingHistory[this.trainingHistory.length - 1];
  }

  private checkEarlyStopping(): boolean {
    if (this.trainingHistory.length < 10) return false;

    const recent = this.trainingHistory.slice(-5);
    const avgRecentLoss = recent.reduce((sum, m) => sum + m.loss, 0) / recent.length;

    const earlier = this.trainingHistory.slice(-10, -5);
    const avgEarlierLoss = earlier.reduce((sum, m) => sum + m.loss, 0) / earlier.length;

    return avgRecentLoss >= avgEarlierLoss * 0.99; // No significant improvement
  }

  evaluate(inputs: number[][], targets: number[][]): ModelMetrics {
    let correct = 0;
    let totalLoss = 0;
    const predictions: number[][] = [];
    const actuals: number[][] = [];

    for (let i = 0; i < inputs.length; i++) {
      const prediction = this.forwardPropagation(inputs[i]);
      predictions.push(prediction);
      actuals.push(targets[i]);

      // Calculate loss (MSE for regression, cross-entropy for classification)
      const loss = this.calculateLoss(prediction, targets[i]);
      totalLoss += loss;

      // For classification accuracy
      const predictedClass = prediction.indexOf(Math.max(...prediction));
      const actualClass = targets[i].indexOf(Math.max(...targets[i]));
      if (predictedClass === actualClass) correct++;
    }

    const accuracy = correct / inputs.length;
    const avgLoss = totalLoss / inputs.length;

    const { precision, recall, f1Score, confusionMatrix } = this.calculateClassificationMetrics(predictions, actuals);

    return {
      accuracy,
      loss: avgLoss,
      precision,
      recall,
      f1Score,
      confusionMatrix
    };
  }

  private calculateLoss(prediction: number[], target: number[]): number {
    // Mean Squared Error for regression
    let loss = 0;
    for (let i = 0; i < prediction.length; i++) {
      loss += Math.pow(prediction[i] - target[i], 2);
    }
    return loss / prediction.length;
  }

  private calculateClassificationMetrics(predictions: number[][], actuals: number[][]): {
    precision: number;
    recall: number;
    f1Score: number;
    confusionMatrix: number[][];
  } {
    const numClasses = this.config.outputSize;
    const confusionMatrix = Array(numClasses).fill(0).map(() => Array(numClasses).fill(0));

    for (let i = 0; i < predictions.length; i++) {
      const predictedClass = predictions[i].indexOf(Math.max(...predictions[i]));
      const actualClass = actuals[i].indexOf(Math.max(...actuals[i]));
      confusionMatrix[actualClass][predictedClass]++;
    }

    let totalPrecision = 0;
    let totalRecall = 0;

    for (let i = 0; i < numClasses; i++) {
      const truePositives = confusionMatrix[i][i];
      const falsePositives = confusionMatrix.reduce((sum, row, j) => sum + (j !== i ? row[i] : 0), 0);
      const falseNegatives = confusionMatrix[i].reduce((sum, val, j) => sum + (j !== i ? val : 0), 0);

      const precision = truePositives / (truePositives + falsePositives) || 0;
      const recall = truePositives / (truePositives + falseNegatives) || 0;

      totalPrecision += precision;
      totalRecall += recall;
    }

    const precision = totalPrecision / numClasses;
    const recall = totalRecall / numClasses;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;

    return { precision, recall, f1Score, confusionMatrix };
  }

  predict(input: number[], featureNames?: string[]): PredictionResult {
    if (!this.trained) {
      throw new Error('Model must be trained before making predictions');
    }

    const prediction = this.forwardPropagation(input);
    const confidence = Math.max(...prediction);
    const predictedClass = prediction.indexOf(confidence);

    // Calculate feature importance using gradient-based methods
    const featureImportance = new Map<string, number>();
    if (featureNames) {
      this.featureNames = featureNames;
      const importance = this.calculateFeatureImportance(input);
      featureNames.forEach((name, index) => {
        featureImportance.set(name, importance[index]);
      });
    }

    return {
      prediction,
      confidence,
      probabilities: prediction,
      featureImportance
    };
  }

  private calculateFeatureImportance(input: number[]): number[] {
    const importance: number[] = new Array(input.length).fill(0);
    const epsilon = 0.001;

    const basePrediction = this.forwardPropagation(input);

    for (let i = 0; i < input.length; i++) {
      const perturbedInput = [...input];
      perturbedInput[i] += epsilon;

      const perturbedPrediction = this.forwardPropagation(perturbedInput);
      const diff = perturbedPrediction.map((p, idx) => Math.abs(p - basePrediction[idx]));

      importance[i] = diff.reduce((sum, val) => sum + val, 0) / diff.length;
    }

    // Normalize importance
    const maxImportance = Math.max(...importance);
    return importance.map(imp => maxImportance > 0 ? imp / maxImportance : 0);
  }

  saveModel(): string {
    const modelData = {
      config: this.config,
      weights: this.weights,
      biases: this.biases,
      trained: this.trained,
      featureNames: this.featureNames,
      trainingHistory: this.trainingHistory
    };

    return JSON.stringify(modelData, null, 2);
  }

  loadModel(modelJson: string): void {
    const modelData = JSON.parse(modelJson);

    this.config = modelData.config;
    this.weights = modelData.weights;
    this.biases = modelData.biases;
    this.trained = modelData.trained;
    this.featureNames = modelData.featureNames || [];
    this.trainingHistory = modelData.trainingHistory || [];
  }

  getTrainingHistory(): ModelMetrics[] {
    return [...this.trainingHistory];
  }

  getModelSummary(): string {
    const layers = [this.config.inputSize, ...this.config.hiddenLayers, this.config.outputSize];
    let summary = `Neural Network Architecture:\n`;
    summary += `Input Layer: ${layers[0]} neurons\n`;

    for (let i = 1; i < layers.length - 1; i++) {
      summary += `Hidden Layer ${i}: ${layers[i]} neurons (${this.config.activationFunction})\n`;
    }

    summary += `Output Layer: ${layers[layers.length - 1]} neurons\n`;
    summary += `Regularization: ${this.config.regularization} (${this.config.regularizationRate})\n`;
    summary += `Learning Rate: ${this.config.learningRate}\n`;
    summary += `Trained: ${this.trained}\n`;

    if (this.trained && this.trainingHistory.length > 0) {
      const lastMetrics = this.trainingHistory[this.trainingHistory.length - 1];
      summary += `Final Metrics - Accuracy: ${(lastMetrics.accuracy * 100).toFixed(2)}%, `;
      summary += `Loss: ${lastMetrics.loss.toFixed(4)}, `;
      summary += `F1-Score: ${lastMetrics.f1Score.toFixed(4)}\n`;
    }

    return summary;
  }

  exportToTensorFlow(): string {
    // Generate TensorFlow.js compatible code
    let code = `// TensorFlow.js Model Export\nconst model = tf.sequential();\n\n`;

    const layers = [this.config.inputSize, ...this.config.hiddenLayers, this.config.outputSize];

    for (let i = 0; i < this.weights.length; i++) {
      const inputShape = i === 0 ? [layers[i]] : undefined;
      const activation = this.config.activationFunction === 'leakyRelu' ? 'relu' : this.config.activationFunction;

      code += `model.add(tf.layers.dense({ `;
      code += `units: ${layers[i + 1]}, `;
      if (inputShape) code += `inputShape: [${inputShape[0]}], `;
      if (activation !== 'linear') code += `activation: '${activation}', `;
      code += `useBias: true `;
      code += `}));\n`;
    }

    code += `\n// Set weights manually\n`;
    code += `const weights = ${JSON.stringify(this.weights)};\n`;
    code += `const biases = ${JSON.stringify(this.biases)};\n`;

    return code;
  }

  async hyperparameterTuning(trainingData: TrainingData, paramGrid: Partial<NeuralNetworkConfig>[]): Promise<NeuralNetworkConfig> {
    let bestConfig = this.config;
    let bestScore = 0;

    for (const params of paramGrid) {
      const testConfig = { ...this.config, ...params };
      const testNetwork = new AdvancedNeuralNetworkService(testConfig);

      try {
        const metrics = await testNetwork.train(trainingData);

        if (metrics.f1Score > bestScore) {
          bestScore = metrics.f1Score;
          bestConfig = testConfig;
        }

        this.emit('tuningProgress', {
          config: testConfig,
          score: metrics.f1Score,
          bestScore
        });
      } catch (error) {
        console.warn('Failed to train with config:', testConfig, error);
      }
    }

    return bestConfig;
  }

  async crossValidation(trainingData: TrainingData, folds: number = 5): Promise<ModelMetrics> {
    const { inputs, outputs } = trainingData;
    const foldSize = Math.floor(inputs.length / folds);
    const metrics: ModelMetrics[] = [];

    for (let fold = 0; fold < folds; fold++) {
      const valStart = fold * foldSize;
      const valEnd = fold === folds - 1 ? inputs.length : (fold + 1) * foldSize;

      const valInputs = inputs.slice(valStart, valEnd);
      const valOutputs = outputs.slice(valStart, valEnd);
      const trainInputs = [...inputs.slice(0, valStart), ...inputs.slice(valEnd)];
      const trainOutputs = [...outputs.slice(0, valStart), ...outputs.slice(valEnd)];

      const foldConfig = { ...this.config };
      const foldNetwork = new AdvancedNeuralNetworkService(foldConfig);

      const foldMetrics = await foldNetwork.train({
        inputs: trainInputs,
        outputs: trainOutputs,
        epochs: trainingData.epochs,
        batchSize: trainingData.batchSize,
        validationSplit: 0
      });

      const validationMetrics = foldNetwork.evaluate(valInputs, valOutputs);
      metrics.push(validationMetrics);
    }

    // Average metrics across folds
    const avgMetrics: ModelMetrics = {
      accuracy: metrics.reduce((sum, m) => sum + m.accuracy, 0) / folds,
      loss: metrics.reduce((sum, m) => sum + m.loss, 0) / folds,
      precision: metrics.reduce((sum, m) => sum + m.precision, 0) / folds,
      recall: metrics.reduce((sum, m) => sum + m.recall, 0) / folds,
      f1Score: metrics.reduce((sum, m) => sum + m.f1Score, 0) / folds,
      confusionMatrix: [] // Not meaningful to average confusion matrices
    };

    return avgMetrics;
  }
}

export class PatternRecognitionService {
  private neuralNetwork: AdvancedNeuralNetworkService;
  private patterns: Map<string, number[][]> = new Map();
  private patternMetadata: Map<string, any> = new Map();

  constructor() {
    const config: NeuralNetworkConfig = {
      inputSize: 100, // Feature vector size
      hiddenLayers: [64, 32],
      outputSize: 10, // Number of pattern categories
      learningRate: 0.01,
      activationFunction: 'relu',
      regularization: 'dropout',
      regularizationRate: 0.1
    };

    this.neuralNetwork = new AdvancedNeuralNetworkService(config);
  }

  async learnPattern(patternId: string, features: number[], category: number, metadata?: any): Promise<void> {
    if (!this.patterns.has(patternId)) {
      this.patterns.set(patternId, []);
    }

    this.patterns.get(patternId)!.push(features);

    if (metadata) {
      this.patternMetadata.set(patternId, metadata);
    }

    // Retrain network with new pattern
    await this.trainNetwork();
  }

  private async trainNetwork(): Promise<void> {
    const allFeatures: number[][] = [];
    const allLabels: number[][] = [];

    for (const [patternId, features] of this.patterns) {
      const metadata = this.patternMetadata.get(patternId);
      const category = metadata?.category || 0;

      features.forEach(feature => {
        allFeatures.push(feature);
        const label = new Array(10).fill(0);
        label[category] = 1;
        allLabels.push(label);
      });
    }

    if (allFeatures.length > 0) {
      await this.neuralNetwork.train({
        inputs: allFeatures,
        outputs: allLabels,
        epochs: 50,
        batchSize: 32,
        validationSplit: 0.2
      });
    }
  }

  recognizePattern(features: number[]): { patternId: string; confidence: number; category: number } | null {
    const result = this.neuralNetwork.predict(features);
    const predictedCategory = result.prediction.indexOf(Math.max(...result.prediction));

    // Find closest known pattern
    let bestMatch: { patternId: string; distance: number } | null = null;

    for (const [patternId, patternFeatures] of this.patterns) {
      for (const patternFeature of patternFeatures) {
        const distance = this.euclideanDistance(features, patternFeature);
        if (!bestMatch || distance < bestMatch.distance) {
          bestMatch = { patternId, distance };
        }
      }
    }

    if (bestMatch && bestMatch.distance < 0.5) { // Similarity threshold
      return {
        patternId: bestMatch.patternId,
        confidence: result.confidence,
        category: predictedCategory
      };
    }

    return null;
  }

  private euclideanDistance(a: number[], b: number[]): number {
    return Math.sqrt(a.reduce((sum, val, i) => sum + Math.pow(val - b[i], 2), 0));
  }

  getPatternStatistics(): { [patternId: string]: { count: number; avgConfidence: number; categories: Set<number> } } {
    const stats: { [patternId: string]: { count: number; avgConfidence: number; categories: Set<number> } } = {};

    for (const [patternId, features] of this.patterns) {
      const metadata = this.patternMetadata.get(patternId);
      const category = metadata?.category || 0;

      if (!stats[patternId]) {
        stats[patternId] = { count: 0, avgConfidence: 0, categories: new Set() };
      }

      stats[patternId].count += features.length;
      stats[patternId].categories.add(category);
    }

    return stats;
  }

  exportPatterns(): string {
    const exportData = {
      patterns: Object.fromEntries(this.patterns),
      metadata: Object.fromEntries(this.patternMetadata),
      model: this.neuralNetwork.saveModel()
    };

    return JSON.stringify(exportData, null, 2);
  }

  importPatterns(data: string): void {
    const importData = JSON.parse(data);
    this.patterns = new Map(Object.entries(importData.patterns));
    this.patternMetadata = new Map(Object.entries(importData.metadata));
    this.neuralNetwork.loadModel(importData.model);
  }
}

export class PredictiveAnalyticsService {
  private timeSeriesModels: Map<string, AdvancedNeuralNetworkService> = new Map();
  private seasonalityDetectors: Map<string, { period: number; strength: number }> = new Map();

  constructor() {
    // Initialize with common time series patterns
    this.initializeTimeSeriesModels();
  }

  private initializeTimeSeriesModels(): void {
    const models = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'];

    models.forEach(model => {
      const config: NeuralNetworkConfig = {
        inputSize: 30, // Look back 30 periods
        hiddenLayers: [64, 32],
        outputSize: 7, // Predict next 7 periods
        learningRate: 0.001,
        activationFunction: 'tanh',
        regularization: 'l2',
        regularizationRate: 0.01
      };

      this.timeSeriesModels.set(model, new AdvancedNeuralNetworkService(config));
    });
  }

  async trainTimeSeriesModel(modelType: string, historicalData: number[], periods: number[]): Promise<ModelMetrics> {
    const model = this.timeSeriesModels.get(modelType);
    if (!model) throw new Error(`Unknown model type: ${modelType}`);

    // Prepare training data
    const trainingData = this.prepareTimeSeriesData(historicalData, periods);

    return await model.train(trainingData);
  }

  private prepareTimeSeriesData(data: number[], periods: number[]): TrainingData {
    const inputs: number[][] = [];
    const outputs: number[][] = [];
    const lookBack = 30;
    const forecastHorizon = 7;

    for (let i = lookBack; i < data.length - forecastHorizon; i++) {
      const input = data.slice(i - lookBack, i);
      const output = data.slice(i, i + forecastHorizon);

      inputs.push(input);
      outputs.push(output);
    }

    return {
      inputs,
      outputs,
      epochs: 100,
      batchSize: 32,
      validationSplit: 0.2
    };
  }

  predictTimeSeries(modelType: string, recentData: number[]): { predictions: number[]; confidence: number; trend: 'up' | 'down' | 'stable' } {
    const model = this.timeSeriesModels.get(modelType);
    if (!model) throw new Error(`Unknown model type: ${modelType}`);

    // Ensure we have enough data
    const input = recentData.length >= 30 ? recentData.slice(-30) : this.padData(recentData, 30);

    const result = model.predict(input);

    // Analyze trend
    const trend = this.analyzeTrend(result.prediction);

    return {
      predictions: result.prediction,
      confidence: result.confidence,
      trend
    };
  }

  private padData(data: number[], targetLength: number): number[] {
    const padding = new Array(targetLength - data.length).fill(data[data.length - 1] || 0);
    return [...padding, ...data];
  }

  private analyzeTrend(predictions: number[]): 'up' | 'down' | 'stable' {
    if (predictions.length < 2) return 'stable';

    const firstHalf = predictions.slice(0, Math.floor(predictions.length / 2));
    const secondHalf = predictions.slice(Math.floor(predictions.length / 2));

    const firstAvg = firstHalf.reduce((sum, val) => sum + val, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, val) => sum + val, 0) / secondHalf.length;

    const change = (secondAvg - firstAvg) / firstAvg;

    if (change > 0.05) return 'up';
    if (change < -0.05) return 'down';
    return 'stable';
  }

  detectSeasonality(data: number[], maxPeriod: number = 365): { period: number; strength: number; phase: number } {
    let bestPeriod = 1;
    let bestStrength = 0;
    let bestPhase = 0;

    // Use autocorrelation to detect seasonality
    for (let period = 2; period <= Math.min(maxPeriod, data.length / 2); period++) {
      const strength = this.calculateAutocorrelation(data, period);

      if (strength > bestStrength) {
        bestStrength = strength;
        bestPeriod = period;

        // Calculate phase
        bestPhase = this.calculatePhase(data, period);
      }
    }

    return { period: bestPeriod, strength: bestStrength, phase: bestPhase };
  }

  private calculateAutocorrelation(data: number[], lag: number): number {
    const n = data.length - lag;
    if (n <= 0) return 0;

    const mean = data.reduce((sum, val) => sum + val, 0) / data.length;

    let numerator = 0;
    let denominator1 = 0;
    let denominator2 = 0;

    for (let i = 0; i < n; i++) {
      const diff1 = data[i] - mean;
      const diff2 = data[i + lag] - mean;

      numerator += diff1 * diff2;
      denominator1 += diff1 * diff1;
      denominator2 += diff2 * diff2;
    }

    const denominator = Math.sqrt(denominator1 * denominator2);
    return denominator > 0 ? numerator / denominator : 0;
  }

  private calculatePhase(data: number[], period: number): number {
    // Find the phase by finding the maximum correlation at different offsets
    let maxCorrelation = 0;
    let bestPhase = 0;

    for (let phase = 0; phase < period; phase++) {
      let correlation = 0;
      let count = 0;

      for (let i = phase; i < data.length - period; i += period) {
        if (i + period < data.length) {
          correlation += data[i] * data[i + period];
          count++;
        }
      }

      if (count > 0) {
        correlation /= count;
        if (correlation > maxCorrelation) {
          maxCorrelation = correlation;
          bestPhase = phase;
        }
      }
    }

    return bestPhase;
  }

  forecastWithConfidence(modelType: string, data: number[], confidenceLevel: number = 0.95): {
    forecast: number[];
    lowerBound: number[];
    upperBound: number[];
    confidence: number;
  } {
    const prediction = this.predictTimeSeries(modelType, data);

    // Calculate prediction intervals using bootstrapping
    const bootstrapSamples = 1000;
    const forecastSamples: number[][] = [];

    for (let i = 0; i < bootstrapSamples; i++) {
      const bootstrapData = this.bootstrapSample(data);
      const samplePrediction = this.predictTimeSeries(modelType, bootstrapData);
      forecastSamples.push(samplePrediction.predictions);
    }

    const lowerBound: number[] = [];
    const upperBound: number[] = [];

    for (let t = 0; t < prediction.predictions.length; t++) {
      const timeSamples = forecastSamples.map(sample => sample[t]).sort((a, b) => a - b);
      const lowerIndex = Math.floor(timeSamples.length * (1 - confidenceLevel) / 2);
      const upperIndex = Math.floor(timeSamples.length * (1 - (1 - confidenceLevel) / 2));

      lowerBound.push(timeSamples[lowerIndex]);
      upperBound.push(timeSamples[upperIndex]);
    }

    return {
      forecast: prediction.predictions,
      lowerBound,
      upperBound,
      confidence: prediction.confidence
    };
  }

  private bootstrapSample(data: number[]): number[] {
    const sample: number[] = [];
    for (let i = 0; i < data.length; i++) {
      const randomIndex = Math.floor(Math.random() * data.length);
      sample.push(data[randomIndex]);
    }
    return sample;
  }

  anomalyDetection(data: number[], threshold: number = 3): { anomalies: number[]; scores: number[] } {
    // Use Isolation Forest-like approach
    const scores = this.calculateAnomalyScores(data);
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const std = Math.sqrt(scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length);

    const anomalies: number[] = [];
    scores.forEach((score, index) => {
      if (Math.abs((score - mean) / std) > threshold) {
        anomalies.push(index);
      }
    });

    return { anomalies, scores };
  }

  private calculateAnomalyScores(data: number[]): number[] {
    const scores: number[] = [];
    const windowSize = Math.min(20, Math.floor(data.length / 5));

    for (let i = 0; i < data.length; i++) {
      const start = Math.max(0, i - windowSize);
      const end = Math.min(data.length, i + windowSize + 1);
      const window = data.slice(start, end);

      const mean = window.reduce((sum, val) => sum + val, 0) / window.length;
      const variance = window.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / window.length;

      const score = variance > 0 ? Math.pow(data[i] - mean, 2) / variance : 0;
      scores.push(score);
    }

    return scores;
  }

  crossCorrelation(series1: number[], series2: number[], maxLag: number = 50): { correlations: number[]; lags: number[]; bestLag: number; bestCorrelation: number } {
    const correlations: number[] = [];
    const lags: number[] = [];

    for (let lag = -maxLag; lag <= maxLag; lag++) {
      const correlation = this.calculateCrossCorrelation(series1, series2, lag);
      correlations.push(correlation);
      lags.push(lag);
    }

    const bestIndex = correlations.indexOf(Math.max(...correlations));
    const bestLag = lags[bestIndex];
    const bestCorrelation = correlations[bestIndex];

    return { correlations, lags, bestLag, bestCorrelation };
  }

  private calculateCrossCorrelation(series1: number[], series2: number[], lag: number): number {
    let sum1 = 0, sum2 = 0, sum1Sq = 0, sum2Sq = 0, sumProd = 0;
    let n = 0;

    for (let i = Math.max(0, lag); i < Math.min(series1.length, series2.length + lag); i++) {
      const val1 = series1[i];
      const val2 = series2[i - lag];

      sum1 += val1;
      sum2 += val2;
      sum1Sq += val1 * val1;
      sum2Sq += val2 * val2;
      sumProd += val1 * val2;
      n++;
    }

    if (n === 0) return 0;

    const numerator = n * sumProd - sum1 * sum2;
    const denominator = Math.sqrt((n * sum1Sq - sum1 * sum1) * (n * sum2Sq - sum2 * sum2));

    return denominator > 0 ? numerator / denominator : 0;
  }

  saveModels(): string {
    const models: { [key: string]: string } = {};
    for (const [type, model] of this.timeSeriesModels) {
      models[type] = model.saveModel();
    }

    return JSON.stringify({
      models,
      seasonality: Object.fromEntries(this.seasonalityDetectors)
    }, null, 2);
  }

  loadModels(data: string): void {
    const parsed = JSON.parse(data);

    for (const [type, modelData] of Object.entries(parsed.models)) {
      if (this.timeSeriesModels.has(type)) {
        this.timeSeriesModels.get(type)!.loadModel(modelData as string);
      }
    }

    this.seasonalityDetectors = new Map(Object.entries(parsed.seasonality));
  }
}
