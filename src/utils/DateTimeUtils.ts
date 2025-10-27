import {
  addDays,
  addWeeks,
  addMonths,
  addYears,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  differenceInDays,
  differenceInWeeks,
  differenceInMonths,
  differenceInYears,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  format,
  parseISO,
  isValid,
  isAfter,
  isBefore,
  isSameDay,
  isSameWeek,
  isSameMonth,
  isSameYear,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  startOfHour,
  endOfHour,
  getDay,
  getMonth,
  getYear,
  getHours,
  getMinutes,
  getSeconds,
  setDay,
  setMonth,
  setYear,
  setHours,
  setMinutes,
  setSeconds
} from 'date-fns';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface TimeSlot {
  start: Date;
  end: Date;
  duration: number; // minutes
}

export interface RecurringPattern {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[]; // 0-6, Sunday = 0
  daysOfMonth?: number[]; // 1-31
  months?: number[]; // 0-11
  endDate?: Date;
  count?: number;
}

export interface BusinessHours {
  timezone: string;
  workDays: number[]; // 0-6, Sunday = 0
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakStart?: string; // HH:mm
  breakEnd?: string; // HH:mm
  holidays: Date[];
}

export interface DateTimeFormatter {
  date: (date: Date, format?: string) => string;
  time: (date: Date, format?: string) => string;
  datetime: (date: Date, format?: string) => string;
  relative: (date: Date) => string;
  duration: (milliseconds: number) => string;
}

export interface CalendarUtils {
  getBusinessDays: (start: Date, end: Date, businessHours: BusinessHours) => number;
  getWorkingHours: (start: Date, end: Date, businessHours: BusinessHours) => number;
  isBusinessDay: (date: Date, businessHours: BusinessHours) => boolean;
  isWorkingHour: (date: Date, businessHours: BusinessHours) => boolean;
  addBusinessDays: (date: Date, days: number, businessHours: BusinessHours) => Date;
  addWorkingHours: (date: Date, hours: number, businessHours: BusinessHours) => Date;
}

export class DateTimeUtils {
  private static defaultBusinessHours: BusinessHours = {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    workDays: [1, 2, 3, 4, 5], // Monday to Friday
    startTime: '09:00',
    endTime: '17:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    holidays: []
  };

  // Date arithmetic
  static addTime(date: Date, amount: number, unit: 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years'): Date {
    switch (unit) {
      case 'seconds':
        return new Date(date.getTime() + amount * 1000);
      case 'minutes':
        return new Date(date.getTime() + amount * 60 * 1000);
      case 'hours':
        return new Date(date.getTime() + amount * 60 * 60 * 1000);
      case 'days':
        return addDays(date, amount);
      case 'weeks':
        return addWeeks(date, amount);
      case 'months':
        return addMonths(date, amount);
      case 'years':
        return addYears(date, amount);
      default:
        return date;
    }
  }

  static subtractTime(date: Date, amount: number, unit: 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years'): Date {
    switch (unit) {
      case 'seconds':
        return new Date(date.getTime() - amount * 1000);
      case 'minutes':
        return new Date(date.getTime() - amount * 60 * 1000);
      case 'hours':
        return new Date(date.getTime() - amount * 60 * 60 * 1000);
      case 'days':
        return subDays(date, amount);
      case 'weeks':
        return subWeeks(date, amount);
      case 'months':
        return subMonths(date, amount);
      case 'years':
        return subYears(date, amount);
      default:
        return date;
    }
  }

  // Date difference calculations
  static getDifference(date1: Date, date2: Date, unit: 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years'): number {
    switch (unit) {
      case 'seconds':
        return differenceInSeconds(date1, date2);
      case 'minutes':
        return differenceInMinutes(date1, date2);
      case 'hours':
        return differenceInHours(date1, date2);
      case 'days':
        return differenceInDays(date1, date2);
      case 'weeks':
        return differenceInWeeks(date1, date2);
      case 'months':
        return differenceInMonths(date1, date2);
      case 'years':
        return differenceInYears(date1, date2);
      default:
        return 0;
    }
  }

  // Date range operations
  static createDateRange(start: Date, end: Date): DateRange {
    return {
      start: startOfDay(start),
      end: endOfDay(end)
    };
  }

  static isDateInRange(date: Date, range: DateRange): boolean {
    return date >= range.start && date <= range.end;
  }

  static getDatesInRange(range: DateRange): Date[] {
    const dates: Date[] = [];
    let current = new Date(range.start);

    while (current <= range.end) {
      dates.push(new Date(current));
      current = addDays(current, 1);
    }

    return dates;
  }

  static splitDateRange(range: DateRange, interval: 'day' | 'week' | 'month' | 'year'): DateRange[] {
    const ranges: DateRange[] = [];
    let current = new Date(range.start);

    while (current < range.end) {
      let end: Date;

      switch (interval) {
        case 'day':
          end = endOfDay(current);
          break;
        case 'week':
          end = endOfWeek(current);
          break;
        case 'month':
          end = endOfMonth(current);
          break;
        case 'year':
          end = endOfYear(current);
          break;
      }

      if (end > range.end) {
        end = range.end;
      }

      ranges.push({ start: new Date(current), end });

      switch (interval) {
        case 'day':
          current = addDays(current, 1);
          break;
        case 'week':
          current = addWeeks(current, 1);
          break;
        case 'month':
          current = addMonths(current, 1);
          break;
        case 'year':
          current = addYears(current, 1);
          break;
      }
    }

    return ranges;
  }

  // Time slot operations
  static createTimeSlot(start: Date, duration: number): TimeSlot {
    return {
      start,
      end: new Date(start.getTime() + duration * 60 * 1000),
      duration
    };
  }

  static splitIntoTimeSlots(range: DateRange, slotDuration: number): TimeSlot[] {
    const slots: TimeSlot[] = [];
    let current = new Date(range.start);

    while (current < range.end) {
      const slotEnd = new Date(current.getTime() + slotDuration * 60 * 1000);

      if (slotEnd <= range.end) {
        slots.push({
          start: new Date(current),
          end: slotEnd,
          duration: slotDuration
        });
      }

      current = slotEnd;
    }

    return slots;
  }

  static findAvailableTimeSlots(
    busySlots: TimeSlot[],
    range: DateRange,
    desiredDuration: number,
    businessHours?: BusinessHours
  ): TimeSlot[] {
    const availableSlots: TimeSlot[] = [];

    if (businessHours) {
      // Only consider business hours
      const businessSlots = this.getBusinessTimeSlots(range, businessHours);
      const allSlots = businessSlots.flatMap(slot =>
        this.splitIntoTimeSlots(slot, desiredDuration)
      );

      for (const slot of allSlots) {
        const isAvailable = !busySlots.some(busy =>
          this.timeSlotsOverlap(slot, busy)
        );

        if (isAvailable) {
          availableSlots.push(slot);
        }
      }
    } else {
      // Consider entire range
      const allSlots = this.splitIntoTimeSlots(range, desiredDuration);

      for (const slot of allSlots) {
        const isAvailable = !busySlots.some(busy =>
          this.timeSlotsOverlap(slot, busy)
        );

        if (isAvailable) {
          availableSlots.push(slot);
        }
      }
    }

    return availableSlots;
  }

  static timeSlotsOverlap(slot1: TimeSlot, slot2: TimeSlot): boolean {
    return slot1.start < slot2.end && slot2.start < slot1.end;
  }

  // Recurring date generation
  static generateRecurringDates(startDate: Date, pattern: RecurringPattern): Date[] {
    const dates: Date[] = [];
    let current = new Date(startDate);
    let count = 0;

    while (true) {
      // Check end conditions
      if (pattern.endDate && current > pattern.endDate) break;
      if (pattern.count && count >= pattern.count) break;

      // Check if current date matches the pattern
      if (this.matchesRecurringPattern(current, pattern)) {
        dates.push(new Date(current));
        count++;
      }

      // Move to next occurrence
      switch (pattern.frequency) {
        case 'daily':
          current = addDays(current, pattern.interval);
          break;
        case 'weekly':
          current = addWeeks(current, pattern.interval);
          break;
        case 'monthly':
          current = addMonths(current, pattern.interval);
          break;
        case 'yearly':
          current = addYears(current, pattern.interval);
          break;
      }
    }

    return dates;
  }

  private static matchesRecurringPattern(date: Date, pattern: RecurringPattern): boolean {
    if (pattern.daysOfWeek && !pattern.daysOfWeek.includes(getDay(date))) {
      return false;
    }

    if (pattern.daysOfMonth && !pattern.daysOfMonth.includes(date.getDate())) {
      return false;
    }

    if (pattern.months && !pattern.months.includes(getMonth(date))) {
      return false;
    }

    return true;
  }

  // Business hours operations
  static getBusinessTimeSlots(range: DateRange, businessHours: BusinessHours): DateRange[] {
    const slots: DateRange[] = [];
    const dates = this.getDatesInRange(range);

    for (const date of dates) {
      if (this.isBusinessDay(date, businessHours)) {
        const startTime = this.parseTimeToDate(date, businessHours.startTime);
        const endTime = this.parseTimeToDate(date, businessHours.endTime);

        // Exclude break time if specified
        if (businessHours.breakStart && businessHours.breakEnd) {
          const breakStart = this.parseTimeToDate(date, businessHours.breakStart);
          const breakEnd = this.parseTimeToDate(date, businessHours.breakEnd);

          // Morning slot
          if (startTime < breakStart) {
            slots.push({ start: startTime, end: breakStart });
          }

          // Afternoon slot
          if (breakEnd < endTime) {
            slots.push({ start: breakEnd, end: endTime });
          }
        } else {
          slots.push({ start: startTime, end: endTime });
        }
      }
    }

    return slots;
  }

  static isBusinessDay(date: Date, businessHours: BusinessHours): boolean {
    const dayOfWeek = getDay(date);
    const isWorkDay = businessHours.workDays.includes(dayOfWeek);
    const isHoliday = businessHours.holidays.some(holiday =>
      isSameDay(date, holiday)
    );

    return isWorkDay && !isHoliday;
  }

  static isWorkingHour(date: Date, businessHours: BusinessHours): boolean {
    if (!this.isBusinessDay(date, businessHours)) return false;

    const timeString = format(date, 'HH:mm');
    const startTime = businessHours.startTime;
    const endTime = businessHours.endTime;

    // Check if within working hours
    const isInWorkHours = timeString >= startTime && timeString <= endTime;

    // Check if in break time
    let isInBreak = false;
    if (businessHours.breakStart && businessHours.breakEnd) {
      isInBreak = timeString >= businessHours.breakStart && timeString <= businessHours.breakEnd;
    }

    return isInWorkHours && !isInBreak;
  }

  static addBusinessDays(date: Date, days: number, businessHours: BusinessHours): Date {
    let remainingDays = Math.abs(days);
    let current = new Date(date);
    const direction = days > 0 ? 1 : -1;

    while (remainingDays > 0) {
      current = addDays(current, direction);

      if (this.isBusinessDay(current, businessHours)) {
        remainingDays--;
      }
    }

    return current;
  }

  static addWorkingHours(date: Date, hours: number, businessHours: BusinessHours): Date {
    let remainingHours = Math.abs(hours);
    let current = new Date(date);
    const direction = hours > 0 ? 1 : -1;

    while (remainingHours > 0) {
      if (this.isWorkingHour(current, businessHours)) {
        remainingHours -= 1;
        if (remainingHours > 0) {
          current = addDays(current, direction);
        }
      } else {
        current = addDays(current, direction);
      }
    }

    return current;
  }

  // Formatting utilities
  static createFormatter(locale: string = 'en-US'): DateTimeFormatter {
    return {
      date: (date: Date, formatStr: string = 'MM/dd/yyyy') => {
        return format(date, formatStr);
      },

      time: (date: Date, formatStr: string = 'HH:mm') => {
        return format(date, formatStr);
      },

      datetime: (date: Date, formatStr: string = 'MM/dd/yyyy HH:mm') => {
        return format(date, formatStr);
      },

      relative: (date: Date) => {
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffDays = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
          return 'today';
        } else if (diffDays === 1) {
          return diffMs > 0 ? 'tomorrow' : 'yesterday';
        } else if (diffDays < 7) {
          return `${diffDays} days ${diffMs > 0 ? 'from now' : 'ago'}`;
        } else if (diffDays < 30) {
          const weeks = Math.floor(diffDays / 7);
          return `${weeks} week${weeks > 1 ? 's' : ''} ${diffMs > 0 ? 'from now' : 'ago'}`;
        } else {
          const months = Math.floor(diffDays / 30);
          return `${months} month${months > 1 ? 's' : ''} ${diffMs > 0 ? 'from now' : 'ago'}`;
        }
      },

      duration: (milliseconds: number) => {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) {
          return `${days}d ${hours % 24}h ${minutes % 60}m`;
        } else if (hours > 0) {
          return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
          return `${minutes}m ${seconds % 60}s`;
        } else {
          return `${seconds}s`;
        }
      }
    };
  }

  // Validation utilities
  static isValidDate(date: any): date is Date {
    return date instanceof Date && !isNaN(date.getTime());
  }

  static isValidDateString(dateString: string, format?: string): boolean {
    try {
      const date = parseISO(dateString);
      return isValid(date);
    } catch {
      return false;
    }
  }

  static isValidTimeString(timeString: string): boolean {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(timeString);
  }

  static validateDateRange(range: DateRange): boolean {
    return this.isValidDate(range.start) &&
           this.isValidDate(range.end) &&
           range.start <= range.end;
  }

  // Timezone utilities
  static convertTimezone(date: Date, fromTimezone: string, toTimezone: string): Date {
    // This is a simplified implementation
    // In a real application, you'd use a proper timezone library like moment-timezone
    const fromOffset = this.getTimezoneOffset(fromTimezone);
    const toOffset = this.getTimezoneOffset(toTimezone);

    const utcTime = date.getTime() - (fromOffset * 60 * 1000);
    return new Date(utcTime + (toOffset * 60 * 1000));
  }

  private static getTimezoneOffset(timezone: string): number {
    // Simplified timezone offset calculation
    // In a real application, you'd use a comprehensive timezone database
    const now = new Date();
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const targetDate = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
    return (targetDate.getTime() - utcDate.getTime()) / (60 * 1000);
  }

  // Calendar utilities
  static getCalendarMonth(year: number, month: number): Date[][] {
    const firstDay = new Date(year, month, 1);
    const lastDay = endOfMonth(firstDay);
    const startDate = startOfWeek(firstDay);
    const endDate = endOfWeek(lastDay);

    const weeks: Date[][] = [];
    let currentWeek: Date[] = [];
    let current = new Date(startDate);

    while (current <= endDate) {
      currentWeek.push(new Date(current));

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }

      current = addDays(current, 1);
    }

    return weeks;
  }

  static getCalendarWeek(date: Date): Date[] {
    const start = startOfWeek(date);
    const week: Date[] = [];

    for (let i = 0; i < 7; i++) {
      week.push(addDays(start, i));
    }

    return week;
  }

  // Helper methods
  private static parseTimeToDate(baseDate: Date, timeString: string): Date {
    const [hours, minutes] = timeString.split(':').map(Number);
    const result = new Date(baseDate);
    result.setHours(hours, minutes, 0, 0);
    return result;
  }

  // Predefined formatters
  static readonly formatters = {
    shortDate: 'MM/dd/yyyy',
    longDate: 'MMMM dd, yyyy',
    shortTime: 'HH:mm',
    longTime: 'HH:mm:ss',
    shortDateTime: 'MM/dd/yyyy HH:mm',
    longDateTime: 'MMMM dd, yyyy HH:mm:ss',
    iso: "yyyy-MM-dd'T'HH:mm:ss",
    us: 'MM/dd/yyyy',
    eu: 'dd/MM/yyyy',
    isoDate: 'yyyy-MM-dd',
    time12h: 'hh:mm a',
    time24h: 'HH:mm'
  };

  // Predefined business hours for common scenarios
  static readonly businessHoursPresets = {
    standard: {
      ...DateTimeUtils.defaultBusinessHours
    },

    extended: {
      ...DateTimeUtils.defaultBusinessHours,
      startTime: '08:00',
      endTime: '18:00'
    },

    flexible: {
      ...DateTimeUtils.defaultBusinessHours,
      startTime: '10:00',
      endTime: '16:00'
    },

    weekend: {
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      workDays: [0, 6], // Saturday and Sunday
      startTime: '10:00',
      endTime: '16:00',
      holidays: []
    }
  };

  // Utility functions for common date operations
  static getStartOf(unit: 'day' | 'week' | 'month' | 'year', date: Date = new Date()): Date {
    switch (unit) {
      case 'day':
        return startOfDay(date);
      case 'week':
        return startOfWeek(date);
      case 'month':
        return startOfMonth(date);
      case 'year':
        return startOfYear(date);
      default:
        return date;
    }
  }

  static getEndOf(unit: 'day' | 'week' | 'month' | 'year', date: Date = new Date()): Date {
    switch (unit) {
      case 'day':
        return endOfDay(date);
      case 'week':
        return endOfWeek(date);
      case 'month':
        return endOfMonth(date);
      case 'year':
        return endOfYear(date);
      default:
        return date;
    }
  }

  static isSame(unit: 'day' | 'week' | 'month' | 'year', date1: Date, date2: Date): boolean {
    switch (unit) {
      case 'day':
        return isSameDay(date1, date2);
      case 'week':
        return isSameWeek(date1, date2);
      case 'month':
        return isSameMonth(date1, date2);
      case 'year':
        return isSameYear(date1, date2);
      default:
        return false;
    }
  }

  // Advanced date operations
  static findNextOccurrence(date: Date, pattern: RecurringPattern): Date | null {
    const occurrences = this.generateRecurringDates(date, { ...pattern, count: 1 });
    return occurrences.length > 0 ? occurrences[0] : null;
  }

  static getOccurrencesInRange(
    pattern: RecurringPattern,
    range: DateRange,
    maxOccurrences: number = 100
  ): Date[] {
    // Find the first occurrence in or after the range
    let startDate = range.start;
    if (pattern.frequency === 'weekly' && pattern.daysOfWeek) {
      // Find the next matching day of week
      while (!pattern.daysOfWeek.includes(getDay(startDate))) {
        startDate = addDays(startDate, 1);
        if (startDate > range.end) return [];
      }
    }

    const occurrences = this.generateRecurringDates(startDate, {
      ...pattern,
      endDate: range.end,
      count: maxOccurrences
    });

    return occurrences.filter(date => date >= range.start && date <= range.end);
  }

  static calculateWorkingDays(range: DateRange, businessHours: BusinessHours = this.defaultBusinessHours): number {
    const dates = this.getDatesInRange(range);
    return dates.filter(date => this.isBusinessDay(date, businessHours)).length;
  }

  static calculateWorkingHours(range: DateRange, businessHours: BusinessHours = this.defaultBusinessHours): number {
    const businessSlots = this.getBusinessTimeSlots(range, businessHours);
    let totalHours = 0;

    businessSlots.forEach(slot => {
      const hours = this.getDifference(slot.end, slot.start, 'hours');
      totalHours += hours;
    });

    return totalHours;
  }
}

// Additional utility classes
export class DateRangeUtils {
  static mergeRanges(ranges: DateRange[]): DateRange[] {
    if (ranges.length === 0) return [];

    // Sort ranges by start date
    const sorted = ranges.sort((a, b) => a.start.getTime() - b.start.getTime());
    const merged: DateRange[] = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const current = sorted[i];
      const last = merged[merged.length - 1];

      if (current.start <= last.end) {
        // Ranges overlap or touch, merge them
        last.end = new Date(Math.max(last.end.getTime(), current.end.getTime()));
      } else {
        // No overlap, add as new range
        merged.push(current);
      }
    }

    return merged;
  }

  static intersectRanges(range1: DateRange, range2: DateRange): DateRange | null {
    const start = new Date(Math.max(range1.start.getTime(), range2.start.getTime()));
    const end = new Date(Math.min(range1.end.getTime(), range2.end.getTime()));

    if (start <= end) {
      return { start, end };
    }

    return null;
  }

  static subtractRange(from: DateRange, subtract: DateRange): DateRange[] {
    const intersection = this.intersectRanges(from, subtract);
    if (!intersection) return [from];

    const result: DateRange[] = [];

    // Part before intersection
    if (from.start < intersection.start) {
      result.push({
        start: from.start,
        end: intersection.start
      });
    }

    // Part after intersection
    if (from.end > intersection.end) {
      result.push({
        start: intersection.end,
        end: from.end
      });
    }

    return result;
  }

  static getRangeDuration(range: DateRange, unit: 'milliseconds' | 'seconds' | 'minutes' | 'hours' | 'days' = 'milliseconds'): number {
    const diff = range.end.getTime() - range.start.getTime();

    switch (unit) {
      case 'milliseconds':
        return diff;
      case 'seconds':
        return diff / 1000;
      case 'minutes':
        return diff / (1000 * 60);
      case 'hours':
        return diff / (1000 * 60 * 60);
      case 'days':
        return diff / (1000 * 60 * 60 * 24);
      default:
        return diff;
    }
  }
}

export class TimeSlotUtils {
  static mergeSlots(slots: TimeSlot[]): TimeSlot[] {
    if (slots.length === 0) return [];

    // Sort slots by start time
    const sorted = slots.sort((a, b) => a.start.getTime() - b.start.getTime());
    const merged: TimeSlot[] = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const current = sorted[i];
      const last = merged[merged.length - 1];

      if (current.start <= last.end) {
        // Slots overlap or touch, merge them
        last.end = new Date(Math.max(last.end.getTime(), current.end.getTime()));
        last.duration = DateTimeUtils.getDifference(last.end, last.start, 'minutes');
      } else {
        // No overlap, add as new slot
        merged.push(current);
      }
    }

    return merged;
  }

  static findGaps(busySlots: TimeSlot[], range: DateRange): TimeSlot[] {
    const mergedBusy = this.mergeSlots(busySlots);
    const gaps: TimeSlot[] = [];

    let currentStart = range.start;

    for (const busy of mergedBusy) {
      if (currentStart < busy.start) {
        gaps.push({
          start: currentStart,
          end: busy.start,
          duration: DateTimeUtils.getDifference(busy.start, currentStart, 'minutes')
        });
      }
      currentStart = busy.end;
    }

    // Add gap from last busy slot to end of range
    if (currentStart < range.end) {
      gaps.push({
        start: currentStart,
        end: range.end,
        duration: DateTimeUtils.getDifference(range.end, currentStart, 'minutes')
      });
    }

    return gaps;
  }

  static splitSlot(slot: TimeSlot, duration: number): TimeSlot[] {
    const slots: TimeSlot[] = [];
    let current = new Date(slot.start);

    while (current < slot.end) {
      const end = new Date(current.getTime() + duration * 60 * 1000);
      if (end > slot.end) break;

      slots.push({
        start: new Date(current),
        end,
        duration
      });

      current = end;
    }

    return slots;
  }
}

export class RecurringDateUtils {
  static createDailyPattern(interval: number = 1, endDate?: Date, count?: number): RecurringPattern {
    return {
      frequency: 'daily',
      interval,
      endDate,
      count
    };
  }

  static createWeeklyPattern(
    interval: number = 1,
    daysOfWeek: number[] = [1, 2, 3, 4, 5], // Monday to Friday
    endDate?: Date,
    count?: number
  ): RecurringPattern {
    return {
      frequency: 'weekly',
      interval,
      daysOfWeek,
      endDate,
      count
    };
  }

  static createMonthlyPattern(
    interval: number = 1,
    daysOfMonth: number[] = [1], // 1st of month
    endDate?: Date,
    count?: number
  ): RecurringPattern {
    return {
      frequency: 'monthly',
      interval,
      daysOfMonth,
      endDate,
      count
    };
  }

  static createYearlyPattern(
    interval: number = 1,
    months: number[] = [0], // January
    daysOfMonth: number[] = [1], // 1st
    endDate?: Date,
    count?: number
  ): RecurringPattern {
    return {
      frequency: 'yearly',
      interval,
      months,
      daysOfMonth,
      endDate,
      count
    };
  }

  static getNextOccurrence(date: Date, pattern: RecurringPattern): Date | null {
    return DateTimeUtils.findNextOccurrence(date, pattern);
  }

  static getOccurrencesBetween(start: Date, end: Date, pattern: RecurringPattern, maxOccurrences: number = 100): Date[] {
    return DateTimeUtils.getOccurrencesInRange(pattern, { start, end }, maxOccurrences);
  }

  static validatePattern(pattern: RecurringPattern): boolean {
    if (!pattern.frequency || !['daily', 'weekly', 'monthly', 'yearly'].includes(pattern.frequency)) {
      return false;
    }

    if (pattern.interval < 1) {
      return false;
    }

    if (pattern.daysOfWeek && pattern.daysOfWeek.some(day => day < 0 || day > 6)) {
      return false;
    }

    if (pattern.daysOfMonth && pattern.daysOfMonth.some(day => day < 1 || day > 31)) {
      return false;
    }

    if (pattern.months && pattern.months.some(month => month < 0 || month > 11)) {
      return false;
    }

    if (pattern.endDate && pattern.count) {
      return false; // Cannot specify both endDate and count
    }

    return true;
  }
}
