export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  estimatedDuration?: number; // in minutes
  actualDuration?: number; // in minutes
  tags: string[];
  subtasks: Subtask[];
  dependencies: string[]; // task IDs
  projectId?: string;
  assignee?: string;
  recurring?: RecurringConfig;
  metadata: Record<string, any>;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
}

export interface RecurringConfig {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number; // every N days/weeks/months/years
  endDate?: Date;
  count?: number; // number of occurrences
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled' | 'blocked';
export type Priority = 'low' | 'medium' | 'high' | 'urgent' | 'critical';

export interface TimeSession {
  id: string;
  taskId?: string;
  startTime: Date;
  endTime?: Date;
  duration: number; // in minutes
  description?: string;
  tags: string[];
  projectId?: string;
  interrupted: boolean;
  interruptionReason?: string;
}

export interface FocusSession {
  id: string;
  mode: FocusMode;
  startTime: Date;
  endTime?: Date;
  plannedDuration: number; // in minutes
  actualDuration?: number; // in minutes
  completed: boolean;
  distractions: Distraction[];
  productivity: number; // 1-10 scale
  notes?: string;
}

export type FocusMode = 'pomodoro' | 'deep_work' | 'flow' | 'quick_focus' | 'custom';

export interface Distraction {
  id: string;
  timestamp: Date;
  type: 'internal' | 'external';
  description: string;
  duration: number; // in minutes
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  frequency: HabitFrequency;
  targetCount: number; // times per frequency period
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  createdAt: Date;
  lastCompletedAt?: Date;
  nextDueAt: Date;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  reminderTime?: string; // HH:MM format
  color: string;
  icon: string;
  active: boolean;
}

export type HabitFrequency = 'daily' | 'weekly' | 'monthly';

export interface HabitCompletion {
  id: string;
  habitId: string;
  completedAt: Date;
  notes?: string;
  quality: number; // 1-5 scale
}

export interface Note {
  id: string;
  title: string;
  content: string;
  type: NoteType;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  projectId?: string;
  linkedTasks: string[];
  linkedNotes: string[];
  attachments: string[];
  metadata: Record<string, any>;
}

export type NoteType = 'note' | 'idea' | 'meeting' | 'research' | 'template' | 'journal';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  recurring?: RecurringConfig;
  location?: string;
  attendees: string[];
  reminders: Reminder[];
  color: string;
  category: string;
  linkedTaskId?: string;
  linkedProjectId?: string;
  metadata: Record<string, any>;
}

export interface Reminder {
  id: string;
  type: 'notification' | 'email' | 'sound';
  minutesBefore: number;
  message?: string;
}

export interface Goal {
  id: string;
  title: string;
  description?: string;
  type: GoalType;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  startDate: Date;
  targetDate: Date;
  status: GoalStatus;
  milestones: Milestone[];
  progress: ProgressEntry[];
  priority: Priority;
  linkedTasks: string[];
  metadata: Record<string, any>;
}

export type GoalType = 'numeric' | 'boolean' | 'milestone' | 'habit_streak';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'cancelled';

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  targetValue: number;
  achievedAt?: Date;
  reward?: string;
}

export interface ProgressEntry {
  id: string;
  date: Date;
  value: number;
  notes?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  priority: Priority;
  startDate: Date;
  targetDate?: Date;
  completedAt?: Date;
  progress: number; // 0-100
  budget?: number;
  team: TeamMember[];
  tasks: string[]; // task IDs
  milestones: ProjectMilestone[];
  dependencies: string[]; // project IDs
  tags: string[];
  color: string;
  template?: string;
  metadata: Record<string, any>;
}

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';

export interface TeamMember {
  id: string;
  name: string;
  email?: string;
  role: string;
  avatar?: string;
  permissions: string[];
}

export interface ProjectMilestone {
  id: string;
  title: string;
  description?: string;
  dueDate: Date;
  completedAt?: Date;
  progress: number;
  tasks: string[];
}

export interface AnalyticsData {
  totalTasks: number;
  completedTasks: number;
  productivityScore: number;
  focusTime: number;
  averageTaskCompletion: number;
  habitStreaks: number;
  goalsAchieved: number;
  timeDistribution: Record<string, number>;
  weeklyTrends: TrendData[];
  monthlyTrends: TrendData[];
  topCategories: CategoryStats[];
  focusSessions: FocusStats;
  interruptions: InterruptionStats;
}

export interface TrendData {
  date: string;
  tasksCompleted: number;
  timeSpent: number;
  productivity: number;
}

export interface CategoryStats {
  category: string;
  count: number;
  timeSpent: number;
  completionRate: number;
}

export interface FocusStats {
  totalSessions: number;
  averageDuration: number;
  successRate: number;
  topMode: string;
}

export interface InterruptionStats {
  totalInterruptions: number;
  averagePerSession: number;
  topReasons: string[];
}

export interface AIContext {
  userPreferences: Record<string, any>;
  recentTasks: Task[];
  currentGoals: Goal[];
  timePatterns: Record<string, any>;
  productivityHistory: TrendData[];
}

export interface AISuggestion {
  type: 'task' | 'goal' | 'habit' | 'focus_session';
  title: string;
  description: string;
  confidence: number;
  reason: string;
  suggestedTime?: Date;
  estimatedDuration?: number;
}

export interface Plugin {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  permissions: string[];
  hooks: PluginHook[];
  settings: Record<string, any>;
  active: boolean;
}

export interface PluginHook {
  event: string;
  handler: string;
  priority: number;
}

export interface BackupData {
  version: string;
  timestamp: Date;
  data: {
    tasks: Task[];
    habits: Habit[];
    notes: Note[];
    goals: Goal[];
    projects: Project[];
    timeSessions: TimeSession[];
    focusSessions: FocusSession[];
    calendarEvents: CalendarEvent[];
  };
  checksum: string;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  timezone: string;
  notifications: NotificationSettings;
  focus: FocusSettings;
  backup: BackupSettings;
  integrations: IntegrationSettings;
  shortcuts: KeyboardShortcut[];
  ai: AISettings;
}

export interface NotificationSettings {
  enabled: boolean;
  taskReminders: boolean;
  focusSessionAlerts: boolean;
  habitReminders: boolean;
  goalMilestones: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
}

export interface FocusSettings {
  defaultMode: FocusMode;
  defaultDuration: number;
  breakDuration: number;
  longBreakDuration: number;
  sessionsUntilLongBreak: number;
  distractionTracking: boolean;
  websiteBlocking: boolean;
  appBlocking: boolean;
}

export interface BackupSettings {
  autoBackup: boolean;
  backupFrequency: 'daily' | 'weekly' | 'monthly';
  backupLocation: string;
  maxBackups: number;
  encryptBackups: boolean;
}

export interface IntegrationSettings {
  googleCalendar: boolean;
  outlookCalendar: boolean;
  slack: boolean;
  trello: boolean;
  notion: boolean;
  evernote: boolean;
}

export interface KeyboardShortcut {
  id: string;
  name: string;
  keys: string[];
  action: string;
  enabled: boolean;
}

export interface AISettings {
  enabled: boolean;
  suggestions: boolean;
  prioritization: boolean;
  insights: boolean;
  automation: boolean;
  privacyLevel: 'minimal' | 'balanced' | 'comprehensive';
}

export interface SearchResult {
  id: string;
  type: 'task' | 'note' | 'habit' | 'goal' | 'project' | 'event';
  title: string;
  preview: string;
  relevance: number;
  tags: string[];
  createdAt: Date;
}

export interface FilterOptions {
  status?: TaskStatus[];
  priority?: Priority[];
  tags?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  projectId?: string;
  assignee?: string;
  category?: string;
}

export interface SortOptions {
  field: string;
  direction: 'asc' | 'desc';
}

export interface PaginationOptions {
  page: number;
  limit: number;
  offset?: number;
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SyncData {
  lastSync: Date;
  changes: SyncChange[];
  conflicts: SyncConflict[];
}

export interface SyncChange {
  id: string;
  type: 'create' | 'update' | 'delete';
  entityType: string;
  entityId: string;
  data: any;
  timestamp: Date;
}

export interface SyncConflict {
  id: string;
  entityType: string;
  entityId: string;
  localData: any;
  remoteData: any;
  resolution?: 'local' | 'remote' | 'merge';
}

export interface VoiceCommand {
  command: string;
  action: string;
  parameters: Record<string, any>;
  confidence: number;
  timestamp: Date;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  trigger: WorkflowTrigger;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  active: boolean;
  priority: number;
}

export interface WorkflowTrigger {
  type: 'time' | 'event' | 'condition' | 'manual';
  config: Record<string, any>;
}

export interface WorkflowCondition {
  type: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'between';
  value: any;
  field?: string;
}

export interface WorkflowAction {
  type: string;
  config: Record<string, any>;
  delay?: number; // in minutes
}

export interface Template {
  id: string;
  name: string;
  description: string;
  type: 'task' | 'project' | 'habit' | 'note' | 'goal';
  data: any;
  variables: TemplateVariable[];
  category: string;
  usageCount: number;
}

export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'list';
  required: boolean;
  defaultValue?: any;
  options?: string[];
}
