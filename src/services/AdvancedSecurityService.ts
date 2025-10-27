import { EventEmitter } from 'events';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface UserCredentials {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  salt: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
  lastLogin?: Date;
  loginAttempts: number;
  lockoutUntil?: Date;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  refreshToken: string;
  createdAt: Date;
  expiresAt: Date;
  ipAddress: string;
  userAgent: string;
  isActive: boolean;
}

export interface SecurityPolicy {
  id: string;
  name: string;
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumbers: boolean;
  passwordRequireSymbols: boolean;
  maxLoginAttempts: number;
  lockoutDuration: number; // in minutes
  sessionTimeout: number; // in minutes
  requireTwoFactor: boolean;
  allowedIPs?: string[];
  blockedIPs?: string[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  userId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  ipAddress: string;
  userAgent: string;
  success: boolean;
  details?: any;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface EncryptionKey {
  id: string;
  algorithm: string;
  key: Buffer;
  iv?: Buffer;
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
  usageCount: number;
  maxUsage?: number;
}

export interface SecurityAlert {
  id: string;
  timestamp: Date;
  type: 'suspicious_login' | 'brute_force' | 'unusual_activity' | 'data_breach' | 'policy_violation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  ipAddress: string;
  description: string;
  details: any;
  resolved: boolean;
  resolvedAt?: Date;
  resolvedBy?: string;
}

export interface AccessControlRule {
  id: string;
  resource: string;
  action: string;
  conditions: AccessCondition[];
  effect: 'allow' | 'deny';
  priority: number;
}

export interface AccessCondition {
  field: string;
  operator: 'eq' | 'neq' | 'in' | 'nin' | 'gt' | 'lt' | 'gte' | 'lte' | 'regex';
  value: any;
}

export interface DataClassification {
  level: 'public' | 'internal' | 'confidential' | 'restricted';
  encryptionRequired: boolean;
  retentionPeriod: number; // in days
  accessRoles: string[];
  auditRequired: boolean;
}

export class AdvancedSecurityService extends EventEmitter {
  private users: Map<string, UserCredentials> = new Map();
  private sessions: Map<string, Session> = new Map();
  private securityPolicies: Map<string, SecurityPolicy> = new Map();
  private auditLogs: AuditLogEntry[] = [];
  private encryptionKeys: Map<string, EncryptionKey> = new Map();
  private securityAlerts: SecurityAlert[] = [];
  private accessControlRules: AccessControlRule[] = [];
  private dataClassifications: Map<string, DataClassification> = new Map();

  private readonly SALT_ROUNDS = 12;
  private readonly TOKEN_LENGTH = 32;
  private readonly SESSION_TIMEOUT = 60 * 60 * 1000; // 1 hour
  private readonly MAX_AUDIT_LOGS = 10000;

  constructor() {
    super();
    this.initializeDefaultSecurityPolicy();
    this.initializeAccessControlRules();
    this.initializeDataClassifications();
    this.startSecurityMonitoring();
  }

  private initializeDefaultSecurityPolicy(): void {
    const defaultPolicy: SecurityPolicy = {
      id: 'default',
      name: 'Default Security Policy',
      passwordMinLength: 8,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSymbols: true,
      maxLoginAttempts: 5,
      lockoutDuration: 30,
      sessionTimeout: 60,
      requireTwoFactor: false
    };

    this.securityPolicies.set('default', defaultPolicy);
  }

  private initializeAccessControlRules(): void {
    // Default access control rules
    this.accessControlRules = [
      {
        id: 'admin_full_access',
        resource: '*',
        action: '*',
        conditions: [{ field: 'role', operator: 'eq', value: 'admin' }],
        effect: 'allow',
        priority: 100
      },
      {
        id: 'user_own_data',
        resource: 'user',
        action: '*',
        conditions: [{ field: 'userId', operator: 'eq', value: '{currentUserId}' }],
        effect: 'allow',
        priority: 50
      },
      {
        id: 'user_read_public',
        resource: '*',
        action: 'read',
        conditions: [{ field: 'classification', operator: 'eq', value: 'public' }],
        effect: 'allow',
        priority: 25
      },
      {
        id: 'deny_all',
        resource: '*',
        action: '*',
        conditions: [],
        effect: 'deny',
        priority: 0
      }
    ];
  }

  private initializeDataClassifications(): void {
    this.dataClassifications.set('public', {
      level: 'public',
      encryptionRequired: false,
      retentionPeriod: 365,
      accessRoles: ['*'],
      auditRequired: false
    });

    this.dataClassifications.set('internal', {
      level: 'internal',
      encryptionRequired: false,
      retentionPeriod: 2555, // 7 years
      accessRoles: ['user', 'admin'],
      auditRequired: true
    });

    this.dataClassifications.set('confidential', {
      level: 'confidential',
      encryptionRequired: true,
      retentionPeriod: 2555,
      accessRoles: ['admin', 'manager'],
      auditRequired: true
    });

    this.dataClassifications.set('restricted', {
      level: 'restricted',
      encryptionRequired: true,
      retentionPeriod: 2555,
      accessRoles: ['admin'],
      auditRequired: true
    });
  }

  private startSecurityMonitoring(): void {
    // Monitor for security threats
    setInterval(() => {
      this.monitorBruteForceAttempts();
      this.monitorUnusualActivity();
      this.rotateEncryptionKeys();
    }, 60000); // Check every minute

    // Clean up expired sessions
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 300000); // Clean up every 5 minutes
  }

  async createUser(username: string, email: string, password: string, roles: string[] = ['user']): Promise<string> {
    // Validate password against policy
    const policy = this.securityPolicies.get('default')!;
    this.validatePassword(password, policy);

    // Check if user already exists
    if (this.findUserByUsername(username) || this.findUserByEmail(email)) {
      throw new Error('User already exists');
    }

    const userId = this.generateId();
    const salt = this.generateSalt();
    const passwordHash = await this.hashPassword(password, salt);

    const user: UserCredentials = {
      id: userId,
      username,
      email,
      passwordHash,
      salt,
      roles,
      permissions: this.calculatePermissions(roles),
      isActive: true,
      loginAttempts: 0,
      twoFactorEnabled: false
    };

    this.users.set(userId, user);

    this.logAuditEvent({
      userId,
      action: 'user_created',
      resource: 'user',
      resourceId: userId,
      success: true,
      severity: 'medium'
    });

    this.emit('userCreated', { userId, username, email });
    return userId;
  }

  async authenticateUser(usernameOrEmail: string, password: string, ipAddress: string, userAgent: string): Promise<Session | null> {
    const user = this.findUserByUsername(usernameOrEmail) || this.findUserByEmail(usernameOrEmail);

    if (!user) {
      this.logFailedLogin(usernameOrEmail, ipAddress, userAgent, 'user_not_found');
      return null;
    }

    // Check if account is locked
    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      this.logFailedLogin(usernameOrEmail, ipAddress, userAgent, 'account_locked');
      return null;
    }

    // Verify password
    const isValidPassword = await this.verifyPassword(password, user.passwordHash, user.salt);

    if (!isValidPassword) {
      user.loginAttempts++;
      await this.handleFailedLogin(user, ipAddress, userAgent);
      return null;
    }

    // Reset login attempts on successful login
    user.loginAttempts = 0;
    user.lockoutUntil = undefined;
    user.lastLogin = new Date();

    // Check if 2FA is required
    const policy = this.securityPolicies.get('default')!;
    if (policy.requireTwoFactor || user.twoFactorEnabled) {
      // In a real implementation, this would trigger 2FA verification
      // For now, we'll assume 2FA is handled elsewhere
    }

    // Create session
    const session = this.createSession(user.id, ipAddress, userAgent);

    this.logAuditEvent({
      userId: user.id,
      action: 'login_successful',
      resource: 'session',
      resourceId: session.id,
      ipAddress,
      userAgent,
      success: true,
      severity: 'low'
    });

    this.emit('userAuthenticated', { userId: user.id, sessionId: session.id });
    return session;
  }

  private findUserByUsername(username: string): UserCredentials | null {
    for (const user of this.users.values()) {
      if (user.username === username) return user;
    }
    return null;
  }

  private findUserByEmail(email: string): UserCredentials | null {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  private validatePassword(password: string, policy: SecurityPolicy): void {
    if (password.length < policy.passwordMinLength) {
      throw new Error(`Password must be at least ${policy.passwordMinLength} characters long`);
    }

    if (policy.passwordRequireUppercase && !/[A-Z]/.test(password)) {
      throw new Error('Password must contain at least one uppercase letter');
    }

    if (policy.passwordRequireLowercase && !/[a-z]/.test(password)) {
      throw new Error('Password must contain at least one lowercase letter');
    }

    if (policy.passwordRequireNumbers && !/\d/.test(password)) {
      throw new Error('Password must contain at least one number');
    }

    if (policy.passwordRequireSymbols && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      throw new Error('Password must contain at least one symbol');
    }
  }

  private async hashPassword(password: string, salt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      crypto.scrypt(password, salt, 64, (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey.toString('hex'));
      });
    });
  }

  private async verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
    const hashedPassword = await this.hashPassword(password, salt);
    return crypto.timingSafeEqual(Buffer.from(hashedPassword, 'hex'), Buffer.from(hash, 'hex'));
  }

  private async handleFailedLogin(user: UserCredentials, ipAddress: string, userAgent: string): Promise<void> {
    const policy = this.securityPolicies.get('default')!;

    if (user.loginAttempts >= policy.maxLoginAttempts) {
      user.lockoutUntil = new Date(Date.now() + policy.lockoutDuration * 60 * 1000);

      this.createSecurityAlert({
        type: 'brute_force',
        severity: 'high',
        userId: user.id,
        ipAddress,
        description: `Multiple failed login attempts for user ${user.username}`,
        details: { attempts: user.loginAttempts, lockoutUntil: user.lockoutUntil }
      });
    }

    this.logFailedLogin(user.username, ipAddress, userAgent, 'invalid_password');
  }

  private logFailedLogin(identifier: string, ipAddress: string, userAgent: string, reason: string): void {
    this.logAuditEvent({
      action: 'login_failed',
      resource: 'authentication',
      ipAddress,
      userAgent,
      success: false,
      severity: 'medium',
      details: { identifier, reason }
    });
  }

  private createSession(userId: string, ipAddress: string, userAgent: string): Session {
    const session: Session = {
      id: this.generateId(),
      userId,
      token: this.generateToken(),
      refreshToken: this.generateToken(),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + this.SESSION_TIMEOUT),
      ipAddress,
      userAgent,
      isActive: true
    };

    this.sessions.set(session.id, session);
    return session;
  }

  private generateToken(): string {
    return crypto.randomBytes(this.TOKEN_LENGTH).toString('hex');
  }

  private generateSalt(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private generateId(): string {
    return `sec_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  async validateSession(sessionId: string, ipAddress?: string, userAgent?: string): Promise<UserCredentials | null> {
    const session = this.sessions.get(sessionId);

    if (!session || !session.isActive) {
      return null;
    }

    if (session.expiresAt < new Date()) {
      session.isActive = false;
      return null;
    }

    // Check IP consistency (optional security feature)
    if (ipAddress && session.ipAddress !== ipAddress) {
      this.createSecurityAlert({
        type: 'suspicious_login',
        severity: 'medium',
        userId: session.userId,
        ipAddress,
        description: 'Session accessed from different IP address',
        details: { originalIP: session.ipAddress, currentIP: ipAddress }
      });
    }

    const user = this.users.get(session.userId);
    return user || null;
  }

  async revokeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.isActive = false;

      this.logAuditEvent({
        userId: session.userId,
        action: 'session_revoked',
        resource: 'session',
        resourceId: sessionId,
        success: true,
        severity: 'low'
      });
    }
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');

    // Verify old password
    const isValidOldPassword = await this.verifyPassword(oldPassword, user.passwordHash, user.salt);
    if (!isValidOldPassword) {
      throw new Error('Invalid old password');
    }

    // Validate new password
    const policy = this.securityPolicies.get('default')!;
    this.validatePassword(newPassword, policy);

    // Update password
    const salt = this.generateSalt();
    const passwordHash = await this.hashPassword(newPassword, salt);

    user.passwordHash = passwordHash;
    user.salt = salt;
    user.loginAttempts = 0;
    user.lockoutUntil = undefined;

    this.logAuditEvent({
      userId,
      action: 'password_changed',
      resource: 'user',
      resourceId: userId,
      success: true,
      severity: 'medium'
    });

    this.emit('passwordChanged', { userId });
  }

  async checkPermission(userId: string, resource: string, action: string, context: any = {}): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user || !user.isActive) return false;

    // Add user context
    context.currentUserId = userId;
    context.roles = user.roles;
    context.permissions = user.permissions;

    // Evaluate access control rules
    const applicableRules = this.accessControlRules
      .filter(rule => this.matchesResource(rule, resource) && this.matchesAction(rule, action))
      .sort((a, b) => b.priority - a.priority);

    for (const rule of applicableRules) {
      if (this.evaluateConditions(rule.conditions, context)) {
        return rule.effect === 'allow';
      }
    }

    return false;
  }

  private matchesResource(rule: AccessControlRule, resource: string): boolean {
    return rule.resource === '*' || rule.resource === resource;
  }

  private matchesAction(rule: AccessControlRule, action: string): boolean {
    return rule.action === '*' || rule.action === action;
  }

  private evaluateConditions(conditions: AccessCondition[], context: any): boolean {
    for (const condition of conditions) {
      const value = this.getContextValue(context, condition.field);
      if (!this.evaluateCondition(value, condition)) {
        return false;
      }
    }
    return true;
  }

  private getContextValue(context: any, field: string): any {
    return field.split('.').reduce((obj, key) => obj?.[key], context);
  }

  private evaluateCondition(value: any, condition: AccessCondition): boolean {
    switch (condition.operator) {
      case 'eq': return value === condition.value;
      case 'neq': return value !== condition.value;
      case 'in': return Array.isArray(condition.value) && condition.value.includes(value);
      case 'nin': return Array.isArray(condition.value) && !condition.value.includes(value);
      case 'gt': return value > condition.value;
      case 'lt': return value < condition.value;
      case 'gte': return value >= condition.value;
      case 'lte': return value <= condition.value;
      case 'regex': return new RegExp(condition.value).test(String(value));
      default: return false;
    }
  }

  private calculatePermissions(roles: string[]): string[] {
    const permissions: string[] = [];

    // Role-based permissions (simplified)
    if (roles.includes('admin')) {
      permissions.push('create', 'read', 'update', 'delete', 'manage_users', 'view_audit_logs');
    }

    if (roles.includes('manager')) {
      permissions.push('create', 'read', 'update', 'delete', 'manage_team');
    }

    if (roles.includes('user')) {
      permissions.push('create', 'read', 'update');
    }

    return permissions;
  }

  async encryptData(data: any, classification: string = 'internal'): Promise<{ encrypted: string; keyId: string }> {
    const dataClass = this.dataClassifications.get(classification);
    if (!dataClass?.encryptionRequired) {
      return { encrypted: JSON.stringify(data), keyId: '' };
    }

    const key = this.getActiveEncryptionKey();
    const algorithm = key.algorithm;
    const cipher = crypto.createCipher(algorithm, key.key);

    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return { encrypted, keyId: key.id };
  }

  async decryptData(encryptedData: string, keyId: string): Promise<any> {
    if (!keyId) {
      return JSON.parse(encryptedData);
    }

    const key = this.encryptionKeys.get(keyId);
    if (!key) throw new Error('Encryption key not found');

    const algorithm = key.algorithm;
    const decipher = crypto.createDecipher(algorithm, key.key);

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return JSON.parse(decrypted);
  }

  private getActiveEncryptionKey(): EncryptionKey {
    for (const key of this.encryptionKeys.values()) {
      if (key.isActive && (!key.expiresAt || key.expiresAt > new Date())) {
        key.usageCount++;
        return key;
      }
    }

    // Create new key if none available
    return this.createEncryptionKey();
  }

  private createEncryptionKey(): EncryptionKey {
    const key: EncryptionKey = {
      id: this.generateId(),
      algorithm: 'aes-256-cbc',
      key: crypto.randomBytes(32),
      iv: crypto.randomBytes(16),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      isActive: true,
      usageCount: 0
    };

    this.encryptionKeys.set(key.id, key);
    return key;
  }

  private rotateEncryptionKeys(): void {
    const now = new Date();

    for (const key of this.encryptionKeys.values()) {
      if (key.expiresAt && key.expiresAt < now) {
        key.isActive = false;
        this.createEncryptionKey(); // Create replacement key
      }
    }
  }

  private logAuditEvent(entry: Partial<AuditLogEntry>): void {
    const auditEntry: AuditLogEntry = {
      id: this.generateId(),
      timestamp: new Date(),
      userId: entry.userId,
      action: entry.action!,
      resource: entry.resource!,
      resourceId: entry.resourceId,
      ipAddress: entry.ipAddress || '',
      userAgent: entry.userAgent || '',
      success: entry.success || false,
      details: entry.details,
      severity: entry.severity || 'low'
    };

    this.auditLogs.push(auditEntry);

    // Maintain log size limit
    if (this.auditLogs.length > this.MAX_AUDIT_LOGS) {
      this.auditLogs = this.auditLogs.slice(-this.MAX_AUDIT_LOGS);
    }

    this.emit('auditEvent', auditEntry);
  }

  getAuditLogs(filters?: {
    userId?: string;
    action?: string;
    resource?: string;
    startDate?: Date;
    endDate?: Date;
    severity?: string;
  }): AuditLogEntry[] {
    let logs = this.auditLogs;

    if (filters) {
      logs = logs.filter(log => {
        if (filters.userId && log.userId !== filters.userId) return false;
        if (filters.action && log.action !== filters.action) return false;
        if (filters.resource && log.resource !== filters.resource) return false;
        if (filters.startDate && log.timestamp < filters.startDate) return false;
        if (filters.endDate && log.timestamp > filters.endDate) return false;
        if (filters.severity && log.severity !== filters.severity) return false;
        return true;
      });
    }

    return logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  private createSecurityAlert(alert: Partial<SecurityAlert>): void {
    const securityAlert: SecurityAlert = {
      id: this.generateId(),
      timestamp: new Date(),
      type: alert.type!,
      severity: alert.severity!,
      userId: alert.userId,
      ipAddress: alert.ipAddress || '',
      description: alert.description!,
      details: alert.details || {},
      resolved: false
    };

    this.securityAlerts.push(securityAlert);
    this.emit('securityAlert', securityAlert);
  }

  getSecurityAlerts(filters?: { resolved?: boolean; severity?: string; type?: string }): SecurityAlert[] {
    let alerts = this.securityAlerts;

    if (filters) {
      alerts = alerts.filter(alert => {
        if (filters.resolved !== undefined && alert.resolved !== filters.resolved) return false;
        if (filters.severity && alert.severity !== filters.severity) return false;
        if (filters.type && alert.type !== filters.type) return false;
        return true;
      });
    }

    return alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async resolveSecurityAlert(alertId: string, resolvedBy: string): Promise<void> {
    const alert = this.securityAlerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = new Date();
      alert.resolvedBy = resolvedBy;

      this.emit('alertResolved', alert);
    }
  }

  private monitorBruteForceAttempts(): void {
    const recentLogs = this.auditLogs.filter(log =>
      log.action === 'login_failed' &&
      log.timestamp > new Date(Date.now() - 15 * 60 * 1000) // Last 15 minutes
    );

    const ipAttempts = new Map<string, number>();
    const userAttempts = new Map<string, number>();

    recentLogs.forEach(log => {
      ipAttempts.set(log.ipAddress, (ipAttempts.get(log.ipAddress) || 0) + 1);
      if (log.details?.identifier) {
        userAttempts.set(log.details.identifier, (userAttempts.get(log.details.identifier) || 0) + 1);
      }
    });

    // Check for brute force attacks
    for (const [ip, attempts] of ipAttempts) {
      if (attempts > 10) {
        this.createSecurityAlert({
          type: 'brute_force',
          severity: 'high',
          ipAddress: ip,
          description: `Brute force attack detected from IP ${ip}`,
          details: { attempts, timeWindow: '15 minutes' }
        });
      }
    }

    for (const [user, attempts] of userAttempts) {
      if (attempts > 5) {
        this.createSecurityAlert({
          type: 'brute_force',
          severity: 'medium',
          description: `Multiple failed login attempts for user ${user}`,
          details: { attempts, timeWindow: '15 minutes' }
        });
      }
    }
  }

  private monitorUnusualActivity(): void {
    const recentLogs = this.auditLogs.filter(log =>
      log.timestamp > new Date(Date.now() - 60 * 60 * 1000) // Last hour
    );

    // Check for unusual login patterns
    const userLogins = new Map<string, { ips: Set<string>; userAgents: Set<string>; count: number }>();

    recentLogs.filter(log => log.action === 'login_successful').forEach(log => {
      if (!log.userId) return;

      const userActivity = userLogins.get(log.userId) || { ips: new Set(), userAgents: new Set(), count: 0 };
      userActivity.ips.add(log.ipAddress);
      userActivity.userAgents.add(log.userAgent);
      userActivity.count++;
      userLogins.set(log.userId, userActivity);
    });

    // Flag unusual activity
    for (const [userId, activity] of userLogins) {
      if (activity.ips.size > 3 || activity.userAgents.size > 3) {
        this.createSecurityAlert({
          type: 'unusual_activity',
          severity: 'medium',
          userId,
          description: 'Unusual login activity detected',
          details: {
            uniqueIPs: activity.ips.size,
            uniqueUserAgents: activity.userAgents.size,
            totalLogins: activity.count
          }
        });
      }
    }
  }

  private cleanupExpiredSessions(): void {
    const now = new Date();
    const expiredSessions: string[] = [];

    for (const [sessionId, session] of this.sessions) {
      if (session.expiresAt < now) {
        session.isActive = false;
        expiredSessions.push(sessionId);
      }
    }

    expiredSessions.forEach(id => this.sessions.delete(id));
  }

  async enableTwoFactor(userId: string): Promise<string> {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');

    // Generate TOTP secret
    const secret = crypto.randomBytes(32).toString('base64');
    user.twoFactorSecret = secret;
    user.twoFactorEnabled = true;

    this.logAuditEvent({
      userId,
      action: '2fa_enabled',
      resource: 'user',
      resourceId: userId,
      success: true,
      severity: 'medium'
    });

    return secret; // In production, this would be used to generate QR code
  }

  async verifyTwoFactorCode(userId: string, code: string): Promise<boolean> {
    // Simplified TOTP verification (would need proper TOTP library)
    const user = this.users.get(userId);
    if (!user || !user.twoFactorSecret) return false;

    // This is a simplified implementation - real TOTP requires time-based verification
    const expectedCode = crypto.createHash('sha256')
      .update(user.twoFactorSecret + Math.floor(Date.now() / 30000)) // 30-second windows
      .digest('hex')
      .substring(0, 6);

    return expectedCode === code;
  }

  exportSecurityConfiguration(): string {
    return JSON.stringify({
      users: Object.fromEntries(this.users),
      sessions: Object.fromEntries(this.sessions),
      securityPolicies: Object.fromEntries(this.securityPolicies),
      auditLogs: this.auditLogs.slice(-1000), // Export last 1000 logs
      encryptionKeys: Object.fromEntries(this.encryptionKeys),
      securityAlerts: this.securityAlerts.slice(-100),
      accessControlRules: this.accessControlRules,
      dataClassifications: Object.fromEntries(this.dataClassifications)
    }, null, 2);
  }

  importSecurityConfiguration(configJson: string): void {
    const config = JSON.parse(configJson);

    this.users = new Map(Object.entries(config.users || {}));
    this.sessions = new Map(Object.entries(config.sessions || {}));
    this.securityPolicies = new Map(Object.entries(config.securityPolicies || {}));
    this.auditLogs = config.auditLogs || [];
    this.encryptionKeys = new Map(Object.entries(config.encryptionKeys || {}));
    this.securityAlerts = config.securityAlerts || [];
    this.accessControlRules = config.accessControlRules || [];
    this.dataClassifications = new Map(Object.entries(config.dataClassifications || {}));
  }

  getSecurityMetrics(): {
    totalUsers: number;
    activeUsers: number;
    totalSessions: number;
    activeSessions: number;
    auditLogsCount: number;
    securityAlertsCount: number;
    unresolvedAlertsCount: number;
  } {
    const now = new Date();

    return {
      totalUsers: this.users.size,
      activeUsers: Array.from(this.users.values()).filter(u => u.isActive).length,
      totalSessions: this.sessions.size,
      activeSessions: Array.from(this.sessions.values()).filter(s => s.isActive && s.expiresAt > now).length,
      auditLogsCount: this.auditLogs.length,
      securityAlertsCount: this.securityAlerts.length,
      unresolvedAlertsCount: this.securityAlerts.filter(a => !a.resolved).length
    };
  }
}
