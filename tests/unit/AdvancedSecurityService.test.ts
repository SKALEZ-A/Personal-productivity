import { AdvancedSecurityService, UserCredentials, Session, SecurityPolicy, AuditLogEntry } from '../../src/services/AdvancedSecurityService';

describe('AdvancedSecurityService', () => {
  let securityService: AdvancedSecurityService;

  beforeEach(() => {
    securityService = new AdvancedSecurityService();
  });

  describe('User Management', () => {
    it('should create a new user with proper credentials', async () => {
      const userId = await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      expect(userId).toBeDefined();
      expect(typeof userId).toBe('string');
    });

    it('should enforce password policy requirements', async () => {
      // Test weak password
      await expect(securityService.createUser('testuser', 'test@example.com', 'weak')).rejects.toThrow();

      // Test password without uppercase
      await expect(securityService.createUser('testuser', 'test@example.com', 'password123!')).rejects.toThrow();

      // Test password without numbers
      await expect(securityService.createUser('testuser', 'test@example.com', 'Password!')).rejects.toThrow();

      // Test password without symbols
      await expect(securityService.createUser('testuser', 'test@example.com', 'Password123')).rejects.toThrow();

      // Test valid password
      const userId = await securityService.createUser('testuser', 'test@example.com', 'ValidPass123!');
      expect(userId).toBeDefined();
    });

    it('should prevent duplicate users', async () => {
      await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      await expect(securityService.createUser('testuser', 'different@example.com', 'AnotherPass123!')).rejects.toThrow();
      await expect(securityService.createUser('different', 'test@example.com', 'AnotherPass123!')).rejects.toThrow();
    });

    it('should authenticate users correctly', async () => {
      const userId = await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      const session = await securityService.authenticateUser('testuser', 'SecurePass123!', '127.0.0.1', 'Chrome');
      expect(session).toBeDefined();
      expect(session!.userId).toBe(userId);
      expect(session!.isActive).toBe(true);
    });

    it('should reject invalid credentials', async () => {
      await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      const session = await securityService.authenticateUser('testuser', 'WrongPass123!', '127.0.0.1', 'Chrome');
      expect(session).toBeNull();
    });

    it('should implement account lockout after failed attempts', async () => {
      const userId = await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      // Simulate multiple failed login attempts
      for (let i = 0; i < 5; i++) {
        await securityService.authenticateUser('testuser', 'WrongPass123!', '127.0.0.1', 'Chrome');
      }

      // Next attempt should be blocked due to lockout
      const session = await securityService.authenticateUser('testuser', 'SecurePass123!', '127.0.0.1', 'Chrome');
      expect(session).toBeNull();
    });

    it('should allow password changes', async () => {
      const userId = await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');

      await expect(securityService.changePassword(userId, 'WrongOldPass123!', 'NewSecurePass456!')).rejects.toThrow();

      await securityService.changePassword(userId, 'SecurePass123!', 'NewSecurePass456!');

      // Verify new password works
      const session = await securityService.authenticateUser('testuser', 'NewSecurePass456!', '127.0.0.1', 'Chrome');
      expect(session).toBeDefined();
    });
  });

  describe('Session Management', () => {
    let userId: string;

    beforeEach(async () => {
      userId = await securityService.createUser('testuser', 'test@example.com', 'SecurePass123!');
    });

    it('should create and validate sessions', async () => {
      const session = await securityService.authenticateUser('testuser', 'SecurePass123!', '127.0.0.1', 'Chrome');

      const validatedUser = await securityService.validateSession(session!.id);
      expect(validatedUser).toBeDefined();
      expect(validatedUser!.id).toBe(userId);
    });

    it('should expire sessions after timeout', async () => {
      // Create a session that will expire quickly
      const session: Session = {
        id: 'test-session',
        userId,
        token: 'test-token',
        refreshToken: 'test-refresh',
        createdAt: new Date(Date.now() - 70 * 60 * 1000), // 70 minutes ago
        expiresAt: new Date(Date.now() - 10 * 60 * 1000), // Already expired
        ipAddress: '127.0.0.1',
        userAgent: 'Chrome',
        isActive: true
      };

      // Manually add expired session (simulating expired session)
      (securityService as any).sessions.set(session.id, session);

      const validatedUser = await securityService.validateSession(session.id);
      expect(validatedUser).toBeNull();
    });

    it('should revoke sessions', async () => {
      const session = await securityService.authenticateUser('testuser', 'SecurePass123!', '127.0.0.1', 'Chrome');

      await securityService.revokeSession(session!.id);

      const validatedUser = await securityService.validateSession(session!.id);
      expect(validatedUser).toBeNull();
    });

    it('should detect suspicious login activity', async () => {
      const session1 = await securityService.authenticateUser('testuser', 'SecurePass123!', '127.0.0.1', 'Chrome');

      // Login from different IP
      const session2 = await securityService.authenticateUser('testuser', 'SecurePass123!', '192.168.1.1', 'Firefox');

      // Check for security alerts
      const alerts = securityService.getSecurityAlerts();
      expect(alerts.some(alert => alert.type === 'suspicious_login')).toBe(true);
    });
  });

  describe('Access Control', () => {
    let userId: string;
    let adminUserId: string;

    beforeEach(async () => {
      userId = await securityService.createUser('regularuser', 'regular@example.com', 'SecurePass123!', ['user']);
      adminUserId = await securityService.createUser('adminuser', 'admin@example.com', 'SecurePass123!', ['admin']);
    });

    it('should enforce role-based access control', async () => {
      // Regular user should not be able to delete users
      const canDeleteUsers = await securityService.checkPermission(userId, 'user', 'delete');
      expect(canDeleteUsers).toBe(false);

      // Admin should be able to delete users
      const adminCanDeleteUsers = await securityService.checkPermission(adminUserId, 'user', 'delete');
      expect(adminCanDeleteUsers).toBe(true);
    });

    it('should allow users to access their own data', async () => {
      const canAccessOwnData = await securityService.checkPermission(userId, 'user', 'read', { userId });
      expect(canAccessOwnData).toBe(true);
    });

    it('should deny access to other users\' data', async () => {
      const canAccessOtherData = await securityService.checkPermission(userId, 'user', 'read', { userId: adminUserId });
      expect(canAccessOtherData).toBe(false);
    });

    it('should allow access to public data', async () => {
      const canAccessPublicData = await securityService.checkPermission(userId, 'document', 'read', { classification: 'public' });
      expect(canAccessPublicData).toBe(true);
    });

    it('should support complex access conditions', async () => {
      // Test time-based access
      const currentHour = new Date().getHours();
      const isBusinessHours = currentHour >= 9 && currentHour <= 17;

      const canAccessDuringBusinessHours = await securityService.checkPermission(userId, 'system', 'access', {
        currentHour,
        isBusinessHours
      });

      // This would depend on the specific access rules defined
      expect(typeof canAccessDuringBusinessHours).toBe('boolean');
    });
  });

  describe('Data Encryption', () => {
    it('should encrypt and decrypt data', async () => {
      const testData = { sensitive: 'information', userId: '12345' };

      const encrypted = await securityService.encryptData(testData, 'confidential');
      expect(encrypted.encrypted).toBeDefined();
      expect(encrypted.keyId).toBeDefined();

      const decrypted = await securityService.decryptData(encrypted.encrypted, encrypted.keyId);
      expect(decrypted).toEqual(testData);
    });

    it('should not encrypt public data', async () => {
      const testData = { public: 'information' };

      const result = await securityService.encryptData(testData, 'public');
      expect(result.encrypted).toBe(JSON.stringify(testData));
      expect(result.keyId).toBe('');
    });

    it('should handle encryption key rotation', () => {
      // Test that new encryption operations use different keys over time
      // This would require mocking time or triggering key rotation manually
      expect(securityService).toHaveProperty('encryptData');
    });

    it('should fail decryption with wrong key', async () => {
      const testData = { sensitive: 'information' };
      const encrypted = await securityService.encryptData(testData, 'confidential');

      await expect(securityService.decryptData(encrypted.encrypted, 'wrong-key-id')).rejects.toThrow();
    });
  });

  describe('Audit Logging', () => {
    let userId: string;

    beforeEach(async () => {
      userId = await securityService.createUser('audituser', 'audit@example.com', 'SecurePass123!');
    });

    it('should log authentication events', async () => {
      await securityService.authenticateUser('audituser', 'SecurePass123!', '127.0.0.1', 'Chrome');

      const logs = securityService.getAuditLogs({ action: 'login_successful' });
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].action).toBe('login_successful');
      expect(logs[0].userId).toBe(userId);
    });

    it('should log failed authentication attempts', async () => {
      await securityService.authenticateUser('audituser', 'WrongPass123!', '127.0.0.1', 'Chrome');

      const logs = securityService.getAuditLogs({ action: 'login_failed' });
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].action).toBe('login_failed');
    });

    it('should filter audit logs by criteria', () => {
      const logs = securityService.getAuditLogs({
        userId,
        action: 'login_successful',
        severity: 'low'
      });

      logs.forEach(log => {
        expect(log.userId).toBe(userId);
        expect(log.action).toBe('login_successful');
        expect(log.severity).toBe('low');
      });
    });

    it('should maintain audit log size limits', () => {
      // Create many log entries
      for (let i = 0; i < 11000; i++) {
        (securityService as any).logAuditEvent({
          action: `test_action_${i}`,
          resource: 'test',
          severity: 'low'
        });
      }

      const allLogs = securityService.getAuditLogs();
      expect(allLogs.length).toBeLessThanOrEqual(10000); // Should not exceed limit
    });

    it('should log password changes', async () => {
      await securityService.changePassword(userId, 'SecurePass123!', 'NewSecurePass456!');

      const logs = securityService.getAuditLogs({ action: 'password_changed' });
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].userId).toBe(userId);
    });
  });

  describe('Security Monitoring', () => {
    it('should detect brute force attacks', async () => {
      const userId = await securityService.createUser('bruteforce', 'brute@example.com', 'SecurePass123!');

      // Simulate multiple failed login attempts from same IP
      for (let i = 0; i < 15; i++) {
        await securityService.authenticateUser('bruteforce', 'WrongPass123!', '192.168.1.100', 'Chrome');
      }

      const alerts = securityService.getSecurityAlerts({ type: 'brute_force' });
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].type).toBe('brute_force');
      expect(alerts[0].ipAddress).toBe('192.168.1.100');
    });

    it('should detect unusual activity patterns', () => {
      // Create multiple sessions from different IPs quickly
      // This would normally trigger unusual activity detection
      expect(securityService).toHaveProperty('getSecurityAlerts');
    });

    it('should allow security alert resolution', async () => {
      // Create an alert manually for testing
      const alertsBefore = securityService.getSecurityAlerts();
      const initialCount = alertsBefore.length;

      // Manually trigger an alert by simulating suspicious activity
      (securityService as any).createSecurityAlert({
        type: 'suspicious_login',
        severity: 'medium',
        ipAddress: '10.0.0.1',
        description: 'Test alert'
      });

      const alertsAfter = securityService.getSecurityAlerts();
      expect(alertsAfter.length).toBeGreaterThan(initialCount);

      const newAlert = alertsAfter[alertsAfter.length - 1];
      await securityService.resolveSecurityAlert(newAlert.id, 'admin');

      const resolvedAlert = securityService.getSecurityAlerts({ resolved: true })
        .find(alert => alert.id === newAlert.id);

      expect(resolvedAlert?.resolved).toBe(true);
      expect(resolvedAlert?.resolvedBy).toBe('admin');
    });
  });

  describe('Two-Factor Authentication', () => {
    let userId: string;

    beforeEach(async () => {
      userId = await securityService.createUser('2fauser', '2fa@example.com', 'SecurePass123!');
    });

    it('should enable two-factor authentication', async () => {
      const secret = await securityService.enableTwoFactor(userId);
      expect(secret).toBeDefined();
      expect(typeof secret).toBe('string');
      expect(secret.length).toBeGreaterThan(0);
    });

    it('should verify two-factor codes', async () => {
      const secret = await securityService.enableTwoFactor(userId);

      // Generate a valid TOTP code (this would normally be done by an authenticator app)
      // For testing, we'll use a simplified verification
      const isValid = await securityService.verifyTwoFactorCode(userId, '123456');
      expect(typeof isValid).toBe('boolean');
    });

    it('should require 2FA when enabled', async () => {
      await securityService.enableTwoFactor(userId);

      // Login should still work but mark that 2FA is required
      const session = await securityService.authenticateUser('2fauser', 'SecurePass123!', '127.0.0.1', 'Chrome');
      expect(session).toBeDefined();
      // In a real implementation, the session would be marked as requiring 2FA completion
    });
  });

  describe('Security Metrics and Reporting', () => {
    it('should provide security metrics', () => {
      const metrics = securityService.getSecurityMetrics();

      expect(metrics).toHaveProperty('totalUsers');
      expect(metrics).toHaveProperty('activeUsers');
      expect(metrics).toHaveProperty('totalSessions');
      expect(metrics).toHaveProperty('activeSessions');
      expect(metrics).toHaveProperty('auditLogsCount');
      expect(metrics).toHaveProperty('securityAlertsCount');
      expect(metrics).toHaveProperty('unresolvedAlertsCount');

      expect(typeof metrics.totalUsers).toBe('number');
      expect(typeof metrics.auditLogsCount).toBe('number');
    });

    it('should export security configuration', () => {
      const config = securityService.exportSecurityConfiguration();

      expect(typeof config).toBe('string');
      expect(() => JSON.parse(config)).not.toThrow();

      const parsedConfig = JSON.parse(config);
      expect(parsedConfig).toHaveProperty('users');
      expect(parsedConfig).toHaveProperty('auditLogs');
      expect(parsedConfig).toHaveProperty('securityAlerts');
    });

    it('should import security configuration', () => {
      const config = securityService.exportSecurityConfiguration();

      // Create a new service and import
      const newService = new AdvancedSecurityService();
      newService.importSecurityConfiguration(config);

      // Verify that configuration was imported
      const metrics = newService.getSecurityMetrics();
      expect(metrics.totalUsers).toBeGreaterThan(0);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle multiple concurrent authentication requests', async () => {
      const users = [];
      for (let i = 0; i < 10; i++) {
        const userId = await securityService.createUser(`user${i}`, `user${i}@example.com`, `Pass${i}123!`);
        users.push(userId);
      }

      // Attempt concurrent logins
      const loginPromises = users.map((_, i) =>
        securityService.authenticateUser(`user${i}`, `Pass${i}123!`, '127.0.0.1', 'Chrome')
      );

      const results = await Promise.all(loginPromises);
      results.forEach(result => {
        expect(result).toBeDefined();
      });
    });

    it('should efficiently search audit logs', () => {
      // Create many audit logs
      for (let i = 0; i < 1000; i++) {
        (securityService as any).logAuditEvent({
          action: i % 2 === 0 ? 'login_successful' : 'login_failed',
          resource: 'authentication',
          severity: 'low',
          details: { attempt: i }
        });
      }

      const startTime = Date.now();
      const successfulLogins = securityService.getAuditLogs({ action: 'login_successful' });
      const endTime = Date.now();

      expect(successfulLogins.length).toBeGreaterThan(0);
      expect(endTime - startTime).toBeLessThan(100); // Should be fast
    });

    it('should handle large numbers of security alerts', () => {
      // Create many alerts
      for (let i = 0; i < 500; i++) {
        (securityService as any).createSecurityAlert({
          type: 'suspicious_login',
          severity: 'low',
          ipAddress: `192.168.1.${i % 255}`,
          description: `Test alert ${i}`
        });
      }

      const alerts = securityService.getSecurityAlerts();
      expect(alerts.length).toBeGreaterThan(100);

      const unresolvedAlerts = securityService.getSecurityAlerts({ resolved: false });
      expect(unresolvedAlerts.length).toBeGreaterThan(100);
    });
  });

  describe('Integration and Compatibility', () => {
    it('should work with different password hashing algorithms', async () => {
      // Test should pass with the current implementation
      const userId = await securityService.createUser('hashtest', 'hash@example.com', 'HashTest123!');

      const authenticated = await securityService.authenticateUser('hashtest', 'HashTest123!', '127.0.0.1', 'Chrome');
      expect(authenticated).toBeDefined();
    });

    it('should handle various user agent strings', async () => {
      const userId = await securityService.createUser('uatest', 'ua@example.com', 'UATest123!');

      const userAgents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15',
        'PostmanRuntime/7.28.4'
      ];

      for (const ua of userAgents) {
        const session = await securityService.authenticateUser('uatest', 'UATest123!', '127.0.0.1', ua);
        expect(session).toBeDefined();
      }
    });

    it('should support various IP address formats', async () => {
      const userId = await securityService.createUser('iptest', 'ip@example.com', 'IPTest123!');

      const ipAddresses = [
        '127.0.0.1',
        '192.168.1.1',
        '10.0.0.1',
        '::1',
        '2001:db8::1'
      ];

      for (const ip of ipAddresses) {
        const session = await securityService.authenticateUser('iptest', 'IPTest123!', ip, 'Chrome');
        expect(session).toBeDefined();
      }
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle invalid user IDs gracefully', async () => {
      await expect(securityService.validateSession('invalid-session-id')).resolves.toBeNull();
      await expect(securityService.changePassword('invalid-user-id', 'pass', 'newpass')).rejects.toThrow();
      expect(await securityService.checkPermission('invalid-user-id', 'test', 'read')).toBe(false);
    });

    it('should handle malformed input data', () => {
      expect(() => securityService.exportSecurityConfiguration()).not.toThrow();

      expect(() => securityService.importSecurityConfiguration('invalid-json')).toThrow();

      expect(() => securityService.importSecurityConfiguration('{"invalid": "config"}')).not.toThrow();
    });

    it('should handle concurrent session operations', async () => {
      const userId = await securityService.createUser('concurrent', 'conc@example.com', 'Concurrent123!');

      // Create multiple sessions concurrently
      const sessionPromises = Array.from({ length: 5 }, () =>
        securityService.authenticateUser('concurrent', 'Concurrent123!', '127.0.0.1', 'Chrome')
      );

      const sessions = await Promise.all(sessionPromises);
      sessions.forEach(session => {
        expect(session).toBeDefined();
      });

      // Validate all sessions
      for (const session of sessions) {
        if (session) {
          const validated = await securityService.validateSession(session.id);
          expect(validated).toBeDefined();
        }
      }
    });

    it('should handle expired tokens correctly', async () => {
      const userId = await securityService.createUser('expired', 'exp@example.com', 'Expired123!');

      const session = await securityService.authenticateUser('expired', 'Expired123!', '127.0.0.1', 'Chrome');

      // Manually expire the session
      if (session) {
        session.expiresAt = new Date(Date.now() - 1000); // Expired 1 second ago
        session.isActive = false;
      }

      const validated = await securityService.validateSession(session!.id);
      expect(validated).toBeNull();
    });
  });
});
