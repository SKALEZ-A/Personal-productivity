import {
  format,
  parse,
  isValid,
  addDays,
  addWeeks,
  addMonths,
  addYears,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  isAfter,
  isBefore,
  isEqual,
  isSameDay,
  isSameWeek,
  isSameMonth,
  isSameYear,
  isToday,
  isYesterday,
  isTomorrow,
  isThisWeek,
  isThisMonth,
  isThisYear,
  isPast,
  isFuture,
  formatDistance,
  formatDistanceToNow,
  parseISO,
  formatISO,
  fromUnixTime,
  getUnixTime,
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
  setSeconds,
  min,
  max,
  eachDayOfInterval,
  eachWeekOfInterval,
  eachMonthOfInterval,
  eachYearOfInterval
} from 'date-fns';

export type DateFormat =
  | 'short'
  | 'medium'
  | 'long'
  | 'full'
  | 'iso'
  | 'relative'
  | 'time'
  | 'datetime'
  | 'date'
  | 'month'
  | 'year';

export type TimeUnit = 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface BusinessHours {
  monday: { start: string; end: string } | null;
  tuesday: { start: string; end: string } | null;
  wednesday: { start: string; end: string } | null;
  thursday: { start: string; end: string } | null;
  friday: { start: string; end: string } | null;
  saturday: { start: string; end: string } | null;
  sunday: { start: string; end: string } | null;
}

export interface RecurringDate {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  endDate?: Date;
  occurrences?: number;
}

export class DateUtils {
  // Formatting utilities
  static formatDate(date: Date | number | string, formatType: DateFormat = 'medium'): string {
    const dateObj = this.parseDate(date);
    if (!dateObj) return 'Invalid Date';

    switch (formatType) {
      case 'short':
        return format(dateObj, 'MMM d, yyyy');
      case 'medium':
        return format(dateObj, 'MMM d, yyyy h:mm a');
      case 'long':
        return format(dateObj, 'EEEE, MMMM d, yyyy \'at\' h:mm a');
      case 'full':
        return format(dateObj, 'EEEE, MMMM d, yyyy \'at\' h:mm:ss a z');
      case 'iso':
        return formatISO(dateObj);
      case 'relative':
        return formatDistanceToNow(dateObj, { addSuffix: true });
      case 'time':
        return format(dateObj, 'h:mm a');
      case 'datetime':
        return format(dateObj, 'MMM d, yyyy \'at\' h:mm a');
      case 'date':
        return format(dateObj, 'MMM d, yyyy');
      case 'month':
        return format(dateObj, 'MMMM yyyy');
      case 'year':
        return format(dateObj, 'yyyy');
      default:
        return format(dateObj, 'MMM d, yyyy h:mm a');
    }
  }

  static formatDuration(
    start: Date | number | string,
    end?: Date | number | string,
    unit: TimeUnit = 'minutes'
  ): string {
    const startDate = this.parseDate(start);
    const endDate = end ? this.parseDate(end) : new Date();

    if (!startDate || !endDate) return 'Invalid Duration';

    const diff = Math.abs(endDate.getTime() - startDate.getTime());

    switch (unit) {
      case 'seconds':
        return `${Math.round(diff / 1000)}s`;
      case 'minutes':
        return `${Math.round(diff / (1000 * 60))}m`;
      case 'hours':
        return `${Math.round(diff / (1000 * 60 * 60))}h`;
      case 'days':
        return `${Math.round(diff / (1000 * 60 * 60 * 24))}d`;
      case 'weeks':
        return `${Math.round(diff / (1000 * 60 * 60 * 24 * 7))}w`;
      case 'months':
        return `${Math.round(diff / (1000 * 60 * 60 * 24 * 30))}mo`;
      case 'years':
        return `${Math.round(diff / (1000 * 60 * 60 * 24 * 365))}y`;
      default:
        return formatDistance(startDate, endDate);
    }
  }

  static formatDurationDetailed(
    start: Date | number | string,
    end?: Date | number | string
  ): string {
    const startDate = this.parseDate(start);
    const endDate = end ? this.parseDate(end) : new Date();

    if (!startDate || !endDate) return 'Invalid Duration';

    return formatDistance(startDate, endDate, { includeSeconds: false });
  }

  // Parsing utilities
  static parseDate(date: Date | number | string): Date | null {
    if (date instanceof Date) {
      return isValid(date) ? date : null;
    }

    if (typeof date === 'number') {
      return fromUnixTime(date);
    }

    if (typeof date === 'string') {
      // Try ISO format first
      const isoDate = parseISO(date);
      if (isValid(isoDate)) return isoDate;

      // Try common formats
      const formats = [
        'yyyy-MM-dd',
        'MM/dd/yyyy',
        'dd/MM/yyyy',
        'MMM d, yyyy',
        'MMMM d, yyyy',
        'yyyy-MM-dd HH:mm',
        'yyyy-MM-dd HH:mm:ss',
        'MMM d, yyyy h:mm a',
        'MMMM d, yyyy h:mm a'
      ];

      for (const fmt of formats) {
        try {
          const parsed = parse(date, fmt, new Date());
          if (isValid(parsed)) return parsed;
        } catch {
          continue;
        }
      }
    }

    return null;
  }

  static parseTime(timeString: string): { hours: number; minutes: number } | null {
    const timeRegex = /^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/;
    const match = timeString.trim().match(timeRegex);

    if (!match) return null;

    let hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);
    const period = match[3]?.toUpperCase();

    if (period === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period === 'AM' && hours === 12) {
      hours = 0;
    }

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    return { hours, minutes };
  }

  // Date arithmetic
  static addTime(date: Date, amount: number, unit: TimeUnit): Date {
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

  static subtractTime(date: Date, amount: number, unit: TimeUnit): Date {
    return this.addTime(date, -amount, unit);
  }

  // Date comparison
  static isDateInRange(date: Date, range: DateRange): boolean {
    return isAfter(date, range.start) && isBefore(date, range.end);
  }

  static getDateRangeDescription(range: DateRange): string {
    const { start, end } = range;
    const days = differenceInDays(end, start);

    if (days === 0) {
      return `on ${this.formatDate(start, 'date')}`;
    } else if (days === 1) {
      return `from ${this.formatDate(start, 'date')} to ${this.formatDate(end, 'date')}`;
    } else if (days < 7) {
      return `for ${days} days starting ${this.formatDate(start, 'date')}`;
    } else if (days < 30) {
      const weeks = Math.round(days / 7);
      return `for ${weeks} week${weeks > 1 ? 's' : ''} starting ${this.formatDate(start, 'date')}`;
    } else {
      const months = Math.round(days / 30);
      return `for ${months} month${months > 1 ? 's' : ''} starting ${this.formatDate(start, 'month')}`;
    }
  }

  // Business days and hours
  static isBusinessDay(date: Date, businessHours: BusinessHours): boolean {
    const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][date.getDay()] as keyof BusinessHours;

    return businessHours[dayOfWeek] !== null;
  }

  static getNextBusinessDay(date: Date, businessHours: BusinessHours): Date {
    let nextDay = addDays(date, 1);

    while (!this.isBusinessDay(nextDay, businessHours)) {
      nextDay = addDays(nextDay, 1);
    }

    return nextDay;
  }

  static calculateBusinessHours(
    startDate: Date,
    endDate: Date,
    businessHours: BusinessHours
  ): number {
    let totalHours = 0;
    let currentDate = startOfDay(startDate);

    while (currentDate <= endDate) {
      if (this.isBusinessDay(currentDate, businessHours)) {
        const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][currentDate.getDay()] as keyof BusinessHours;
        const hours = businessHours[dayOfWeek];

        if (hours) {
          const workStart = this.parseTime(hours.start);
          const workEnd = this.parseTime(hours.end);

          if (workStart && workEnd) {
            const dayStart = setHours(setMinutes(currentDate, workStart.minutes), workStart.hours);
            const dayEnd = setHours(setMinutes(currentDate, workEnd.minutes), workEnd.hours);

            const effectiveStart = max([startDate, dayStart]);
            const effectiveEnd = min([endDate, dayEnd]);

            if (effectiveStart < effectiveEnd) {
              totalHours += differenceInHours(effectiveEnd, effectiveStart);
            }
          }
        }
      }

      currentDate = addDays(currentDate, 1);
    }

    return totalHours;
  }

  // Recurring dates
  static generateRecurringDates(
    startDate: Date,
    recurring: RecurringDate
  ): Date[] {
    const dates: Date[] = [];
    let currentDate = new Date(startDate);
    let count = 0;

    while (
      (!recurring.endDate || currentDate <= recurring.endDate) &&
      (!recurring.occurrences || count < recurring.occurrences)
    ) {
      dates.push(new Date(currentDate));

      switch (recurring.frequency) {
        case 'daily':
          currentDate = addDays(currentDate, recurring.interval);
          break;
        case 'weekly':
          currentDate = addWeeks(currentDate, recurring.interval);
          break;
        case 'monthly':
          currentDate = addMonths(currentDate, recurring.interval);
          break;
        case 'yearly':
          currentDate = addYears(currentDate, recurring.interval);
          break;
      }

      count++;
    }

    return dates;
  }

  static parseRecurringRule(ruleString: string): RecurringDate | null {
    // Parse RRULE-like strings (simplified)
    const ruleRegex = /FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY);INTERVAL=(\d+)(?:;UNTIL=(\d{8}))?(?:;COUNT=(\d+))?/;
    const match = ruleString.match(ruleRegex);

    if (!match) return null;

    const [, frequency, interval, until, count] = match;

    return {
      frequency: frequency.toLowerCase() as RecurringDate['frequency'],
      interval: parseInt(interval),
      endDate: until ? this.parseDate(until) || undefined : undefined,
      occurrences: count ? parseInt(count) : undefined
    };
  }

  // Time zone utilities
  static getTimezoneOffset(date: Date = new Date()): number {
    return date.getTimezoneOffset();
  }

  static formatInTimezone(date: Date, timezone: string, formatType: DateFormat = 'medium'): string {
    // This would require a proper timezone library like date-fns-tz
    // For now, return local time
    return this.formatDate(date, formatType);
  }

  // Calendar utilities
  static getCalendarMonth(year: number, month: number): {
    month: Date;
    weeks: Date[][];
    startDate: Date;
    endDate: Date;
  } {
    const monthStart = new Date(year, month, 1);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);

    const weeks: Date[][] = [];
    let currentWeek: Date[] = [];
    let currentDate = calendarStart;

    while (currentDate <= calendarEnd) {
      currentWeek.push(new Date(currentDate));

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }

      currentDate = addDays(currentDate, 1);
    }

    return {
      month: monthStart,
      weeks,
      startDate: calendarStart,
      endDate: calendarEnd
    };
  }

  static getCalendarQuarter(date: Date): { quarter: number; start: Date; end: Date } {
    const quarter = Math.floor(date.getMonth() / 3) + 1;
    const startMonth = (quarter - 1) * 3;
    const start = new Date(date.getFullYear(), startMonth, 1);
    const end = endOfMonth(new Date(date.getFullYear(), startMonth + 2, 1));

    return { quarter, start, end };
  }

  // Productivity utilities
  static getProductiveHours(): { start: Date; end: Date } {
    // Default productive hours: 9 AM to 6 PM
    const now = new Date();
    const start = setHours(setMinutes(new Date(now), 0), 9);
    const end = setHours(setMinutes(new Date(now), 0), 18);

    return { start, end };
  }

  static isProductiveTime(date: Date = new Date()): boolean {
    const { start, end } = this.getProductiveHours();
    const timeOnly = setHours(setMinutes(new Date(2000, 0, 1), date.getMinutes()), date.getHours());

    return timeOnly >= start && timeOnly <= end;
  }

  static getTimeUntilNextProductivePeriod(): number {
    const { start } = this.getProductiveHours();
    const now = new Date();

    if (this.isProductiveTime(now)) {
      return 0;
    }

    if (now < start) {
      return differenceInMinutes(start, now);
    }

    // Next day
    const tomorrow = addDays(start, 1);
    return differenceInMinutes(tomorrow, now);
  }

  // Validation utilities
  static isValidDate(date: any): date is Date {
    return date instanceof Date && isValid(date);
  }

  static isValidDateString(dateString: string): boolean {
    return this.parseDate(dateString) !== null;
  }

  static isValidTimeString(timeString: string): boolean {
    return this.parseTime(timeString) !== null;
  }

  static validateDateRange(range: DateRange): boolean {
    return this.isValidDate(range.start) && this.isValidDate(range.end) && range.start <= range.end;
  }

  // Utility functions
  static getDaysInMonth(year: number, month: number): number {
    return endOfMonth(new Date(year, month, 1)).getDate();
  }

  static getWeeksInYear(year: number): number {
    const lastDay = new Date(year, 11, 31);
    return getDay(endOfWeek(lastDay)) === 0 ? getDay(lastDay) / 7 : Math.ceil(getDay(lastDay) / 7);
  }

  static isLeapYear(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  static getSeason(date: Date): 'spring' | 'summer' | 'fall' | 'winter' {
    const month = date.getMonth() + 1;

    if (month >= 3 && month <= 5) return 'spring';
    if (month >= 6 && month <= 8) return 'summer';
    if (month >= 9 && month <= 11) return 'fall';
    return 'winter';
  }

  // Advanced date operations
  static findNextOccurrence(date: Date, dayOfWeek: number, after: Date = new Date()): Date {
    // dayOfWeek: 0 = Sunday, 1 = Monday, etc.
    let result = new Date(after);
    const currentDay = result.getDay();

    let daysToAdd = dayOfWeek - currentDay;
    if (daysToAdd <= 0) {
      daysToAdd += 7;
    }

    result = addDays(result, daysToAdd);

    if (result <= after) {
      result = addDays(result, 7);
    }

    return result;
  }

  static findLastOccurrence(date: Date, dayOfWeek: number, before: Date = new Date()): Date {
    let result = new Date(before);
    const currentDay = result.getDay();

    let daysToSubtract = currentDay - dayOfWeek;
    if (daysToSubtract < 0) {
      daysToSubtract += 7;
    }

    result = subDays(result, daysToSubtract);

    if (result >= before) {
      result = subDays(result, 7);
    }

    return result;
  }

  static calculateAge(birthDate: Date, referenceDate: Date = new Date()): number {
    const years = differenceInYears(referenceDate, birthDate);

    // Adjust for leap years and exact date
    const birthdayThisYear = new Date(referenceDate.getFullYear(), birthDate.getMonth(), birthDate.getDate());

    if (referenceDate < birthdayThisYear) {
      return years - 1;
    }

    return years;
  }

  // Date range utilities
  static createDateRange(start: Date, end: Date): DateRange {
    return {
      start: start <= end ? start : end,
      end: start <= end ? end : start
    };
  }

  static expandDateRange(range: DateRange, days: number): DateRange {
    return {
      start: subDays(range.start, days),
      end: addDays(range.end, days)
    };
  }

  static splitDateRange(range: DateRange, unit: 'day' | 'week' | 'month'): DateRange[] {
    const ranges: DateRange[] = [];

    if (unit === 'day') {
      eachDayOfInterval(range).forEach(date => {
        ranges.push({
          start: startOfDay(date),
          end: endOfDay(date)
        });
      });
    } else if (unit === 'week') {
      eachWeekOfInterval(range).forEach(date => {
        ranges.push({
          start: startOfWeek(date),
          end: endOfWeek(date)
        });
      });
    } else if (unit === 'month') {
      eachMonthOfInterval(range).forEach(date => {
        ranges.push({
          start: startOfMonth(date),
          end: endOfMonth(date)
        });
      });
    }

    return ranges;
  }

  // Serialization
  static serializeDate(date: Date): string {
    return formatISO(date);
  }

  static deserializeDate(dateString: string): Date | null {
    return parseISO(dateString);
  }

  static serializeDateRange(range: DateRange): string {
    return JSON.stringify({
      start: this.serializeDate(range.start),
      end: this.serializeDate(range.end)
    });
  }

  static deserializeDateRange(rangeString: string): DateRange | null {
    try {
      const parsed = JSON.parse(rangeString);
      const start = this.deserializeDate(parsed.start);
      const end = this.deserializeDate(parsed.end);

      if (!start || !end) return null;

      return { start, end };
    } catch {
      return null;
    }
  }

  // Constants and presets
  static readonly COMMON_FORMATS = {
    ISO_DATE: 'yyyy-MM-dd',
    US_DATE: 'MM/dd/yyyy',
    EU_DATE: 'dd/MM/yyyy',
    US_DATE_TIME: 'MM/dd/yyyy h:mm a',
    EU_DATE_TIME: 'dd/MM/yyyy HH:mm',
    TIME_12H: 'h:mm a',
    TIME_24H: 'HH:mm'
  };

  static readonly BUSINESS_HOURS_DEFAULT: BusinessHours = {
    monday: { start: '09:00', end: '17:00' },
    tuesday: { start: '09:00', end: '17:00' },
    wednesday: { start: '09:00', end: '17:00' },
    thursday: { start: '09:00', end: '17:00' },
    friday: { start: '09:00', end: '17:00' },
    saturday: null,
    sunday: null
  };

  // Helper functions (re-exports for convenience)
  static startOfDay = startOfDay;
  static endOfDay = endOfDay;
  static startOfWeek = startOfWeek;
  static endOfWeek = endOfWeek;
  static startOfMonth = startOfMonth;
  static endOfMonth = endOfMonth;
  static startOfYear = startOfYear;
  static endOfYear = endOfYear;
  static addDays = addDays;
  static addWeeks = addWeeks;
  static addMonths = addMonths;
  static addYears = addYears;
  static subDays = subDays;
  static subWeeks = subWeeks;
  static subMonths = subMonths;
  static subYears = subYears;
  static differenceInDays = differenceInDays;
  static differenceInHours = differenceInHours;
  static differenceInMinutes = differenceInMinutes;
  static differenceInSeconds = differenceInSeconds;
  static isAfter = isAfter;
  static isBefore = isBefore;
  static isEqual = isEqual;
  static isSameDay = isSameDay;
  static isSameWeek = isSameWeek;
  static isSameMonth = isSameMonth;
  static isSameYear = isSameYear;
  static isToday = isToday;
  static isYesterday = isYesterday;
  static isTomorrow = isTomorrow;
  static isThisWeek = isThisWeek;
  static isThisMonth = isThisMonth;
  static isThisYear = isThisYear;
  static isPast = isPast;
  static isFuture = isFuture;
  static min = min;
  static max = max;
}

// Helper functions for common date operations
export function differenceInYears(dateLeft: Date, dateRight: Date): number {
  const years = dateLeft.getFullYear() - dateRight.getFullYear();
  const monthDiff = dateLeft.getMonth() - dateRight.getMonth();
  const dayDiff = dateLeft.getDate() - dateRight.getDate();

  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    return years - 1;
  }

  return years;
}

export function getRelativeDateDescription(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  if (isTomorrow(date)) return 'Tomorrow';

  const days = differenceInDays(date, new Date());

  if (days > 0 && days <= 7) return `In ${days} day${days > 1 ? 's' : ''}`;
  if (days < 0 && days >= -7) return `${Math.abs(days)} day${Math.abs(days) > 1 ? 's' : ''} ago`;

  if (days > 0) return `In ${Math.ceil(days / 7)} week${Math.ceil(days / 7) > 1 ? 's' : ''}`;
  if (days < 0) return `${Math.ceil(Math.abs(days) / 7)} week${Math.ceil(Math.abs(days) / 7) > 1 ? 's' : ''} ago`;

  return DateUtils.formatDate(date, 'date');
}

export function generateDateRange(startDate: Date, endDate: Date, interval: 'day' | 'week' | 'month' = 'day'): Date[] {
  const dates: Date[] = [];
  let current = new Date(startDate);

  while (current <= endDate) {
    dates.push(new Date(current));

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
    }
  }

  return dates;
}

export function isDateInBusinessHours(date: Date, businessHours: BusinessHours): boolean {
  const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][date.getDay()] as keyof BusinessHours;
  const dayHours = businessHours[dayOfWeek];

  if (!dayHours) return false;

  const start = DateUtils.parseTime(dayHours.start);
  const end = DateUtils.parseTime(dayHours.end);

  if (!start || !end) return false;

  const time = {
    hours: date.getHours(),
    minutes: date.getMinutes()
  };

  const timeInMinutes = time.hours * 60 + time.minutes;
  const startInMinutes = start.hours * 60 + start.minutes;
  const endInMinutes = end.hours * 60 + end.minutes;

  return timeInMinutes >= startInMinutes && timeInMinutes <= endInMinutes;
}

export function calculateWorkingDays(startDate: Date, endDate: Date, businessHours: BusinessHours = DateUtils.BUSINESS_HOURS_DEFAULT): number {
  let workingDays = 0;
  const current = new Date(startDate);

  while (current <= endDate) {
    if (DateUtils.isBusinessDay(current, businessHours)) {
      workingDays++;
    }
    current.setDate(current.getDate() + 1);
  }

  return workingDays;
}

export function getUpcomingDeadlines(deadlines: Array<{ date: Date; title: string }>, daysAhead: number = 7): Array<{ date: Date; title: string; daysUntil: number }> {
  const now = new Date();
  const futureDate = addDays(now, daysAhead);

  return deadlines
    .filter(deadline => deadline.date > now && deadline.date <= futureDate)
    .map(deadline => ({
      ...deadline,
      daysUntil: differenceInDays(deadline.date, now)
    }))
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

export function groupDatesByPeriod(dates: Date[], period: 'day' | 'week' | 'month' | 'year' = 'month'): Record<string, Date[]> {
  const groups: Record<string, Date[]> = {};

  dates.forEach(date => {
    let key: string;

    switch (period) {
      case 'day':
        key = DateUtils.formatDate(date, 'date');
        break;
      case 'week':
        const weekStart = startOfWeek(date);
        key = DateUtils.formatDate(weekStart, 'date');
        break;
      case 'month':
        key = DateUtils.formatDate(date, 'month');
        break;
      case 'year':
        key = DateUtils.formatDate(date, 'year');
        break;
    }

    if (!groups[key]) {
      groups[key] = [];
    }

    groups[key].push(date);
  });

  return groups;
}