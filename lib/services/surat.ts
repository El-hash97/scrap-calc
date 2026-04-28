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
