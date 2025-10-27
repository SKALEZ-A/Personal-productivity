import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Users,
  MoreVertical,
  Edit,
  Trash2,
  Filter
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface CalendarEvent {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  location?: string;
  attendees?: string[];
  color: string;
  category: string;
}

export const CalendarPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  useEffect(() => {
    setEvents(appData.calendarEvents.map((event: any) => ({
      ...event,
      startTime: new Date(event.startTime),
      endTime: new Date(event.endTime)
    })));
  }, [appData.calendarEvents]);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  };

  const getEventsForDate = (date: Date) => {
    return events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate.toDateString() === date.toDateString();
    });
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const formatEventTime = (event: CalendarEvent) => {
    if (event.allDay) return 'All day';

    const startTime = event.startTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    const endTime = event.endTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    return `${startTime} - ${endTime}`;
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      work: 'bg-blue-500',
      personal: 'bg-green-500',
      meeting: 'bg-purple-500',
      deadline: 'bg-red-500',
      reminder: 'bg-yellow-500'
    };
    return colors[category] || 'bg-gray-500';
  };

  const daysInMonth = getDaysInMonth(currentDate);
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="page calendar-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="page-subtitle">
            Schedule events, manage appointments, and stay organized with your personal calendar.
          </p>
        </div>
        <div className="page-actions">
          <div className="view-toggle">
            <button
              className={`view-btn ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              Month
            </button>
            <button
              className={`view-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              Week
            </button>
            <button
              className={`view-btn ${viewMode === 'day' ? 'active' : ''}`}
              onClick={() => setViewMode('day')}
            >
              Day
            </button>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowEventForm(true)}
          >
            <Plus size={16} />
            New Event
          </button>
        </div>
      </div>

      <div className="calendar-container">
        {/* Calendar Header */}
        <div className="calendar-header">
          <div className="calendar-nav">
            <button
              className="nav-btn"
              onClick={() => navigateMonth('prev')}
            >
              <ChevronLeft size={20} />
            </button>

            <h2 className="calendar-title">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>

            <button
              className="nav-btn"
              onClick={() => navigateMonth('next')}
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="calendar-actions">
            <button className="btn btn-outline btn-sm">
              <Filter size={14} />
              Filter
            </button>
            <button className="btn btn-outline btn-sm">
              Today
            </button>
          </div>
        </div>

        {/* Month View */}
        {viewMode === 'month' && (
          <div className="calendar-grid">
            {/* Day headers */}
            <div className="calendar-week-header">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="calendar-header-cell">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar days */}
            <div className="calendar-days">
              {daysInMonth.map((date, index) => {
                const dayEvents = date ? getEventsForDate(date) : [];
                const isToday = date && date.toDateString() === new Date().toDateString();
                const isSelected = date && selectedDate && date.toDateString() === selectedDate.toDateString();

                return (
                  <div
                    key={index}
                    className={`calendar-day ${!date ? 'empty' : ''} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => date && setSelectedDate(date)}
                  >
                    {date && (
                      <>
                        <div className="day-number">{date.getDate()}</div>
                        <div className="day-events">
                          {dayEvents.slice(0, 3).map(event => (
                            <div
                              key={event.id}
                              className={`day-event ${getCategoryColor(event.category)}`}
                              title={event.title}
                            >
                              <span className="event-title">{event.title}</span>
                            </div>
                          ))}
                          {dayEvents.length > 3 && (
                            <div className="more-events">
                              +{dayEvents.length - 3} more
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Date Events */}
        {selectedDate && (
          <div className="selected-date-events">
            <div className="events-header">
              <h3>Events for {selectedDate.toLocaleDateString()}</h3>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowEventForm(true)}
              >
                <Plus size={14} />
                Add Event
              </button>
            </div>

            <div className="events-list">
              {getEventsForDate(selectedDate).length > 0 ? (
                getEventsForDate(selectedDate).map(event => (
                  <div key={event.id} className="event-item">
                    <div className="event-main">
                      <div className={`event-indicator ${getCategoryColor(event.category)}`}></div>
                      <div className="event-content">
                        <div className="event-title">{event.title}</div>
                        <div className="event-time">
                          <Clock size={14} />
                          <span>{formatEventTime(event)}</span>
                        </div>
                        {event.location && (
                          <div className="event-location">
                            <MapPin size={14} />
                            <span>{event.location}</span>
                          </div>
                        )}
                        {event.attendees && event.attendees.length > 0 && (
                          <div className="event-attendees">
                            <Users size={14} />
                            <span>{event.attendees.length} attendee{event.attendees.length > 1 ? 's' : ''}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="event-actions">
                      <button className="event-action-btn">
                        <Edit size={14} />
                      </button>
                      <button className="event-action-btn">
                        <MoreVertical size={14} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="no-events">
                  <CalendarIcon size={48} className="no-events-icon" />
                  <p>No events scheduled for this date</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Upcoming Events Sidebar */}
        <div className="upcoming-events">
          <div className="upcoming-header">
            <h3>Upcoming Events</h3>
          </div>

          <div className="upcoming-list">
            {events
              .filter(event => event.startTime > new Date())
              .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
              .slice(0, 5)
              .map(event => (
                <div key={event.id} className="upcoming-event">
                  <div className={`event-dot ${getCategoryColor(event.category)}`}></div>
                  <div className="upcoming-content">
                    <div className="upcoming-title">{event.title}</div>
                    <div className="upcoming-time">
                      {event.startTime.toLocaleDateString()} at {event.startTime.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                </div>
              ))
            }

            {events.filter(event => event.startTime > new Date()).length === 0 && (
              <div className="no-upcoming">
                <CalendarIcon size={32} />
                <p>No upcoming events</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Event Creation Modal */}
      {showEventForm && (
        <div className="modal-overlay" onClick={() => setShowEventForm(false)}>
          <div className="modal-content event-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create Event</h2>
              <button className="modal-close" onClick={() => setShowEventForm(false)}>
                ×
              </button>
            </div>

            <div className="modal-body">
              <form className="event-form">
                <div className="form-group">
                  <label>Title *</label>
                  <input type="text" placeholder="Event title" required />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Start Date & Time</label>
                    <input type="datetime-local" required />
                  </div>
                  <div className="form-group">
                    <label>End Date & Time</label>
                    <input type="datetime-local" required />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Category</label>
                    <select>
                      <option value="work">Work</option>
                      <option value="personal">Personal</option>
                      <option value="meeting">Meeting</option>
                      <option value="deadline">Deadline</option>
                      <option value="reminder">Reminder</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="checkbox-label">
                      <input type="checkbox" />
                      All day event
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <label>Location</label>
                  <input type="text" placeholder="Event location" />
                </div>

                <div className="form-group">
                  <label>Description</label>
                  <textarea placeholder="Event description" rows={3}></textarea>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowEventForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Create Event
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
