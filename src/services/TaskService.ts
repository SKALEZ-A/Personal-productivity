import { DatabaseService } from './DatabaseService';
import { Task, Subtask, Priority, TaskStatus, RecurringConfig, FilterOptions, SortOptions, PaginationOptions } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class TaskService {
  constructor(private db: DatabaseService) {}

  async createTask(taskData: Partial<Task>): Promise<Task> {
    const task: Task = {
      id: uuidv4(),
      title: taskData.title || 'Untitled Task',
      description: taskData.description || '',
      status: taskData.status || 'todo',
      priority: taskData.priority || 'medium',
      dueDate: taskData.dueDate,
      createdAt: new Date(),
      updatedAt: new Date(),
      tags: taskData.tags || [],
      subtasks: taskData.subtasks || [],
      dependencies: taskData.dependencies || [],
      projectId: taskData.projectId,
      assignee: taskData.assignee,
      recurring: taskData.recurring,
      metadata: taskData.metadata || {},
      estimatedDuration: taskData.estimatedDuration,
      actualDuration: taskData.actualDuration,
      completedAt: taskData.completedAt
    };

    const data = {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      due_date: task.dueDate?.toISOString(),
      created_at: task.createdAt.toISOString(),
      updated_at: task.updatedAt.toISOString(),
      completed_at: task.completedAt?.toISOString(),
      estimated_duration: task.estimatedDuration,
      actual_duration: task.actualDuration,
      tags: JSON.stringify(task.tags),
      subtasks: JSON.stringify(task.subtasks),
      dependencies: JSON.stringify(task.dependencies),
      project_id: task.projectId,
      assignee: task.assignee,
      recurring: task.recurring ? JSON.stringify(task.recurring) : null,
      metadata: JSON.stringify(task.metadata)
    };

    await this.db.insert('tasks', data);
    await this.db.updateSearchIndex(task.id, 'task', `${task.title} ${task.description}`, task.tags);

    // Handle recurring tasks
    if (task.recurring) {
      await this.scheduleRecurringTask(task);
    }

    return task;
  }

  async updateTask(taskId: string, updates: Partial<Task>): Promise<Task> {
    const existingTask = await this.getTaskById(taskId);
    if (!existingTask) {
      throw new Error('Task not found');
    }

    const updatedTask: Task = {
      ...existingTask,
      ...updates,
      updatedAt: new Date(),
      completedAt: updates.status === 'done' && existingTask.status !== 'done' ? new Date() : existingTask.completedAt
    };

    const data = {
      title: updatedTask.title,
      description: updatedTask.description,
      status: updatedTask.status,
      priority: updatedTask.priority,
      due_date: updatedTask.dueDate?.toISOString(),
      updated_at: updatedTask.updatedAt.toISOString(),
      completed_at: updatedTask.completedAt?.toISOString(),
      estimated_duration: updatedTask.estimatedDuration,
      actual_duration: updatedTask.actualDuration,
      tags: JSON.stringify(updatedTask.tags),
      subtasks: JSON.stringify(updatedTask.subtasks),
      dependencies: JSON.stringify(updatedTask.dependencies),
      project_id: updatedTask.projectId,
      assignee: updatedTask.assignee,
      recurring: updatedTask.recurring ? JSON.stringify(updatedTask.recurring) : null,
      metadata: JSON.stringify(updatedTask.metadata)
    };

    await this.db.update('tasks', data, { id: taskId });
    await this.db.updateSearchIndex(taskId, 'task', `${updatedTask.title} ${updatedTask.description}`, updatedTask.tags);

    return updatedTask;
  }

  async deleteTask(taskId: string): Promise<void> {
    // Check for dependencies
    const dependentTasks = await this.db.all(
      'SELECT id FROM tasks WHERE dependencies LIKE ?',
      [`%${taskId}%`]
    );

    if (dependentTasks.length > 0) {
      throw new Error('Cannot delete task with dependent tasks. Remove dependencies first.');
    }

    // Delete from search index
    await this.db.run('DELETE FROM search_index WHERE entity_id = ? AND entity_type = ?', [taskId, 'task']);

    // Delete task
    await this.db.delete('tasks', { id: taskId });
  }

  async getTaskById(taskId: string): Promise<Task | null> {
    const row = await this.db.get('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!row) return null;

    return this.mapRowToTask(row);
  }

  async getAllTasks(filters?: FilterOptions, sort?: SortOptions, pagination?: PaginationOptions): Promise<{ tasks: Task[], total: number }> {
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params: any[] = [];

    // Apply filters
    if (filters) {
      if (filters.status && filters.status.length > 0) {
        sql += ` AND status IN (${filters.status.map(() => '?').join(', ')})`;
        params.push(...filters.status);
      }

      if (filters.priority && filters.priority.length > 0) {
        sql += ` AND priority IN (${filters.priority.map(() => '?').join(', ')})`;
        params.push(...filters.priority);
      }

      if (filters.tags && filters.tags.length > 0) {
        for (const tag of filters.tags) {
          sql += ' AND tags LIKE ?';
          params.push(`%${tag}%`);
        }
      }

      if (filters.dateRange) {
        sql += ' AND due_date >= ? AND due_date <= ?';
        params.push(filters.dateRange.start.toISOString(), filters.dateRange.end.toISOString());
      }

      if (filters.projectId) {
        sql += ' AND project_id = ?';
        params.push(filters.projectId);
      }

      if (filters.assignee) {
        sql += ' AND assignee = ?';
        params.push(filters.assignee);
      }
    }

    // Apply sorting
    if (sort) {
      const validFields = ['created_at', 'updated_at', 'due_date', 'priority', 'title'];
      const field = validFields.includes(sort.field) ? sort.field : 'created_at';
      const direction = sort.direction === 'desc' ? 'DESC' : 'ASC';
      sql += ` ORDER BY ${field} ${direction}`;
    } else {
      sql += ' ORDER BY created_at DESC';
    }

    // Apply pagination
    if (pagination) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(pagination.limit, pagination.offset || (pagination.page - 1) * pagination.limit);
    }

    const tasks = await this.db.all(sql, params);
    const mappedTasks = tasks.map(row => this.mapRowToTask(row));

    // Get total count for pagination
    let countSql = 'SELECT COUNT(*) as total FROM tasks WHERE 1=1';
    const countParams = params.slice(0, -2); // Remove LIMIT and OFFSET params
    const countResult = await this.db.get(countSql, countParams);

    return {
      tasks: mappedTasks,
      total: countResult.total
    };
  }

  async addSubtask(taskId: string, subtaskTitle: string): Promise<Subtask> {
    const task = await this.getTaskById(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const subtask: Subtask = {
      id: uuidv4(),
      title: subtaskTitle,
      completed: false,
      createdAt: new Date()
    };

    task.subtasks.push(subtask);
    await this.updateTask(taskId, { subtasks: task.subtasks });

    return subtask;
  }

  async updateSubtask(taskId: string, subtaskId: string, updates: Partial<Subtask>): Promise<void> {
    const task = await this.getTaskById(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const subtaskIndex = task.subtasks.findIndex(st => st.id === subtaskId);
    if (subtaskIndex === -1) {
      throw new Error('Subtask not found');
    }

    task.subtasks[subtaskIndex] = { ...task.subtasks[subtaskIndex], ...updates };
    await this.updateTask(taskId, { subtasks: task.subtasks });
  }

  async deleteSubtask(taskId: string, subtaskId: string): Promise<void> {
    const task = await this.getTaskById(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    task.subtasks = task.subtasks.filter(st => st.id !== subtaskId);
    await this.updateTask(taskId, { subtasks: task.subtasks });
  }

  async addDependency(taskId: string, dependencyId: string): Promise<void> {
    const task = await this.getTaskById(taskId);
    const dependency = await this.getTaskById(dependencyId);

    if (!task || !dependency) {
      throw new Error('Task or dependency not found');
    }

    // Check for circular dependencies
    if (await this.hasCircularDependency(taskId, dependencyId)) {
      throw new Error('Circular dependency detected');
    }

    if (!task.dependencies.includes(dependencyId)) {
      task.dependencies.push(dependencyId);
      await this.updateTask(taskId, { dependencies: task.dependencies });
    }
  }

  async removeDependency(taskId: string, dependencyId: string): Promise<void> {
    const task = await this.getTaskById(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    task.dependencies = task.dependencies.filter(id => id !== dependencyId);
    await this.updateTask(taskId, { dependencies: task.dependencies });
  }

  private async hasCircularDependency(taskId: string, dependencyId: string): Promise<boolean> {
    const visited = new Set<string>();
    const stack = [dependencyId];

    while (stack.length > 0) {
      const currentId = stack.pop()!;
      if (visited.has(currentId)) continue;
      visited.add(currentId);

      if (currentId === taskId) return true;

      const task = await this.getTaskById(currentId);
      if (task) {
        stack.push(...task.dependencies);
      }
    }

    return false;
  }

  async getTaskDependencies(taskId: string): Promise<Task[]> {
    const task = await this.getTaskById(taskId);
    if (!task || task.dependencies.length === 0) return [];

    const placeholders = task.dependencies.map(() => '?').join(', ');
    const rows = await this.db.all(
      `SELECT * FROM tasks WHERE id IN (${placeholders})`,
      task.dependencies
    );

    return rows.map(row => this.mapRowToTask(row));
  }

  async getDependentTasks(taskId: string): Promise<Task[]> {
    const rows = await this.db.all(
      'SELECT * FROM tasks WHERE dependencies LIKE ?',
      [`%${taskId}%`]
    );

    return rows
      .map(row => this.mapRowToTask(row))
      .filter(task => task.dependencies.includes(taskId));
  }

  async getOverdueTasks(): Promise<Task[]> {
    const rows = await this.db.all(
      'SELECT * FROM tasks WHERE due_date < ? AND status != ?',
      [new Date().toISOString(), 'done']
    );

    return rows.map(row => this.mapRowToTask(row));
  }

  async getTasksDueToday(): Promise<Task[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const rows = await this.db.all(
      'SELECT * FROM tasks WHERE due_date >= ? AND due_date < ? AND status != ?',
      [today.toISOString(), tomorrow.toISOString(), 'done']
    );

    return rows.map(row => this.mapRowToTask(row));
  }

  async getTasksDueThisWeek(): Promise<Task[]> {
    const today = new Date();
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const rows = await this.db.all(
      'SELECT * FROM tasks WHERE due_date >= ? AND due_date <= ? AND status != ?',
      [today.toISOString(), weekEnd.toISOString(), 'done']
    );

    return rows.map(row => this.mapRowToTask(row));
  }

  async getPriorityMatrix(): Promise<{
    urgent_important: Task[];
    important_not_urgent: Task[];
    urgent_not_important: Task[];
    neither: Task[];
  }> {
    const tasks = await this.getAllTasks();
    const urgentImportant: Task[] = [];
    const importantNotUrgent: Task[] = [];
    const urgentNotImportant: Task[] = [];
    const neither: Task[] = [];

    for (const task of tasks.tasks) {
      const isUrgent = task.dueDate && task.dueDate <= new Date(Date.now() + 24 * 60 * 60 * 1000); // Due within 24 hours
      const isImportant = task.priority === 'high' || task.priority === 'urgent' || task.priority === 'critical';

      if (isUrgent && isImportant) {
        urgentImportant.push(task);
      } else if (!isUrgent && isImportant) {
        importantNotUrgent.push(task);
      } else if (isUrgent && !isImportant) {
        urgentNotImportant.push(task);
      } else {
        neither.push(task);
      }
    }

    return {
      urgent_important: urgentImportant,
      important_not_urgent: importantNotUrgent,
      urgent_not_important: urgentNotImportant,
      neither
    };
  }

  async bulkUpdateTasks(taskIds: string[], updates: Partial<Task>): Promise<void> {
    for (const taskId of taskIds) {
      await this.updateTask(taskId, updates);
    }
  }

  async duplicateTask(taskId: string, includeSubtasks: boolean = true): Promise<Task> {
    const originalTask = await this.getTaskById(taskId);
    if (!originalTask) {
      throw new Error('Task not found');
    }

    const duplicatedTask: Partial<Task> = {
      ...originalTask,
      id: undefined,
      title: `${originalTask.title} (Copy)`,
      status: 'todo',
      createdAt: undefined,
      updatedAt: undefined,
      completedAt: undefined,
      subtasks: includeSubtasks ? originalTask.subtasks.map(st => ({
        ...st,
        id: uuidv4(),
        completed: false
      })) : []
    };

    return await this.createTask(duplicatedTask);
  }

  async archiveCompletedTasks(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.db.run(
      'UPDATE tasks SET status = ?, metadata = json_set(metadata, "$.archived", 1) WHERE status = ? AND completed_at < ?',
      ['archived', 'done', cutoffDate.toISOString()]
    );

    return result ? 1 : 0; // sqlite3 changes don't return affected rows directly
  }

  async getTaskStats(): Promise<{
    total: number;
    completed: number;
    inProgress: number;
    overdue: number;
    completionRate: number;
  }> {
    const stats = await this.db.get(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN due_date < ? AND status != 'done' THEN 1 ELSE 0 END) as overdue
      FROM tasks
    `, [new Date().toISOString()]);

    return {
      total: stats.total || 0,
      completed: stats.completed || 0,
      inProgress: stats.in_progress || 0,
      overdue: stats.overdue || 0,
      completionRate: stats.total > 0 ? (stats.completed / stats.total) * 100 : 0
    };
  }

  private async scheduleRecurringTask(task: Task): Promise<void> {
    if (!task.recurring) return;

    // This would typically be handled by a job scheduler
    // For now, we'll create the next occurrence when the current one is completed
    // In a real implementation, you'd use a library like node-schedule
  }

  private mapRowToTask(row: any): Task {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status as TaskStatus,
      priority: row.priority as Priority,
      dueDate: row.due_date ? new Date(row.due_date) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      estimatedDuration: row.estimated_duration,
      actualDuration: row.actual_duration,
      tags: JSON.parse(row.tags || '[]'),
      subtasks: JSON.parse(row.subtasks || '[]'),
      dependencies: JSON.parse(row.dependencies || '[]'),
      projectId: row.project_id,
      assignee: row.assignee,
      recurring: row.recurring ? JSON.parse(row.recurring) : undefined,
      metadata: JSON.parse(row.metadata || '{}')
    };
  }
}
