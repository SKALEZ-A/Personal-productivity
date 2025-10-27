import { DatabaseService } from './DatabaseService';
import { CalendarEvent, RecurringConfig, Reminder } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addWeeks, addMonths, addYears, isBefore, isAfter, startOfDay, endOfDay } from 'date-fns';

export class CalendarService {
  constructor(private db: DatabaseService) {}

  async createEvent(eventData: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const event: CalendarEvent = {
      id: uuidv4(),
      title: eventData.title || 'Untitled Event',
      description: eventData.description || '',
      startTime: eventData.startTime || new Date(),
      endTime: eventData.endTime || addHours(eventData.startTime || new Date(), 1),
      allDay: eventData.allDay || false,
      recurring: eventData.recurring,
      location: eventData.location,
      attendees: eventData.attendees || [],
      reminders: eventData.reminders || [],
      color: eventData.color || '#3174ad',
      category: eventData.category || 'general',
      linkedTaskId: eventData.linkedTaskId,
      linkedProjectId: eventData.linkedProjectId,
      metadata: eventData.metadata || {}
    };

    const data = {
      id: event.id,
      title: event.title,
      description: event.description,
      start_time: event.startTime.toISOString(),
      end_time: event.endTime.toISOString(),
      all_day: event.allDay ? 1 : 0,
      recurring: event.recurring ? JSON.stringify(event.recurring) : null,
      location: event.location,
      attendees: JSON.stringify(event.attendees),
      reminders: JSON.stringify(event.reminders),
      color: event.color,
      category: event.category,
      linked_task_id: event.linkedTaskId,
      linked_project_id: event.linkedProjectId,
      metadata: JSON.stringify(event.metadata)
    };

    await this.db.insert('calendar_events', data);
    await this.db.updateSearchIndex(event.id, 'event', `${event.title} ${event.description}`, [event.category]);

    // Schedule reminders
    if (event.reminders.length > 0) {
      await this.scheduleReminders(event);
    }

    return event;
  }

  async updateEvent(eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const existingEvent = await this.getEventById(eventId);
    if (!existingEvent) {
      throw new Error('Event not found');
    }

    const updatedEvent: CalendarEvent = {
      ...existingEvent,
      ...updates
    };

    const data = {
      title: updatedEvent.title,
      description: updatedEvent.description,
      start_time: updatedEvent.startTime.toISOString(),
      end_time: updatedEvent.endTime.toISOString(),
      all_day: updatedEvent.allDay ? 1 : 0,
      recurring: updatedEvent.recurring ? JSON.stringify(updatedEvent.recurring) : null,
      location: updatedEvent.location,
      attendees: JSON.stringify(updatedEvent.attendees),
      reminders: JSON.stringify(updatedEvent.reminders),
      color: updatedEvent.color,
      category: updatedEvent.category,
      linked_task_id: updatedEvent.linkedTaskId,
      linked_project_id: updatedEvent.linkedProjectId,
      metadata: JSON.stringify(updatedEvent.metadata)
    };

    await this.db.update('calendar_events', data, { id: eventId });
    await this.db.updateSearchIndex(eventId, 'event', `${updatedEvent.title} ${updatedEvent.description}`, [updatedEvent.category]);

    return updatedEvent;
  }

  async deleteEvent(eventId: string): Promise<void> {
    // Delete from search index
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [eventId, 'event']);

    // Delete event
    await this.db.delete('calendar_events', { id: eventId });
  }

  async getEventById(eventId: string): Promise<CalendarEvent | null> {
    const row = await this.db.get('SELECT * FROM calendar_events WHERE id = ?', [eventId]);
    if (!row) return null;

    return this.mapRowToEvent(row);
  }

  async getEvents(dateRange: { start: Date; end: Date }, category?: string): Promise<CalendarEvent[]> {
    let sql = 'SELECT * FROM calendar_events WHERE start_time <= ? AND end_time >= ?';
    const params: any[] = [dateRange.end.toISOString(), dateRange.start.toISOString()];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    sql += ' ORDER BY start_time ASC';

    const rows = await this.db.all(sql, params);
    const events = rows.map(row => this.mapRowToEvent(row));

    // Expand recurring events
    const expandedEvents: CalendarEvent[] = [];
    for (const event of events) {
      if (event.recurring) {
        expandedEvents.push(...this.expandRecurringEvent(event, dateRange));
      } else {
        expandedEvents.push(event);
      }
    }

    return expandedEvents;
  }

  async getEventsByCategory(category: string): Promise<CalendarEvent[]> {
    const rows = await this.db.all('SELECT * FROM calendar_events WHERE category = ? ORDER BY start_time ASC', [category]);
    return rows.map(row => this.mapRowToEvent(row));
  }

  async getUpcomingEvents(limit: number = 10): Promise<CalendarEvent[]> {
    const now = new Date();
    const rows = await this.db.all(
      'SELECT * FROM calendar_events WHERE start_time >= ? ORDER BY start_time ASC LIMIT ?',
      [now.toISOString(), limit]
    );

    return rows.map(row => this.mapRowToEvent(row));
  }

  async getTodayEvents(): Promise<CalendarEvent[]> {
    const today = new Date();
    const startOfToday = startOfDay(today);
    const endOfToday = endOfDay(today);

    return await this.getEvents({ start: startOfToday, end: endOfToday });
  }

  async getWeekEvents(): Promise<CalendarEvent[]> {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    return await this.getEvents({ start: startOfWeek, end: endOfWeek });
  }

  async getMonthEvents(year: number, month: number): Promise<CalendarEvent[]> {
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);

    return await this.getEvents({ start: startOfMonth, end: endOfMonth });
  }

  async createRecurringEvent(baseEvent: Partial<CalendarEvent>, recurringConfig: RecurringConfig): Promise<CalendarEvent> {
    const event = await this.createEvent({
      ...baseEvent,
      recurring: recurringConfig
    });

    return event;
  }

  async updateRecurringEvent(eventId: string, updates: Partial<CalendarEvent>, applyToAll: boolean = false): Promise<void> {
    if (applyToAll) {
      await this.updateEvent(eventId, updates);
    } else {
      // Create a new single instance
      const baseEvent = await this.getEventById(eventId);
      if (!baseEvent) throw new Error('Event not found');

      const singleEvent: Partial<CalendarEvent> = {
        ...baseEvent,
        ...updates,
        id: undefined,
        recurring: undefined // Remove recurring config
      };

      await this.createEvent(singleEvent);
    }
  }

  async getConflictingEvents(startTime: Date, endTime: Date, excludeEventId?: string): Promise<CalendarEvent[]> {
    let sql = 'SELECT * FROM calendar_events WHERE ((start_time <= ? AND end_time > ?) OR (start_time < ? AND end_time >= ?))';
    const params: any[] = [startTime.toISOString(), startTime.toISOString(), endTime.toISOString(), endTime.toISOString()];

    if (excludeEventId) {
      sql += ' AND id != ?';
      params.push(excludeEventId);
    }

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToEvent(row));
  }

  async findFreeTimeSlots(date: Date, durationMinutes: number, workingHours: { start: number; end: number } = { start: 9, end: 17 }): Promise<Date[]> {
    const dayStart = new Date(date);
    dayStart.setHours(workingHours.start, 0, 0, 0);

    const dayEnd = new Date(date);
    dayEnd.setHours(workingHours.end, 0, 0, 0);

    // Get all events for the day
    const dayEvents = await this.getEvents({ start: dayStart, end: dayEnd });

    // Sort events by start time
    dayEvents.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

    const freeSlots: Date[] = [];
    let currentTime = new Date(dayStart);

    for (const event of dayEvents) {
      // Check if there's enough time before this event
      const timeBeforeEvent = (event.startTime.getTime() - currentTime.getTime()) / (1000 * 60);
      if (timeBeforeEvent >= durationMinutes) {
        freeSlots.push(new Date(currentTime));
      }

      // Move current time to end of this event
      currentTime = new Date(event.endTime);
    }

    // Check time after last event
    const timeAfterLastEvent = (dayEnd.getTime() - currentTime.getTime()) / (1000 * 60);
    if (timeAfterLastEvent >= durationMinutes) {
      freeSlots.push(new Date(currentTime));
    }

    return freeSlots;
  }

  async getCalendarStats(): Promise<{
    totalEvents: number;
    eventsByCategory: Record<string, number>;
    averageEventDuration: number;
    busiestDay: string;
    mostActiveCategory: string;
    upcomingEventsCount: number;
    recurringEventsCount: number;
  }> {
    const allEvents = await this.getEvents({ start: new Date(2020, 0, 1), end: new Date(2030, 11, 31) });

    const totalEvents = allEvents.length;

    // Events by category
    const eventsByCategory = allEvents.reduce((acc, event) => {
      acc[event.category] = (acc[event.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Average duration
    const totalDuration = allEvents.reduce((sum, event) => {
      return sum + (event.endTime.getTime() - event.startTime.getTime()) / (1000 * 60);
    }, 0);
    const averageEventDuration = totalEvents > 0 ? totalDuration / totalEvents : 0;

    // Busiest day
    const eventsByDay = allEvents.reduce((acc, event) => {
      const day = event.startTime.toISOString().split('T')[0];
      acc[day] = (acc[day] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const busiestDay = Object.entries(eventsByDay)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    // Most active category
    const mostActiveCategory = Object.entries(eventsByCategory)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    // Upcoming events
    const now = new Date();
    const upcomingEvents = allEvents.filter(event => event.startTime > now);
    const upcomingEventsCount = upcomingEvents.length;

    // Recurring events
    const recurringEventsCount = allEvents.filter(event => event.recurring).length;

    return {
      totalEvents,
      eventsByCategory,
      averageEventDuration,
      busiestDay,
      mostActiveCategory,
      upcomingEventsCount,
      recurringEventsCount
    };
  }

  async exportEvents(format: 'ical' | 'json' | 'csv', dateRange?: { start: Date; end: Date }): Promise<string> {
    const events = dateRange ? await this.getEvents(dateRange) : await this.getEvents({ start: new Date(2020, 0, 1), end: new Date(2030, 11, 31) });

    switch (format) {
      case 'json':
        return JSON.stringify(events, null, 2);

      case 'csv':
        const csvHeaders = ['ID', 'Title', 'Description', 'Start Time', 'End Time', 'All Day', 'Location', 'Category'];
        const csvRows = [
          csvHeaders.join(','),
          ...events.map(event => [
            event.id,
            `"${event.title}"`,
            `"${event.description}"`,
            event.startTime.toISOString(),
            event.endTime.toISOString(),
            event.allDay.toString(),
            `"${event.location || ''}"`,
            event.category
          ].join(','))
        ];
        return csvRows.join('\n');

      case 'ical':
        let ical = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Personal Productivity Toolkit//EN\n';

        for (const event of events) {
          ical += 'BEGIN:VEVENT\n';
          ical += `UID:${event.id}\n`;
          ical += `SUMMARY:${event.title}\n`;
          if (event.description) ical += `DESCRIPTION:${event.description.replace(/\n/g, '\\n')}\n`;
          ical += `DTSTART:${event.startTime.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}Z\n`;
          ical += `DTEND:${event.endTime.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}Z\n`;
          if (event.location) ical += `LOCATION:${event.location}\n`;
          ical += 'END:VEVENT\n';
        }

        ical += 'END:VCALENDAR\n';
        return ical;

      default:
        return JSON.stringify(events, null, 2);
    }
  }

  async duplicateEvent(eventId: string, newStartTime?: Date): Promise<CalendarEvent> {
    const originalEvent = await this.getEventById(eventId);
    if (!originalEvent) {
      throw new Error('Event not found');
    }

    const duplicatedEvent: Partial<CalendarEvent> = {
      ...originalEvent,
      id: undefined,
      title: `${originalEvent.title} (Copy)`,
      startTime: newStartTime || new Date(originalEvent.startTime.getTime() + 60 * 60 * 1000), // 1 hour later
      endTime: new Date((newStartTime || new Date(originalEvent.startTime.getTime() + 60 * 60 * 1000)).getTime() +
                (originalEvent.endTime.getTime() - originalEvent.startTime.getTime())),
      recurring: undefined // Don't copy recurring
    };

    return await this.createEvent(duplicatedEvent);
  }

  private expandRecurringEvent(event: CalendarEvent, dateRange: { start: Date; end: Date }): CalendarEvent[] {
    if (!event.recurring) return [event];

    const instances: CalendarEvent[] = [];
    const { frequency, interval = 1, endDate, count } = event.recurring;

    let currentDate = new Date(event.startTime);
    let instanceCount = 0;

    while (true) {
      // Check if we've exceeded the date range
      if (isAfter(currentDate, dateRange.end)) break;

      // Check end conditions
      if (endDate && isAfter(currentDate, endDate)) break;
      if (count && instanceCount >= count) break;

      // Only include instances within our date range
      if (isBefore(currentDate, dateRange.start) || isAfter(currentDate, dateRange.end)) {
        currentDate = this.getNextOccurrence(currentDate, frequency, interval);
        continue;
      }

      // Create instance
      const duration = event.endTime.getTime() - event.startTime.getTime();
      const instance: CalendarEvent = {
        ...event,
        id: `${event.id}_${instanceCount}`,
        startTime: new Date(currentDate),
        endTime: new Date(currentDate.getTime() + duration),
        metadata: { ...event.metadata, recurringInstance: true, parentEventId: event.id }
      };

      instances.push(instance);
      instanceCount++;

      // Move to next occurrence
      currentDate = this.getNextOccurrence(currentDate, frequency, interval);
    }

    return instances;
  }

  private getNextOccurrence(date: Date, frequency: string, interval: number): Date {
    switch (frequency) {
      case 'daily':
        return addDays(date, interval);
      case 'weekly':
        return addWeeks(date, interval);
      case 'monthly':
        return addMonths(date, interval);
      case 'yearly':
        return addYears(date, interval);
      default:
        return addDays(date, 1);
    }
  }

  private async scheduleReminders(event: CalendarEvent): Promise<void> {
    // In a real implementation, this would schedule notifications
    // For now, we'll just log the reminders
    for (const reminder of event.reminders) {
      const reminderTime = new Date(event.startTime.getTime() - reminder.minutesBefore * 60 * 1000);
      console.log(`Reminder scheduled for ${reminderTime.toISOString()}: ${reminder.message || event.title}`);
    }
  }

  private mapRowToEvent(row: any): CalendarEvent {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      startTime: new Date(row.start_time),
      endTime: new Date(row.end_time),
      allDay: row.all_day === 1,
      recurring: row.recurring ? JSON.parse(row.recurring) : undefined,
      location: row.location,
      attendees: JSON.parse(row.attendees || '[]'),
      reminders: JSON.parse(row.reminders || '[]'),
      color: row.color,
      category: row.category,
      linkedTaskId: row.linked_task_id,
      linkedProjectId: row.linked_project_id,
      metadata: JSON.parse(row.metadata || '{}')
    };
  }
}

// Helper function
function addHours(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setHours(result.getHours() + hours);
  return result;
}
