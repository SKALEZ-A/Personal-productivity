import { Task, Project, Habit, Goal, Note, TimeSession, FocusSession, User, AnalyticsData } from '../types';
import { v4 as uuidv4 } from 'uuid';

export interface Team {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  members: TeamMember[];
  projects: SharedProject[];
  settings: TeamSettings;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, any>;
}

export interface TeamMember {
  userId: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  permissions: Permission[];
  joinedAt: Date;
  lastActiveAt: Date;
  status: 'active' | 'inactive' | 'invited' | 'removed';
  profile: {
    displayName: string;
    avatar?: string;
    timezone: string;
    workingHours: {
      start: string;
      end: string;
      days: number[]; // 0-6, Sunday = 0
    };
  };
}

export interface Permission {
  resource: 'tasks' | 'projects' | 'goals' | 'notes' | 'analytics' | 'settings' | 'members';
  actions: ('create' | 'read' | 'update' | 'delete' | 'share' | 'assign')[];
  conditions?: Record<string, any>;
}

export interface SharedProject {
  id: string;
  originalProjectId: string;
  teamId: string;
  name: string;
  description: string;
  members: ProjectMember[];
  settings: ProjectCollaborationSettings;
  activityLog: ActivityLogEntry[];
  lastSync: Date;
  version: number;
  conflicts: ProjectConflict[];
}

export interface ProjectMember {
  userId: string;
  role: 'lead' | 'contributor' | 'reviewer' | 'viewer';
  assignedTasks: string[];
  permissions: Permission[];
  contribution: {
    tasksCompleted: number;
    hoursLogged: number;
    commits: number;
  };
}

export interface ProjectCollaborationSettings {
  realTimeSync: boolean;
  autoAssignTasks: boolean;
  requireApproval: boolean;
  allowGuestAccess: boolean;
  notificationSettings: {
    taskAssigned: boolean;
    taskCompleted: boolean;
    deadlineApproaching: boolean;
    projectUpdates: boolean;
  };
  workflow: {
    stages: WorkflowStage[];
    transitions: WorkflowTransition[];
    approvalRequired: string[];
  };
}

export interface WorkflowStage {
  id: string;
  name: string;
  description: string;
  color: string;
  order: number;
  permissions: Record<string, Permission[]>;
}

export interface WorkflowTransition {
  fromStage: string;
  toStage: string;
  conditions: Record<string, any>;
  requiredRole: string;
  autoTransition: boolean;
}

export interface ActivityLogEntry {
  id: string;
  userId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: Record<string, any>;
  timestamp: Date;
  visibility: 'public' | 'team' | 'private';
  metadata: Record<string, any>;
}

export interface ProjectConflict {
  id: string;
  resourceType: string;
  resourceId: string;
  conflictType: 'edit_conflict' | 'delete_conflict' | 'merge_conflict';
  participants: string[];
  description: string;
  resolution?: ConflictResolution;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface ConflictResolution {
  method: 'merge' | 'overwrite' | 'discard' | 'manual';
  resolvedBy: string;
  resolvedData: any;
  reasoning: string;
}

export interface RealTimeSession {
  id: string;
  type: 'project' | 'task' | 'document' | 'meeting';
  resourceId: string;
  participants: SessionParticipant[];
  state: SessionState;
  cursorPositions: Record<string, CursorPosition>;
  activeElements: Record<string, any>;
  chat: ChatMessage[];
  whiteboard?: WhiteboardData;
  recording?: boolean;
  startTime: Date;
  lastActivity: Date;
}

export interface SessionParticipant {
  userId: string;
  role: 'presenter' | 'participant' | 'observer';
  joinedAt: Date;
  lastActivity: Date;
  status: 'active' | 'away' | 'disconnected';
  cursor?: CursorPosition;
  audioEnabled: boolean;
  videoEnabled: boolean;
}

export interface CursorPosition {
  x: number;
  y: number;
  timestamp: Date;
  userId: string;
}

export interface SessionState {
  currentSlide?: number;
  currentTask?: string;
  selectedElements: string[];
  zoomLevel: number;
  viewport: { x: number; y: number; width: number; height: number };
}

export interface ChatMessage {
  id: string;
  userId: string;
  content: string;
  type: 'text' | 'file' | 'system' | 'emoji';
  timestamp: Date;
  edited: boolean;
  reactions: MessageReaction[];
  thread?: ChatThread;
  attachments?: MessageAttachment[];
}

export interface MessageReaction {
  emoji: string;
  users: string[];
  timestamp: Date;
}

export interface ChatThread {
  id: string;
  parentMessageId: string;
  messages: ChatMessage[];
  participants: string[];
  resolved: boolean;
}

export interface MessageAttachment {
  id: string;
  filename: string;
  type: string;
  size: number;
  url: string;
  thumbnail?: string;
}

export interface WhiteboardData {
  elements: WhiteboardElement[];
  background: string;
  collaborators: Record<string, CursorPosition>;
  version: number;
}

export interface WhiteboardElement {
  id: string;
  type: 'rectangle' | 'circle' | 'line' | 'text' | 'image' | 'sticky_note';
  position: { x: number; y: number };
  size: { width: number; height: number };
  properties: Record<string, any>;
  createdBy: string;
  createdAt: Date;
  lastModified: Date;
}

export interface CommunicationChannel {
  id: string;
  teamId: string;
  name: string;
  type: 'text' | 'voice' | 'video' | 'screen_share';
  description: string;
  members: string[];
  settings: ChannelSettings;
  messages: ChatMessage[];
  activeCall?: CallSession;
  createdAt: Date;
  lastActivity: Date;
}

export interface ChannelSettings {
  private: boolean;
  moderated: boolean;
  allowGuests: boolean;
  messageHistory: number; // days to keep
  fileSharing: boolean;
  integrations: string[];
}

export interface CallSession {
  id: string;
  channelId: string;
  participants: CallParticipant[];
  startTime: Date;
  endTime?: Date;
  recording?: CallRecording;
  screenShare?: ScreenShareSession;
  status: 'active' | 'ended' | 'failed';
}

export interface CallParticipant {
  userId: string;
  joinedAt: Date;
  leftAt?: Date;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  role: 'host' | 'participant';
}

export interface CallRecording {
  id: string;
  filename: string;
  duration: number;
  size: number;
  url: string;
  transcript?: string;
  participants: string[];
}

export interface ScreenShareSession {
  id: string;
  participantId: string;
  startTime: Date;
  endTime?: Date;
  viewers: string[];
}

export interface NotificationSettings {
  userId: string;
  teamId?: string;
  preferences: {
    email: NotificationPreference;
    push: NotificationPreference;
    inApp: NotificationPreference;
  };
  schedules: NotificationSchedule[];
  filters: NotificationFilter[];
}

export interface NotificationPreference {
  enabled: boolean;
  types: Record<string, boolean>;
  frequency: 'immediate' | 'hourly' | 'daily' | 'weekly';
  quietHours: {
    start: string;
    end: string;
    enabled: boolean;
  };
}

export interface NotificationSchedule {
  type: string;
  time: string;
  days: number[];
  enabled: boolean;
}

export interface NotificationFilter {
  condition: string;
  action: 'allow' | 'block' | 'modify';
  priority: 'low' | 'medium' | 'high';
}

export interface TeamAnalytics {
  teamId: string;
  period: { start: Date; end: Date };
  metrics: {
    productivity: TeamProductivityMetrics;
    collaboration: CollaborationMetrics;
    communication: CommunicationMetrics;
    projectHealth: ProjectHealthMetrics;
  };
  insights: TeamInsight[];
  recommendations: TeamRecommendation[];
}

export interface TeamProductivityMetrics {
  averageTasksPerMember: number;
  completionRate: number;
  averageCycleTime: number; // days
  bottleneckIdentification: Bottleneck[];
  workloadDistribution: WorkloadDistribution;
}

export interface CollaborationMetrics {
  crossTeamInteractions: number;
  knowledgeSharing: number;
  codeReviews: number;
  pairProgramming: number;
  meetingEfficiency: number;
}

export interface CommunicationMetrics {
  messagesPerDay: number;
  responseTime: number;
  activeChannels: number;
  engagementRate: number;
  sentimentScore: number;
}

export interface ProjectHealthMetrics {
  onTimeDelivery: number;
  qualityScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  velocityTrend: 'improving' | 'stable' | 'declining';
}

export interface Bottleneck {
  type: 'resource' | 'process' | 'communication' | 'skill';
  description: string;
  impact: number;
  suggestions: string[];
}

export interface WorkloadDistribution {
  balanced: boolean;
  overloadedMembers: string[];
  underutilizedMembers: string[];
  recommendedAdjustments: string[];
}

export interface TeamInsight {
  id: string;
  type: 'productivity' | 'collaboration' | 'communication' | 'health';
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  confidence: number;
  data: any;
  actionable: boolean;
}

export interface TeamRecommendation {
  id: string;
  type: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  expectedImpact: number;
  implementationSteps: string[];
  assignees: string[];
  dueDate?: Date;
}

export interface MentorshipProgram {
  id: string;
  teamId: string;
  mentorId: string;
  menteeId: string;
  skills: string[];
  goals: MentorshipGoal[];
  sessions: MentorshipSession[];
  progress: MentorshipProgress;
  status: 'active' | 'completed' | 'paused';
  startDate: Date;
  endDate?: Date;
}

export interface MentorshipGoal {
  id: string;
  skill: string;
  targetLevel: number;
  currentLevel: number;
  deadline: Date;
  milestones: Milestone[];
}

export interface MentorshipSession {
  id: string;
  date: Date;
  duration: number;
  topics: string[];
  notes: string;
  feedback: SessionFeedback;
  nextSteps: string[];
}

export interface SessionFeedback {
  mentorRating: number;
  menteeRating: number;
  mentorComments: string;
  menteeComments: string;
  keyTakeaways: string[];
}

export interface MentorshipProgress {
  overallProgress: number;
  skillProgress: Record<string, number>;
  sessionsCompleted: number;
  totalSessions: number;
  goalsAchieved: number;
  nextMilestone: Date;
}

export interface Milestone {
  id: string;
  description: string;
  completed: boolean;
  completedAt?: Date;
  evidence: string[];
}

export class CollaborationService {
  private teams: Map<string, Team> = new Map();
  private sharedProjects: Map<string, SharedProject> = new Map();
  private realTimeSessions: Map<string, RealTimeSession> = new Map();
  private communicationChannels: Map<string, CommunicationChannel> = new Map();
  private notificationSettings: Map<string, NotificationSettings> = new Map();
  private mentorshipPrograms: Map<string, MentorshipProgram> = new Map();
  private activityLogs: Map<string, ActivityLogEntry[]> = new Map();
  private webSocketConnections: Map<string, WebSocket> = new Map();
  private presenceTracker: Map<string, UserPresence> = new Map();

  constructor() {
    this.initializeCollaborationService();
    this.loadCollaborationData();
    this.startRealTimeSync();
  }

  // Team Management
  createTeam(ownerId: string, name: string, description: string): Team {
    const team: Team = {
      id: uuidv4(),
      name,
      description,
      ownerId,
      members: [{
        userId: ownerId,
        role: 'owner',
        permissions: this.getDefaultOwnerPermissions(),
        joinedAt: new Date(),
        lastActiveAt: new Date(),
        status: 'active',
        profile: {
          displayName: 'Team Owner',
          timezone: 'UTC',
          workingHours: { start: '09:00', end: '17:00', days: [1, 2, 3, 4, 5] }
        }
      }],
      projects: [],
      settings: this.getDefaultTeamSettings(),
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: {}
    };

    this.teams.set(team.id, team);
    this.logActivity(team.id, ownerId, 'team_created', 'team', team.id, { name, description });

    this.saveCollaborationData();
    return team;
  }

  inviteTeamMember(teamId: string, inviterId: string, email: string, role: TeamMember['role'] = 'member'): boolean {
    const team = this.teams.get(teamId);
    if (!team || !this.hasPermission(team, inviterId, 'members', 'create')) {
      return false;
    }

    // In a real implementation, this would send an email invitation
    // For now, we'll create a placeholder member
    const invitedMember: TeamMember = {
      userId: `invited_${uuidv4()}`, // Temporary ID until user accepts
      role,
      permissions: this.getDefaultPermissions(role),
      joinedAt: new Date(),
      lastActiveAt: new Date(),
      status: 'invited',
      profile: {
        displayName: email,
        timezone: 'UTC',
        workingHours: { start: '09:00', end: '17:00', days: [1, 2, 3, 4, 5] }
      }
    };

    team.members.push(invitedMember);
    this.logActivity(teamId, inviterId, 'member_invited', 'member', invitedMember.userId, { email, role });

    this.saveCollaborationData();
    return true;
  }

  acceptTeamInvitation(teamId: string, userId: string, userProfile: TeamMember['profile']): boolean {
    const team = this.teams.get(teamId);
    if (!team) return false;

    const member = team.members.find(m => m.userId === userId || m.userId.startsWith('invited_'));
    if (!member) return false;

    member.status = 'active';
    member.userId = userId; // Update with actual user ID
    member.profile = userProfile;
    member.joinedAt = new Date();

    this.logActivity(teamId, userId, 'member_joined', 'member', userId, {});
    this.notifyTeam(teamId, 'member_joined', { member: member.profile.displayName });

    this.saveCollaborationData();
    return true;
  }

  // Project Sharing and Collaboration
  shareProject(teamId: string, projectId: string, sharerId: string, settings: ProjectCollaborationSettings): SharedProject | null {
    const team = this.teams.get(teamId);
    if (!team || !this.hasPermission(team, sharerId, 'projects', 'share')) {
      return null;
    }

    // Get project details (would fetch from database in real implementation)
    const projectDetails = this.getProjectDetails(projectId);
    if (!projectDetails) return null;

    const sharedProject: SharedProject = {
      id: uuidv4(),
      originalProjectId: projectId,
      teamId,
      name: projectDetails.name,
      description: projectDetails.description,
      members: [{
        userId: sharerId,
        role: 'lead',
        assignedTasks: [],
        permissions: this.getProjectLeadPermissions(),
        contribution: { tasksCompleted: 0, hoursLogged: 0, commits: 0 }
      }],
      settings,
      activityLog: [],
      lastSync: new Date(),
      version: 1,
      conflicts: []
    };

    this.sharedProjects.set(sharedProject.id, sharedProject);
    team.projects.push(sharedProject);

    this.logActivity(teamId, sharerId, 'project_shared', 'project', projectId, { teamId, settings });

    this.saveCollaborationData();
    return sharedProject;
  }

  assignTask(sharedProjectId: string, taskId: string, assigneeId: string, assignerId: string): boolean {
    const project = this.sharedProjects.get(sharedProjectId);
    if (!project) return false;

    const assigner = project.members.find(m => m.userId === assignerId);
    if (!assigner || !assigner.permissions.find(p => p.resource === 'tasks' && p.actions.includes('assign'))) {
      return false;
    }

    const assignee = project.members.find(m => m.userId === assigneeId);
    if (!assignee) return false;

    assignee.assignedTasks.push(taskId);

    this.logActivity(project.teamId, assignerId, 'task_assigned', 'task', taskId, { assigneeId, sharedProjectId });
    this.notifyUser(assigneeId, 'task_assigned', { taskId, projectName: project.name });

    this.saveCollaborationData();
    return true;
  }

  // Real-time Collaboration
  startRealTimeSession(resourceType: RealTimeSession['type'], resourceId: string, initiatorId: string): RealTimeSession {
    const session: RealTimeSession = {
      id: uuidv4(),
      type: resourceType,
      resourceId,
      participants: [{
        userId: initiatorId,
        role: 'presenter',
        joinedAt: new Date(),
        lastActivity: new Date(),
        status: 'active',
        audioEnabled: false,
        videoEnabled: false
      }],
      state: {
        selectedElements: [],
        zoomLevel: 1,
        viewport: { x: 0, y: 0, width: 1920, height: 1080 }
      },
      cursorPositions: {},
      activeElements: {},
      chat: [],
      startTime: new Date(),
      lastActivity: new Date()
    };

    this.realTimeSessions.set(session.id, session);
    this.broadcastToSession(session.id, 'session_started', { session });

    return session;
  }

  joinRealTimeSession(sessionId: string, userId: string, role: SessionParticipant['role'] = 'participant'): boolean {
    const session = this.realTimeSessions.get(sessionId);
    if (!session) return false;

    const participant: SessionParticipant = {
      userId,
      role,
      joinedAt: new Date(),
      lastActivity: new Date(),
      status: 'active',
      audioEnabled: false,
      videoEnabled: false
    };

    session.participants.push(participant);
    session.lastActivity = new Date();

    this.broadcastToSession(sessionId, 'participant_joined', { participant });
    this.updatePresence(userId, 'online', sessionId);

    return true;
  }

  updateCursorPosition(sessionId: string, userId: string, position: { x: number; y: number }): void {
    const session = this.realTimeSessions.get(sessionId);
    if (!session) return;

    const cursorPosition: CursorPosition = {
      ...position,
      timestamp: new Date(),
      userId
    };

    session.cursorPositions[userId] = cursorPosition;
    session.lastActivity = new Date();

    // Broadcast cursor position to other participants
    this.broadcastToSession(sessionId, 'cursor_moved', { userId, position }, [userId]);
  }

  sendChatMessage(sessionId: string, userId: string, content: string, type: ChatMessage['type'] = 'text'): ChatMessage {
    const session = this.realTimeSessions.get(sessionId);
    if (!session) throw new Error('Session not found');

    const message: ChatMessage = {
      id: uuidv4(),
      userId,
      content,
      type,
      timestamp: new Date(),
      edited: false,
      reactions: [],
      attachments: []
    };

    session.chat.push(message);
    session.lastActivity = new Date();

    this.broadcastToSession(sessionId, 'chat_message', { message });

    return message;
  }

  // Communication Channels
  createCommunicationChannel(teamId: string, name: string, type: CommunicationChannel['type'], creatorId: string): CommunicationChannel {
    const team = this.teams.get(teamId);
    if (!team || !this.hasPermission(team, creatorId, 'settings', 'create')) {
      throw new Error('Insufficient permissions');
    }

    const channel: CommunicationChannel = {
      id: uuidv4(),
      teamId,
      name,
      type,
      description: '',
      members: team.members.map(m => m.userId),
      settings: {
        private: false,
        moderated: false,
        allowGuests: false,
        messageHistory: 90,
        fileSharing: true,
        integrations: []
      },
      messages: [],
      createdAt: new Date(),
      lastActivity: new Date()
    };

    this.communicationChannels.set(channel.id, channel);

    this.logActivity(teamId, creatorId, 'channel_created', 'channel', channel.id, { name, type });
    this.saveCollaborationData();

    return channel;
  }

  startCall(channelId: string, initiatorId: string): CallSession {
    const channel = this.communicationChannels.get(channelId);
    if (!channel) throw new Error('Channel not found');

    const callSession: CallSession = {
      id: uuidv4(),
      channelId,
      participants: [{
        userId: initiatorId,
        joinedAt: new Date(),
        audioEnabled: true,
        videoEnabled: false,
        screenSharing: false,
        role: 'host'
      }],
      startTime: new Date(),
      status: 'active'
    };

    channel.activeCall = callSession;
    this.broadcastToChannel(channelId, 'call_started', { call: callSession });

    return callSession;
  }

  joinCall(callId: string, userId: string): boolean {
    // Find the call session
    let callSession: CallSession | undefined;
    for (const channel of this.communicationChannels.values()) {
      if (channel.activeCall?.id === callId) {
        callSession = channel.activeCall;
        break;
      }
    }

    if (!callSession) return false;

    const participant: CallParticipant = {
      userId,
      joinedAt: new Date(),
      audioEnabled: true,
      videoEnabled: false,
      screenSharing: false,
      role: 'participant'
    };

    callSession.participants.push(participant);
    this.broadcastToCall(callId, 'participant_joined', { participant });

    return true;
  }

  // Notifications
  configureNotifications(userId: string, teamId: string | undefined, settings: NotificationSettings): void {
    const key = teamId ? `${userId}_${teamId}` : userId;
    this.notificationSettings.set(key, settings);
    this.saveCollaborationData();
  }

  sendNotification(userId: string, type: string, data: any, teamId?: string): void {
    const settings = this.getNotificationSettings(userId, teamId);
    if (!settings) return;

    // Check if notification type is enabled
    if (!settings.preferences.inApp.enabled || !settings.preferences.inApp.types[type]) {
      return;
    }

    // Check quiet hours
    if (this.isQuietHour(settings.preferences.inApp.quietHours)) {
      return;
    }

    // Send notification based on preferences
    this.deliverNotification(userId, type, data, settings);
  }

  // Team Analytics
  async generateTeamAnalytics(teamId: string, period: { start: Date; end: Date }): Promise<TeamAnalytics> {
    const team = this.teams.get(teamId);
    if (!team) throw new Error('Team not found');

    const analytics: TeamAnalytics = {
      teamId,
      period,
      metrics: {
        productivity: await this.calculateTeamProductivity(team, period),
        collaboration: await this.calculateCollaborationMetrics(team, period),
        communication: await this.calculateCommunicationMetrics(team, period),
        projectHealth: await this.calculateProjectHealth(team, period)
      },
      insights: await this.generateTeamInsights(team, period),
      recommendations: await this.generateTeamRecommendations(team, period)
    };

    return analytics;
  }

  // Mentorship Programs
  createMentorshipProgram(teamId: string, mentorId: string, menteeId: string, skills: string[]): MentorshipProgram {
    const team = this.teams.get(teamId);
    if (!team) throw new Error('Team not found');

    const program: MentorshipProgram = {
      id: uuidv4(),
      teamId,
      mentorId,
      menteeId,
      skills,
      goals: skills.map(skill => ({
        id: uuidv4(),
        skill,
        targetLevel: 3,
        currentLevel: 1,
        deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
        milestones: []
      })),
      sessions: [],
      progress: {
        overallProgress: 0,
        skillProgress: Object.fromEntries(skills.map(skill => [skill, 0])),
        sessionsCompleted: 0,
        totalSessions: 12, // 12 sessions over 3 months
        goalsAchieved: 0,
        nextMilestone: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 1 week
      },
      status: 'active',
      startDate: new Date()
    };

    this.mentorshipPrograms.set(program.id, program);
    this.logActivity(teamId, mentorId, 'mentorship_started', 'mentorship', program.id, { menteeId, skills });

    this.saveCollaborationData();
    return program;
  }

  scheduleMentorshipSession(programId: string, schedulerId: string, date: Date, duration: number, topics: string[]): boolean {
    const program = this.mentorshipPrograms.get(programId);
    if (!program || (schedulerId !== program.mentorId && schedulerId !== program.menteeId)) {
      return false;
    }

    const session: MentorshipSession = {
      id: uuidv4(),
      date,
      duration,
      topics,
      notes: '',
      feedback: {
        mentorRating: 0,
        menteeRating: 0,
        mentorComments: '',
        menteeComments: '',
        keyTakeaways: []
      },
      nextSteps: []
    };

    program.sessions.push(session);
    this.notifyUser(program.mentorId, 'mentorship_session_scheduled', { session, mentee: program.menteeId });
    this.notifyUser(program.menteeId, 'mentorship_session_scheduled', { session, mentor: program.mentorId });

    this.saveCollaborationData();
    return true;
  }

  // Private Methods
  private initializeCollaborationService(): void {
    // Set up WebSocket connections for real-time sync
    this.setupWebSocketHandlers();

    // Start presence tracking
    this.startPresenceTracking();

    // Initialize default settings
    this.initializeDefaultSettings();
  }

  private setupWebSocketHandlers(): void {
    // WebSocket connection handling would be implemented here
    // This is a placeholder for real WebSocket setup
  }

  private startPresenceTracking(): void {
    setInterval(() => {
      this.updatePresenceStatuses();
    }, 30000); // Update every 30 seconds
  }

  private updatePresenceStatuses(): void {
    const now = Date.now();
    for (const [userId, presence] of this.presenceTracker) {
      if (now - presence.lastSeen.getTime() > 5 * 60 * 1000) { // 5 minutes
        presence.status = 'away';
      }
      if (now - presence.lastSeen.getTime() > 30 * 60 * 1000) { // 30 minutes
        presence.status = 'offline';
      }
    }
  }

  private initializeDefaultSettings(): void {
    // Initialize default notification settings, etc.
  }

  private getDefaultOwnerPermissions(): Permission[] {
    return [
      { resource: 'tasks', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
      { resource: 'projects', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
      { resource: 'goals', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
      { resource: 'notes', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
      { resource: 'analytics', actions: ['read'] },
      { resource: 'settings', actions: ['create', 'read', 'update', 'delete'] },
      { resource: 'members', actions: ['create', 'read', 'update', 'delete'] }
    ];
  }

  private getDefaultPermissions(role: TeamMember['role']): Permission[] {
    const permissions: Record<TeamMember['role'], Permission[]> = {
      owner: this.getDefaultOwnerPermissions(),
      admin: [
        { resource: 'tasks', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
        { resource: 'projects', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
        { resource: 'goals', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
        { resource: 'notes', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
        { resource: 'analytics', actions: ['read'] },
        { resource: 'settings', actions: ['read', 'update'] },
        { resource: 'members', actions: ['create', 'read', 'update', 'delete'] }
      ],
      member: [
        { resource: 'tasks', actions: ['create', 'read', 'update', 'delete', 'assign'] },
        { resource: 'projects', actions: ['create', 'read', 'update', 'share'] },
        { resource: 'goals', actions: ['create', 'read', 'update'] },
        { resource: 'notes', actions: ['create', 'read', 'update', 'share'] },
        { resource: 'analytics', actions: ['read'] },
        { resource: 'members', actions: ['read'] }
      ],
      viewer: [
        { resource: 'tasks', actions: ['read'] },
        { resource: 'projects', actions: ['read'] },
        { resource: 'goals', actions: ['read'] },
        { resource: 'notes', actions: ['read'] },
        { resource: 'analytics', actions: ['read'] }
      ]
    };

    return permissions[role] || [];
  }

  private getDefaultTeamSettings(): TeamSettings {
    return {
      visibility: 'private',
      allowGuests: false,
      requireApproval: false,
      defaultRole: 'member',
      features: {
        realTimeCollaboration: true,
        fileSharing: true,
        videoCalls: true,
        integrations: true
      }
    };
  }

  private getProjectLeadPermissions(): Permission[] {
    return [
      { resource: 'tasks', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] },
      { resource: 'projects', actions: ['create', 'read', 'update', 'delete', 'share', 'assign'] }
    ];
  }

  private hasPermission(team: Team, userId: string, resource: string, action: string): boolean {
    const member = team.members.find(m => m.userId === userId);
    if (!member) return false;

    return member.permissions.some(p =>
      p.resource === resource && p.actions.includes(action as any)
    );
  }

  private logActivity(teamId: string, userId: string, action: string, resourceType: string, resourceId: string, details: Record<string, any>): void {
    const entry: ActivityLogEntry = {
      id: uuidv4(),
      userId,
      action,
      resourceType,
      resourceId,
      details,
      timestamp: new Date(),
      visibility: 'team',
      metadata: {}
    };

    if (!this.activityLogs.has(teamId)) {
      this.activityLogs.set(teamId, []);
    }

    this.activityLogs.get(teamId)!.push(entry);

    // Keep only last 1000 entries per team
    const logs = this.activityLogs.get(teamId)!;
    if (logs.length > 1000) {
      this.activityLogs.set(teamId, logs.slice(-1000));
    }
  }

  private notifyTeam(teamId: string, event: string, data: any): void {
    const team = this.teams.get(teamId);
    if (!team) return;

    team.members.forEach(member => {
      this.sendNotification(member.userId, event, data, teamId);
    });
  }

  private notifyUser(userId: string, event: string, data: any): void {
    this.sendNotification(userId, event, data);
  }

  private startRealTimeSync(): void {
    // Set up real-time synchronization
    setInterval(() => {
      this.syncRealTimeSessions();
    }, 5000); // Sync every 5 seconds
  }

  private syncRealTimeSessions(): void {
    const now = Date.now();
    for (const [sessionId, session] of this.realTimeSessions) {
      // Clean up inactive sessions
      if (now - session.lastActivity.getTime() > 30 * 60 * 1000) { // 30 minutes
        this.endRealTimeSession(sessionId);
      }
    }
  }

  private endRealTimeSession(sessionId: string): void {
    const session = this.realTimeSessions.get(sessionId);
    if (!session) return;

    session.participants.forEach(participant => {
      this.updatePresence(participant.userId, 'offline');
    });

    this.broadcastToSession(sessionId, 'session_ended', { sessionId });
    this.realTimeSessions.delete(sessionId);
  }

  private broadcastToSession(sessionId: string, event: string, data: any, excludeUsers: string[] = []): void {
    const session = this.realTimeSessions.get(sessionId);
    if (!session) return;

    session.participants
      .filter(p => !excludeUsers.includes(p.userId))
      .forEach(participant => {
        this.sendToUser(participant.userId, event, data);
      });
  }

  private broadcastToChannel(channelId: string, event: string, data: any): void {
    const channel = this.communicationChannels.get(channelId);
    if (!channel) return;

    channel.members.forEach(userId => {
      this.sendToUser(userId, event, data);
    });
  }

  private broadcastToCall(callId: string, event: string, data: any): void {
    // Broadcast to call participants
    for (const channel of this.communicationChannels.values()) {
      if (channel.activeCall?.id === callId) {
        this.broadcastToChannel(channel.id, event, data);
        break;
      }
    }
  }

  private sendToUser(userId: string, event: string, data: any): void {
    // Send message to specific user via WebSocket or other means
    const connection = this.webSocketConnections.get(userId);
    if (connection && connection.readyState === WebSocket.OPEN) {
      connection.send(JSON.stringify({ event, data }));
    }
  }

  private updatePresence(userId: string, status: UserPresence['status'], sessionId?: string): void {
    const presence: UserPresence = {
      userId,
      status,
      lastSeen: new Date(),
      currentSession: sessionId,
      deviceInfo: {} // Would be populated with actual device info
    };

    this.presenceTracker.set(userId, presence);
  }

  private getNotificationSettings(userId: string, teamId?: string): NotificationSettings | undefined {
    const key = teamId ? `${userId}_${teamId}` : userId;
    return this.notificationSettings.get(key);
  }

  private isQuietHour(quietHours: NotificationPreference['quietHours']): boolean {
    if (!quietHours.enabled) return false;

    const now = new Date();
    const currentTime = now.getHours() * 100 + now.getMinutes();
    const startTime = parseInt(quietHours.start.replace(':', ''));
    const endTime = parseInt(quietHours.end.replace(':', ''));

    if (startTime < endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  private deliverNotification(userId: string, type: string, data: any, settings: NotificationSettings): void {
    // Deliver notification based on preferences (email, push, in-app)
    console.log(`Delivering ${type} notification to ${userId}:`, data);
  }

  private async calculateTeamProductivity(team: Team, period: { start: Date; end: Date }): Promise<TeamProductivityMetrics> {
    // Calculate team productivity metrics
    return {
      averageTasksPerMember: 5.2,
      completionRate: 0.85,
      averageCycleTime: 3.5,
      bottleneckIdentification: [],
      workloadDistribution: {
        balanced: true,
        overloadedMembers: [],
        underutilizedMembers: [],
        recommendedAdjustments: []
      }
    };
  }

  private async calculateCollaborationMetrics(team: Team, period: { start: Date; end: Date }): Promise<CollaborationMetrics> {
    // Calculate collaboration metrics
    return {
      crossTeamInteractions: 15,
      knowledgeSharing: 8,
      codeReviews: 12,
      pairProgramming: 6,
      meetingEfficiency: 0.75
    };
  }

  private async calculateCommunicationMetrics(team: Team, period: { start: Date; end: Date }): Promise<CommunicationMetrics> {
    // Calculate communication metrics
    return {
      messagesPerDay: 45,
      responseTime: 2.3,
      activeChannels: 8,
      engagementRate: 0.82,
      sentimentScore: 0.75
    };
  }

  private async calculateProjectHealth(team: Team, period: { start: Date; end: Date }): Promise<ProjectHealthMetrics> {
    // Calculate project health metrics
    return {
      onTimeDelivery: 0.78,
      qualityScore: 0.85,
      riskLevel: 'low',
      velocityTrend: 'improving'
    };
  }

  private async generateTeamInsights(team: Team, period: { start: Date; end: Date }): Promise<TeamInsight[]> {
    // Generate insights based on team analytics
    return [
      {
        id: 'high-productivity',
        type: 'productivity',
        title: 'Team Productivity Above Average',
        description: 'Your team\'s productivity metrics are 15% above industry average',
        impact: 'high',
        confidence: 0.9,
        data: { improvement: 15 },
        actionable: false
      }
    ];
  }

  private async generateTeamRecommendations(team: Team, period: { start: Date; end: Date }): Promise<TeamRecommendation[]> {
    // Generate recommendations for team improvement
    return [
      {
        id: 'increase-collaboration',
        type: 'collaboration',
        title: 'Enhance Cross-Team Collaboration',
        description: 'Implement regular cross-team sync meetings to improve knowledge sharing',
        priority: 'medium',
        effort: 'medium',
        expectedImpact: 0.2,
        implementationSteps: [
          'Schedule bi-weekly cross-team sync meetings',
          'Create shared documentation repository',
          'Implement pair programming sessions'
        ],
        assignees: team.members.filter(m => m.role === 'admin').map(m => m.userId),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    ];
  }

  private getProjectDetails(projectId: string): any {
    // Get project details from database
    return { name: 'Sample Project', description: 'A sample project' };
  }

  // Persistence
  private saveCollaborationData(): void {
    try {
      const data = {
        teams: Array.from(this.teams.entries()),
        sharedProjects: Array.from(this.sharedProjects.entries()),
        realTimeSessions: Array.from(this.realTimeSessions.entries()),
        communicationChannels: Array.from(this.communicationChannels.entries()),
        notificationSettings: Array.from(this.notificationSettings.entries()),
        mentorshipPrograms: Array.from(this.mentorshipPrograms.entries()),
        activityLogs: Array.from(this.activityLogs.entries()),
        presenceTracker: Array.from(this.presenceTracker.entries())
      };

      localStorage.setItem('collaborationServiceData', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save collaboration data:', error);
    }
  }

  private loadCollaborationData(): void {
    try {
      const data = localStorage.getItem('collaborationServiceData');
      if (data) {
        const parsed = JSON.parse(data);

        this.teams = new Map(parsed.teams.map(([id, team]: [string, any]) => [
          id,
          {
            ...team,
            createdAt: new Date(team.createdAt),
            updatedAt: new Date(team.updatedAt)
          }
        ]));

        this.sharedProjects = new Map(parsed.sharedProjects);
        this.realTimeSessions = new Map(parsed.realTimeSessions.map(([id, session]: [string, any]) => [
          id,
          {
            ...session,
            startTime: new Date(session.startTime),
            lastActivity: new Date(session.lastActivity)
          }
        ]));

        this.communicationChannels = new Map(parsed.communicationChannels.map(([id, channel]: [string, any]) => [
          id,
          {
            ...channel,
            createdAt: new Date(channel.createdAt),
            lastActivity: new Date(channel.lastActivity)
          }
        ]));

        this.notificationSettings = new Map(parsed.notificationSettings);
        this.mentorshipPrograms = new Map(parsed.mentorshipPrograms);
        this.activityLogs = new Map(parsed.activityLogs);
        this.presenceTracker = new Map(parsed.presenceTracker);
      }
    } catch (error) {
      console.error('Failed to load collaboration data:', error);
    }
  }

  // Public API Methods
  getTeams(userId: string): Team[] {
    return Array.from(this.teams.values()).filter(team =>
      team.members.some(member => member.userId === userId)
    );
  }

  getTeam(teamId: string): Team | undefined {
    return this.teams.get(teamId);
  }

  getSharedProjects(teamId: string): SharedProject[] {
    return Array.from(this.sharedProjects.values()).filter(project => project.teamId === teamId);
  }

  getRealTimeSessions(teamId: string): RealTimeSession[] {
    return Array.from(this.realTimeSessions.values()).filter(session => {
      // Check if session belongs to team (implementation would vary)
      return true;
    });
  }

  getCommunicationChannels(teamId: string): CommunicationChannel[] {
    return Array.from(this.communicationChannels.values()).filter(channel => channel.teamId === teamId);
  }

  getActivityLog(teamId: string, limit: number = 50): ActivityLogEntry[] {
    const logs = this.activityLogs.get(teamId) || [];
    return logs
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  getUserPresence(userId: string): UserPresence | undefined {
    return this.presenceTracker.get(userId);
  }

  getTeamPresence(teamId: string): UserPresence[] {
    const team = this.teams.get(teamId);
    if (!team) return [];

    return team.members
      .map(member => this.presenceTracker.get(member.userId))
      .filter(presence => presence !== undefined) as UserPresence[];
  }

  exportTeamData(teamId: string): any {
    const team = this.teams.get(teamId);
    if (!team) throw new Error('Team not found');

    return {
      team,
      projects: this.getSharedProjects(teamId),
      channels: this.getCommunicationChannels(teamId),
      activities: this.getActivityLog(teamId, 1000),
      analytics: null // Would be populated with team analytics
    };
  }
}

// Helper interfaces
interface TeamSettings {
  visibility: 'public' | 'private';
  allowGuests: boolean;
  requireApproval: boolean;
  defaultRole: TeamMember['role'];
  features: {
    realTimeCollaboration: boolean;
    fileSharing: boolean;
    videoCalls: boolean;
    integrations: boolean;
  };
}

interface UserPresence {
  userId: string;
  status: 'online' | 'away' | 'offline' | 'busy';
  lastSeen: Date;
  currentSession?: string;
  deviceInfo: Record<string, any>;
}
