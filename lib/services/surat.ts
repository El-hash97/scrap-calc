// lib/services/surat.ts
import { read, write } from './storage';
import { generateId } from '@/lib/crypto';
import { STORAGE_KEYS, STATUS } from '@/lib/constants';
import { updateEntry, getEntryById } from './entries';
import type { Surat } from '@/lib/types';

export async function getSurat(): Promise<Surat[]> {
  return read<Surat[]>(STORAGE_KEYS.SURAT, []);
}

export async function getSuratByEntryId(entryId: string): Promise<Surat | undefined> {
  const list = await getSurat();
  return list.find(s => s.entryId === entryId);
}

export async function updateSurat(id: string, patch: Partial<Surat>): Promise<void> {
  const list = await getSurat();
  write(STORAGE_KEYS.SURAT, list.map(s => s.id === id ? { ...s, ...patch } : s));
}

export async function deleteSurat(id: string): Promise<void> {
  const list = await getSurat();
  const surat = list.find(s => s.id === id);
  write(STORAGE_KEYS.SURAT, list.filter(s => s.id !== id));
  if (surat?.entryId) {
    await updateEntry(surat.entryId, {
      status: STATUS.PENDING,
      suratPengantarId: null,
      resolvedAt: null,
    });
  }
}

export async function addSurat(data: Omit<Surat, 'id'>): Promise<Surat> {
  const list = await getSurat();
  const surat: Surat = { id: generateId('surat'), ...data };
  write(STORAGE_KEYS.SURAT, [...list, surat]);

  const entry = await getEntryById(data.entryId);
  if (entry) {
    await updateEntry(data.entryId, {
      status: STATUS.COMPLETE,
      suratPengantarId: surat.id,
      resolvedAt: new Date().toISOString(),
    });
  }

  return surat;
}
