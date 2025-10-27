import { DatabaseService } from './DatabaseService';
import { Note, NoteType } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class NoteService {
  constructor(private db: DatabaseService) {}

  async createNote(noteData: Partial<Note>): Promise<Note> {
    const note: Note = {
      id: uuidv4(),
      title: noteData.title || 'Untitled Note',
      content: noteData.content || '',
      type: noteData.type || 'note',
      tags: noteData.tags || [],
      createdAt: new Date(),
      updatedAt: new Date(),
      projectId: noteData.projectId,
      linkedTasks: noteData.linkedTasks || [],
      linkedNotes: noteData.linkedNotes || [],
      attachments: noteData.attachments || [],
      metadata: noteData.metadata || {}
    };

    const data = {
      id: note.id,
      title: note.title,
      content: note.content,
      type: note.type,
      tags: JSON.stringify(note.tags),
      created_at: note.createdAt.toISOString(),
      updated_at: note.updatedAt.toISOString(),
      project_id: note.projectId,
      linked_tasks: JSON.stringify(note.linkedTasks),
      linked_notes: JSON.stringify(note.linkedNotes),
      attachments: JSON.stringify(note.attachments),
      metadata: JSON.stringify(note.metadata)
    };

    await this.db.insert('notes', data);
    await this.db.updateSearchIndex(note.id, 'note', `${note.title} ${note.content}`, note.tags);

    return note;
  }

  async updateNote(noteId: string, content: string, updates?: Partial<Note>): Promise<Note> {
    const existingNote = await this.getNoteById(noteId);
    if (!existingNote) {
      throw new Error('Note not found');
    }

    const updatedNote: Note = {
      ...existingNote,
      content,
      updatedAt: new Date(),
      ...updates
    };

    const data = {
      content: updatedNote.content,
      title: updatedNote.title,
      type: updatedNote.type,
      tags: JSON.stringify(updatedNote.tags),
      updated_at: updatedNote.updatedAt.toISOString(),
      project_id: updatedNote.projectId,
      linked_tasks: JSON.stringify(updatedNote.linkedTasks),
      linked_notes: JSON.stringify(updatedNote.linkedNotes),
      attachments: JSON.stringify(updatedNote.attachments),
      metadata: JSON.stringify(updatedNote.metadata)
    };

    await this.db.update('notes', data, { id: noteId });
    await this.db.updateSearchIndex(noteId, 'note', `${updatedNote.title} ${updatedNote.content}`, updatedNote.tags);

    return updatedNote;
  }

  async deleteNote(noteId: string): Promise<void> {
    // Remove this note from linked_notes of other notes
    const linkedNotes = await this.db.all('SELECT id FROM notes WHERE linked_notes LIKE ?', [`%${noteId}%`]);
    for (const linkedNote of linkedNotes) {
      const note = await this.getNoteById(linkedNote.id);
      if (note) {
        note.linkedNotes = note.linkedNotes.filter(id => id !== noteId);
        await this.updateNote(linkedNote.id, note.content, { linkedNotes: note.linkedNotes });
      }
    }

    // Delete from search index
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [noteId, 'note']);

    // Delete note
    await this.db.delete('notes', { id: noteId });
  }

  async getNoteById(noteId: string): Promise<Note | null> {
    const row = await this.db.get('SELECT * FROM notes WHERE id = ?', [noteId]);
    if (!row) return null;

    return this.mapRowToNote(row);
  }

  async getAllNotes(type?: NoteType, projectId?: string): Promise<Note[]> {
    let sql = 'SELECT * FROM notes WHERE 1=1';
    const params: any[] = [];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }

    if (projectId) {
      sql += ' AND project_id = ?';
      params.push(projectId);
    }

    sql += ' ORDER BY updated_at DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToNote(row));
  }

  async getNotesByTag(tag: string): Promise<Note[]> {
    const rows = await this.db.all('SELECT * FROM notes WHERE tags LIKE ?', [`%${tag}%`]);
    return rows.map(row => this.mapRowToNote(row));
  }

  async getRecentNotes(limit: number = 10): Promise<Note[]> {
    const rows = await this.db.all('SELECT * FROM notes ORDER BY updated_at DESC LIMIT ?', [limit]);
    return rows.map(row => this.mapRowToNote(row));
  }

  async searchNotes(query: string, type?: NoteType): Promise<Note[]> {
    let sql = `
      SELECT n.* FROM notes n
      INNER JOIN search_index si ON n.id = si.entity_id AND si.entity_type = 'note'
      WHERE si.content LIKE ?
    `;
    const params: any[] = [`%${query}%`];

    if (type) {
      sql += ' AND n.type = ?';
      params.push(type);
    }

    sql += ' ORDER BY n.updated_at DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => this.mapRowToNote(row));
  }

  async linkNotes(noteId: string, linkedNoteId: string): Promise<void> {
    const note = await this.getNoteById(noteId);
    const linkedNote = await this.getNoteById(linkedNoteId);

    if (!note || !linkedNote) {
      throw new Error('Note not found');
    }

    if (!note.linkedNotes.includes(linkedNoteId)) {
      note.linkedNotes.push(linkedNoteId);
      await this.updateNote(noteId, note.content, { linkedNotes: note.linkedNotes });
    }

    // Add bidirectional link
    if (!linkedNote.linkedNotes.includes(noteId)) {
      linkedNote.linkedNotes.push(noteId);
      await this.updateNote(linkedNoteId, linkedNote.content, { linkedNotes: linkedNote.linkedNotes });
    }
  }

  async unlinkNotes(noteId: string, linkedNoteId: string): Promise<void> {
    const note = await this.getNoteById(noteId);
    const linkedNote = await this.getNoteById(linkedNoteId);

    if (!note || !linkedNote) {
      throw new Error('Note not found');
    }

    note.linkedNotes = note.linkedNotes.filter(id => id !== linkedNoteId);
    await this.updateNote(noteId, note.content, { linkedNotes: note.linkedNotes });

    linkedNote.linkedNotes = linkedNote.linkedNotes.filter(id => id !== noteId);
    await this.updateNote(linkedNoteId, linkedNote.content, { linkedNotes: linkedNote.linkedNotes });
  }

  async getLinkedNotes(noteId: string): Promise<Note[]> {
    const note = await this.getNoteById(noteId);
    if (!note || note.linkedNotes.length === 0) return [];

    const placeholders = note.linkedNotes.map(() => '?').join(', ');
    const rows = await this.db.all(
      `SELECT * FROM notes WHERE id IN (${placeholders})`,
      note.linkedNotes
    );

    return rows.map(row => this.mapRowToNote(row));
  }

  async addAttachment(noteId: string, attachment: { name: string; path: string; type: string; size: number }): Promise<void> {
    const note = await this.getNoteById(noteId);
    if (!note) {
      throw new Error('Note not found');
    }

    const attachmentWithId = {
      id: uuidv4(),
      ...attachment,
      uploadedAt: new Date().toISOString()
    };

    note.attachments.push(attachmentWithId);
    await this.updateNote(noteId, note.content, { attachments: note.attachments });
  }

  async removeAttachment(noteId: string, attachmentId: string): Promise<void> {
    const note = await this.getNoteById(noteId);
    if (!note) {
      throw new Error('Note not found');
    }

    note.attachments = note.attachments.filter(att => att.id !== attachmentId);
    await this.updateNote(noteId, note.content, { attachments: note.attachments });
  }

  async createTemplate(name: string, type: NoteType, template: {
    title: string;
    content: string;
    tags: string[];
    metadata: Record<string, any>;
  }): Promise<string> {
    const templateId = uuidv4();
    const templateData = {
      id: templateId,
      name,
      description: `Template for ${type} notes`,
      type,
      data: JSON.stringify(template),
      variables: JSON.stringify([]), // No variables for now
      category: 'templates',
      usage_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await this.db.insert('templates', templateData);
    return templateId;
  }

  async getTemplates(type?: NoteType): Promise<any[]> {
    let sql = 'SELECT * FROM templates WHERE category = ?';
    const params: any[] = ['templates'];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }

    sql += ' ORDER BY usage_count DESC';

    const rows = await this.db.all(sql, params);
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      type: row.type,
      data: JSON.parse(row.data),
      variables: JSON.parse(row.variables),
      usageCount: row.usage_count
    }));
  }

  async useTemplate(templateId: string, customData?: Record<string, any>): Promise<Note> {
    const template = await this.db.get('SELECT * FROM templates WHERE id = ? AND category = ?', [templateId, 'templates']);
    if (!template) {
      throw new Error('Template not found');
    }

    const templateData = JSON.parse(template.data);
    const noteData: Partial<Note> = {
      title: customData?.title || templateData.title,
      content: customData?.content || templateData.content,
      type: template.type,
      tags: customData?.tags || templateData.tags,
      metadata: { ...templateData.metadata, ...customData?.metadata, templateId }
    };

    // Increment usage count
    await this.db.update('templates', { usage_count: template.usage_count + 1 }, { id: templateId });

    return await this.createNote(noteData);
  }

  async getNotesStats(): Promise<{
    totalNotes: number;
    notesByType: Record<NoteType, number>;
    topTags: { tag: string; count: number }[];
    averageNoteLength: number;
    mostActiveDay: string;
    weeklyActivity: { week: string; count: number }[];
  }> {
    const notes = await this.getAllNotes();

    const totalNotes = notes.length;

    // Notes by type
    const notesByType = notes.reduce((acc, note) => {
      acc[note.type] = (acc[note.type] || 0) + 1;
      return acc;
    }, {} as Record<NoteType, number>);

    // Top tags
    const tagCounts = notes.reduce((acc, note) => {
      note.tags.forEach(tag => {
        acc[tag] = (acc[tag] || 0) + 1;
      });
      return acc;
    }, {} as Record<string, number>);

    const topTags = Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Average note length
    const totalLength = notes.reduce((sum, note) => sum + note.content.length, 0);
    const averageNoteLength = totalNotes > 0 ? totalLength / totalNotes : 0;

    // Most active day
    const dayCounts = notes.reduce((acc, note) => {
      const day = note.createdAt.toISOString().split('T')[0];
      acc[day] = (acc[day] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const mostActiveDay = Object.entries(dayCounts)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    // Weekly activity
    const weeklyActivity = notes.reduce((acc, note) => {
      const weekStart = new Date(note.createdAt);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const week = weekStart.toISOString().split('T')[0];
      acc[week] = (acc[week] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const weeklyActivityArray = Object.entries(weeklyActivity)
      .map(([week, count]) => ({ week, count }))
      .sort((a, b) => a.week.localeCompare(b.week));

    return {
      totalNotes,
      notesByType,
      topTags,
      averageNoteLength,
      mostActiveDay,
      weeklyActivity: weeklyActivityArray
    };
  }

  async exportNotes(format: 'json' | 'markdown' | 'html', noteIds?: string[]): Promise<string> {
    let notes: Note[];

    if (noteIds && noteIds.length > 0) {
      notes = [];
      for (const id of noteIds) {
        const note = await this.getNoteById(id);
        if (note) notes.push(note);
      }
    } else {
      notes = await this.getAllNotes();
    }

    switch (format) {
      case 'json':
        return JSON.stringify(notes, null, 2);

      case 'markdown':
        return notes.map(note => `# ${note.title}\n\n${note.content}\n\n---\n`).join('\n');

      case 'html':
        return notes.map(note => `
          <article>
            <h1>${note.title}</h1>
            <div class="content">${note.content.replace(/\n/g, '<br>')}</div>
            <footer>
              <small>Created: ${note.createdAt.toISOString()} | Type: ${note.type}</small>
            </footer>
          </article>
        `).join('\n');

      default:
        return JSON.stringify(notes, null, 2);
    }
  }

  async duplicateNote(noteId: string): Promise<Note> {
    const originalNote = await this.getNoteById(noteId);
    if (!originalNote) {
      throw new Error('Note not found');
    }

    const duplicatedNote: Partial<Note> = {
      ...originalNote,
      id: undefined,
      title: `${originalNote.title} (Copy)`,
      createdAt: undefined,
      updatedAt: undefined,
      linkedNotes: [] // Don't copy links
    };

    return await this.createNote(duplicatedNote);
  }

  async convertNoteToTask(noteId: string, taskTitle?: string): Promise<string> {
    const note = await this.getNoteById(noteId);
    if (!note) {
      throw new Error('Note not found');
    }

    // This would integrate with TaskService
    // For now, return a placeholder task ID
    const taskId = uuidv4();

    // Update note metadata to link to task
    await this.updateNote(noteId, note.content, {
      metadata: { ...note.metadata, linkedTaskId: taskId }
    });

    return taskId;
  }

  private mapRowToNote(row: any): Note {
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      type: row.type as NoteType,
      tags: JSON.parse(row.tags || '[]'),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      projectId: row.project_id,
      linkedTasks: JSON.parse(row.linked_tasks || '[]'),
      linkedNotes: JSON.parse(row.linked_notes || '[]'),
      attachments: JSON.parse(row.attachments || '[]'),
      metadata: JSON.parse(row.metadata || '{}')
    };
  }
}
