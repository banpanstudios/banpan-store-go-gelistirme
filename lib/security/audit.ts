import 'server-only'
import { db } from '@/lib/db'
import { securityAuditLogs } from '@/lib/db/schema'

export type AuditActor = 'system' | 'admin' | 'developer'
export type AuditSeverity = 'info' | 'warning' | 'error' | 'critical'
export type AuditOutcome = 'success' | 'failure' | 'denied'

export type AuditInput = {
  actor?: AuditActor
  actorId?: string | null
  action: string
  targetType?: string
  targetId?: string
  severity?: AuditSeverity
  outcome?: AuditOutcome
  message: string
  detail?: Record<string, unknown>
}

export async function recordAudit(input: AuditInput) {
  try {
    await db.insert(securityAuditLogs).values({
      id: crypto.randomUUID(),
      actor: input.actor ?? 'system',
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType ?? '',
      targetId: input.targetId ?? '',
      severity: input.severity ?? 'info',
      outcome: input.outcome ?? 'success',
      message: input.message.slice(0, 2000),
      detail: input.detail ?? {},
    })
  } catch {
    // Audit persistence must never mask or break the primary security operation.
  }
}
