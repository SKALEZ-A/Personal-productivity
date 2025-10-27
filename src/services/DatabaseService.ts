import * as sqlite3 from 'sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { app } from 'electron';
import { Task, Habit, Note, Goal, Project, TimeSession, FocusSession, CalendarEvent, BackupData } from '../types';

export class DatabaseService {
  private db: sqlite3.Database | null = null;
  private dbPath: string;

  constructor() {
    this.dbPath = path.join(app.getPath('userData'), 'productivity-toolkit.db');
    this.ensureDatabaseDirectory();
  }

  private ensureDatabaseDirectory() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          reject(err);
          return;
        }

        this.createTables().then(resolve).catch(reject);
      });
    });
  }

  private async createTables(): Promise<void> {
    const tables = [
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL,
        priority TEXT NOT NULL,
        due_date DATETIME,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        completed_at DATETIME,
        estimated_duration INTEGER,
        actual_duration INTEGER,
        tags TEXT, -- JSON array
        subtasks TEXT, -- JSON array
        dependencies TEXT, -- JSON array
        project_id TEXT,
        assignee TEXT,
        recurring TEXT, -- JSON
        metadata TEXT -- JSON
      )`,

      `CREATE TABLE IF NOT EXISTS habits (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        frequency TEXT NOT NULL,
        target_count INTEGER NOT NULL,
        current_streak INTEGER DEFAULT 0,
        longest_streak INTEGER DEFAULT 0,
        total_completions INTEGER DEFAULT 0,
        created_at DATETIME NOT NULL,
        last_completed_at DATETIME,
        next_due_at DATETIME NOT NULL,
        category TEXT,
        difficulty TEXT,
        reminder_time TEXT,
        color TEXT,
        icon TEXT,
        active BOOLEAN DEFAULT 1
      )`,

      `CREATE TABLE IF NOT EXISTS habit_completions (
        id TEXT PRIMARY KEY,
        habit_id TEXT NOT NULL,
        completed_at DATETIME NOT NULL,
        notes TEXT,
        quality INTEGER,
        FOREIGN KEY (habit_id) REFERENCES habits (id)
      )`,

      `CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        type TEXT NOT NULL,
        tags TEXT, -- JSON array
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        project_id TEXT,
        linked_tasks TEXT, -- JSON array
        linked_notes TEXT, -- JSON array
        attachments TEXT, -- JSON array
        metadata TEXT -- JSON
      )`,

      `CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL,
        category TEXT,
        target_value REAL NOT NULL,
        current_value REAL DEFAULT 0,
        unit TEXT,
        start_date DATETIME NOT NULL,
        target_date DATETIME NOT NULL,
        status TEXT NOT NULL,
        milestones TEXT, -- JSON array
        progress TEXT, -- JSON array
        priority TEXT,
        linked_tasks TEXT, -- JSON array
        metadata TEXT -- JSON
      )`,

      `CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL,
        priority TEXT,
        start_date DATETIME NOT NULL,
        target_date DATETIME,
        completed_at DATETIME,
        progress REAL DEFAULT 0,
        budget REAL,
        team TEXT, -- JSON array
        tasks TEXT, -- JSON array
        milestones TEXT, -- JSON array
        dependencies TEXT, -- JSON array
        tags TEXT, -- JSON array
        color TEXT,
        template TEXT,
        metadata TEXT -- JSON
      )`,

      `CREATE TABLE IF NOT EXISTS time_sessions (
        id TEXT PRIMARY KEY,
        task_id TEXT,
        start_time DATETIME NOT NULL,
        end_time DATETIME,
        duration INTEGER NOT NULL,
        description TEXT,
        tags TEXT, -- JSON array
        project_id TEXT,
        interrupted BOOLEAN DEFAULT 0,
        interruption_reason TEXT,
        FOREIGN KEY (task_id) REFERENCES tasks (id),
        FOREIGN KEY (project_id) REFERENCES projects (id)
      )`,

      `CREATE TABLE IF NOT EXISTS focus_sessions (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL,
        start_time DATETIME NOT NULL,
        end_time DATETIME,
        planned_duration INTEGER NOT NULL,
        actual_duration INTEGER,
        completed BOOLEAN DEFAULT 0,
        distractions TEXT, -- JSON array
        productivity INTEGER,
        notes TEXT
      )`,

      `CREATE TABLE IF NOT EXISTS calendar_events (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        start_time DATETIME NOT NULL,
        end_time DATETIME NOT NULL,
        all_day BOOLEAN DEFAULT 0,
        recurring TEXT, -- JSON
        location TEXT,
        attendees TEXT, -- JSON array
        reminders TEXT, -- JSON array
        color TEXT,
        category TEXT,
        linked_task_id TEXT,
        linked_project_id TEXT,
        metadata TEXT -- JSON
      )`,

      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at DATETIME NOT NULL
      )`,

      `CREATE TABLE IF NOT EXISTS plugins (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        version TEXT NOT NULL,
        description TEXT,
        author TEXT,
        permissions TEXT, -- JSON array
        hooks TEXT, -- JSON array
        settings TEXT, -- JSON
        active BOOLEAN DEFAULT 0,
        installed_at DATETIME NOT NULL
      )`,

      `CREATE TABLE IF NOT EXISTS workflows (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        trigger TEXT, -- JSON
        conditions TEXT, -- JSON array
        actions TEXT, -- JSON array
        active BOOLEAN DEFAULT 0,
        priority INTEGER DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
      )`,

      `CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL,
        data TEXT NOT NULL, -- JSON
        variables TEXT, -- JSON array
        category TEXT,
        usage_count INTEGER DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
      )`,

      `CREATE TABLE IF NOT EXISTS search_index (
        id TEXT PRIMARY KEY,
        entity_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        content TEXT NOT NULL,
        tags TEXT,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
      )`
    ];

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)',
      'CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority)',
      'CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date)',
      'CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id)',
      'CREATE INDEX IF NOT EXISTS idx_habits_active ON habits(active)',
      'CREATE INDEX IF NOT EXISTS idx_habits_next_due ON habits(next_due_at)',
      'CREATE INDEX IF NOT EXISTS idx_notes_type ON notes(type)',
      'CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id)',
      'CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status)',
      'CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status)',
      'CREATE INDEX IF NOT EXISTS idx_time_sessions_task ON time_sessions(task_id)',
      'CREATE INDEX IF NOT EXISTS idx_time_sessions_start ON time_sessions(start_time)',
      'CREATE INDEX IF NOT EXISTS idx_focus_sessions_start ON focus_sessions(start_time)',
      'CREATE INDEX IF NOT EXISTS idx_calendar_events_start ON calendar_events(start_time)',
      'CREATE INDEX IF NOT EXISTS idx_search_entity ON search_index(entity_id, entity_type)'
    ];

    for (const table of tables) {
      await this.run(table);
    }

    for (const index of indexes) {
      await this.run(index);
    }
  }

  async run(sql: string, params: any[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async get<T = any>(sql: string, params: any[] = []): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row as T);
        }
      });
    });
  }

  async all<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as T[]);
        }
      });
    });
  }

  async insert(table: string, data: Record<string, any>): Promise<string> {
    const columns = Object.keys(data);
    const placeholders = columns.map(() => '?').join(', ');
    const values = columns.map(col => data[col]);

    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;

    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.run(sql, values, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID.toString());
        }
      });
    });
  }

  async update(table: string, data: Record<string, any>, where: Record<string, any>): Promise<void> {
    const setColumns = Object.keys(data);
    const whereColumns = Object.keys(where);

    const setClause = setColumns.map(col => `${col} = ?`).join(', ');
    const whereClause = whereColumns.map(col => `${col} = ?`).join(' AND ');

    const values = [...setColumns.map(col => data[col]), ...whereColumns.map(col => where[col])];

    const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;

    await this.run(sql, values);
  }

  async delete(table: string, where: Record<string, any>): Promise<void> {
    const whereColumns = Object.keys(where);
    const whereClause = whereColumns.map(col => `${col} = ?`).join(' AND ');
    const values = whereColumns.map(col => where[col]);

    const sql = `DELETE FROM ${table} WHERE ${whereClause}`;
    await this.run(sql, values);
  }

  async backup(): Promise<BackupData> {
    const tables = [
      'tasks', 'habits', 'habit_completions', 'notes', 'goals',
      'projects', 'time_sessions', 'focus_sessions', 'calendar_events',
      'settings', 'plugins', 'workflows', 'templates'
    ];

    const data: any = {};

    for (const table of tables) {
      data[table] = await this.all(`SELECT * FROM ${table}`);
    }

    return {
      version: app.getVersion(),
      timestamp: new Date(),
      data,
      checksum: this.generateChecksum(data)
    };
  }

  async restore(backupData: BackupData): Promise<void> {
    // Validate checksum
    const expectedChecksum = this.generateChecksum(backupData.data);
    if (expectedChecksum !== backupData.checksum) {
      throw new Error('Backup data integrity check failed');
    }

    // Clear existing data
    await this.run('BEGIN TRANSACTION');

    try {
      const tables = Object.keys(backupData.data);
      for (const table of tables) {
        await this.run(`DELETE FROM ${table}`);
      }

      // Insert backup data
      for (const [table, rows] of Object.entries(backupData.data)) {
        for (const row of rows as any[]) {
          await this.insert(table, row);
        }
      }

      await this.run('COMMIT');
    } catch (error) {
      await this.run('ROLLBACK');
      throw error;
    }
  }

  private generateChecksum(data: any): string {
    const crypto = require('crypto');
    const content = JSON.stringify(data, Object.keys(data).sort());
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  async getStats(): Promise<any> {
    const stats = await this.get(`
      SELECT
        (SELECT COUNT(*) FROM tasks) as total_tasks,
        (SELECT COUNT(*) FROM tasks WHERE status = 'completed') as completed_tasks,
        (SELECT COUNT(*) FROM habits WHERE active = 1) as active_habits,
        (SELECT COUNT(*) FROM notes) as total_notes,
        (SELECT COUNT(*) FROM goals WHERE status = 'active') as active_goals,
        (SELECT COUNT(*) FROM projects WHERE status = 'active') as active_projects,
        (SELECT SUM(duration) FROM time_sessions WHERE end_time IS NOT NULL) as total_time_tracked,
        (SELECT COUNT(*) FROM focus_sessions WHERE completed = 1) as completed_focus_sessions
    `);

    return stats;
  }

  async search(query: string, entityTypes: string[] = []): Promise<any[]> {
    let sql = `
      SELECT entity_id, entity_type, content, tags
      FROM search_index
      WHERE content LIKE ?
    `;

    const params = [`%${query}%`];

    if (entityTypes.length > 0) {
      sql += ` AND entity_type IN (${entityTypes.map(() => '?').join(', ')})`;
      params.push(...entityTypes);
    }

    sql += ' ORDER BY updated_at DESC LIMIT 50';

    return await this.all(sql, params);
  }

  async updateSearchIndex(entityId: string, entityType: string, content: string, tags: string[] = []): Promise<void> {
    const data = {
      entity_id: entityId,
      entity_type: entityType,
      content: content.toLowerCase(),
      tags: JSON.stringify(tags),
      updated_at: new Date().toISOString()
    };

    // Check if entry exists
    const existing = await this.get('SELECT id FROM search_index WHERE entity_id = ? AND entity_type = ?', [entityId, entityType]);

    if (existing) {
      await this.update('search_index', data, { entity_id: entityId, entity_type: entityType });
    } else {
      data['id'] = `${entityType}_${entityId}`;
      data['created_at'] = data['updated_at'];
      await this.insert('search_index', data);
    }
  }

  async close(): Promise<void> {
    return new Promise((resolve) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('Error closing database:', err);
          }
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  async vacuum(): Promise<void> {
    await this.run('VACUUM');
  }

  async optimize(): Promise<void> {
    await this.run('ANALYZE');
  }
}
