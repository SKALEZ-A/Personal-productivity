import { Task, Project, Habit, Note, Goal, CalendarEvent, TimeSession, User, AppSettings } from '../types';
import { z } from 'zod';

// Zod schemas for validation
export const TaskSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required').max(200, 'Title must be less than 200 characters'),
  description: z.string().max(2000, 'Description must be less than 2000 characters').optional(),
  status: z.enum(['todo', 'in_progress', 'completed', 'cancelled']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  category: z.string().max(50).optional(),
  tags: z.array(z.string().max(30)).max(10, 'Maximum 10 tags allowed').optional(),
  dueDate: z.date().optional(),
  estimatedDuration: z.number().min(1).max(480, 'Duration must be less than 8 hours').optional(),
  actualDuration: z.number().min(0).optional(),
  dependencies: z.array(z.string().uuid()).max(5, 'Maximum 5 dependencies').optional(),
  subtasks: z.array(z.string().uuid()).max(10, 'Maximum 10 subtasks').optional(),
  assignedTo: z.string().uuid().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const ProjectSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Project name is required').max(100, 'Name must be less than 100 characters'),
  description: z.string().max(1000).optional(),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'cancelled']).default('planning'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  category: z.string().max(50).optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  budget: z.number().min(0).optional(),
  teamMembers: z.array(z.string().uuid()).max(20, 'Maximum 20 team members').optional(),
  progress: z.number().min(0).max(100).default(0),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const HabitSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Habit name is required').max(100),
  description: z.string().max(500).optional(),
  category: z.string().max(50).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly']).default('daily'),
  targetCount: z.number().min(1).max(31).default(1),
  currentStreak: z.number().min(0).default(0),
  longestStreak: z.number().min(0).default(0),
  isActive: z.boolean().default(true),
  reminderTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  completionRate: z.number().min(0).max(100).default(0),
  lastCompletedAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const NoteSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required').max(200),
  content: z.string().max(10000, 'Content must be less than 10,000 characters'),
  category: z.string().max(50).optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
  isPinned: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  attachments: z.array(z.string().url()).max(5).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const GoalSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Goal title is required').max(200),
  description: z.string().max(1000).optional(),
  category: z.enum(['personal', 'professional', 'health', 'finance', 'education', 'other']).default('personal'),
  type: z.enum(['short_term', 'long_term', 'milestone']).default('short_term'),
  status: z.enum(['not_started', 'in_progress', 'completed', 'cancelled']).default('not_started'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  targetDate: z.date().optional(),
  progress: z.number().min(0).max(100).default(0),
  milestones: z.array(z.object({
    id: z.string().uuid(),
    title: z.string().min(1).max(100),
    completed: z.boolean().default(false),
    dueDate: z.date().optional()
  })).max(10).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const CalendarEventSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Event title is required').max(200),
  description: z.string().max(1000).optional(),
  startTime: z.date(),
  endTime: z.date(),
  isAllDay: z.boolean().default(false),
  location: z.string().max(200).optional(),
  category: z.string().max(50).optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  recurrence: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().min(1).max(365).default(1),
    endDate: z.date().optional(),
    count: z.number().min(1).max(1000).optional(),
    daysOfWeek: z.array(z.number().min(0).max(6)).max(7).optional()
  }).optional(),
  attendees: z.array(z.object({
    id: z.string().uuid(),
    name: z.string().max(100),
    email: z.string().email(),
    status: z.enum(['pending', 'accepted', 'declined', 'tentative']).default('pending')
  })).max(50).optional(),
  reminders: z.array(z.object({
    minutes: z.number().min(0).max(40320), // Max 4 weeks
    method: z.enum(['email', 'popup', 'notification']).default('notification')
  })).max(5).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const UserSchema = z.object({
  id: z.string().uuid().optional(),
  username: z.string().min(3, 'Username must be at least 3 characters').max(30, 'Username must be less than 30 characters').regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, hyphens, and underscores'),
  email: z.string().email('Invalid email format'),
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
  avatar: z.string().url().optional(),
  timezone: z.string().optional(),
  preferences: z.object({
    theme: z.enum(['light', 'dark', 'auto']).default('auto'),
    language: z.string().default('en'),
    dateFormat: z.string().default('MM/DD/YYYY'),
    timeFormat: z.enum(['12h', '24h']).default('12h'),
    notifications: z.object({
      email: z.boolean().default(true),
      push: z.boolean().default(true),
      reminders: z.boolean().default(true)
    }).default({})
  }).default({}),
  isActive: z.boolean().default(true),
  lastLoginAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional()
});

export const AppSettingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'auto']).default('auto'),
  language: z.string().default('en'),
  timezone: z.string().optional(),
  dateFormat: z.string().default('MM/DD/YYYY'),
  timeFormat: z.enum(['12h', '24h']).default('12h'),
  workingHours: z.object({
    start: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
    end: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
  }).default({ start: '09:00', end: '17:00' }),
  breakDuration: z.number().min(5).max(60).default(15),
  notifications: z.object({
    enabled: z.boolean().default(true),
    soundEnabled: z.boolean().default(true),
    desktopEnabled: z.boolean().default(true),
    reminderMinutes: z.number().min(0).max(60).default(15)
  }).default({}),
  productivity: z.object({
    pomodoroDuration: z.number().min(5).max(60).default(25),
    shortBreakDuration: z.number().min(1).max(30).default(5),
    longBreakDuration: z.number().min(5).max(60).default(15),
    longBreakInterval: z.number().min(2).max(10).default(4)
  }).default({}),
  privacy: z.object({
    analyticsEnabled: z.boolean().default(true),
    crashReportingEnabled: z.boolean().default(true),
    dataSharingEnabled: z.boolean().default(false)
  }).default({})
});

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors: Array<{
    field: string;
    message: string;
    code: string;
  }>;
}

export interface SanitizationOptions {
  trimStrings?: boolean;
  lowercaseEmails?: boolean;
  removeHtml?: boolean;
  maxLength?: Record<string, number>;
  allowedValues?: Record<string, any[]>;
}

export class ValidationUtils {
  // Generic validation method
  static validate<T>(schema: z.ZodSchema<T>, data: unknown): ValidationResult<T> {
    try {
      const validData = schema.parse(data);
      return {
        success: true,
        data: validData,
        errors: []
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code
        }));

        return {
          success: false,
          errors
        };
      }

      return {
        success: false,
        errors: [{
          field: 'unknown',
          message: 'Unknown validation error',
          code: 'UNKNOWN_ERROR'
        }]
      };
    }
  }

  // Specific entity validation methods
  static validateTask(data: unknown): ValidationResult<Task> {
    return this.validate(TaskSchema, data);
  }

  static validateProject(data: unknown): ValidationResult<Project> {
    return this.validate(ProjectSchema, data);
  }

  static validateHabit(data: unknown): ValidationResult<Habit> {
    return this.validate(HabitSchema, data);
  }

  static validateNote(data: unknown): ValidationResult<Note> {
    return this.validate(NoteSchema, data);
  }

  static validateGoal(data: unknown): ValidationResult<Goal> {
    return this.validate(GoalSchema, data);
  }

  static validateCalendarEvent(data: unknown): ValidationResult<CalendarEvent> {
    return this.validate(CalendarEventSchema, data);
  }

  static validateUser(data: unknown): ValidationResult<User> {
    return this.validate(UserSchema, data);
  }

  static validateAppSettings(data: unknown): ValidationResult<AppSettings> {
    return this.validate(AppSettingsSchema, data);
  }

  // Batch validation
  static validateBatch<T>(
    schema: z.ZodSchema<T>,
    data: unknown[]
  ): {
    valid: T[];
    invalid: unknown[];
    errors: Array<{ index: number; errors: ValidationResult<T>['errors'] }>;
  } {
    const valid: T[] = [];
    const invalid: unknown[] = [];
    const errors: Array<{ index: number; errors: ValidationResult<T>['errors'] }> = [];

    data.forEach((item, index) => {
      const result = this.validate(schema, item);
      if (result.success && result.data) {
        valid.push(result.data);
      } else {
        invalid.push(item);
        errors.push({ index, errors: result.errors });
      }
    });

    return { valid, invalid, errors };
  }

  // Data sanitization
  static sanitizeData<T extends Record<string, any>>(
    data: T,
    options: SanitizationOptions = {}
  ): T {
    const sanitized = { ...data };

    const {
      trimStrings = true,
      lowercaseEmails = true,
      removeHtml = true,
      maxLength = {},
      allowedValues = {}
    } = options;

    Object.keys(sanitized).forEach(key => {
      let value = sanitized[key];

      // Trim strings
      if (trimStrings && typeof value === 'string') {
        value = value.trim();
      }

      // Lowercase emails
      if (lowercaseEmails && key.toLowerCase().includes('email') && typeof value === 'string') {
        value = value.toLowerCase();
      }

      // Remove HTML
      if (removeHtml && typeof value === 'string') {
        value = value.replace(/<[^>]*>/g, '');
      }

      // Enforce max length
      if (maxLength[key] && typeof value === 'string') {
        value = value.substring(0, maxLength[key]);
      }

      // Validate allowed values
      if (allowedValues[key] && Array.isArray(allowedValues[key])) {
        if (!allowedValues[key].includes(value)) {
          throw new Error(`Value '${value}' is not allowed for field '${key}'`);
        }
      }

      sanitized[key] = value;
    });

    return sanitized;
  }

  // Business rule validation
  static validateBusinessRules(data: any, entityType: string): ValidationResult<any> {
    const errors: ValidationResult<any>['errors'] = [];

    switch (entityType) {
      case 'task':
        if (data.dueDate && data.createdAt && data.dueDate < data.createdAt) {
          errors.push({
            field: 'dueDate',
            message: 'Due date cannot be before creation date',
            code: 'INVALID_DUE_DATE'
          });
        }

        if (data.actualDuration && data.estimatedDuration &&
            data.actualDuration > data.estimatedDuration * 2) {
          errors.push({
            field: 'actualDuration',
            message: 'Actual duration is significantly higher than estimated',
            code: 'DURATION_DEVIATION'
          });
        }
        break;

      case 'project':
        if (data.startDate && data.endDate && data.endDate < data.startDate) {
          errors.push({
            field: 'endDate',
            message: 'End date cannot be before start date',
            code: 'INVALID_PROJECT_DATES'
          });
        }

        if (data.budget && data.budget < 0) {
          errors.push({
            field: 'budget',
            message: 'Budget cannot be negative',
            code: 'INVALID_BUDGET'
          });
        }
        break;

      case 'habit':
        if (data.frequency === 'weekly' && data.targetCount > 7) {
          errors.push({
            field: 'targetCount',
            message: 'Weekly target cannot exceed 7 days',
            code: 'INVALID_WEEKLY_TARGET'
          });
        }

        if (data.frequency === 'monthly' && data.targetCount > 31) {
          errors.push({
            field: 'targetCount',
            message: 'Monthly target cannot exceed 31 days',
            code: 'INVALID_MONTHLY_TARGET'
          });
        }
        break;

      case 'goal':
        if (data.targetDate && data.createdAt && data.targetDate < data.createdAt) {
          errors.push({
            field: 'targetDate',
            message: 'Target date cannot be before creation date',
            code: 'INVALID_TARGET_DATE'
          });
        }

        if (data.milestones) {
          data.milestones.forEach((milestone: any, index: number) => {
            if (milestone.dueDate && data.targetDate && milestone.dueDate > data.targetDate) {
              errors.push({
                field: `milestones[${index}].dueDate`,
                message: 'Milestone due date cannot be after goal target date',
                code: 'INVALID_MILESTONE_DATE'
              });
            }
          });
        }
        break;

      case 'calendar_event':
        if (data.endTime && data.startTime && data.endTime <= data.startTime) {
          errors.push({
            field: 'endTime',
            message: 'End time must be after start time',
            code: 'INVALID_EVENT_TIME'
          });
        }

        if (data.recurrence) {
          const { frequency, interval, count } = data.recurrence;

          if (interval < 1) {
            errors.push({
              field: 'recurrence.interval',
              message: 'Recurrence interval must be at least 1',
              code: 'INVALID_RECURRENCE_INTERVAL'
            });
          }

          if (count && count > 1000) {
            errors.push({
              field: 'recurrence.count',
              message: 'Recurrence count cannot exceed 1000',
              code: 'INVALID_RECURRENCE_COUNT'
            });
          }

          if (frequency === 'weekly' && data.recurrence.daysOfWeek) {
            const invalidDays = data.recurrence.daysOfWeek.filter((day: number) => day < 0 || day > 6);
            if (invalidDays.length > 0) {
              errors.push({
                field: 'recurrence.daysOfWeek',
                message: 'Days of week must be between 0 (Sunday) and 6 (Saturday)',
                code: 'INVALID_DAYS_OF_WEEK'
              });
            }
          }
        }
        break;

      case 'time_session':
        if (data.endTime && data.startTime && data.endTime <= data.startTime) {
          errors.push({
            field: 'endTime',
            message: 'End time must be after start time',
            code: 'INVALID_SESSION_TIME'
          });
        }

        if (data.duration && data.duration < 0) {
          errors.push({
            field: 'duration',
            message: 'Duration cannot be negative',
            code: 'INVALID_DURATION'
          });
        }
        break;
    }

    return {
      success: errors.length === 0,
      data: errors.length === 0 ? data : undefined,
      errors
    };
  }

  // Cross-entity validation
  static validateRelationships(
    entities: { type: string; data: any }[]
  ): ValidationResult<any> {
    const errors: ValidationResult<any>['errors'] = [];
    const entityMap = new Map<string, any>();

    // Build entity map
    entities.forEach(({ type, data }) => {
      if (data.id) {
        entityMap.set(`${type}:${data.id}`, data);
      }
    });

    // Validate relationships
    entities.forEach(({ type, data }) => {
      switch (type) {
        case 'task':
          // Validate dependencies
          if (data.dependencies) {
            data.dependencies.forEach((depId: string) => {
              if (!entityMap.has(`task:${depId}`)) {
                errors.push({
                  field: 'dependencies',
                  message: `Referenced task ${depId} does not exist`,
                  code: 'MISSING_DEPENDENCY'
                });
              }
            });
          }

          // Validate subtasks
          if (data.subtasks) {
            data.subtasks.forEach((subtaskId: string) => {
              if (!entityMap.has(`task:${subtaskId}`)) {
                errors.push({
                  field: 'subtasks',
                  message: `Referenced subtask ${subtaskId} does not exist`,
                  code: 'MISSING_SUBTASK'
                });
              }
            });
          }

          // Validate assigned user
          if (data.assignedTo && !entityMap.has(`user:${data.assignedTo}`)) {
            errors.push({
              field: 'assignedTo',
              message: `Assigned user ${data.assignedTo} does not exist`,
              code: 'MISSING_ASSIGNEE'
            });
          }
          break;

        case 'project':
          // Validate team members
          if (data.teamMembers) {
            data.teamMembers.forEach((memberId: string) => {
              if (!entityMap.has(`user:${memberId}`)) {
                errors.push({
                  field: 'teamMembers',
                  message: `Team member ${memberId} does not exist`,
                  code: 'MISSING_TEAM_MEMBER'
                });
              }
            });
          }
          break;

        case 'calendar_event':
          // Validate attendees
          if (data.attendees) {
            data.attendees.forEach((attendee: any, index: number) => {
              if (!entityMap.has(`user:${attendee.id}`)) {
                errors.push({
                  field: `attendees[${index}].id`,
                  message: `Attendee ${attendee.id} does not exist`,
                  code: 'MISSING_ATTENDEE'
                });
              }
            });
          }
          break;
      }
    });

    return {
      success: errors.length === 0,
      data: entities,
      errors
    };
  }

  // Input sanitization utilities
  static sanitizeString(input: string, options: {
    maxLength?: number;
    allowHtml?: boolean;
    trim?: boolean;
  } = {}): string {
    const { maxLength, allowHtml = false, trim = true } = options;

    let sanitized = input;

    if (trim) {
      sanitized = sanitized.trim();
    }

    if (!allowHtml) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }

    if (maxLength && sanitized.length > maxLength) {
      sanitized = sanitized.substring(0, maxLength);
    }

    return sanitized;
  }

  static sanitizeEmail(email: string): string {
    return email.toLowerCase().trim();
  }

  static sanitizeUrl(url: string): string {
    // Basic URL sanitization
    return url.trim().replace(/[<>'"]/g, '');
  }

  // Type guards
  static isValidUUID(id: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  }

  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static isValidDate(date: any): boolean {
    return date instanceof Date && !isNaN(date.getTime());
  }

  static isValidTime(time: string): boolean {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(time);
  }

  // Validation helpers
  static createCustomValidator<T>(
    baseSchema: z.ZodSchema<T>,
    customRules: Array<(data: T) => { field: string; message: string } | null>
  ): z.ZodSchema<T> {
    return baseSchema.refine((data) => {
      const violations = customRules
        .map(rule => rule(data))
        .filter(result => result !== null);

      if (violations.length > 0) {
        throw new z.ZodError(violations.map(v => ({
          code: 'custom',
          message: v!.message,
          path: [v!.field]
        })));
      }

      return true;
    });
  }

  static validateWithContext<T>(
    schema: z.ZodSchema<T>,
    data: unknown,
    context: Record<string, any>
  ): ValidationResult<T> {
    try {
      // Add context to data for conditional validation
      const dataWithContext = { ...data as any, _context: context };
      const validData = schema.parse(dataWithContext);

      // Remove context from result
      delete (validData as any)._context;

      return {
        success: true,
        data: validData,
        errors: []
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code
        }));

        return {
          success: false,
          errors
        };
      }

      return {
        success: false,
        errors: [{
          field: 'unknown',
          message: 'Unknown validation error',
          code: 'UNKNOWN_ERROR'
        }]
      };
    }
  }

  // Error formatting
  static formatValidationErrors(errors: ValidationResult<any>['errors']): string {
    return errors.map(error => `${error.field}: ${error.message}`).join('\n');
  }

  static groupValidationErrors(errors: ValidationResult<any>['errors']): Record<string, string[]> {
    return errors.reduce((grouped, error) => {
      if (!grouped[error.field]) {
        grouped[error.field] = [];
      }
      grouped[error.field].push(error.message);
      return grouped;
    }, {} as Record<string, string[]>);
  }

  // Validation presets
  static getValidationPreset(entityType: string): z.ZodSchema<any> {
    switch (entityType) {
      case 'task':
        return TaskSchema;
      case 'project':
        return ProjectSchema;
      case 'habit':
        return HabitSchema;
      case 'note':
        return NoteSchema;
      case 'goal':
        return GoalSchema;
      case 'calendar_event':
        return CalendarEventSchema;
      case 'user':
        return UserSchema;
      case 'app_settings':
        return AppSettingsSchema;
      default:
        throw new Error(`Unknown entity type: ${entityType}`);
    }
  }

  // Conditional validation helpers
  static validateIf(condition: boolean, schema: z.ZodSchema<any>): z.ZodSchema<any> {
    return condition ? schema : z.any();
  }

  static validateOptionalField<T>(
    field: keyof T,
    value: any,
    validator: (val: any) => boolean,
    errorMessage: string
  ): { field: string; message: string } | null {
    if (value != null && !validator(value)) {
      return {
        field: String(field),
        message: errorMessage
      };
    }
    return null;
  }
}