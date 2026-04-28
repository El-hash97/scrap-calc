export const JENIS_SCRAP = ['Harapan Jaya', 'Hyundai', 'AMS', 'Stamping', 'SPH'] as const;
export type JenisScrap = typeof JENIS_SCRAP[number];

export const TEAMS = ['Red', 'White'] as const;
export type Team = typeof TEAMS[number];

export const SHIFTS = ['Pagi', 'Siang', 'Malam'] as const;
export type Shift = typeof SHIFTS[number];

export const STATUS = {
  PENDING: 'Menunggu Surat Pengantar',
  COMPLETE: 'Lengkap',
  OVERDUE: 'Overdue',
} as const;
export type EntryStatus = typeof STATUS[keyof typeof STATUS];

export const STORAGE_KEYS = {
  USERS: 'sms_users',
  ENTRIES: 'sms_entries',
  SURAT: 'sms_surat',
  SESSION: 'sms_session',
  SETTINGS: 'sms_settings',
  AUDIT: 'sms_audit_log',
} as const;

export const PEPPER = 'SMS_TMMIN_CASTING_2026';
export const SESSION_HOURS = 8;
export const AUDIT_CAP = 500;
