import { EventEmitter } from 'events';

export interface Token {
  text: string;
  lemma: string;
  pos: string; // Part of speech
  entity: string; // Named entity
  sentiment: number; // -1 to 1
  confidence: number;
}

export interface Sentence {
  text: string;
  tokens: Token[];
  sentiment: number;
  intent: string;
  entities: Entity[];
  dependencies: Dependency[];
}

export interface Entity {
  text: string;
  label: string; // PERSON, ORG, GPE, etc.
  start: number;
  end: number;
  confidence: number;
}

export interface Dependency {
  head: number;
  dependent: number;
  relation: string;
}

export interface DocumentAnalysis {
  sentences: Sentence[];
  overallSentiment: number;
  mainTopics: string[];
  summary: string;
  keywords: Keyword[];
  readability: ReadabilityMetrics;
  language: string;
  confidence: number;
}

export interface Keyword {
  word: string;
  weight: number;
  frequency: number;
}

export interface ReadabilityMetrics {
  fleschKincaidGrade: number;
  automatedReadabilityIndex: number;
  colemanLiauIndex: number;
  smogIndex: number;
  averageWordsPerSentence: number;
  averageSyllablesPerWord: number;
}

export interface IntentClassification {
  intent: string;
  confidence: number;
  entities: Entity[];
  slots: Map<string, any>;
}

export interface ConversationContext {
  history: Message[];
  currentIntent: string;
  entities: Entity[];
  contextVariables: Map<string, any>;
  confidence: number;
}

export interface Message {
  text: string;
  timestamp: Date;
  speaker: string;
  intent?: string;
  entities?: Entity[];
}

export class AdvancedNLPService extends EventEmitter {
  private languageModels: Map<string, any> = new Map();
  private intentClassifier: Map<string, RegExp[]> = new Map();
  private entityPatterns: Map<string, RegExp> = new Map();
  private sentimentLexicon: Map<string, number> = new Map();
  private stopWords: Set<string> = new Set();
  private stemmerRules: Map<string, string> = new Map();

  constructor() {
    super();
    this.initializeLanguageModels();
    this.initializeIntentPatterns();
    this.initializeEntityPatterns();
    this.initializeSentimentLexicon();
    this.initializeStopWords();
    this.initializeStemmingRules();
  }

  private initializeLanguageModels(): void {
    // Initialize basic language models for different languages
    const languages = ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko'];

    languages.forEach(lang => {
      this.languageModels.set(lang, {
        vocabulary: new Set(),
        wordFrequencies: new Map(),
        bigrams: new Map(),
        trigrams: new Map(),
        posModel: new Map(),
        dependencyModel: new Map()
      });
    });
  }

  private initializeIntentPatterns(): void {
    // Common productivity and task management intents
    this.intentClassifier.set('create_task', [
      /create.*task/i,
      /add.*todo/i,
      /new.*item/i,
      /schedule.*work/i,
      /plan.*activity/i
    ]);

    this.intentClassifier.set('update_task', [
      /update.*task/i,
      /edit.*todo/i,
      /modify.*item/i,
      /change.*status/i,
      /mark.*(complete|done|finished)/i
    ]);

    this.intentClassifier.set('delete_task', [
      /delete.*task/i,
      /remove.*todo/i,
      /cancel.*item/i,
      /clear.*task/i
    ]);

    this.intentClassifier.set('search_tasks', [
      /find.*task/i,
      /search.*todo/i,
      /look.*for.*item/i,
      /show.*tasks/i
    ]);

    this.intentClassifier.set('schedule_meeting', [
      /schedule.*meeting/i,
      /book.*appointment/i,
      /set.*up.*call/i,
      /arrange.*meeting/i
    ]);

    this.intentClassifier.set('set_reminder', [
      /remind.*me/i,
      /set.*reminder/i,
      /notify.*me/i,
      /alert.*me/i
    ]);

    this.intentClassifier.set('analyze_productivity', [
      /analyze.*productivity/i,
      /show.*stats/i,
      /performance.*report/i,
      /productivity.*metrics/i
    ]);

    this.intentClassifier.set('focus_mode', [
      /focus.*mode/i,
      /distraction.*free/i,
      /deep.*work/i,
      /concentration/i
    ]);
  }

  private initializeEntityPatterns(): void {
    // Date and time patterns
    this.entityPatterns.set('DATE', /\b\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2},? \d{2,4}\b|\btomorrow\b|\byesterday\b|\btoday\b/i);

    // Time patterns
    this.entityPatterns.set('TIME', /\b\d{1,2}:\d{2}(?:\s?[ap]m)?\b|\b\d{1,2}\s?(?:am|pm)\b/i);

    // Duration patterns
    this.entityPatterns.set('DURATION', /\b\d+\s*(?:hour|minute|day|week|month)s?\b/i);

    // Priority patterns
    this.entityPatterns.set('PRIORITY', /\b(high|medium|low|urgent|important)\s+priority\b/i);

    // Email patterns
    this.entityPatterns.set('EMAIL', /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/);

    // Phone patterns
    this.entityPatterns.set('PHONE', /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/);

    // URL patterns
    this.entityPatterns.set('URL', /\bhttps?:\/\/[^\s]+\b/);
  }

  private initializeSentimentLexicon(): void {
    // Positive words
    const positiveWords = [
      'good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'awesome',
      'brilliant', 'outstanding', 'superb', 'perfect', 'ideal', 'productive', 'efficient',
      'successful', 'accomplished', 'achieved', 'completed', 'finished', 'done',
      'happy', 'satisfied', 'pleased', 'delighted', 'excited', 'enthusiastic'
    ];

    // Negative words
    const negativeWords = [
      'bad', 'terrible', 'awful', 'horrible', 'dreadful', 'disappointing', 'frustrating',
      'annoying', 'irritating', 'unproductive', 'inefficient', 'failed', 'unsuccessful',
      'incomplete', 'unfinished', 'delayed', 'postponed', 'cancelled', 'sad', 'angry',
      'upset', 'disappointed', 'worried', 'stressed', 'overwhelmed'
    ];

    positiveWords.forEach(word => this.sentimentLexicon.set(word, 0.8));
    negativeWords.forEach(word => this.sentimentLexicon.set(word, -0.8));
  }

  private initializeStopWords(): void {
    const stopWords = [
      'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
      'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
      'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must',
      'can', 'this', 'that', 'these', 'those', 'i', 'me', 'my', 'myself', 'we', 'our',
      'ours', 'ourselves', 'you', 'your', 'yours', 'yourself', 'yourselves', 'he', 'him',
      'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself', 'they',
      'them', 'their', 'theirs', 'themselves', 'what', 'which', 'who', 'whom', 'whose',
      'this', 'that', 'these', 'those', 'am', 'is', 'are', 'was', 'were', 'be', 'been',
      'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing', 'will',
      'would', 'should', 'could', 'ought', 'i\'m', 'you\'re', 'he\'s', 'she\'s', 'it\'s',
      'we\'re', 'they\'re', 'i\'ve', 'you\'ve', 'we\'ve', 'they\'ve', 'i\'d', 'you\'d', 'he\'d',
      'she\'d', 'we\'d', 'they\'d', 'i\'ll', 'you\'ll', 'he\'ll', 'she\'ll', 'we\'ll', 'they\'ll'
    ];

    stopWords.forEach(word => this.stopWords.add(word.toLowerCase()));
  }

  private initializeStemmingRules(): void {
    // Porter Stemmer rules (simplified)
    this.stemmerRules.set('sses', 'ss');
    this.stemmerRules.set('ies', 'i');
    this.stemmerRules.set('ss', 'ss');
    this.stemmerRules.set('s', '');
    this.stemmerRules.set('eed', 'ee');
    this.stemmerRules.set('ed', '');
    this.stemmerRules.set('ing', '');
    this.stemmerRules.set('ational', 'ate');
    this.stemmerRules.set('tional', 'tion');
    this.stemmerRules.set('enci', 'ence');
    this.stemmerRules.set('anci', 'ance');
    this.stemmerRules.set('izer', 'ize');
    this.stemmerRules.set('bli', 'ble');
    this.stemmerRules.set('alli', 'al');
    this.stemmerRules.set('entli', 'ent');
    this.stemmerRules.set('eli', 'e');
    this.stemmerRules.set('ousli', 'ous');
    this.stemmerRules.set('ization', 'ize');
    this.stemmerRules.set('ation', 'ate');
    this.stemmerRules.set('ator', 'ate');
    this.stemmerRules.set('alism', 'al');
    this.stemmerRules.set('iveness', 'ive');
    this.stemmerRules.set('fulness', 'ful');
    this.stemmerRules.set('ousness', 'ous');
    this.stemmerRules.set('aliti', 'al');
    this.stemmerRules.set('iviti', 'ive');
    this.stemmerRules.set('biliti', 'ble');
  }

  async analyzeText(text: string, language: string = 'en'): Promise<DocumentAnalysis> {
    const sentences = this.splitIntoSentences(text);
    const analyzedSentences: Sentence[] = [];

    for (const sentence of sentences) {
      const analyzed = await this.analyzeSentence(sentence, language);
      analyzedSentences.push(analyzed);
    }

    const overallSentiment = this.calculateOverallSentiment(analyzedSentences);
    const mainTopics = this.extractMainTopics(analyzedSentences);
    const summary = this.generateSummary(analyzedSentences);
    const keywords = this.extractKeywords(text);
    const readability = this.calculateReadabilityMetrics(text);

    return {
      sentences: analyzedSentences,
      overallSentiment,
      mainTopics,
      summary,
      keywords,
      readability,
      language,
      confidence: this.calculateAnalysisConfidence(analyzedSentences)
    };
  }

  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting (can be enhanced with ML models)
    return text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  }

  private async analyzeSentence(text: string, language: string): Promise<Sentence> {
    const tokens = this.tokenize(text, language);
    const sentiment = this.calculateSentenceSentiment(tokens);
    const intent = this.classifyIntent(text);
    const entities = this.extractEntities(text);
    const dependencies = this.parseDependencies(tokens);

    return {
      text,
      tokens,
      sentiment,
      intent,
      entities,
      dependencies
    };
  }

  private tokenize(text: string, language: string): Token[] {
    // Simple tokenization (can be enhanced with proper NLP libraries)
    const words = text.toLowerCase().match(/\b\w+\b/g) || [];
    const tokens: Token[] = [];

    for (const word of words) {
      if (!this.stopWords.has(word)) {
        const lemma = this.stemWord(word);
        const pos = this.guessPartOfSpeech(word);
        const entity = this.classifyEntity(word);
        const sentiment = this.sentimentLexicon.get(word) || 0;

        tokens.push({
          text: word,
          lemma,
          pos,
          entity,
          sentiment,
          confidence: 0.7 // Simplified confidence
        });
      }
    }

    return tokens;
  }

  private stemWord(word: string): string {
    let stemmed = word;

    // Apply stemming rules
    for (const [suffix, replacement] of this.stemmerRules) {
      if (stemmed.endsWith(suffix)) {
        stemmed = stemmed.slice(0, -suffix.length) + replacement;
        break; // Apply only one rule
      }
    }

    return stemmed;
  }

  private guessPartOfSpeech(word: string): string {
    // Very basic POS guessing
    if (word.endsWith('ing')) return 'VERB';
    if (word.endsWith('ly')) return 'ADV';
    if (word.endsWith('ed')) return 'VERB';
    if (word.length > 3 && word.endsWith('s')) return 'NOUN';
    if (['the', 'a', 'an'].includes(word)) return 'DET';
    if (['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(word)) return 'PRON';
    return 'NOUN'; // Default
  }

  private classifyEntity(word: string): string {
    for (const [entityType, pattern] of this.entityPatterns) {
      if (pattern.test(word)) {
        return entityType;
      }
    }
    return '';
  }

  private calculateSentenceSentiment(tokens: Token[]): number {
    let totalSentiment = 0;
    let wordCount = 0;

    for (const token of tokens) {
      totalSentiment += token.sentiment;
      wordCount++;
    }

    return wordCount > 0 ? totalSentiment / wordCount : 0;
  }

  private classifyIntent(text: string): string {
    for (const [intent, patterns] of this.intentClassifier) {
      for (const pattern of patterns) {
        if (pattern.test(text)) {
          return intent;
        }
      }
    }
    return 'unknown';
  }

  private extractEntities(text: string): Entity[] {
    const entities: Entity[] = [];

    for (const [label, pattern] of this.entityPatterns) {
      const matches = text.matchAll(new RegExp(pattern.source, pattern.flags + 'g'));

      for (const match of matches) {
        entities.push({
          text: match[0],
          label,
          start: match.index!,
          end: match.index! + match[0].length,
          confidence: 0.8
        });
      }
    }

    return entities;
  }

  private parseDependencies(tokens: Token[]): Dependency[] {
    // Simplified dependency parsing
    const dependencies: Dependency[] = [];

    for (let i = 0; i < tokens.length; i++) {
      if (i > 0) {
        dependencies.push({
          head: i - 1,
          dependent: i,
          relation: 'nmod' // Simplified
        });
      }
    }

    return dependencies;
  }

  private calculateOverallSentiment(sentences: Sentence[]): number {
    const sentiments = sentences.map(s => s.sentiment);
    return sentiments.reduce((sum, s) => sum + s, 0) / sentiments.length;
  }

  private extractMainTopics(sentences: Sentence[]): string[] {
    const allTokens = sentences.flatMap(s => s.tokens);
    const topicWords = allTokens
      .filter(token => token.pos === 'NOUN' && token.sentiment > 0.1)
      .map(token => token.lemma)
      .reduce((acc, word) => {
        acc[word] = (acc[word] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

    return Object.entries(topicWords)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([word]) => word);
  }

  private generateSummary(sentences: Sentence[]): string {
    // Simple extractive summarization
    const importantSentences = sentences
      .filter(s => Math.abs(s.sentiment) > 0.3 || s.entities.length > 0)
      .sort((a, b) => Math.abs(b.sentiment) - Math.abs(a.sentiment))
      .slice(0, 3);

    return importantSentences.map(s => s.text).join(' ');
  }

  private extractKeywords(text: string): Keyword[] {
    const words = text.toLowerCase().match(/\b\w+\b/g) || [];
    const wordFreq: Record<string, number> = {};

    for (const word of words) {
      if (!this.stopWords.has(word) && word.length > 2) {
        wordFreq[word] = (wordFreq[word] || 0) + 1;
      }
    }

    const totalWords = Object.values(wordFreq).reduce((sum, freq) => sum + freq, 0);

    return Object.entries(wordFreq)
      .map(([word, freq]) => ({
        word,
        weight: freq / totalWords,
        frequency: freq
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 20);
  }

  private calculateReadabilityMetrics(text: string): ReadabilityMetrics {
    const sentences = this.splitIntoSentences(text);
    const words = text.match(/\b\w+\b/g) || [];
    const syllables = words.reduce((sum, word) => sum + this.countSyllables(word), 0);

    const avgWordsPerSentence = words.length / sentences.length;
    const avgSyllablesPerWord = syllables / words.length;

    // Flesch-Kincaid Grade Level
    const fleschKincaidGrade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;

    // Automated Readability Index
    const automatedReadabilityIndex = 4.71 * (words.length / sentences.length) + 0.5 * (words.length / words.length) - 21.43;

    // Coleman-Liau Index
    const letters = text.replace(/[^a-zA-Z]/g, '').length;
    const colemanLiauIndex = 0.0588 * (letters / words.length * 100) - 0.296 * (sentences.length / words.length * 100) - 15.8;

    // SMOG Index (simplified)
    const smogIndex = 1.043 * Math.sqrt(avgSyllablesPerWord * 30) + 3.1291;

    return {
      fleschKincaidGrade,
      automatedReadabilityIndex,
      colemanLiauIndex,
      smogIndex,
      averageWordsPerSentence: avgWordsPerSentence,
      averageSyllablesPerWord: avgSyllablesPerWord
    };
  }

  private countSyllables(word: string): number {
    word = word.toLowerCase();
    if (word.length <= 3) return 1;

    const vowels = 'aeiouy';
    let syllableCount = 0;
    let previousWasVowel = false;

    for (let i = 0; i < word.length; i++) {
      const isVowel = vowels.includes(word[i]);
      if (isVowel && !previousWasVowel) {
        syllableCount++;
      }
      previousWasVowel = isVowel;
    }

    if (word.endsWith('e')) syllableCount--;
    if (word.endsWith('le') && syllableCount > 1) syllableCount++;

    return Math.max(1, syllableCount);
  }

  private calculateAnalysisConfidence(sentences: Sentence[]): number {
    const confidences = sentences.flatMap(s => s.tokens.map(t => t.confidence));
    return confidences.reduce((sum, c) => sum + c, 0) / confidences.length;
  }

  classifyIntentDetailed(text: string): IntentClassification {
    const intent = this.classifyIntent(text);
    const entities = this.extractEntities(text);
    const confidence = 0.7; // Simplified
    const slots = this.extractSlots(text, intent);

    return {
      intent,
      confidence,
      entities,
      slots
    };
  }

  private extractSlots(text: string, intent: string): Map<string, any> {
    const slots = new Map<string, any>();

    switch (intent) {
      case 'create_task':
        const title = text.match(/create\s+(?:a\s+)?(?:task|todo)\s+(?:called|named|titled)\s+(.+?)(?:\s|$)/i)?.[1] ||
                     text.match(/add\s+(.+?)\s+to\s+(?:my\s+)?(?:todo|tasks)/i)?.[1];
        if (title) slots.set('title', title.trim());
        break;

      case 'schedule_meeting':
        const dateMatch = text.match(/on\s+(.+?)(?:\s+at|\s|$)/i);
        const timeMatch = text.match(/at\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
        if (dateMatch) slots.set('date', dateMatch[1].trim());
        if (timeMatch) slots.set('time', timeMatch[1].trim());
        break;

      case 'set_reminder':
        const whenMatch = text.match(/(?:remind|notify)\s+me\s+(.+?)(?:\s+to|\s|$)/i);
        const whatMatch = text.match(/(?:to|about)\s+(.+?)(?:\s|$)/i);
        if (whenMatch) slots.set('when', whenMatch[1].trim());
        if (whatMatch) slots.set('what', whatMatch[1].trim());
        break;
    }

    return slots;
  }

  analyzeConversation(messages: Message[]): ConversationContext {
    const recentMessages = messages.slice(-10); // Last 10 messages
    const currentIntent = this.classifyIntent(recentMessages[recentMessages.length - 1]?.text || '');
    const allEntities = recentMessages.flatMap(m => this.extractEntities(m.text));

    // Extract context variables
    const contextVariables = new Map<string, any>();
    const mentionedTasks = new Set<string>();
    const mentionedDates = new Set<string>();

    recentMessages.forEach(message => {
      const entities = this.extractEntities(message.text);
      entities.forEach(entity => {
        if (entity.label === 'DATE') mentionedDates.add(entity.text);
        if (entity.label === 'TASK' || message.intent === 'create_task') {
          // Extract task mentions (simplified)
          const taskMatch = message.text.match(/(?:task|todo)[\s:]+(.+?)(?:\s|$)/i);
          if (taskMatch) mentionedTasks.add(taskMatch[1].trim());
        }
      });
    });

    contextVariables.set('mentioned_tasks', Array.from(mentionedTasks));
    contextVariables.set('mentioned_dates', Array.from(mentionedDates));
    contextVariables.set('conversation_length', messages.length);
    contextVariables.set('last_message_time', recentMessages[recentMessages.length - 1]?.timestamp);

    const confidence = this.calculateContextConfidence(recentMessages);

    return {
      history: recentMessages,
      currentIntent,
      entities: allEntities,
      contextVariables,
      confidence
    };
  }

  private calculateContextConfidence(messages: Message[]): number {
    if (messages.length === 0) return 0;

    const intents = messages.map(m => this.classifyIntent(m.text));
    const uniqueIntents = new Set(intents);
    const intentConsistency = uniqueIntents.size / messages.length;

    return Math.max(0.3, 1 - intentConsistency); // Higher confidence with consistent intents
  }

  generateResponse(context: ConversationContext, userInput: string): {
    response: string;
    suggestedActions: string[];
    confidence: number;
  } {
    const analysis = this.classifyIntentDetailed(userInput);
    const entities = this.extractEntities(userInput);

    let response = '';
    const suggestedActions: string[] = [];

    switch (analysis.intent) {
      case 'create_task':
        const title = analysis.slots.get('title') || 'new task';
        response = `I'll help you create a task titled "${title}". Would you like to set a due date or priority?`;
        suggestedActions.push('Set due date', 'Set priority', 'Add description');
        break;

      case 'schedule_meeting':
        response = 'I can help you schedule a meeting. What date and time works for you?';
        suggestedActions.push('Check calendar', 'Find available time', 'Send invites');
        break;

      case 'set_reminder':
        response = 'I\'ll set up a reminder for you. When would you like to be reminded?';
        suggestedActions.push('Set time', 'Choose notification method', 'Add recurring');
        break;

      case 'analyze_productivity':
        response = 'Let me show you your productivity analytics. What time period would you like to analyze?';
        suggestedActions.push('View today\'s stats', 'Weekly report', 'Monthly trends');
        break;

      case 'focus_mode':
        response = 'Great idea! I\'ll help you enter focus mode. How long would you like to focus?';
        suggestedActions.push('25 minutes (Pomodoro)', '1 hour', '2 hours', 'Custom duration');
        break;

      default:
        response = 'I\'m here to help with your productivity tasks. You can ask me to create tasks, schedule meetings, set reminders, or analyze your productivity.';
        suggestedActions.push('Create task', 'Schedule meeting', 'Set reminder', 'View analytics');
    }

    return {
      response,
      suggestedActions,
      confidence: analysis.confidence
    };
  }

  translate(text: string, fromLanguage: string, toLanguage: string): string {
    // Simplified translation (would need actual translation service)
    const translations: Record<string, Record<string, string>> = {
      'en': {
        'hello': 'hola',
        'task': 'tarea',
        'meeting': 'reunión',
        'reminder': 'recordatorio'
      },
      'es': {
        'hola': 'hello',
        'tarea': 'task',
        'reunión': 'meeting',
        'recordatorio': 'reminder'
      }
    };

    const words = text.toLowerCase().split(/\s+/);
    const translatedWords = words.map(word => {
      const translation = translations[fromLanguage]?.[toLanguage]?.[word];
      return translation || word;
    });

    return translatedWords.join(' ');
  }

  detectLanguage(text: string): { language: string; confidence: number } {
    // Simplified language detection based on common words
    const languageIndicators: Record<string, string[]> = {
      'es': ['el', 'la', 'de', 'que', 'y', 'en', 'un', 'es', 'se', 'no'],
      'fr': ['le', 'la', 'de', 'et', 'à', 'un', 'il', 'être', 'et', 'en'],
      'de': ['der', 'die', 'und', 'in', 'den', 'von', 'zu', 'das', 'mit', 'sich'],
      'it': ['il', 'di', 'e', 'la', 'che', 'a', 'un', 'per', 'in', 'con'],
      'pt': ['o', 'de', 'a', 'e', 'do', 'da', 'em', 'um', 'para', 'com']
    };

    const words = text.toLowerCase().split(/\s+/);
    let bestLanguage = 'en';
    let bestScore = 0;

    for (const [lang, indicators] of Object.entries(languageIndicators)) {
      let score = 0;
      for (const word of words) {
        if (indicators.includes(word)) score++;
      }

      const confidence = score / Math.min(words.length, indicators.length);
      if (confidence > bestScore) {
        bestScore = confidence;
        bestLanguage = lang;
      }
    }

    return {
      language: bestLanguage,
      confidence: bestScore
    };
  }

  exportModel(): string {
    return JSON.stringify({
      intentClassifier: Object.fromEntries(
        Array.from(this.intentClassifier.entries()).map(([intent, patterns]) => [
          intent,
          patterns.map(p => p.source)
        ])
      ),
      entityPatterns: Object.fromEntries(this.entityPatterns),
      sentimentLexicon: Object.fromEntries(this.sentimentLexicon),
      stopWords: Array.from(this.stopWords),
      stemmerRules: Object.fromEntries(this.stemmerRules)
    }, null, 2);
  }

  importModel(modelJson: string): void {
    const model = JSON.parse(modelJson);

    // Reconstruct RegExp objects
    this.intentClassifier = new Map(
      Object.entries(model.intentClassifier).map(([intent, patterns]: [string, any]) => [
        intent,
        patterns.map((p: string) => new RegExp(p, 'i'))
      ])
    );

    this.entityPatterns = new Map(
      Object.entries(model.entityPatterns).map(([type, pattern]: [string, any]) => [
        type,
        new RegExp(pattern.source, pattern.flags)
      ])
    );

    this.sentimentLexicon = new Map(Object.entries(model.sentimentLexicon));
    this.stopWords = new Set(model.stopWords);
    this.stemmerRules = new Map(Object.entries(model.stemmerRules));
  }

  addCustomIntent(intentName: string, patterns: string[]): void {
    const regexps = patterns.map(pattern => new RegExp(pattern, 'i'));
    this.intentClassifier.set(intentName, regexps);
  }

  addCustomEntity(entityType: string, pattern: string): void {
    this.entityPatterns.set(entityType, new RegExp(pattern, 'i'));
  }

  updateSentimentLexicon(word: string, sentiment: number): void {
    this.sentimentLexicon.set(word.toLowerCase(), Math.max(-1, Math.min(1, sentiment)));
  }

  getSupportedLanguages(): string[] {
    return Array.from(this.languageModels.keys());
  }

  getIntentTypes(): string[] {
    return Array.from(this.intentClassifier.keys());
  }

  getEntityTypes(): string[] {
    return Array.from(this.entityPatterns.keys());
  }
}
