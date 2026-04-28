// lib/services/settings.ts
import { read, write } from './storage';
import { STORAGE_KEYS } from '@/lib/constants';
import type { Settings } from '@/lib/types';

const DEFAULTS: Settings = {
  selisihWarnPct: 1.0,
  selisihCriticalPct: 3.0,
  overdueThresholdHours: 24,
};

export async function getSettings(): Promise<Settings> {
  return read<Settings>(STORAGE_KEYS.SETTINGS, DEFAULTS);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  write(STORAGE_KEYS.SETTINGS, { ...current, ...patch });
}
