import { Task, Project, Habit, Note, Goal, CalendarEvent } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface VoiceCommand {
  id: string;
  command: string;
  intent: string;
  entities: Array<{
    type: 'task' | 'project' | 'habit' | 'note' | 'goal' | 'calendar' | 'time' | 'date' | 'number' | 'text';
    value: string;
    confidence: number;
  }>;
  confidence: number;
  timestamp: Date;
  processed: boolean;
  result?: any;
  error?: string;
}

export interface VoiceProfile {
  id: string;
  userId: string;
  name: string;
  wakeWord: string;
  language: string;
  accent: string;
  sampleRate: number;
  channels: number;
  calibrationData: {
    averageVolume: number;
    backgroundNoise: number;
    voiceFrequency: number;
    recognitionAccuracy: number;
  };
  isActive: boolean;
  createdAt: Date;
  lastUsed: Date;
}

export interface VoiceIntent {
  name: string;
  patterns: string[];
  examples: string[];
  handler: (entities: VoiceCommand['entities'], context?: any) => Promise<any>;
  requiredEntities: string[];
  optionalEntities: string[];
  confidenceThreshold: number;
}

export interface SpeechSynthesisConfig {
  voice: string;
  rate: number;
  pitch: number;
  volume: number;
  language: string;
}

export interface VoiceAnalytics {
  totalCommands: number;
  successfulCommands: number;
  failedCommands: number;
  averageConfidence: number;
  mostUsedIntents: Array<{ intent: string; count: number }>;
  errorRate: number;
  averageResponseTime: number;
  recognitionAccuracy: number;
  userSatisfaction: number; // 1-5 scale
}

export interface VoiceSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  duration: number;
  commands: VoiceCommand[];
  status: 'active' | 'completed' | 'error';
  wakeWordDetected: boolean;
  totalAudioProcessed: number; // bytes
  averageConfidence: number;
}

export class VoiceCommandService {
  private isListening: boolean = false;
  private isProcessing: boolean = false;
  private currentSession: VoiceSession | null = null;
  private voiceProfiles: Map<string, VoiceProfile> = new Map();
  private intents: Map<string, VoiceIntent> = new Map();
  private commands: VoiceCommand[] = [];
  private sessions: VoiceSession[] = [];
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;

  // Speech recognition
  private recognition: any = null; // SpeechRecognition API
  private synthesis: SpeechSynthesis | null = null;

  // Configuration
  private config = {
    wakeWord: 'hey assistant',
    language: 'en-US',
    continuous: true,
    interimResults: false,
    maxAlternatives: 3,
    confidenceThreshold: 0.7,
    silenceTimeout: 3000, // ms
    maxSessionDuration: 300000, // 5 minutes
    audioSampleRate: 16000,
    audioChannels: 1
  };

  constructor() {
    this.initializeSpeechRecognition();
    this.initializeSpeechSynthesis();
    this.registerDefaultIntents();
    this.loadVoiceProfiles();
    this.loadCommands();
  }

  // Voice profile management
  async createVoiceProfile(
    userId: string,
    name: string,
    wakeWord: string = this.config.wakeWord
  ): Promise<VoiceProfile> {
    const profile: VoiceProfile = {
      id: uuidv4(),
      userId,
      name,
      wakeWord,
      language: this.config.language,
      accent: 'neutral',
      sampleRate: this.config.audioSampleRate,
      channels: this.config.audioChannels,
      calibrationData: {
        averageVolume: 0,
        backgroundNoise: 0,
        voiceFrequency: 0,
        recognitionAccuracy: 0
      },
      isActive: true,
      createdAt: new Date(),
      lastUsed: new Date()
    };

    this.voiceProfiles.set(profile.id, profile);
    this.saveVoiceProfiles();

    return profile;
  }

  async calibrateVoiceProfile(profileId: string): Promise<void> {
    const profile = this.voiceProfiles.get(profileId);
    if (!profile) return;

    // Start calibration session
    const calibrationData: number[] = [];
    const noiseData: number[] = [];

    // Record sample audio for 10 seconds
    await this.startListening();

    setTimeout(() => {
      this.stopListening();

      // Analyze collected audio data
      const avgVolume = calibrationData.reduce((a, b) => a + b, 0) / calibrationData.length;
      const avgNoise = noiseData.reduce((a, b) => a + b, 0) / noiseData.length;

      profile.calibrationData = {
        averageVolume: avgVolume,
        backgroundNoise: avgNoise,
        voiceFrequency: this.calculateDominantFrequency(calibrationData),
        recognitionAccuracy: 0.8 // Mock accuracy
      };

      this.saveVoiceProfiles();
    }, 10000);
  }

  getVoiceProfile(profileId: string): VoiceProfile | null {
    return this.voiceProfiles.get(profileId) || null;
  }

  getActiveVoiceProfile(): VoiceProfile | null {
    return Array.from(this.voiceProfiles.values()).find(p => p.isActive) || null;
  }

  // Voice command processing
  async processVoiceCommand(audioBlob: Blob): Promise<VoiceCommand> {
    const command: VoiceCommand = {
      id: uuidv4(),
      command: '',
      intent: '',
      entities: [],
      confidence: 0,
      timestamp: new Date(),
      processed: false
    };

    try {
      // Convert audio to text
      const transcription = await this.transcribeAudio(audioBlob);
      command.command = transcription.text;
      command.confidence = transcription.confidence;

      if (command.confidence < this.config.confidenceThreshold) {
        command.error = 'Low confidence in speech recognition';
        return command;
      }

      // Extract intent and entities
      const analysis = this.analyzeCommand(command.command);
      command.intent = analysis.intent;
      command.entities = analysis.entities;

      // Execute command
      const result = await this.executeIntent(command.intent, command.entities);
      command.result = result;
      command.processed = true;

    } catch (error: any) {
      command.error = error.message;
      console.error('Voice command processing failed:', error);
    }

    this.commands.push(command);
    this.saveCommands();

    return command;
  }

  async processTextCommand(text: string): Promise<VoiceCommand> {
    const command: VoiceCommand = {
      id: uuidv4(),
      command: text,
      intent: '',
      entities: [],
      confidence: 1.0, // Text input has perfect confidence
      timestamp: new Date(),
      processed: false
    };

    try {
      // Extract intent and entities
      const analysis = this.analyzeCommand(text);
      command.intent = analysis.intent;
      command.entities = analysis.entities;

      // Execute command
      const result = await this.executeIntent(command.intent, command.entities);
      command.result = result;
      command.processed = true;

    } catch (error: any) {
      command.error = error.message;
      console.error('Text command processing failed:', error);
    }

    this.commands.push(command);
    this.saveCommands();

    return command;
  }

  // Voice interaction session management
  async startVoiceSession(profileId?: string): Promise<VoiceSession> {
    if (this.currentSession) {
      await this.endVoiceSession();
    }

    const profile = profileId ? this.voiceProfiles.get(profileId) : this.getActiveVoiceProfile();

    const session: VoiceSession = {
      id: uuidv4(),
      startTime: new Date(),
      duration: 0,
      commands: [],
      status: 'active',
      wakeWordDetected: false,
      totalAudioProcessed: 0,
      averageConfidence: 0
    };

    this.currentSession = session;
    this.sessions.push(session);

    // Start listening
    await this.startListening();

    // Set session timeout
    setTimeout(() => {
      if (this.currentSession?.id === session.id) {
        this.endVoiceSession();
      }
    }, this.config.maxSessionDuration);

    return session;
  }

  async endVoiceSession(): Promise<VoiceSession | null> {
    if (!this.currentSession) return null;

    const session = this.currentSession;
    session.endTime = new Date();
    session.duration = session.endTime.getTime() - session.startTime.getTime();
    session.status = 'completed';

    // Calculate average confidence
    if (session.commands.length > 0) {
      session.averageConfidence = session.commands.reduce((sum, cmd) => sum + cmd.confidence, 0) / session.commands.length;
    }

    await this.stopListening();
    this.currentSession = null;
    this.saveSessions();

    return session;
  }

  // Speech recognition
  private async startListening(): Promise<void> {
    if (this.isListening) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.audioSampleRate,
          channelCount: this.config.audioChannels,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      this.mediaRecorder = new MediaRecorder(stream);
      this.audioContext = new AudioContext();
      this.microphone = this.audioContext.createMediaStreamSource(stream);
      this.analyser = this.audioContext.createAnalyser();

      this.microphone.connect(this.analyser);

      // Start speech recognition
      if (this.recognition) {
        this.recognition.continuous = this.config.continuous;
        this.recognition.interimResults = this.config.interimResults;
        this.recognition.maxAlternatives = this.config.maxAlternatives;
        this.recognition.lang = this.config.language;

        this.recognition.onresult = (event: any) => {
          this.handleSpeechResult(event);
        };

        this.recognition.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
        };

        this.recognition.onend = () => {
          this.isListening = false;
        };

        this.recognition.start();
        this.isListening = true;
      }

    } catch (error) {
      console.error('Failed to start voice listening:', error);
      throw error;
    }
  }

  private async stopListening(): Promise<void> {
    if (!this.isListening) return;

    if (this.recognition) {
      this.recognition.stop();
    }

    if (this.mediaRecorder) {
      this.mediaRecorder.stop();
    }

    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
      this.analyser = null;
      this.microphone = null;
    }

    this.isListening = false;
  }

  private handleSpeechResult(event: any): void {
    const results = Array.from(event.results);
    const lastResult = results[results.length - 1];

    if (lastResult.isFinal) {
      const transcript = lastResult[0].transcript.trim();
      const confidence = lastResult[0].confidence;

      // Check for wake word
      if (this.currentSession && !this.currentSession.wakeWordDetected) {
        if (transcript.toLowerCase().includes(this.config.wakeWord.toLowerCase())) {
          this.currentSession.wakeWordDetected = true;
          this.speak('Yes, I\'m listening. How can I help you?');
          return;
        }
      }

      // Process command
      if (this.currentSession && this.currentSession.wakeWordDetected) {
        this.processTextCommand(transcript).then(command => {
          if (this.currentSession) {
            this.currentSession.commands.push(command);
          }
        });
      }
    }
  }

  // Speech synthesis
  async speak(text: string, config?: Partial<SpeechSynthesisConfig>): Promise<void> {
    if (!this.synthesis) return;

    const utterance = new SpeechSynthesisUtterance(text);

    // Apply configuration
    if (config) {
      if (config.voice) {
        const voice = this.synthesis.getVoices().find(v => v.name === config.voice);
        if (voice) utterance.voice = voice;
      }
      if (config.rate) utterance.rate = config.rate;
      if (config.pitch) utterance.pitch = config.pitch;
      if (config.volume) utterance.volume = config.volume;
      if (config.language) utterance.lang = config.language;
    }

    return new Promise((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve(); // Don't fail on speech synthesis errors

      this.synthesis.speak(utterance);
    });
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.synthesis ? this.synthesis.getVoices() : [];
  }

  // Intent registration and execution
  registerIntent(intent: VoiceIntent): void {
    this.intents.set(intent.name, intent);
  }

  private async executeIntent(intentName: string, entities: VoiceCommand['entities']): Promise<any> {
    const intent = this.intents.get(intentName);
    if (!intent) {
      throw new Error(`Unknown intent: ${intentName}`);
    }

    // Validate required entities
    const missingEntities = intent.requiredEntities.filter(entityType =>
      !entities.some(e => e.type === entityType)
    );

    if (missingEntities.length > 0) {
      throw new Error(`Missing required entities: ${missingEntities.join(', ')}`);
    }

    return await intent.handler(entities);
  }

  // Command analysis
  private analyzeCommand(text: string): { intent: string; entities: VoiceCommand['entities'] } {
    const lowerText = text.toLowerCase();

    // Find matching intent
    for (const [intentName, intent] of this.intents) {
      for (const pattern of intent.patterns) {
        const regex = new RegExp(pattern, 'i');
        const match = lowerText.match(regex);

        if (match) {
          const entities = this.extractEntities(text, intent);
          return {
            intent: intentName,
            entities
          };
        }
      }
    }

    return {
      intent: 'unknown',
      entities: []
    };
  }

  private extractEntities(text: string, intent: VoiceIntent): VoiceCommand['entities'] {
    const entities: VoiceCommand['entities'] = [];

    // Extract time entities
    const timeMatches = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi);
    if (timeMatches) {
      timeMatches.forEach(match => {
        entities.push({
          type: 'time',
          value: match.trim(),
          confidence: 0.9
        });
      });
    }

    // Extract date entities
    const dateMatches = text.match(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g);
    if (dateMatches) {
      dateMatches.forEach(match => {
        entities.push({
          type: 'date',
          value: match,
          confidence: 0.9
        });
      });
    }

    // Extract numbers
    const numberMatches = text.match(/\b\d+(\.\d+)?\b/g);
    if (numberMatches) {
      numberMatches.forEach(match => {
        entities.push({
          type: 'number',
          value: match,
          confidence: 0.95
        });
      });
    }

    // Extract quoted text
    const textMatches = text.match(/"([^"]*)"/g);
    if (textMatches) {
      textMatches.forEach(match => {
        entities.push({
          type: 'text',
          value: match.slice(1, -1),
          confidence: 0.95
        });
      });
    }

    return entities;
  }

  // Default intents
  private registerDefaultIntents(): void {
    // Task creation intent
    this.registerIntent({
      name: 'create_task',
      patterns: [
        'create (?:a |an )?task(?: called|named)? (.+)',
        'add (?:a |an )?task(?: called|named)? (.+)',
        'new task (.+)',
        'i need to (.+)'
      ],
      examples: [
        'Create a task to review the project proposal',
        'Add a task called "Call the client"',
        'New task: Update website design'
      ],
      handler: async (entities) => {
        const titleEntity = entities.find(e => e.type === 'text');
        if (!titleEntity) throw new Error('No task title provided');

        const task: Partial<Task> = {
          title: titleEntity.value,
          status: 'todo',
          createdAt: new Date()
        };

        // Mock task creation - in real implementation, this would call TaskService
        console.log('Creating task:', task);
        return { success: true, task };
      },
      requiredEntities: ['text'],
      optionalEntities: ['time', 'date'],
      confidenceThreshold: 0.7
    });

    // Task status query intent
    this.registerIntent({
      name: 'query_tasks',
      patterns: [
        'what are my tasks',
        'show me my tasks',
        'list my tasks',
        'how many tasks do i have',
        'what tasks are (?:due|overdue)'
      ],
      examples: [
        'What are my tasks?',
        'Show me my overdue tasks',
        'How many tasks do I have?'
      ],
      handler: async (entities) => {
        // Mock task query - in real implementation, this would call TaskService
        const mockTasks = [
          { id: '1', title: 'Review project proposal', status: 'pending' },
          { id: '2', title: 'Call the client', status: 'completed' }
        ];

        return { success: true, tasks: mockTasks };
      },
      requiredEntities: [],
      optionalEntities: [],
      confidenceThreshold: 0.6
    });

    // Calendar event creation
    this.registerIntent({
      name: 'create_event',
      patterns: [
        'schedule (?:a |an )?meeting(?: with (.+?))?(?: (?:on|at|for) (.+?))?',
        'create (?:a |an )?event(?: called|named)? (.+)',
        'add (?:an |a )?appointment(?: for (.+?))?'
      ],
      examples: [
        'Schedule a meeting with the team tomorrow at 3pm',
        'Create an event called "Project review"',
        'Add an appointment for Friday'
      ],
      handler: async (entities) => {
        const titleEntity = entities.find(e => e.type === 'text');
        const timeEntity = entities.find(e => e.type === 'time');
        const dateEntity = entities.find(e => e.type === 'date');

        const event: Partial<CalendarEvent> = {
          title: titleEntity?.value || 'New Event',
          startTime: new Date(), // Would parse actual date/time
          endTime: new Date(),
          createdAt: new Date()
        };

        console.log('Creating calendar event:', event);
        return { success: true, event };
      },
      requiredEntities: [],
      optionalEntities: ['text', 'time', 'date'],
      confidenceThreshold: 0.7
    });

    // Reminder setting
    this.registerIntent({
      name: 'set_reminder',
      patterns: [
        'remind me (?:to )?(.+?)(?: (?:in|at|on) (.+?))?',
        'set (?:a |an )?reminder(?: for (.+?))?'
      ],
      examples: [
        'Remind me to call mom tomorrow at 6pm',
        'Set a reminder to finish the report'
      ],
      handler: async (entities) => {
        const textEntity = entities.find(e => e.type === 'text');
        const timeEntity = entities.find(e => e.type === 'time');

        const reminder = {
          message: textEntity?.value || 'Reminder',
          time: timeEntity?.value || 'in 1 hour'
        };

        console.log('Setting reminder:', reminder);
        return { success: true, reminder };
      },
      requiredEntities: [],
      optionalEntities: ['text', 'time'],
      confidenceThreshold: 0.7
    });
  }

  // Audio processing
  private async transcribeAudio(audioBlob: Blob): Promise<{ text: string; confidence: number }> {
    // Mock transcription - in real implementation, this would use a speech-to-text service
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          text: 'Mock transcribed text from audio',
          confidence: 0.85
        });
      }, 1000);
    });
  }

  // Analytics
  getVoiceAnalytics(): VoiceAnalytics {
    const totalCommands = this.commands.length;
    const successfulCommands = this.commands.filter(c => c.processed && !c.error).length;
    const failedCommands = this.commands.filter(c => c.error).length;

    const averageConfidence = totalCommands > 0
      ? this.commands.reduce((sum, c) => sum + c.confidence, 0) / totalCommands
      : 0;

    // Most used intents
    const intentCounts: Record<string, number> = {};
    this.commands.forEach(cmd => {
      intentCounts[cmd.intent] = (intentCounts[cmd.intent] || 0) + 1;
    });

    const mostUsedIntents = Object.entries(intentCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([intent, count]) => ({ intent, count }));

    const errorRate = totalCommands > 0 ? (failedCommands / totalCommands) * 100 : 0;

    // Mock additional metrics
    const averageResponseTime = 1200; // ms
    const recognitionAccuracy = 0.87;
    const userSatisfaction = 4.2; // 1-5 scale

    return {
      totalCommands,
      successfulCommands,
      failedCommands,
      averageConfidence,
      mostUsedIntents,
      errorRate,
      averageResponseTime,
      recognitionAccuracy,
      userSatisfaction
    };
  }

  // Utility methods
  private initializeSpeechRecognition(): void {
    // Check for browser support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
    } else {
      console.warn('Speech recognition not supported in this browser');
    }
  }

  private initializeSpeechSynthesis(): void {
    if ('speechSynthesis' in window) {
      this.synthesis = window.speechSynthesis;
    } else {
      console.warn('Speech synthesis not supported in this browser');
    }
  }

  private calculateDominantFrequency(audioData: number[]): number {
    // Mock frequency calculation
    return 180; // Hz
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Persistence methods
  private saveVoiceProfiles(): void {
    try {
      const profiles = Array.from(this.voiceProfiles.values());
      localStorage.setItem('voiceProfiles', JSON.stringify(profiles));
    } catch (error) {
      console.error('Failed to save voice profiles:', error);
    }
  }

  private loadVoiceProfiles(): void {
    try {
      const data = localStorage.getItem('voiceProfiles');
      if (data) {
        const profiles = JSON.parse(data);
        this.voiceProfiles = new Map(profiles.map((p: VoiceProfile) => [p.id, p]));
      }
    } catch (error) {
      console.error('Failed to load voice profiles:', error);
      this.voiceProfiles = new Map();
    }
  }

  private saveCommands(): void {
    try {
      const recentCommands = this.commands.slice(-1000); // Keep last 1000 commands
      localStorage.setItem('voiceCommands', JSON.stringify(recentCommands));
    } catch (error) {
      console.error('Failed to save voice commands:', error);
    }
  }

  private loadCommands(): void {
    try {
      const data = localStorage.getItem('voiceCommands');
      if (data) {
        this.commands = JSON.parse(data).map((c: any) => ({
          ...c,
          timestamp: new Date(c.timestamp)
        }));
      }
    } catch (error) {
      console.error('Failed to load voice commands:', error);
      this.commands = [];
    }
  }

  private saveSessions(): void {
    try {
      const recentSessions = this.sessions.slice(-100); // Keep last 100 sessions
      localStorage.setItem('voiceSessions', JSON.stringify(recentSessions));
    } catch (error) {
      console.error('Failed to save voice sessions:', error);
    }
  }

  // Getters
  getCurrentSession(): VoiceSession | null {
    return this.currentSession;
  }

  getCommands(limit?: number): VoiceCommand[] {
    const commands = [...this.commands].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    return limit ? commands.slice(0, limit) : commands;
  }

  getSessions(limit?: number): VoiceSession[] {
    const sessions = [...this.sessions].sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
    return limit ? sessions.slice(0, limit) : sessions;
  }

  isListeningActive(): boolean {
    return this.isListening;
  }

  // Cleanup
  destroy(): void {
    this.stopListening();
    this.voiceProfiles.clear();
    this.intents.clear();
    this.commands.length = 0;
    this.sessions.length = 0;
  }
}