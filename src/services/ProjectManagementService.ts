import { Project, Task, TeamMember, ProjectPhase, ProjectRisk, ProjectResource, ProjectBudget, ProjectAnalytics } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { addDays, differenceInDays, format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

export interface ProjectWorkflow {
  id: string;
  name: string;
  description: string;
  phases: ProjectPhase[];
  transitions: Array<{
    from: string;
    to: string;
    conditions: string[];
    automated: boolean;
  }>;
  defaultTaskTemplates: Array<{
    phaseId: string;
    tasks: Array<{
      title: string;
      description: string;
      estimatedDuration: number;
      dependencies: string[];
    }>;
  }>;
}

export interface ProjectCollaboration {
  projectId: string;
  teamMembers: TeamMember[];
  permissions: Record<string, string[]>; // userId -> permissions
  communication: {
    channels: Array<{
      id: string;
      name: string;
      type: 'chat' | 'email' | 'meeting';
      members: string[];
    }>;
    meetings: Array<{
      id: string;
      title: string;
      scheduledAt: Date;
      attendees: string[];
      agenda: string[];
    }>;
  };
  documents: Array<{
    id: string;
    name: string;
    type: string;
    url: string;
    uploadedBy: string;
    uploadedAt: Date;
  }>;
}

export interface ProjectRiskAssessment {
  projectId: string;
  risks: ProjectRisk[];
  mitigationStrategies: Array<{
    riskId: string;
    strategies: Array<{
      id: string;
      description: string;
      effectiveness: number; // 1-10
      cost: number;
      timeline: number; // days
      responsible: string;
    }>;
  }>;
  contingencyPlans: Array<{
    trigger: string;
    response: string;
    responsible: string;
    resources: string[];
  }>;
}

export interface ProjectResourceAllocation {
  projectId: string;
  resources: ProjectResource[];
  allocation: Array<{
    resourceId: string;
    taskId?: string;
    phaseId?: string;
    allocatedHours: number;
    startDate: Date;
    endDate: Date;
    utilization: number; // percentage
  }>;
  conflicts: Array<{
    resourceId: string;
    conflicts: Array<{
      taskId: string;
      startDate: Date;
      endDate: Date;
      overlap: number; // hours
    }>;
  }>;
  optimization: {
    recommendations: string[];
    overallUtilization: number;
    bottleneckResources: string[];
  };
}

export interface ProjectFinancials {
  projectId: string;
  budget: ProjectBudget;
  expenses: Array<{
    id: string;
    category: string;
    description: string;
    amount: number;
    date: Date;
    approvedBy: string;
  }>;
  forecasts: Array<{
    date: Date;
    planned: number;
    actual: number;
    variance: number;
  }>;
  invoices: Array<{
    id: string;
    number: string;
    amount: number;
    status: 'draft' | 'sent' | 'paid' | 'overdue';
    dueDate: Date;
    issuedDate: Date;
  }>;
  profitability: {
    plannedRevenue: number;
    actualRevenue: number;
    plannedCost: number;
    actualCost: number;
    margin: number;
    roi: number;
  };
}

export class ProjectManagementService {
  private projects: Project[] = [];
  private workflows: ProjectWorkflow[] = [];
  private collaborations: Map<string, ProjectCollaboration> = new Map();
  private riskAssessments: Map<string, ProjectRiskAssessment> = new Map();
  private resourceAllocations: Map<string, ProjectResourceAllocation> = new Map();
  private financials: Map<string, ProjectFinancials> = new Map();

  constructor() {
    this.initializeDefaultWorkflows();
    this.loadProjects();
    this.loadWorkflows();
  }

  // Project CRUD operations
  async createProject(
    name: string,
    description: string,
    category: string,
    priority: Project['priority'],
    startDate: Date,
    endDate: Date,
    budget?: number,
    teamMembers?: string[]
  ): Promise<Project> {
    this.validateProjectData({ name, startDate, endDate, budget });

    const project: Project = {
      id: uuidv4(),
      name,
      description,
      category,
      status: 'planning',
      priority,
      startDate,
      endDate,
      progress: 0,
      budget,
      teamMembers: teamMembers || [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.projects.push(project);
    this.saveProjects();

    // Initialize collaboration structure
    this.initializeProjectCollaboration(project.id, teamMembers || []);

    return project;
  }

  async updateProject(
    projectId: string,
    updates: Partial<Pick<Project, 'name' | 'description' | 'category' | 'status' | 'priority' | 'startDate' | 'endDate' | 'progress' | 'budget' | 'teamMembers'>>
  ): Promise<Project | null> {
    const projectIndex = this.projects.findIndex(p => p.id === projectId);
    if (projectIndex === -1) return null;

    const updatedProject = {
      ...this.projects[projectIndex],
      ...updates,
      updatedAt: new Date()
    };

    this.validateProjectData(updatedProject);

    this.projects[projectIndex] = updatedProject;
    this.saveProjects();

    return updatedProject;
  }

  async deleteProject(projectId: string): Promise<boolean> {
    const index = this.projects.findIndex(p => p.id === projectId);
    if (index === -1) return false;

    this.projects.splice(index, 1);

    // Clean up related data
    this.collaborations.delete(projectId);
    this.riskAssessments.delete(projectId);
    this.resourceAllocations.delete(projectId);
    this.financials.delete(projectId);

    this.saveProjects();
    return true;
  }

  getProject(projectId: string): Project | null {
    return this.projects.find(p => p.id === projectId) || null;
  }

  getProjects(options: {
    status?: Project['status'];
    category?: string;
    priority?: Project['priority'];
    limit?: number;
    offset?: number;
    sortBy?: 'createdAt' | 'updatedAt' | 'startDate' | 'endDate' | 'progress';
    sortOrder?: 'asc' | 'desc';
  } = {}): Project[] {
    const {
      status,
      category,
      priority,
      limit = 50,
      offset = 0,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = options;

    let filtered = [...this.projects];

    if (status) filtered = filtered.filter(p => p.status === status);
    if (category) filtered = filtered.filter(p => p.category === category);
    if (priority) filtered = filtered.filter(p => p.priority === priority);

    // Sort
    filtered.sort((a, b) => {
      let aVal: any = a[sortBy];
      let bVal: any = b[sortBy];

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered.slice(offset, offset + limit);
  }

  // Project workflow management
  async applyWorkflow(projectId: string, workflowId: string): Promise<boolean> {
    const project = this.getProject(projectId);
    const workflow = this.workflows.find(w => w.id === workflowId);

    if (!project || !workflow) return false;

    // Create phases for the project
    const projectPhases = workflow.phases.map(phase => ({
      ...phase,
      id: uuidv4(),
      projectId,
      status: 'pending' as const,
      progress: 0,
      tasks: []
    }));

    // Apply default tasks from workflow
    workflow.defaultTaskTemplates.forEach(template => {
      const phase = projectPhases.find(p => p.id === template.phaseId);
      if (phase) {
        template.tasks.forEach(taskTemplate => {
          // In real implementation, this would create actual tasks
          console.log(`Creating task: ${taskTemplate.title} for phase: ${phase.name}`);
        });
      }
    });

    // Update project with workflow information
    await this.updateProject(projectId, { /* workflowId, phases: projectPhases */ });

    return true;
  }

  getProjectWorkflows(): ProjectWorkflow[] {
    return [...this.workflows];
  }

  // Project collaboration
  getProjectCollaboration(projectId: string): ProjectCollaboration | null {
    return this.collaborations.get(projectId) || null;
  }

  async addTeamMember(projectId: string, userId: string, role: TeamMember['role']): Promise<boolean> {
    const collaboration = this.collaborations.get(projectId);
    if (!collaboration) return false;

    const existingMember = collaboration.teamMembers.find(m => m.userId === userId);
    if (existingMember) {
      existingMember.role = role;
    } else {
      collaboration.teamMembers.push({
        userId,
        role,
        joinedAt: new Date(),
        permissions: this.getDefaultPermissions(role)
      });
    }

    this.saveCollaborations();
    return true;
  }

  async removeTeamMember(projectId: string, userId: string): Promise<boolean> {
    const collaboration = this.collaborations.get(projectId);
    if (!collaboration) return false;

    const index = collaboration.teamMembers.findIndex(m => m.userId === userId);
    if (index === -1) return false;

    collaboration.teamMembers.splice(index, 1);
    this.saveCollaborations();
    return true;
  }

  // Project risk management
  getProjectRiskAssessment(projectId: string): ProjectRiskAssessment | null {
    return this.riskAssessments.get(projectId) || null;
  }

  async addProjectRisk(
    projectId: string,
    title: string,
    description: string,
    probability: ProjectRisk['probability'],
    impact: ProjectRisk['impact'],
    category: string
  ): Promise<ProjectRisk | null> {
    const assessment = this.riskAssessments.get(projectId);
    if (!assessment) return null;

    const risk: ProjectRisk = {
      id: uuidv4(),
      title,
      description,
      probability,
      impact,
      category,
      status: 'identified',
      mitigationPlan: '',
      owner: '',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    assessment.risks.push(risk);
    this.saveRiskAssessments();

    return risk;
  }

  // Project resource management
  getProjectResourceAllocation(projectId: string): ProjectResourceAllocation | null {
    return this.resourceAllocations.get(projectId) || null;
  }

  async allocateResource(
    projectId: string,
    resourceId: string,
    taskId: string,
    hours: number,
    startDate: Date,
    endDate: Date
  ): Promise<boolean> {
    const allocation = this.resourceAllocations.get(projectId);
    if (!allocation) return false;

    const existingAllocation = allocation.allocation.find(a =>
      a.resourceId === resourceId && a.taskId === taskId
    );

    if (existingAllocation) {
      existingAllocation.allocatedHours = hours;
      existingAllocation.startDate = startDate;
      existingAllocation.endDate = endDate;
    } else {
      allocation.allocation.push({
        resourceId,
        taskId,
        allocatedHours: hours,
        startDate,
        endDate,
        utilization: 0
      });
    }

    this.calculateResourceConflicts(projectId);
    this.saveResourceAllocations();

    return true;
  }

  // Project financial management
  getProjectFinancials(projectId: string): ProjectFinancials | null {
    return this.financials.get(projectId) || null;
  }

  async addExpense(
    projectId: string,
    category: string,
    description: string,
    amount: number,
    approvedBy: string
  ): Promise<boolean> {
    const financials = this.financials.get(projectId);
    if (!financials) return false;

    financials.expenses.push({
      id: uuidv4(),
      category,
      description,
      amount,
      date: new Date(),
      approvedBy
    });

    this.saveFinancials();
    return true;
  }

  // Project analytics
  generateProjectAnalytics(projectId: string): ProjectAnalytics | null {
    const project = this.getProject(projectId);
    if (!project) return null;

    const collaboration = this.collaborations.get(projectId);
    const riskAssessment = this.riskAssessments.get(projectId);
    const resourceAllocation = this.resourceAllocations.get(projectId);
    const financials = this.financials.get(projectId);

    const analytics: ProjectAnalytics = {
      projectId,
      timeline: {
        plannedStart: project.startDate,
        plannedEnd: project.endDate,
        actualStart: project.createdAt,
        actualEnd: project.status === 'completed' ? project.updatedAt : undefined,
        delay: this.calculateProjectDelay(project)
      },
      budget: {
        planned: project.budget || 0,
        spent: financials?.expenses.reduce((sum, exp) => sum + exp.amount, 0) || 0,
        remaining: (project.budget || 0) - (financials?.expenses.reduce((sum, exp) => sum + exp.amount, 0) || 0)
      },
      resources: {
        totalMembers: collaboration?.teamMembers.length || 0,
        activeMembers: collaboration?.teamMembers.filter(m => m.role !== 'viewer').length || 0,
        utilization: resourceAllocation?.optimization.overallUtilization || 0
      },
      risks: {
        totalRisks: riskAssessment?.risks.length || 0,
        highRisks: riskAssessment?.risks.filter(r => r.impact === 'high').length || 0,
        mitigatedRisks: riskAssessment?.risks.filter(r => r.status === 'mitigated').length || 0
      },
      quality: {
        completedTasks: 0, // Would be calculated from actual tasks
        onTimeDelivery: 0,
        defectRate: 0
      },
      communication: {
        totalMessages: 0, // Would be calculated from actual communication data
        activeChannels: collaboration?.communication.channels.length || 0,
        meetingFrequency: 0
      },
      generatedAt: new Date()
    };

    return analytics;
  }

  // Bulk operations
  async bulkUpdateProjectStatus(projectIds: string[], status: Project['status']): Promise<number> {
    let updatedCount = 0;

    for (const projectId of projectIds) {
      const updated = await this.updateProject(projectId, { status });
      if (updated) updatedCount++;
    }

    return updatedCount;
  }

  async archiveCompletedProjects(): Promise<number> {
    const completedProjects = this.projects.filter(p => p.status === 'completed');

    // In real implementation, this would move projects to archive
    // For now, just return count
    return completedProjects.length;
  }

  // Project templates and workflows
  createWorkflow(
    name: string,
    description: string,
    phases: ProjectPhase[],
    transitions: ProjectWorkflow['transitions'],
    defaultTaskTemplates: ProjectWorkflow['defaultTaskTemplates']
  ): ProjectWorkflow {
    const workflow: ProjectWorkflow = {
      id: uuidv4(),
      name,
      description,
      phases,
      transitions,
      defaultTaskTemplates
    };

    this.workflows.push(workflow);
    this.saveWorkflows();

    return workflow;
  }

  // Private helper methods
  private validateProjectData(project: Partial<Project>): void {
    if (!project.name || project.name.trim().length === 0) {
      throw new Error('Project name is required');
    }

    if (project.name.length > 100) {
      throw new Error('Project name must be less than 100 characters');
    }

    if (project.startDate && project.endDate && project.endDate <= project.startDate) {
      throw new Error('End date must be after start date');
    }

    if (project.budget && project.budget < 0) {
      throw new Error('Budget cannot be negative');
    }

    if (project.progress !== undefined && (project.progress < 0 || project.progress > 100)) {
      throw new Error('Progress must be between 0 and 100');
    }
  }

  private initializeProjectCollaboration(projectId: string, teamMembers: string[]): void {
    const collaboration: ProjectCollaboration = {
      projectId,
      teamMembers: teamMembers.map(userId => ({
        userId,
        role: 'member' as const,
        joinedAt: new Date(),
        permissions: this.getDefaultPermissions('member')
      })),
      permissions: {},
      communication: {
        channels: [],
        meetings: []
      },
      documents: []
    };

    // Set up default permissions
    teamMembers.forEach(userId => {
      collaboration.permissions[userId] = this.getDefaultPermissions('member');
    });

    this.collaborations.set(projectId, collaboration);
    this.saveCollaborations();

    // Initialize other project structures
    this.initializeProjectRiskAssessment(projectId);
    this.initializeProjectResourceAllocation(projectId);
    this.initializeProjectFinancials(projectId);
  }

  private getDefaultPermissions(role: TeamMember['role']): string[] {
    switch (role) {
      case 'owner':
        return ['read', 'write', 'delete', 'manage_team', 'manage_budget', 'approve_expenses'];
      case 'manager':
        return ['read', 'write', 'manage_team', 'approve_expenses'];
      case 'member':
        return ['read', 'write'];
      case 'viewer':
        return ['read'];
      default:
        return ['read'];
    }
  }

  private initializeProjectRiskAssessment(projectId: string): void {
    const assessment: ProjectRiskAssessment = {
      projectId,
      risks: [],
      mitigationStrategies: [],
      contingencyPlans: []
    };

    this.riskAssessments.set(projectId, assessment);
    this.saveRiskAssessments();
  }

  private initializeProjectResourceAllocation(projectId: string): void {
    const allocation: ProjectResourceAllocation = {
      projectId,
      resources: [],
      allocation: [],
      conflicts: [],
      optimization: {
        recommendations: [],
        overallUtilization: 0,
        bottleneckResources: []
      }
    };

    this.resourceAllocations.set(projectId, allocation);
    this.saveResourceAllocations();
  }

  private initializeProjectFinancials(projectId: string): void {
    const project = this.getProject(projectId);
    if (!project) return;

    const financials: ProjectFinancials = {
      projectId,
      budget: {
        total: project.budget || 0,
        allocated: 0,
        spent: 0,
        remaining: project.budget || 0
      },
      expenses: [],
      forecasts: [],
      invoices: [],
      profitability: {
        plannedRevenue: 0,
        actualRevenue: 0,
        plannedCost: project.budget || 0,
        actualCost: 0,
        margin: 0,
        roi: 0
      }
    };

    this.financials.set(projectId, financials);
    this.saveFinancials();
  }

  private calculateProjectDelay(project: Project): number {
    if (!project.endDate) return 0;

    const expectedEndDate = project.endDate;
    const actualEndDate = project.status === 'completed' ? project.updatedAt : new Date();

    return differenceInDays(actualEndDate, expectedEndDate);
  }

  private calculateResourceConflicts(projectId: string): void {
    const allocation = this.resourceAllocations.get(projectId);
    if (!allocation) return;

    // Simple conflict detection - check for overlapping allocations
    const conflicts: ProjectResourceAllocation['conflicts'] = [];

    allocation.resources.forEach(resource => {
      const resourceAllocations = allocation.allocation.filter(a => a.resourceId === resource.id);

      // Check for overlaps
      const resourceConflicts = [];
      for (let i = 0; i < resourceAllocations.length; i++) {
        for (let j = i + 1; j < resourceAllocations.length; j++) {
          const alloc1 = resourceAllocations[i];
          const alloc2 = resourceAllocations[j];

          if (this.allocationsOverlap(alloc1, alloc2)) {
            resourceConflicts.push({
              taskId: alloc2.taskId!,
              startDate: alloc2.startDate,
              endDate: alloc2.endDate,
              overlap: this.calculateOverlapHours(alloc1, alloc2)
            });
          }
        }
      }

      if (resourceConflicts.length > 0) {
        conflicts.push({
          resourceId: resource.id,
          conflicts: resourceConflicts
        });
      }
    });

    allocation.conflicts = conflicts;
  }

  private allocationsOverlap(alloc1: any, alloc2: any): boolean {
    return alloc1.startDate < alloc2.endDate && alloc2.startDate < alloc1.endDate;
  }

  private calculateOverlapHours(alloc1: any, alloc2: any): number {
    const overlapStart = new Date(Math.max(alloc1.startDate.getTime(), alloc2.startDate.getTime()));
    const overlapEnd = new Date(Math.min(alloc1.endDate.getTime(), alloc2.endDate.getTime()));

    const overlapMs = overlapEnd.getTime() - overlapStart.getTime();
    return Math.max(0, overlapMs / (1000 * 60 * 60)); // Convert to hours
  }

  private initializeDefaultWorkflows(): void {
    const workflows: ProjectWorkflow[] = [
      {
        id: 'agile-software-development',
        name: 'Agile Software Development',
        description: 'Standard agile workflow for software development projects',
        phases: [
          {
            id: 'planning',
            name: 'Planning',
            description: 'Project planning and requirements gathering',
            order: 1,
            estimatedDuration: 14,
            deliverables: ['Requirements Document', 'Project Plan'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'design',
            name: 'Design',
            description: 'System design and architecture',
            order: 2,
            estimatedDuration: 10,
            deliverables: ['System Design', 'UI/UX Mockups'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'development',
            name: 'Development',
            description: 'Implementation and coding',
            order: 3,
            estimatedDuration: 45,
            deliverables: ['Working Software', 'Unit Tests'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'testing',
            name: 'Testing',
            description: 'Quality assurance and testing',
            order: 4,
            estimatedDuration: 14,
            deliverables: ['Test Reports', 'Bug Fixes'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'deployment',
            name: 'Deployment',
            description: 'Production deployment and release',
            order: 5,
            estimatedDuration: 7,
            deliverables: ['Deployed Application', 'Release Notes'],
            status: 'pending',
            progress: 0,
            tasks: []
          }
        ],
        transitions: [
          { from: 'planning', to: 'design', conditions: ['requirements_approved'], automated: false },
          { from: 'design', to: 'development', conditions: ['design_approved'], automated: false },
          { from: 'development', to: 'testing', conditions: ['code_complete'], automated: false },
          { from: 'testing', to: 'deployment', conditions: ['tests_passed'], automated: false },
          { from: 'deployment', to: 'completed', conditions: ['deployed_successfully'], automated: false }
        ],
        defaultTaskTemplates: [
          {
            phaseId: 'planning',
            tasks: [
              {
                title: 'Gather requirements',
                description: 'Meet with stakeholders to gather project requirements',
                estimatedDuration: 8,
                dependencies: []
              },
              {
                title: 'Create project plan',
                description: 'Develop detailed project plan with timeline and milestones',
                estimatedDuration: 16,
                dependencies: ['gather-requirements']
              }
            ]
          },
          {
            phaseId: 'design',
            tasks: [
              {
                title: 'Create system architecture',
                description: 'Design the overall system architecture',
                estimatedDuration: 12,
                dependencies: []
              },
              {
                title: 'Design user interface',
                description: 'Create UI/UX designs and mockups',
                estimatedDuration: 20,
                dependencies: ['system-architecture']
              }
            ]
          }
        ]
      },
      {
        id: 'marketing-campaign',
        name: 'Marketing Campaign',
        description: 'Workflow for planning and executing marketing campaigns',
        phases: [
          {
            id: 'strategy',
            name: 'Strategy',
            description: 'Campaign strategy and planning',
            order: 1,
            estimatedDuration: 7,
            deliverables: ['Campaign Strategy', 'Target Audience Analysis'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'content-creation',
            name: 'Content Creation',
            description: 'Create campaign content and materials',
            order: 2,
            estimatedDuration: 14,
            deliverables: ['Marketing Materials', 'Content Calendar'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'execution',
            name: 'Execution',
            description: 'Run the marketing campaign',
            order: 3,
            estimatedDuration: 21,
            deliverables: ['Campaign Launch', 'Performance Monitoring'],
            status: 'pending',
            progress: 0,
            tasks: []
          },
          {
            id: 'analysis',
            name: 'Analysis',
            description: 'Analyze campaign results and ROI',
            order: 4,
            estimatedDuration: 7,
            deliverables: ['Campaign Report', 'ROI Analysis'],
            status: 'pending',
            progress: 0,
            tasks: []
          }
        ],
        transitions: [
          { from: 'strategy', to: 'content-creation', conditions: ['strategy_approved'], automated: false },
          { from: 'content-creation', to: 'execution', conditions: ['content_ready'], automated: false },
          { from: 'execution', to: 'analysis', conditions: ['campaign_complete'], automated: false },
          { from: 'analysis', to: 'completed', conditions: ['report_complete'], automated: false }
        ],
        defaultTaskTemplates: []
      }
    ];

    this.workflows = workflows;
    this.saveWorkflows();
  }

  // Persistence methods
  private saveProjects(): void {
    try {
      localStorage.setItem('projects', JSON.stringify(this.projects));
    } catch (error) {
      console.error('Failed to save projects:', error);
    }
  }

  private loadProjects(): void {
    try {
      const data = localStorage.getItem('projects');
      if (data) {
        const parsed = JSON.parse(data);
        this.projects = parsed.map((project: any) => ({
          ...project,
          startDate: new Date(project.startDate),
          endDate: new Date(project.endDate),
          createdAt: new Date(project.createdAt),
          updatedAt: new Date(project.updatedAt)
        }));
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
      this.projects = [];
    }
  }

  private saveWorkflows(): void {
    try {
      localStorage.setItem('projectWorkflows', JSON.stringify(this.workflows));
    } catch (error) {
      console.error('Failed to save workflows:', error);
    }
  }

  private loadWorkflows(): void {
    try {
      const data = localStorage.getItem('projectWorkflows');
      if (data) {
        this.workflows = JSON.parse(data);
      }
    } catch (error) {
      console.error('Failed to load workflows:', error);
      this.workflows = [];
    }
  }

  private saveCollaborations(): void {
    try {
      const collaborationsData = Array.from(this.collaborations.entries());
      localStorage.setItem('projectCollaborations', JSON.stringify(collaborationsData));
    } catch (error) {
      console.error('Failed to save collaborations:', error);
    }
  }

  private saveRiskAssessments(): void {
    try {
      const assessmentsData = Array.from(this.riskAssessments.entries());
      localStorage.setItem('projectRiskAssessments', JSON.stringify(assessmentsData));
    } catch (error) {
      console.error('Failed to save risk assessments:', error);
    }
  }

  private saveResourceAllocations(): void {
    try {
      const allocationsData = Array.from(this.resourceAllocations.entries());
      localStorage.setItem('projectResourceAllocations', JSON.stringify(allocationsData));
    } catch (error) {
      console.error('Failed to save resource allocations:', error);
    }
  }

  private saveFinancials(): void {
    try {
      const financialsData = Array.from(this.financials.entries());
      localStorage.setItem('projectFinancials', JSON.stringify(financialsData));
    } catch (error) {
      console.error('Failed to save financials:', error);
    }
  }
}