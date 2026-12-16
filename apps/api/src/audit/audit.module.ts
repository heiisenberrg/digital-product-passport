import { Module } from '@nestjs/common';
import { AuditLogPolicy } from './audit-log.policy.js';
import { AuditLogsController } from './audit-logs.controller.js';
import { AuditService } from './audit.service.js';

/**
 * Reading the audit log: the organization's (administrators) and a product's
 * history (everyone). Writing needs no module: each service calls recordChange
 * (audit-log.ts) in its own transaction, and RequestContextInterceptor (in
 * AppModule) supplies the request id and address.
 */
@Module({
  controllers: [AuditLogsController],
  providers: [AuditService, AuditLogPolicy],
})
export class AuditModule {}
