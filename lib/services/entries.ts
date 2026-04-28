// lib/services/entries.ts
import { read, write } from './storage';
import { generateId } from '@/lib/crypto';
import { STORAGE_KEYS, STATUS } from '@/lib/constants';
import type { Entry } from '@/lib/types';

export async function getEntries(): Promise<Entry[]> {
  return read<Entry[]>(STORAGE_KEYS.ENTRIES, []);
}

export async function getEntryById(id: string): Promise<Entry | undefined> {
  const entries = await getEntries();
  return entries.find(e => e.id === id);
}

export async function getPendingEntries(): Promise<Entry[]> {
  const entries = await getEntries();
  return entries.filter(e => e.status === STATUS.PENDING);
}

export async function addEntry(data: Omit<Entry, 'id'>): Promise<Entry> {
  const entries = await getEntries();
  const entry: Entry = { id: generateId('entry'), ...data };
  write(STORAGE_KEYS.ENTRIES, [...entries, entry]);
  return entry;
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<void> {
  const entries = await getEntries();
  write(STORAGE_KEYS.ENTRIES, entries.map(e => e.id === id ? { ...e, ...patch } : e));
}

export async function deleteEntry(id: string): Promise<void> {
  const entries = await getEntries();
  write(STORAGE_KEYS.ENTRIES, entries.filter(e => e.id !== id));
}
