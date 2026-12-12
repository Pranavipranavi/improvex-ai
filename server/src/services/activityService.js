import { db } from './dataStore.js';

export async function logActivity({
  companyId,
  userId = null,
  userName = 'System',
  action,
  entityType,
  entityId = '',
  details = '',
  isSample = false,
}) {
  if (!companyId) return null;
  return db.create('ActivityLog', {
    companyId: String(companyId),
    userId: userId ? String(userId) : null,
    userName,
    action,
    entityType,
    entityId: String(entityId || ''),
    details,
    isSample,
  });
}
