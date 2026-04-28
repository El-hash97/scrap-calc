// lib/utils/comparison.ts
import type { Settings } from '@/lib/types';

export interface SelisihResult {
  selisihKg: number;
  selisihPct: number;
  label: 'ok' | 'warn' | 'danger';
  labelText: string;
}

export function computeSelisih(beratKg: number, beratPengirim: number, settings: Settings): SelisihResult {
  const selisihKg = beratKg - beratPengirim;
  const selisihPct = beratKg > 0 ? (Math.abs(selisihKg) / beratKg) * 100 : 0;

  let label: 'ok' | 'warn' | 'danger';
  let labelText: string;

  if (selisihPct <= settings.selisihWarnPct) {
    label = 'ok';
    labelText = 'Sesuai';
  } else if (selisihPct <= settings.selisihCriticalPct) {
    label = 'warn';
    labelText = 'Perlu Perhatian';
  } else {
    label = 'danger';
    labelText = 'Selisih Signifikan';
  }

  return { selisihKg, selisihPct, label, labelText };
}

export function fmtKg(kg: number): string {
  return kg.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + ' kg';
}

export function fmtPct(pct: number): string {
  return pct.toFixed(2) + '%';
}

export function selisihStatusClass(label: 'ok' | 'warn' | 'danger'): string {
  return label === 'ok' ? 'badge-ok' : label === 'warn' ? 'badge-warn' : 'badge-danger';
}
