// lib/services/audit.ts
import { read, write } from './storage';
import { generateId } from '@/lib/crypto';
import { STORAGE_KEYS, AUDIT_CAP } from '@/lib/constants';
import type { AuditEntry } from '@/lib/types';

export async function auditLog(
  action: string,
  userId: string,
  entityType: string,
  entityId: string,
  detail: string
): Promise<void> {
  const log = read<AuditEntry[]>(STORAGE_KEYS.AUDIT, []);
  const entry: AuditEntry = {
    id: generateId('audit'),
    timestamp: new Date().toISOString(),
    userId,
    action,
    entityType,
    entityId,
    detail,
  };
  const updated = [entry, ...log].slice(0, AUDIT_CAP);
  write(STORAGE_KEYS.AUDIT, updated);
}
