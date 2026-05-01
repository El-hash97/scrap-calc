export interface Entry {
  id: string;
  tanggal: string;
  shift: string;
  team: string;
  jenisScrap: string;
  beratKg: number;
  catatan: string;
  status: string;
  suratPengantarId: string | null;
  inputBy: string;
  inputAt: string;
  overdueAt: string | null;
  resolvedAt: string | null;
}

export interface Surat {
  id: string;
  nomorSurat?: string;
  tanggalSurat: string;
  jenisScrap: string;
  beratPengirim: number;
  entryId: string;
  inputBy: string;
  inputAt: string;
}

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  role: 'admin' | 'operator';
  team: string;
  active: boolean;
  createdAt: string;
  lastLogin: string;
}

export interface Session {
  userId: string;
  username: string;
  role: 'admin' | 'operator';
  team: string;
  loginAt: string;
  expiresAt: string;
}

export interface Settings {
  selisihWarnPct: number;
  selisihCriticalPct: number;
  overdueThresholdHours: number;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
}
