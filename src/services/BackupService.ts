import { DatabaseService } from './DatabaseService';
import { BackupData } from '../types';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { createHash } from 'crypto';

export class BackupService {
  private backupDir: string;

  constructor(private db: DatabaseService) {
    this.backupDir = path.join(app.getPath('userData'), 'backups');
    this.ensureBackupDirectory();
  }

  private ensureBackupDirectory() {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  async createBackup(name?: string): Promise<{ path: string; size: number; checksum: string }> {
    try {
      // Get all data from database
      const backupData = await this.db.backup();

      // Generate backup filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = name ? `${name}_${timestamp}.json` : `backup_${timestamp}.json`;
      const filepath = path.join(this.backupDir, filename);

      // Write backup file
      const jsonData = JSON.stringify(backupData, null, 2);
      fs.writeFileSync(filepath, jsonData, 'utf8');

      // Get file stats
      const stats = fs.statSync(filepath);

      return {
        path: filepath,
        size: stats.size,
        checksum: backupData.checksum
      };
    } catch (error) {
      throw new Error(`Failed to create backup: ${error.message}`);
    }
  }

  async restoreBackup(backupPath: string): Promise<void> {
    try {
      // Validate backup file exists
      if (!fs.existsSync(backupPath)) {
        throw new Error('Backup file does not exist');
      }

      // Read and parse backup data
      const backupContent = fs.readFileSync(backupPath, 'utf8');
      const backupData: BackupData = JSON.parse(backupContent);

      // Validate backup data structure
      this.validateBackupData(backupData);

      // Restore data to database
      await this.db.restore(backupData);

    } catch (error) {
      throw new Error(`Failed to restore backup: ${error.message}`);
    }
  }

  async listBackups(): Promise<{
    name: string;
    path: string;
    created: Date;
    size: number;
    checksum: string;
    version: string;
  }[]> {
    try {
      const files = fs.readdirSync(this.backupDir)
        .filter(file => file.endsWith('.json'))
        .map(file => {
          const filepath = path.join(this.backupDir, file);
          const stats = fs.statSync(filepath);

          try {
            const content = fs.readFileSync(filepath, 'utf8');
            const data: BackupData = JSON.parse(content);

            return {
              name: file.replace('.json', ''),
              path: filepath,
              created: data.timestamp,
              size: stats.size,
              checksum: data.checksum,
              version: data.version
            };
          } catch (error) {
            // Skip invalid backup files
            return null;
          }
        })
        .filter(Boolean)
        .sort((a, b) => b!.created.getTime() - a!.created.getTime());

      return files as any[];
    } catch (error) {
      throw new Error(`Failed to list backups: ${error.message}`);
    }
  }

  async deleteBackup(backupPath: string): Promise<void> {
    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error('Backup file does not exist');
      }

      fs.unlinkSync(backupPath);
    } catch (error) {
      throw new Error(`Failed to delete backup: ${error.message}`);
    }
  }

  async exportData(format: 'json' | 'csv', tables?: string[]): Promise<string> {
    try {
      const data: any = {};

      // Default tables to export
      const defaultTables = [
        'tasks', 'habits', 'habit_completions', 'notes',
        'goals', 'projects', 'time_sessions', 'focus_sessions',
        'calendar_events'
      ];

      const tablesToExport = tables || defaultTables;

      // Export each table
      for (const table of tablesToExport) {
        try {
          const rows = await this.db.all(`SELECT * FROM ${table}`);
          data[table] = rows;
        } catch (error) {
          console.warn(`Failed to export table ${table}:`, error);
          data[table] = [];
        }
      }

      if (format === 'json') {
        return JSON.stringify(data, null, 2);
      } else {
        // CSV format - combine all tables
        let csv = '';

        for (const [tableName, rows] of Object.entries(data)) {
          if ((rows as any[]).length === 0) continue;

          csv += `\n# ${tableName}\n`;

          // Headers
          const headers = Object.keys((rows as any[])[0]);
          csv += headers.join(',') + '\n';

          // Data rows
          for (const row of rows as any[]) {
            const values = headers.map(header => {
              const value = row[header];
              // Escape commas and quotes in CSV
              if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
                return `"${value.replace(/"/g, '""')}"`;
              }
              return value || '';
            });
            csv += values.join(',') + '\n';
          }
        }

        return csv;
      }
    } catch (error) {
      throw new Error(`Failed to export data: ${error.message}`);
    }
  }

  async importData(data: any, merge: boolean = false): Promise<{
    imported: Record<string, number>;
    skipped: Record<string, number>;
    errors: string[];
  }> {
    const result = {
      imported: {} as Record<string, number>,
      skipped: {} as Record<string, number>,
      errors: [] as string[]
    };

    try {
      // Begin transaction
      await this.db.run('BEGIN TRANSACTION');

      for (const [tableName, rows] of Object.entries(data)) {
        result.imported[tableName] = 0;
        result.skipped[tableName] = 0;

        for (const row of rows as any[]) {
          try {
            // Remove id if merging (let database auto-generate)
            if (merge && row.id) {
              delete row.id;
            }

            await this.db.insert(tableName, row);
            result.imported[tableName]++;
          } catch (error) {
            result.errors.push(`Failed to import row into ${tableName}: ${error.message}`);
            result.skipped[tableName]++;
          }
        }
      }

      await this.db.run('COMMIT');
    } catch (error) {
      await this.db.run('ROLLBACK');
      throw new Error(`Failed to import data: ${error.message}`);
    }

    return result;
  }

  async createScheduledBackup(frequency: 'daily' | 'weekly' | 'monthly'): Promise<void> {
    // This would typically be handled by a job scheduler
    // For now, we'll create a backup immediately
    await this.createBackup(`scheduled_${frequency}_${new Date().toISOString().split('T')[0]}`);
  }

  async cleanupOldBackups(keepCount: number = 10): Promise<number> {
    try {
      const backups = await this.listBackups();

      if (backups.length <= keepCount) {
        return 0;
      }

      // Sort by creation date (newest first) and delete older ones
      const toDelete = backups.slice(keepCount);

      for (const backup of toDelete) {
        await this.deleteBackup(backup.path);
      }

      return toDelete.length;
    } catch (error) {
      throw new Error(`Failed to cleanup old backups: ${error.message}`);
    }
  }

  async validateBackup(backupPath: string): Promise<{
    isValid: boolean;
    errors: string[];
    info: {
      version: string;
      timestamp: Date;
      recordCount: Record<string, number>;
    };
  }> {
    const result = {
      isValid: false,
      errors: [] as string[],
      info: {
        version: '',
        timestamp: new Date(),
        recordCount: {} as Record<string, number>
      }
    };

    try {
      if (!fs.existsSync(backupPath)) {
        result.errors.push('Backup file does not exist');
        return result;
      }

      const content = fs.readFileSync(backupPath, 'utf8');
      const backupData: BackupData = JSON.parse(content);

      // Validate required fields
      if (!backupData.version) {
        result.errors.push('Missing version information');
      } else {
        result.info.version = backupData.version;
      }

      if (!backupData.timestamp) {
        result.errors.push('Missing timestamp');
      } else {
        result.info.timestamp = new Date(backupData.timestamp);
      }

      if (!backupData.data) {
        result.errors.push('Missing data section');
      } else {
        // Count records in each table
        for (const [table, records] of Object.entries(backupData.data)) {
          result.info.recordCount[table] = Array.isArray(records) ? records.length : 0;
        }
      }

      if (!backupData.checksum) {
        result.errors.push('Missing checksum');
      } else {
        // Verify checksum
        const expectedChecksum = this.generateChecksum(backupData.data);
        if (expectedChecksum !== backupData.checksum) {
          result.errors.push('Checksum verification failed - backup may be corrupted');
        }
      }

      result.isValid = result.errors.length === 0;

    } catch (error) {
      result.errors.push(`Failed to parse backup file: ${error.message}`);
    }

    return result;
  }

  private validateBackupData(data: BackupData): void {
    const requiredFields = ['version', 'timestamp', 'data', 'checksum'];

    for (const field of requiredFields) {
      if (!(field in data)) {
        throw new Error(`Invalid backup data: missing required field '${field}'`);
      }
    }

    if (typeof data.data !== 'object' || data.data === null) {
      throw new Error('Invalid backup data: data field must be an object');
    }
  }

  private generateChecksum(data: any): string {
    const content = JSON.stringify(data, Object.keys(data).sort());
    return createHash('sha256').update(content).digest('hex');
  }

  async getBackupStats(): Promise<{
    totalBackups: number;
    totalSize: number;
    oldestBackup: Date | null;
    newestBackup: Date | null;
    averageSize: number;
  }> {
    try {
      const backups = await this.listBackups();

      if (backups.length === 0) {
        return {
          totalBackups: 0,
          totalSize: 0,
          oldestBackup: null,
          newestBackup: null,
          averageSize: 0
        };
      }

      const totalSize = backups.reduce((sum, backup) => sum + backup.size, 0);
      const oldestBackup = new Date(Math.min(...backups.map(b => b.created.getTime())));
      const newestBackup = new Date(Math.max(...backups.map(b => b.created.getTime())));

      return {
        totalBackups: backups.length,
        totalSize,
        oldestBackup,
        newestBackup,
        averageSize: Math.round(totalSize / backups.length)
      };
    } catch (error) {
      throw new Error(`Failed to get backup stats: ${error.message}`);
    }
  }
}
