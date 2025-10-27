import { app, BrowserWindow, ipcMain, Menu, Tray, Notification, globalShortcut, dialog } from 'electron';
import * as path from 'path';
import { DatabaseService } from './services/DatabaseService';
import { TaskService } from './services/TaskService';
import { TimeTrackingService } from './services/TimeTrackingService';
import { FocusModeService } from './services/FocusModeService';
import { HabitService } from './services/HabitService';
import { NoteService } from './services/NoteService';
import { CalendarService } from './services/CalendarService';
import { GoalService } from './services/GoalService';
import { ProjectService } from './services/ProjectService';
import { AnalyticsService } from './services/AnalyticsService';
import { AIService } from './services/AIService';
import { BackupService } from './services/BackupService';
import { PluginService } from './services/PluginService';

class ProductivityToolkitApp {
  private mainWindow: BrowserWindow | null = null;
  private tray: Tray | null = null;
  private databaseService: DatabaseService;
  private taskService: TaskService;
  private timeTrackingService: TimeTrackingService;
  private focusModeService: FocusModeService;
  private habitService: HabitService;
  private noteService: NoteService;
  private calendarService: CalendarService;
  private goalService: GoalService;
  private projectService: ProjectService;
  private analyticsService: AnalyticsService;
  private aiService: AIService;
  private backupService: BackupService;
  private pluginService: PluginService;

  constructor() {
    this.initializeApp();
  }

  private async initializeApp() {
    try {
      // Initialize database and services
      this.databaseService = new DatabaseService();
      await this.databaseService.initialize();

      this.taskService = new TaskService(this.databaseService);
      this.timeTrackingService = new TimeTrackingService(this.databaseService);
      this.focusModeService = new FocusModeService(this.databaseService);
      this.habitService = new HabitService(this.databaseService);
      this.noteService = new NoteService(this.databaseService);
      this.calendarService = new CalendarService(this.databaseService);
      this.goalService = new GoalService(this.databaseService);
      this.projectService = new ProjectService(this.databaseService);
      this.analyticsService = new AnalyticsService(this.databaseService);
      this.aiService = new AIService();
      this.backupService = new BackupService(this.databaseService);
      this.pluginService = new PluginService();

      this.setupAppEvents();
      this.setupIPCHandlers();
      this.setupTray();
      this.setupGlobalShortcuts();
    } catch (error) {
      console.error('Failed to initialize app:', error);
      app.quit();
    }
  }

  private setupAppEvents() {
    app.on('ready', () => {
      this.createMainWindow();
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      }
    });

    app.on('before-quit', () => {
      this.cleanup();
    });
  }

  private createMainWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1000,
      minHeight: 700,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        preload: path.join(__dirname, 'preload.js')
      },
      icon: path.join(__dirname, 'assets/icon.png'),
      titleBarStyle: 'hiddenInset',
      vibrancy: 'sidebar',
      visualEffectState: 'active'
    });

    this.mainWindow.loadFile(path.join(__dirname, 'index.html'));

    // Setup window events
    this.mainWindow.on('minimize', () => {
      if (this.tray) {
        this.mainWindow?.hide();
      }
    });

    this.mainWindow.on('close', (event) => {
      if (!app.isQuitting) {
        event.preventDefault();
        this.mainWindow?.hide();
      }
    });
  }

  private setupTray() {
    if (process.platform === 'darwin') {
      this.tray = new Tray(path.join(__dirname, 'assets/tray-icon.png'));
    } else {
      this.tray = new Tray(path.join(__dirname, 'assets/tray-icon.ico'));
    }

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Show App',
        click: () => {
          this.mainWindow?.show();
          this.mainWindow?.focus();
        }
      },
      {
        label: 'Quick Add Task',
        click: () => {
          this.showQuickAddDialog();
        }
      },
      {
        label: 'Start Focus Session',
        click: () => {
          this.focusModeService.startFocusSession();
        }
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          app.isQuitting = true;
          app.quit();
        }
      }
    ]);

    this.tray.setToolTip('Personal Productivity Toolkit');
    this.tray.setContextMenu(contextMenu);

    this.tray.on('click', () => {
      this.mainWindow?.show();
      this.mainWindow?.focus();
    });
  }

  private setupGlobalShortcuts() {
    globalShortcut.register('CommandOrControl+Shift+T', () => {
      this.showQuickAddDialog();
    });

    globalShortcut.register('CommandOrControl+Shift+F', () => {
      this.focusModeService.startFocusSession();
    });

    globalShortcut.register('CommandOrControl+Shift+N', () => {
      this.showQuickNoteDialog();
    });
  }

  private showQuickAddDialog() {
    const quickAddWindow = new BrowserWindow({
      width: 500,
      height: 300,
      parent: this.mainWindow!,
      modal: true,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      }
    });

    quickAddWindow.loadFile(path.join(__dirname, 'quick-add.html'));
    quickAddWindow.once('ready-to-show', () => {
      quickAddWindow.show();
    });
  }

  private showQuickNoteDialog() {
    const quickNoteWindow = new BrowserWindow({
      width: 600,
      height: 400,
      parent: this.mainWindow!,
      modal: true,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      }
    });

    quickNoteWindow.loadFile(path.join(__dirname, 'quick-note.html'));
    quickNoteWindow.once('ready-to-show', () => {
      quickNoteWindow.show();
    });
  }

  private setupIPCHandlers() {
    // Task management
    ipcMain.handle('task:create', async (event, taskData) => {
      return await this.taskService.createTask(taskData);
    });

    ipcMain.handle('task:update', async (event, taskId, updates) => {
      return await this.taskService.updateTask(taskId, updates);
    });

    ipcMain.handle('task:delete', async (event, taskId) => {
      return await this.taskService.deleteTask(taskId);
    });

    ipcMain.handle('task:getAll', async () => {
      return await this.taskService.getAllTasks();
    });

    ipcMain.handle('task:getById', async (event, taskId) => {
      return await this.taskService.getTaskById(taskId);
    });

    // Time tracking
    ipcMain.handle('time:start', async (event, taskId) => {
      return await this.timeTrackingService.startTracking(taskId);
    });

    ipcMain.handle('time:stop', async () => {
      return await this.timeTrackingService.stopTracking();
    });

    ipcMain.handle('time:getSessions', async (event, dateRange) => {
      return await this.timeTrackingService.getTimeSessions(dateRange);
    });

    ipcMain.handle('time:getStats', async (event, period) => {
      return await this.timeTrackingService.getTimeStats(period);
    });

    // Focus modes
    ipcMain.handle('focus:start', async (event, mode, duration) => {
      return await this.focusModeService.startFocusSession(mode, duration);
    });

    ipcMain.handle('focus:stop', async () => {
      return await this.focusModeService.stopFocusSession();
    });

    ipcMain.handle('focus:getStatus', async () => {
      return await this.focusModeService.getFocusStatus();
    });

    // Habit tracking
    ipcMain.handle('habit:create', async (event, habitData) => {
      return await this.habitService.createHabit(habitData);
    });

    ipcMain.handle('habit:complete', async (event, habitId) => {
      return await this.habitService.completeHabit(habitId);
    });

    ipcMain.handle('habit:getAll', async () => {
      return await this.habitService.getAllHabits();
    });

    // Notes
    ipcMain.handle('note:create', async (event, noteData) => {
      return await this.noteService.createNote(noteData);
    });

    ipcMain.handle('note:update', async (event, noteId, content) => {
      return await this.noteService.updateNote(noteId, content);
    });

    ipcMain.handle('note:getAll', async () => {
      return await this.noteService.getAllNotes();
    });

    // Calendar
    ipcMain.handle('calendar:getEvents', async (event, dateRange) => {
      return await this.calendarService.getEvents(dateRange);
    });

    ipcMain.handle('calendar:createEvent', async (event, eventData) => {
      return await this.calendarService.createEvent(eventData);
    });

    // Goals
    ipcMain.handle('goal:create', async (event, goalData) => {
      return await this.goalService.createGoal(goalData);
    });

    ipcMain.handle('goal:updateProgress', async (event, goalId, progress) => {
      return await this.goalService.updateGoalProgress(goalId, progress);
    });

    ipcMain.handle('goal:getAll', async () => {
      return await this.goalService.getAllGoals();
    });

    // Projects
    ipcMain.handle('project:create', async (event, projectData) => {
      return await this.projectService.createProject(projectData);
    });

    ipcMain.handle('project:getAll', async () => {
      return await this.projectService.getAllProjects();
    });

    // Analytics
    ipcMain.handle('analytics:getDashboard', async (event, period) => {
      return await this.analyticsService.getDashboardData(period);
    });

    // AI features
    ipcMain.handle('ai:suggestTasks', async (event, context) => {
      return await this.aiService.suggestTasks(context);
    });

    ipcMain.handle('ai:prioritizeTasks', async (event, tasks) => {
      return await this.aiService.prioritizeTasks(tasks);
    });

    // Backup
    ipcMain.handle('backup:create', async () => {
      return await this.backupService.createBackup();
    });

    ipcMain.handle('backup:restore', async (event, backupPath) => {
      return await this.backupService.restoreBackup(backupPath);
    });

    // Plugins
    ipcMain.handle('plugin:load', async (event, pluginPath) => {
      return await this.pluginService.loadPlugin(pluginPath);
    });

    ipcMain.handle('plugin:getLoaded', async () => {
      return await this.pluginService.getLoadedPlugins();
    });

    // App management
    ipcMain.handle('app:getVersion', () => {
      return app.getVersion();
    });

    ipcMain.handle('app:openDialog', async (event, options) => {
      return await dialog.showOpenDialog(this.mainWindow!, options);
    });

    ipcMain.handle('app:showNotification', (event, options) => {
      new Notification(options).show();
    });
  }

  private cleanup() {
    if (this.tray) {
      this.tray.destroy();
    }
    globalShortcut.unregisterAll();
    this.databaseService.close();
  }
}

// Initialize the app
new ProductivityToolkitApp();
