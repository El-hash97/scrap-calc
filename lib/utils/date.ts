// lib/utils/date.ts
import { SHIFTS } from '@/lib/constants';
import type { Shift } from '@/lib/constants';

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function nowTime(): string {
  return new Date().toISOString();
}

export function detectShift(): Shift {
  const h = new Date().getHours();
  if (h >= 6 && h <= 13) return 'Pagi';
  if (h >= 14 && h <= 21) return 'Siang';
  return 'Malam';
}

export function formatDate(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function dateRangePreset(preset: '7d' | '14d' | '30d'): { from: string; to: string } {
  const to = today();
  const days = preset === '7d' ? 7 : preset === '14d' ? 14 : 30;
  const from = new Date(Date.now() - (days - 1) * 86400_000).toISOString().slice(0, 10);
  return { from, to };
}

export function inRange(tanggal: string, from: string, to: string): boolean {
  return tanggal >= from && tanggal <= to;
}
