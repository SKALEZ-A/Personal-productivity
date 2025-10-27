import { contextBridge, ipcRenderer } from 'electron';

// Task Management API
const taskAPI = {
  create: (taskData: any) => ipcRenderer.invoke('task:create', taskData),
  update: (taskId: string, updates: any) => ipcRenderer.invoke('task:update', taskId, updates),
  delete: (taskId: string) => ipcRenderer.invoke('task:delete', taskId),
  getAll: () => ipcRenderer.invoke('task:getAll'),
  getById: (taskId: string) => ipcRenderer.invoke('task:getById', taskId)
};

// Time Tracking API
const timeAPI = {
  start: (taskId: string) => ipcRenderer.invoke('time:start', taskId),
  stop: () => ipcRenderer.invoke('time:stop'),
  getSessions: (dateRange: any) => ipcRenderer.invoke('time:getSessions', dateRange),
  getStats: (period: string) => ipcRenderer.invoke('time:getStats', period)
};

// Focus Mode API
const focusAPI = {
  start: (mode: string, duration: number) => ipcRenderer.invoke('focus:start', mode, duration),
  stop: () => ipcRenderer.invoke('focus:stop'),
  getStatus: () => ipcRenderer.invoke('focus:getStatus')
};

// Habit Tracking API
const habitAPI = {
  create: (habitData: any) => ipcRenderer.invoke('habit:create', habitData),
  complete: (habitId: string) => ipcRenderer.invoke('habit:complete', habitId),
  getAll: () => ipcRenderer.invoke('habit:getAll')
};

// Notes API
const noteAPI = {
  create: (noteData: any) => ipcRenderer.invoke('note:create', noteData),
  update: (noteId: string, content: string) => ipcRenderer.invoke('note:update', noteId, content),
  getAll: () => ipcRenderer.invoke('note:getAll')
};

// Calendar API
const calendarAPI = {
  getEvents: (dateRange: any) => ipcRenderer.invoke('calendar:getEvents', dateRange),
  createEvent: (eventData: any) => ipcRenderer.invoke('calendar:createEvent', eventData)
};

// Goals API
const goalAPI = {
  create: (goalData: any) => ipcRenderer.invoke('goal:create', goalData),
  updateProgress: (goalId: string, progress: number) => ipcRenderer.invoke('goal:updateProgress', goalId, progress),
  getAll: () => ipcRenderer.invoke('goal:getAll')
};

// Projects API
const projectAPI = {
  create: (projectData: any) => ipcRenderer.invoke('project:create', projectData),
  getAll: () => ipcRenderer.invoke('project:getAll')
};

// Analytics API
const analyticsAPI = {
  getDashboard: (period: string) => ipcRenderer.invoke('analytics:getDashboard', period)
};

// AI API
const aiAPI = {
  suggestTasks: (context: any) => ipcRenderer.invoke('ai:suggestTasks', context),
  prioritizeTasks: (tasks: any[]) => ipcRenderer.invoke('ai:prioritizeTasks', tasks)
};

// Backup API
const backupAPI = {
  create: () => ipcRenderer.invoke('backup:create'),
  restore: (backupPath: string) => ipcRenderer.invoke('backup:restore', backupPath)
};

// Plugin API
const pluginAPI = {
  load: (pluginPath: string) => ipcRenderer.invoke('plugin:load', pluginPath),
  getLoaded: () => ipcRenderer.invoke('plugin:getLoaded')
};

// App API
const appAPI = {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  openDialog: (options: any) => ipcRenderer.invoke('app:openDialog', options),
  showNotification: (options: any) => ipcRenderer.invoke('app:showNotification', options)
};

// Expose APIs to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  task: taskAPI,
  time: timeAPI,
  focus: focusAPI,
  habit: habitAPI,
  note: noteAPI,
  calendar: calendarAPI,
  goal: goalAPI,
  project: projectAPI,
  analytics: analyticsAPI,
  ai: aiAPI,
  backup: backupAPI,
  plugin: pluginAPI,
  app: appAPI
});

// Declare types for TypeScript
declare global {
  interface Window {
    electronAPI: {
      task: typeof taskAPI;
      time: typeof timeAPI;
      focus: typeof focusAPI;
      habit: typeof habitAPI;
      note: typeof noteAPI;
      calendar: typeof calendarAPI;
      goal: typeof goalAPI;
      project: typeof projectAPI;
      analytics: typeof analyticsAPI;
      ai: typeof aiAPI;
      backup: typeof backupAPI;
      plugin: typeof pluginAPI;
      app: typeof appAPI;
    };
  }
}
