// lib/utils/overdue.ts
import { getEntries, updateEntry } from '@/lib/services/entries';
import { getSettings } from '@/lib/services/settings';
import { STATUS } from '@/lib/constants';

export async function checkOverdue(): Promise<void> {
  const [entries, settings] = await Promise.all([getEntries(), getSettings()]);
  const threshold = settings.overdueThresholdHours * 60 * 60 * 1000;
  const now = Date.now();

  for (const entry of entries) {
    if (entry.status !== STATUS.PENDING) continue;
    const age = now - new Date(entry.inputAt).getTime();
    if (age > threshold) {
      await updateEntry(entry.id, { status: STATUS.OVERDUE, overdueAt: new Date().toISOString() });
    }
  }
}
