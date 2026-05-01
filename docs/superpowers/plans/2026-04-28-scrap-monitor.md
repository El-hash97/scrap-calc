# Scrap Monitor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-friendly Next.js 16 web app for PT TMMIN Casting Division to record daily scrap weight, detect discrepancies between actual weighed weight and truck delivery notes, and export data.

**Architecture:** All data lives in `localStorage` behind a typed service layer (`lib/services/`). The service layer is the only code that touches `localStorage` — every UI component calls async service functions, making a future backend migration a drop-in replacement of `lib/services/storage.ts` only. Auth is React Context (`SessionProvider`) checked by an `AuthGuard` HOC on every protected page.

**Tech Stack:** Next.js 16.2.4 · React 19 · TypeScript 5 · Tailwind CSS v4 · Chart.js 4 · SheetJS xlsx · `next/font/google` (Outfit + IBM Plex Mono)

> **Breaking change awareness (Next.js 16):** `searchParams` prop in Server Component pages must be awaited. We use `useSearchParams()` hook in Client Components throughout — no server-side `params`/`searchParams` prop usage needed.

---

## Already Done

- `app/globals.css` — Tailwind v4 `@theme` tokens + all component classes (`.card`, `.btn-*`, `.badge-*`, etc.)
- `app/layout.tsx` — Fonts wired, `<SessionProvider>` + `<ToastProvider>` wrapping children

---

## File Map

| Path | Role |
|---|---|
| `app/page.tsx` | Redirect → `/dashboard` |
| `app/login/page.tsx` | Login form (Client) |
| `app/(app)/layout.tsx` | App shell: Sidebar + Topbar + `<main>` |
| `app/(app)/dashboard/page.tsx` | KPI cards + bar charts (daily/historical tabs) |
| `app/(app)/input/aktual/page.tsx` | Scrap entry form + session cart |
| `app/(app)/input/surat/page.tsx` | Link delivery note to pending entry |
| `app/(app)/history/page.tsx` | Filterable/sortable history table |
| `app/(app)/export/page.tsx` | CSV + XLSX download |
| `lib/types.ts` | All shared TS interfaces |
| `lib/constants.ts` | Enums: JENIS_SCRAP, TEAMS, SHIFTS, STATUS, STORAGE_KEYS |
| `lib/crypto.ts` | `hashPassword()`, `generateId()` |
| `lib/services/storage.ts` | `read<T>()`, `write<T>()` — sole localStorage accessor |
| `lib/services/users.ts` | `getUsers()`, `getUserById()`, `updateUser()`, `seedIfNeeded()` |
| `lib/services/session.ts` | `login()`, `logout()`, `checkSession()`, `getSession()`, `setSession()` |
| `lib/services/settings.ts` | `getSettings()`, `updateSettings()` |
| `lib/services/audit.ts` | `auditLog()` |
| `lib/services/entries.ts` | `getEntries()`, `addEntry()`, `updateEntry()`, `deleteEntry()`, `getPendingEntries()`, `getEntryById()` |
| `lib/services/surat.ts` | `getSurat()`, `addSurat()`, `getSuratByEntryId()` |
| `lib/utils/date.ts` | `today()`, `nowTime()`, `detectShift()`, `formatDate()`, `formatDateTime()`, `dateRangePreset()`, `inRange()` |
| `lib/utils/comparison.ts` | `computeSelisih()`, `fmtKg()`, `fmtPct()`, `selisihLabel()`, `selisihStatusClass()` |
| `lib/utils/overdue.ts` | `checkOverdue()` |
| `components/providers/SessionProvider.tsx` | Session context, 60 s watcher, `visibilitychange` |
| `components/providers/ToastProvider.tsx` | Toast array, `useToast()` hook, auto-dismiss renderer |
| `components/auth/AuthGuard.tsx` | Redirect unauthenticated / wrong-role users |
| `components/ui/Badge.tsx` | `StatusBadge`, `SelisihBadge` |
| `components/ui/Modal.tsx` | Inline confirm dialog |
| `components/ui/Topbar.tsx` | Page title + user info + logout |
| `components/ui/Sidebar.tsx` | Nav links, active state, overdue badge, hamburger |
| `components/ui/Chart.tsx` | Chart.js grouped bar chart wrapper |

---

## Task 1: Foundation — Types + Constants

**Files:**
- Create: `lib/types.ts`
- Create: `lib/constants.ts`

- [ ] **Step 1: Create `lib/types.ts`**

```typescript
// lib/types.ts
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
  nomorSurat: string;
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
```

- [ ] **Step 2: Create `lib/constants.ts`**

```typescript
// lib/constants.ts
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
```

- [ ] **Step 3: Commit**

```bash
git add lib/types.ts lib/constants.ts
git commit -m "feat: add shared types and constants"
```

---

## Task 2: Crypto + Storage

**Files:**
- Create: `lib/crypto.ts`
- Create: `lib/services/storage.ts`

- [ ] **Step 1: Create `lib/crypto.ts`**

```typescript
// lib/crypto.ts
import { PEPPER } from '@/lib/constants';

export async function hashPassword(password: string, userId: string): Promise<string> {
  const raw = PEPPER + password + userId;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
```

- [ ] **Step 2: Create `lib/services/storage.ts`**

```typescript
// lib/services/storage.ts
export function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/crypto.ts lib/services/storage.ts
git commit -m "feat: add crypto utils and storage service"
```

---

## Task 3: User + Session Services

**Files:**
- Create: `lib/services/users.ts`
- Create: `lib/services/session.ts`

- [ ] **Step 1: Create `lib/services/users.ts`**

```typescript
// lib/services/users.ts
import { read, write } from './storage';
import { hashPassword, generateId } from '@/lib/crypto';
import { STORAGE_KEYS } from '@/lib/constants';
import type { User } from '@/lib/types';

export async function getUsers(): Promise<User[]> {
  return read<User[]>(STORAGE_KEYS.USERS, []);
}

export async function getUserById(id: string): Promise<User | undefined> {
  const users = await getUsers();
  return users.find(u => u.id === id);
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  const users = await getUsers();
  return users.find(u => u.username.toLowerCase() === username.toLowerCase());
}

export async function updateUser(id: string, patch: Partial<User>): Promise<void> {
  const users = await getUsers();
  write(STORAGE_KEYS.USERS, users.map(u => u.id === id ? { ...u, ...patch } : u));
}

export async function seedIfNeeded(): Promise<void> {
  const users = await getUsers();
  if (users.length > 0) return;

  const adminId = generateId('u');
  const opId = generateId('u');
  const now = new Date().toISOString();

  const seeded: User[] = [
    {
      id: adminId,
      username: 'admin',
      passwordHash: await hashPassword('Admin@2026', adminId),
      role: 'admin',
      team: 'Red',
      active: true,
      createdAt: now,
      lastLogin: '',
    },
    {
      id: opId,
      username: 'operator',
      passwordHash: await hashPassword('Op@2026', opId),
      role: 'operator',
      team: 'Red',
      active: true,
      createdAt: now,
      lastLogin: '',
    },
  ];

  write(STORAGE_KEYS.USERS, seeded);
}
```

- [ ] **Step 2: Create `lib/services/session.ts`**

```typescript
// lib/services/session.ts
import { read, write } from './storage';
import { hashPassword } from '@/lib/crypto';
import { STORAGE_KEYS, SESSION_HOURS } from '@/lib/constants';
import { getUserByUsername, updateUser } from './users';
import type { Session } from '@/lib/types';

export function getSession(): Session | null {
  return read<Session | null>(STORAGE_KEYS.SESSION, null);
}

export function setSession(session: Session): void {
  write(STORAGE_KEYS.SESSION, session);
}

export function checkSession(): Session | null {
  const session = getSession();
  if (!session) return null;
  if (new Date(session.expiresAt) < new Date()) {
    write(STORAGE_KEYS.SESSION, null);
    return null;
  }
  return session;
}

export async function login(username: string, password: string): Promise<Session> {
  const user = await getUserByUsername(username);
  if (!user || !user.active) throw new Error('Username atau password salah');

  const hash = await hashPassword(password, user.id);
  if (hash !== user.passwordHash) throw new Error('Username atau password salah');

  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_HOURS * 60 * 60 * 1000).toISOString();

  const session: Session = {
    userId: user.id,
    username: user.username,
    role: user.role,
    team: user.team,
    loginAt: now.toISOString(),
    expiresAt,
  };

  setSession(session);
  await updateUser(user.id, { lastLogin: now.toISOString() });
  return session;
}

export function logout(): void {
  write(STORAGE_KEYS.SESSION, null);
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/services/users.ts lib/services/session.ts
git commit -m "feat: add user and session services"
```

---

## Task 4: Settings + Audit Services

**Files:**
- Create: `lib/services/settings.ts`
- Create: `lib/services/audit.ts`

- [ ] **Step 1: Create `lib/services/settings.ts`**

```typescript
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
```

- [ ] **Step 2: Create `lib/services/audit.ts`**

```typescript
// lib/services/audit.ts
import { read, write } from './storage';
import { generateId } from '@/lib/crypto';
import { STORAGE_KEYS, AUDIT_CAP } from '@/lib/constants';
import type { AuditEntry } from '@/lib/types';

export async function auditLog(
  action: string,
  userId: string,
  entityType: string,
  entityId: string,
  detail: string
): Promise<void> {
  const log = read<AuditEntry[]>(STORAGE_KEYS.AUDIT, []);
  const entry: AuditEntry = {
    id: generateId('audit'),
    timestamp: new Date().toISOString(),
    userId,
    action,
    entityType,
    entityId,
    detail,
  };
  const updated = [entry, ...log].slice(0, AUDIT_CAP);
  write(STORAGE_KEYS.AUDIT, updated);
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/services/settings.ts lib/services/audit.ts
git commit -m "feat: add settings and audit services"
```

---

## Task 5: Entry + Surat Services

**Files:**
- Create: `lib/services/entries.ts`
- Create: `lib/services/surat.ts`

- [ ] **Step 1: Create `lib/services/entries.ts`**

```typescript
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
```

- [ ] **Step 2: Create `lib/services/surat.ts`**

```typescript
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
```

- [ ] **Step 3: Commit**

```bash
git add lib/services/entries.ts lib/services/surat.ts
git commit -m "feat: add entry and surat services"
```

---

## Task 6: Utilities

**Files:**
- Create: `lib/utils/date.ts`
- Create: `lib/utils/comparison.ts`
- Create: `lib/utils/overdue.ts`

- [ ] **Step 1: Create `lib/utils/date.ts`**

```typescript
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
```

- [ ] **Step 2: Create `lib/utils/comparison.ts`**

```typescript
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
```

- [ ] **Step 3: Create `lib/utils/overdue.ts`**

```typescript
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
```

- [ ] **Step 4: Commit**

```bash
git add lib/utils/date.ts lib/utils/comparison.ts lib/utils/overdue.ts
git commit -m "feat: add date, comparison, and overdue utilities"
```

---

## Task 7: Providers (Unblocks dev server)

**Files:**
- Create: `components/providers/SessionProvider.tsx`
- Create: `components/providers/ToastProvider.tsx`

After this task, `npm run dev` will start without import errors.

- [ ] **Step 1: Create `components/providers/SessionProvider.tsx`**

```typescript
// components/providers/SessionProvider.tsx
'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { checkSession, logout } from '@/lib/services/session';
import { seedIfNeeded } from '@/lib/services/users';
import type { Session } from '@/lib/types';

interface SessionCtx {
  session: Session | null;
  loading: boolean;
  refresh: () => void;
  signOut: () => void;
}

const Ctx = createContext<SessionCtx>({ session: null, loading: true, refresh: () => {}, signOut: () => {} });

export function useSession() { return useContext(Ctx); }

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setSession(checkSession());
  }, []);

  const signOut = useCallback(() => {
    logout();
    setSession(null);
  }, []);

  useEffect(() => {
    seedIfNeeded().then(() => {
      setSession(checkSession());
      setLoading(false);
    });

    const interval = setInterval(() => setSession(checkSession()), 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') setSession(checkSession()); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return <Ctx.Provider value={{ session, loading, refresh, signOut }}>{children}</Ctx.Provider>;
}
```

- [ ] **Step 2: Create `components/providers/ToastProvider.tsx`**

```typescript
// components/providers/ToastProvider.tsx
'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type ToastType = 'success' | 'error' | 'warn' | 'info';

interface Toast { id: number; msg: string; type: ToastType; }

interface ToastCtx { showToast: (msg: string, type?: ToastType) => void; }

const Ctx = createContext<ToastCtx>({ showToast: () => {} });

export function useToast() { return useContext(Ctx); }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((msg: string, type: ToastType = 'info') => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500);
  }, []);

  const typeClass: Record<ToastType, string> = {
    success: 'alert-success',
    error: 'alert-error',
    warn: 'alert-warn',
    info: 'alert-info',
  };

  return (
    <Ctx.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className={`alert ${typeClass[t.type]} shadow-lg max-w-sm pointer-events-auto`}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
```

- [ ] **Step 3: Start dev server and verify no import errors**

Run: `npm run dev`
Expected: Server starts on `http://localhost:3000` with no module-not-found errors in the terminal.

- [ ] **Step 4: Commit**

```bash
git add components/providers/SessionProvider.tsx components/providers/ToastProvider.tsx
git commit -m "feat: add SessionProvider and ToastProvider"
```

---

## Task 8: AuthGuard + Login Page + Root Redirect

**Files:**
- Create: `components/auth/AuthGuard.tsx`
- Modify: `app/page.tsx`
- Create: `app/login/page.tsx`

- [ ] **Step 1: Create `components/auth/AuthGuard.tsx`**

```typescript
// components/auth/AuthGuard.tsx
'use client';

import { useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/components/providers/SessionProvider';

interface Props {
  children: ReactNode;
  requiredRole?: 'admin' | 'operator';
}

export function AuthGuard({ children, requiredRole }: Props) {
  const { session, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) { router.replace('/login'); return; }
    if (requiredRole && session.role !== requiredRole) router.replace('/dashboard');
  }, [session, loading, requiredRole, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-fade text-sm">Memuat...</div>
      </div>
    );
  }

  if (!session) return null;
  if (requiredRole && session.role !== requiredRole) return null;

  return <>{children}</>;
}
```

- [ ] **Step 2: Replace `app/page.tsx` with redirect**

```typescript
// app/page.tsx
import { redirect } from 'next/navigation';

export default function RootPage() {
  redirect('/dashboard');
}
```

- [ ] **Step 3: Create `app/login/page.tsx`**

```typescript
// app/login/page.tsx
'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { login, checkSession } from '@/lib/services/session';
import { useToast } from '@/components/providers/ToastProvider';
import { useSession } from '@/components/providers/SessionProvider';

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (checkSession()) router.replace('/dashboard');
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    try {
      await login(username.trim(), password);
      refresh();
      router.replace('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-prose">Scrap Monitor</h1>
          <p className="text-sm text-fade mt-1">PT TMMIN Casting Division</p>
        </div>

        <form onSubmit={handleSubmit} className="card flex flex-col gap-4">
          <div>
            <label className="form-label">Username <span className="req">*</span></label>
            <input
              className="form-input"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoFocus
              autoComplete="username"
            />
          </div>

          <div>
            <label className="form-label">Password <span className="req">*</span></label>
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <button className="btn-primary w-full mt-2" type="submit" disabled={loading}>
            {loading ? 'Masuk...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Verify in browser**

Run: `npm run dev`
1. Navigate to `http://localhost:3000` — should redirect to `/login`
2. Enter `admin` / `Admin@2026` → redirects to `/dashboard` (404 until Task 11, that's expected)
3. DevTools → Application → Local Storage → `sms_users`: 2 entries with hashed passwords
4. `sms_session`: has `expiresAt` ~8h ahead
5. Wrong password → error toast shown, no session written

- [ ] **Step 5: Commit**

```bash
git add components/auth/AuthGuard.tsx app/page.tsx app/login/page.tsx
git commit -m "feat: add AuthGuard, login page, and root redirect"
```

---

## Task 9: UI Components — Badge, Modal, Topbar, Chart

**Files:**
- Create: `components/ui/Badge.tsx`
- Create: `components/ui/Modal.tsx`
- Create: `components/ui/Topbar.tsx`
- Create: `components/ui/Chart.tsx`

- [ ] **Step 1: Create `components/ui/Badge.tsx`**

```typescript
// components/ui/Badge.tsx
import { STATUS } from '@/lib/constants';
import type { SelisihResult } from '@/lib/utils/comparison';

interface StatusBadgeProps { status: string; }

export function StatusBadge({ status }: StatusBadgeProps) {
  const cls =
    status === STATUS.COMPLETE ? 'badge-complete' :
    status === STATUS.OVERDUE  ? 'badge-overdue' :
    'badge-pending';

  const icon =
    status === STATUS.COMPLETE ? '✓' :
    status === STATUS.OVERDUE  ? '⏰' : '⏳';

  return <span className={`badge ${cls}`}>{icon} {status}</span>;
}

interface SelisihBadgeProps { result: SelisihResult; }

export function SelisihBadge({ result }: SelisihBadgeProps) {
  const cls =
    result.label === 'ok'   ? 'badge-ok' :
    result.label === 'warn' ? 'badge-warn' :
    'badge-danger';

  const icon = result.label === 'ok' ? '✅' : result.label === 'warn' ? '⚠️' : '🔴';

  return (
    <span className={`badge ${cls}`}>
      {icon} {result.labelText}
    </span>
  );
}
```

- [ ] **Step 2: Create `components/ui/Modal.tsx`**

```typescript
// components/ui/Modal.tsx
'use client';

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function Modal({ open, title, body, confirmLabel = 'Konfirmasi', danger = false, onConfirm, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="card w-full max-w-sm flex flex-col gap-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-fade">{body}</p>
        <div className="flex gap-2 justify-end">
          <button className="btn-secondary btn-sm" onClick={onClose}>Batal</button>
          <button className={danger ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `components/ui/Topbar.tsx`**

```typescript
// components/ui/Topbar.tsx
'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@/components/providers/SessionProvider';

const TITLES: Record<string, string> = {
  '/dashboard':      'Dashboard',
  '/input/aktual':   'Input Aktual',
  '/input/surat':    'Input Surat Pengantar',
  '/history':        'Riwayat',
  '/export':         'Export Data',
};

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { session, signOut } = useSession();
  const router = useRouter();
  const title = TITLES[pathname] ?? 'Scrap Monitor';

  function handleLogout() {
    signOut();
    router.replace('/login');
  }

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-rim bg-surface shrink-0">
      <div className="flex items-center gap-3">
        <button
          className="btn-ghost btn-sm md:hidden"
          onClick={onMenuClick}
          aria-label="Menu"
        >
          ☰
        </button>
        <h1 className="font-semibold text-sm leading-tight">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-xs text-fade hidden sm:block">
          {session?.username} · <span className="capitalize">{session?.role}</span>
        </span>
        <button className="btn-ghost btn-sm" onClick={handleLogout}>Keluar</button>
      </div>
    </header>
  );
}
```

- [ ] **Step 4: Create `components/ui/Chart.tsx`**

```typescript
// components/ui/Chart.tsx
'use client';

import { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  Tooltip, Legend, BarController,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend, BarController);

interface Dataset { label: string; data: number[]; color: string; }

interface Props {
  labels: string[];
  datasets: Dataset[];
  height?: number;
}

export function BarChart({ labels, datasets, height = 260 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartJS | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();

    chartRef.current = new ChartJS(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: datasets.map(d => ({
          label: d.label,
          data: d.data,
          backgroundColor: d.color + 'cc',
          borderColor: d.color,
          borderWidth: 1,
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#8b949e', font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.y.toLocaleString('id-ID')} kg` } },
        },
        scales: {
          x: { ticks: { color: '#8b949e', font: { size: 11 } }, grid: { color: '#30363d' } },
          y: {
            ticks: {
              color: '#8b949e',
              font: { size: 11 },
              callback: v => `${Number(v).toLocaleString('id-ID')} kg`,
            },
            grid: { color: '#30363d' },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [labels, datasets]);

  return <canvas ref={canvasRef} style={{ height }} />;
}
```

- [ ] **Step 5: Commit**

```bash
git add components/ui/Badge.tsx components/ui/Modal.tsx components/ui/Topbar.tsx components/ui/Chart.tsx
git commit -m "feat: add Badge, Modal, Topbar, and Chart components"
```

---

## Task 10: Sidebar + App Shell

**Files:**
- Create: `components/ui/Sidebar.tsx`
- Create: `app/(app)/layout.tsx`

- [ ] **Step 1: Create `components/ui/Sidebar.tsx`**

```typescript
// components/ui/Sidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getEntries } from '@/lib/services/entries';
import { STATUS } from '@/lib/constants';

const NAV = [
  { href: '/dashboard',    label: 'Dashboard',            icon: '📊' },
  { href: '/input/aktual', label: 'Input Aktual',          icon: '📥' },
  { href: '/input/surat',  label: 'Input Surat Pengantar', icon: '📋' },
  { href: '/history',      label: 'Riwayat',               icon: '📁' },
  { href: '/export',       label: 'Export Data',           icon: '⬇️' },
];

interface Props { open: boolean; onClose: () => void; }

export function Sidebar({ open, onClose }: Props) {
  const pathname = usePathname();
  const [overdueCount, setOverdueCount] = useState(0);

  useEffect(() => {
    getEntries().then(entries => {
      setOverdueCount(entries.filter(e => e.status === STATUS.OVERDUE).length);
    });
  }, [pathname]);

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={onClose} />
      )}

      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 flex flex-col
        w-60 bg-surface border-r border-rim shrink-0
        transition-transform duration-200
        ${open ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="px-4 py-4 border-b border-rim">
          <p className="font-bold text-sm text-prose">Scrap Monitor</p>
          <p className="text-xs text-fade">PT TMMIN Casting</p>
        </div>

        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {NAV.map(n => {
            const active = pathname === n.href ||
              (n.href !== '/dashboard' && pathname.startsWith(n.href));
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={onClose}
                className={`nav-link ${active ? 'active' : ''}`}
              >
                <span>{n.icon}</span>
                <span className="flex-1">{n.label}</span>
                {n.href === '/input/surat' && overdueCount > 0 && (
                  <span className="bg-rose text-white text-xs rounded-full px-1.5 py-0.5 font-mono animate-pulse">
                    {overdueCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
```

- [ ] **Step 2: Create `app/(app)/layout.tsx`**

```typescript
// app/(app)/layout.tsx
'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/ui/Sidebar';
import { Topbar } from '@/components/ui/Topbar';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar onMenuClick={() => setSidebarOpen(v => !v)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify in browser**

Run: `npm run dev`
1. Log in with `admin` / `Admin@2026`
2. App shell renders: sidebar on left, topbar on top
3. At 390px width: sidebar hidden by default, ☰ button in topbar opens it as an overlay
4. Clicking a nav link closes the sidebar overlay

- [ ] **Step 4: Commit**

```bash
git add components/ui/Sidebar.tsx "app/(app)/layout.tsx"
git commit -m "feat: add Sidebar and app shell layout"
```

---

## Task 11: Dashboard Page

**Files:**
- Create: `app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Create `app/(app)/dashboard/page.tsx`**

```typescript
// app/(app)/dashboard/page.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { BarChart } from '@/components/ui/Chart';
import { StatusBadge, SelisihBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { getEntries } from '@/lib/services/entries';
import { getSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { checkOverdue } from '@/lib/utils/overdue';
import { computeSelisih, fmtKg } from '@/lib/utils/comparison';
import { formatDateTime, today, dateRangePreset, inRange } from '@/lib/utils/date';
import { JENIS_SCRAP, STATUS } from '@/lib/constants';
import type { Entry, Surat, Settings } from '@/lib/types';

type Tab = 'harian' | 'historis';
type Preset = '7d' | '14d' | '30d';

function DashboardContent() {
  const { session } = useSession();
  const [tab, setTab] = useState<Tab>('harian');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [suratList, setSuratList] = useState<Surat[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [preset, setPreset] = useState<Preset>('7d');
  const [filterTeam, setFilterTeam] = useState('');

  const load = useCallback(async () => {
    await checkOverdue();
    const [e, s, st] = await Promise.all([getEntries(), getSurat(), getSettings()]);
    setEntries(e);
    setSuratList(s);
    setSettings(st);
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 5 * 60_000);
    return () => clearInterval(iv);
  }, [load]);

  const todayStr = today();
  const visible = entries.filter(e =>
    session?.role === 'operator' ? e.team === session.team : true
  );

  // Harian
  const daily = visible.filter(e => e.tanggal === todayStr);
  const dailyPending = daily.filter(e => e.status === STATUS.PENDING || e.status === STATUS.OVERDUE).length;
  const dailyCritical = daily.filter(e => {
    if (e.status !== STATUS.COMPLETE || !e.suratPengantarId) return false;
    const sr = suratList.find(s => s.id === e.suratPengantarId);
    return sr ? computeSelisih(e.beratKg, sr.beratPengirim, settings).label === 'danger' : false;
  }).length;
  const dailyKg = daily.reduce((s, e) => s + e.beratKg, 0);

  const dailyDatasets = [
    {
      label: 'Aktual (kg)',
      color: '#14b8a6',
      data: JENIS_SCRAP.map(j => daily.filter(e => e.jenisScrap === j).reduce((s, e) => s + e.beratKg, 0)),
    },
    {
      label: 'Pengirim (kg)',
      color: '#f59e0b',
      data: JENIS_SCRAP.map(j =>
        daily
          .filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId)
          .reduce((s, e) => {
            const sr = suratList.find(su => su.id === e.suratPengantarId);
            return s + (sr?.beratPengirim ?? 0);
          }, 0)
      ),
    },
  ];

  const recent = [...daily].sort((a, b) => b.inputAt.localeCompare(a.inputAt)).slice(0, 10);

  // Historis
  const { from, to } = dateRangePreset(preset);
  const hist = visible.filter(e =>
    inRange(e.tanggal, from, to) && (filterTeam ? e.team === filterTeam : true)
  );

  const histDatasets = [
    {
      label: 'Aktual (kg)',
      color: '#14b8a6',
      data: JENIS_SCRAP.map(j => hist.filter(e => e.jenisScrap === j).reduce((s, e) => s + e.beratKg, 0)),
    },
    {
      label: 'Pengirim (kg)',
      color: '#f59e0b',
      data: JENIS_SCRAP.map(j =>
        hist
          .filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId)
          .reduce((s, e) => {
            const sr = suratList.find(su => su.id === e.suratPengantarId);
            return s + (sr?.beratPengirim ?? 0);
          }, 0)
      ),
    },
  ];

  const trendRows = JENIS_SCRAP.map(j => {
    const je = hist.filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId);
    const aktual = je.reduce((s, e) => s + e.beratKg, 0);
    const pengirim = je.reduce((s, e) => {
      const sr = suratList.find(su => su.id === e.suratPengantarId);
      return s + (sr?.beratPengirim ?? 0);
    }, 0);
    return { jenis: j, aktual, pengirim, selisih: aktual - pengirim };
  });

  function rowClass(e: Entry) {
    if (e.status === STATUS.OVERDUE) return 'row-overdue';
    if (e.status !== STATUS.COMPLETE || !e.suratPengantarId) return '';
    const sr = suratList.find(s => s.id === e.suratPengantarId);
    if (!sr) return '';
    const r = computeSelisih(e.beratKg, sr.beratPengirim, settings);
    return r.label === 'danger' ? 'row-critical' : r.label === 'warn' ? 'row-warn' : '';
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 border-b border-rim">
        <button className={`tab-btn ${tab === 'harian' ? 'active' : ''}`} onClick={() => setTab('harian')}>Harian</button>
        <button className={`tab-btn ${tab === 'historis' ? 'active' : ''}`} onClick={() => setTab('historis')}>Historis</button>
      </div>

      {tab === 'harian' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="kpi-card kpi-card-accent">
              <span className="kpi-label">Total Masuk</span>
              <span className="kpi-value">{(dailyKg / 1000).toFixed(2)}<span className="kpi-unit">ton</span></span>
              <span className="kpi-sub">{fmtKg(dailyKg)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Entri Hari Ini</span>
              <span className="kpi-value">{daily.length}</span>
            </div>
            <div className={`kpi-card ${dailyPending > 0 ? 'kpi-card-warn' : ''}`}>
              <span className="kpi-label">Pending</span>
              <span className="kpi-value">{dailyPending}</span>
            </div>
            <div className={`kpi-card ${dailyCritical > 0 ? 'kpi-card-danger' : ''}`}>
              <span className="kpi-label">Selisih Signifikan</span>
              <span className="kpi-value">{dailyCritical}</span>
            </div>
          </div>

          <div className="card">
            <p className="section-title mb-4">Aktual vs Pengirim — Hari Ini</p>
            <BarChart labels={JENIS_SCRAP as unknown as string[]} datasets={dailyDatasets} />
          </div>

          <div className="card p-0">
            <div className="px-4 py-3 border-b border-rim">
              <p className="section-title">10 Entri Terakhir</p>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Waktu</th><th>Team</th><th>Jenis</th><th>Aktual</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {recent.length === 0 && (
                    <tr><td colSpan={5} className="table-empty">Belum ada data hari ini</td></tr>
                  )}
                  {recent.map(e => (
                    <tr key={e.id} className={rowClass(e)}>
                      <td className="font-mono text-xs">{formatDateTime(e.inputAt)}</td>
                      <td>{e.team}</td>
                      <td>{e.jenisScrap}</td>
                      <td className="font-mono">{fmtKg(e.beratKg)}</td>
                      <td><StatusBadge status={e.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'historis' && (
        <div className="space-y-5">
          <div className="filters-bar">
            <div className="filter-group">
              <label>Rentang</label>
              <div className="flex gap-1">
                {(['7d', '14d', '30d'] as Preset[]).map(p => (
                  <button
                    key={p}
                    className={`btn btn-sm ${preset === p ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPreset(p)}
                  >
                    {p === '7d' ? '7 Hari' : p === '14d' ? '14 Hari' : '30 Hari'}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <label>Team</label>
              <select className="form-select w-32" value={filterTeam} onChange={e => setFilterTeam(e.target.value)}>
                <option value="">Semua</option>
                <option>Red</option>
                <option>White</option>
              </select>
            </div>
          </div>

          <div className="card">
            <p className="section-title mb-4">Kumulatif per Jenis — {from} s/d {to}</p>
            <BarChart labels={JENIS_SCRAP as unknown as string[]} datasets={histDatasets} />
          </div>

          <div className="card p-0">
            <div className="px-4 py-3 border-b border-rim">
              <p className="section-title">Tabel Selisih Kumulatif</p>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Jenis Scrap</th><th>Total Aktual</th><th>Total Pengirim</th><th>Selisih</th></tr>
                </thead>
                <tbody>
                  {trendRows.map(r => (
                    <tr key={r.jenis} className={r.selisih < 0 ? 'row-critical' : ''}>
                      <td>{r.jenis}</td>
                      <td className="font-mono">{fmtKg(r.aktual)}</td>
                      <td className="font-mono">{fmtKg(r.pengirim)}</td>
                      <td className={`font-mono font-semibold ${r.selisih < 0 ? 'text-rose' : 'text-emerald'}`}>
                        {r.selisih >= 0 ? '+' : ''}{fmtKg(r.selisih)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return <AuthGuard><DashboardContent /></AuthGuard>;
}
```

- [ ] **Step 2: Verify in browser**

Run: `npm run dev`
1. Log in → lands on `/dashboard` with 4 KPI cards + bar chart
2. Harian tab: empty table shows "Belum ada data hari ini"
3. Historis tab: preset buttons (7 Hari / 14 Hari / 30 Hari) switch date range
4. No JS console errors

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/dashboard/page.tsx"
git commit -m "feat: add dashboard page with KPI cards and charts"
```

---

## Task 12: Input Aktual Page

**Files:**
- Create: `app/(app)/input/aktual/page.tsx`

- [ ] **Step 1: Create `app/(app)/input/aktual/page.tsx`**

```typescript
// app/(app)/input/aktual/page.tsx
'use client';

import { useState, FormEvent } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { StatusBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { addEntry } from '@/lib/services/entries';
import { auditLog } from '@/lib/services/audit';
import { JENIS_SCRAP, TEAMS, SHIFTS, STATUS } from '@/lib/constants';
import { today, detectShift, formatDateTime } from '@/lib/utils/date';
import type { Entry } from '@/lib/types';

function InputAktualContent() {
  const { session } = useSession();
  const { showToast } = useToast();
  const isAdmin = session?.role === 'admin';

  const [tanggal, setTanggal] = useState(today());
  const [shift, setShift] = useState(detectShift());
  const [team, setTeam] = useState(session?.team ?? 'Red');
  const [jenisScrap, setJenisScrap] = useState(JENIS_SCRAP[0]);
  const [beratInput, setBeratInput] = useState('');
  const [satuan, setSatuan] = useState<'kg' | 'ton'>('kg');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cart, setCart] = useState<Entry[]>([]);

  const beratKg = satuan === 'ton'
    ? parseFloat(beratInput || '0') * 1000
    : parseFloat(beratInput || '0');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!beratInput || isNaN(beratKg) || beratKg <= 0) {
      showToast('Berat harus diisi dan lebih dari 0', 'error');
      return;
    }
    if (!session) return;

    setSubmitting(true);
    try {
      const entry = await addEntry({
        tanggal,
        shift,
        team,
        jenisScrap,
        beratKg,
        catatan,
        status: STATUS.PENDING,
        suratPengantarId: null,
        inputBy: session.username,
        inputAt: new Date().toISOString(),
        overdueAt: null,
        resolvedAt: null,
      });
      await auditLog('CREATE_ENTRY', session.userId, 'entry', entry.id, `${jenisScrap} ${beratKg} kg`);
      setCart(p => [entry, ...p]);
      setBeratInput('');
      setCatatan('');
      showToast('Entri berhasil disimpan', 'success');
    } catch {
      showToast('Gagal menyimpan entri', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <form onSubmit={handleSubmit} className="card space-y-4">
        <p className="section-title">Form Input Aktual</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Tanggal <span className="req">*</span></label>
            <input type="date" className="form-input" value={tanggal}
              onChange={e => setTanggal(e.target.value)} readOnly={!isAdmin} />
          </div>
          <div>
            <label className="form-label">Shift <span className="req">*</span></label>
            <select className="form-select" value={shift} onChange={e => setShift(e.target.value as typeof shift)}>
              {SHIFTS.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Team <span className="req">*</span></label>
            <select className="form-select" value={team}
              onChange={e => setTeam(e.target.value)} disabled={!isAdmin}>
              {TEAMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Jenis Scrap <span className="req">*</span></label>
            <select className="form-select" value={jenisScrap} onChange={e => setJenisScrap(e.target.value)}>
              {JENIS_SCRAP.map(j => <option key={j}>{j}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="form-label">Berat Aktual <span className="req">*</span></label>
          <div className="flex gap-2">
            <div className="input-group flex-1">
              <input type="number" className="form-input" placeholder="0" min="0" step="0.1"
                value={beratInput} onChange={e => setBeratInput(e.target.value)} />
              <span className="input-addon">{satuan}</span>
            </div>
            <div className="flex gap-1">
              {(['kg', 'ton'] as const).map(u => (
                <button key={u} type="button"
                  className={`btn btn-sm ${satuan === u ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSatuan(u)}>
                  {u}
                </button>
              ))}
            </div>
          </div>
          {beratInput && (
            <p className="form-hint">
              = {satuan === 'ton'
                ? `${(parseFloat(beratInput) * 1000).toLocaleString('id-ID')} kg`
                : `${(parseFloat(beratInput) / 1000).toFixed(4)} ton`}
            </p>
          )}
        </div>

        <div>
          <label className="form-label">Catatan</label>
          <input type="text" className="form-input" placeholder="Opsional"
            value={catatan} onChange={e => setCatatan(e.target.value)} />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan Entri'}
        </button>
      </form>

      {cart.length > 0 && (
        <div className="session-cart">
          <div className="session-cart-header">
            <span>Entri Sesi Ini</span>
            <span className="bg-accent text-canvas text-xs rounded-full px-2 py-0.5 font-mono">{cart.length}</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Waktu</th><th>Jenis</th><th>Berat</th><th>Status</th></tr>
              </thead>
              <tbody>
                {cart.map(e => (
                  <tr key={e.id}>
                    <td className="font-mono text-xs">{formatDateTime(e.inputAt)}</td>
                    <td>{e.jenisScrap}</td>
                    <td className="font-mono">{e.beratKg.toLocaleString('id-ID')} kg</td>
                    <td><StatusBadge status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InputAktualPage() {
  return <AuthGuard><InputAktualContent /></AuthGuard>;
}
```

- [ ] **Step 2: Verify in browser**

Run: `npm run dev`
1. Navigate to `/input/aktual` — form renders with all fields
2. Submit a valid entry (Harapan Jaya, 1000 kg) → success toast, entry appears in cart
3. DevTools → `sms_entries`: entry with `status: "Menunggu Surat Pengantar"`
4. Submit with berat = 0 → error toast, nothing saved
5. Switch to `ton`, enter `1.5` → hint shows `1.500 kg`; saved `beratKg` is `1500`

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/input/aktual/page.tsx"
git commit -m "feat: add input aktual page with session cart"
```

---

## Task 13: Input Surat Page

**Files:**
- Create: `app/(app)/input/surat/page.tsx`

- [ ] **Step 1: Create `app/(app)/input/surat/page.tsx`**

```typescript
// app/(app)/input/surat/page.tsx
'use client';

import { useState, useEffect, FormEvent, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { SelisihBadge, StatusBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { getPendingEntries, getEntryById } from '@/lib/services/entries';
import { addSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { auditLog } from '@/lib/services/audit';
import { computeSelisih, fmtKg, fmtPct } from '@/lib/utils/comparison';
import { formatDate, today } from '@/lib/utils/date';
import type { Entry, Settings, Surat } from '@/lib/types';

function InputSuratContent() {
  const { session } = useSession();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const preSelectedId = searchParams.get('entryId') ?? '';

  const [pending, setPending] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [selectedEntryId, setSelectedEntryId] = useState(preSelectedId);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState(today());
  const [beratInput, setBeratInput] = useState('');
  const [satuan, setSatuan] = useState<'kg' | 'ton'>('kg');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ surat: Surat; entry: Entry } | null>(null);

  useEffect(() => {
    Promise.all([getPendingEntries(), getSettings()]).then(([p, s]) => {
      setPending(p);
      setSettings(s);
    });
  }, []);

  useEffect(() => {
    if (!selectedEntryId) { setSelectedEntry(null); return; }
    getEntryById(selectedEntryId).then(e => setSelectedEntry(e ?? null));
  }, [selectedEntryId]);

  const beratPengirimKg = satuan === 'ton'
    ? parseFloat(beratInput || '0') * 1000
    : parseFloat(beratInput || '0');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedEntryId) { showToast('Pilih entri aktual terlebih dahulu', 'error'); return; }
    if (!nomorSurat.trim()) { showToast('Nomor surat harus diisi', 'error'); return; }
    if (!beratInput || isNaN(beratPengirimKg) || beratPengirimKg <= 0) {
      showToast('Berat pengirim harus diisi dan lebih dari 0', 'error');
      return;
    }
    if (!session || !selectedEntry) return;

    setSubmitting(true);
    try {
      const surat = await addSurat({
        nomorSurat: nomorSurat.trim(),
        tanggalSurat,
        jenisScrap: selectedEntry.jenisScrap,
        beratPengirim: beratPengirimKg,
        entryId: selectedEntryId,
        inputBy: session.username,
        inputAt: new Date().toISOString(),
      });
      await auditLog('CREATE_SURAT', session.userId, 'surat', surat.id, `linked to ${selectedEntryId}`);
      setResult({ surat, entry: selectedEntry });
      showToast('Surat pengantar berhasil disimpan', 'success');
      setNomorSurat('');
      setBeratInput('');
      const updated = await getPendingEntries();
      setPending(updated);
      setSelectedEntryId('');
      setSelectedEntry(null);
    } catch {
      showToast('Gagal menyimpan surat pengantar', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const comparison = result
    ? computeSelisih(result.entry.beratKg, result.surat.beratPengirim, settings)
    : null;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <form onSubmit={handleSubmit} className="card space-y-4">
        <p className="section-title">Form Input Surat Pengantar</p>

        <div>
          <label className="form-label">Entri Aktual (Pending) <span className="req">*</span></label>
          <select className="form-select" value={selectedEntryId}
            onChange={e => setSelectedEntryId(e.target.value)}>
            <option value="">-- Pilih entri aktual --</option>
            {pending.map(e => (
              <option key={e.id} value={e.id}>
                {formatDate(e.tanggal)} · {e.jenisScrap} · {e.beratKg.toLocaleString('id-ID')} kg · {e.team} · {e.inputBy}
              </option>
            ))}
          </select>
          {selectedEntry && (
            <div className="mt-2 p-3 bg-elevated rounded-lg text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-fade">Jenis</span><span>{selectedEntry.jenisScrap}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Berat Aktual</span>
                <span className="font-mono">{fmtKg(selectedEntry.beratKg)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Team / Shift</span>
                <span>{selectedEntry.team} / {selectedEntry.shift}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Status</span>
                <StatusBadge status={selectedEntry.status} />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">No. Surat Pengantar <span className="req">*</span></label>
            <input type="text" className="form-input" placeholder="SP-2026-001"
              value={nomorSurat} onChange={e => setNomorSurat(e.target.value)} />
          </div>
          <div>
            <label className="form-label">Tanggal Surat <span className="req">*</span></label>
            <input type="date" className="form-input" value={tanggalSurat}
              onChange={e => setTanggalSurat(e.target.value)} />
          </div>
        </div>

        <div>
          <label className="form-label">Berat Pengirim <span className="req">*</span></label>
          <div className="flex gap-2">
            <div className="input-group flex-1">
              <input type="number" className="form-input" placeholder="0" min="0" step="0.1"
                value={beratInput} onChange={e => setBeratInput(e.target.value)} />
              <span className="input-addon">{satuan}</span>
            </div>
            <div className="flex gap-1">
              {(['kg', 'ton'] as const).map(u => (
                <button key={u} type="button"
                  className={`btn btn-sm ${satuan === u ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSatuan(u)}>
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan & Cocokkan'}
        </button>
      </form>

      {result && comparison && (
        <div className="card space-y-3">
          <p className="section-title">Hasil Komparasi</p>
          <div>
            <div className="comparison-row">
              <span className="comparison-label">Berat Aktual</span>
              <span className="comparison-value">{fmtKg(result.entry.beratKg)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Berat Pengirim</span>
              <span className="comparison-value">{fmtKg(result.surat.beratPengirim)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Selisih</span>
              <span className={`comparison-value ${comparison.selisihKg < 0 ? 'text-rose' : 'text-emerald'}`}>
                {comparison.selisihKg >= 0 ? '+' : ''}{fmtKg(comparison.selisihKg)}
              </span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Persentase Selisih</span>
              <span className="comparison-value">{fmtPct(comparison.selisihPct)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Status</span>
              <SelisihBadge result={comparison} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InputSuratPage() {
  return (
    <AuthGuard>
      <Suspense>
        <InputSuratContent />
      </Suspense>
    </AuthGuard>
  );
}
```

- [ ] **Step 2: Verify in browser**

Run: `npm run dev`
1. Create 2+ entries at `/input/aktual`
2. Navigate to `/input/surat` — pending dropdown shows those entries
3. Select an entry → preview card appears
4. Fill in `nomorSurat`, `tanggalSurat`, `beratPengirim` → submit
5. Comparison card shows selisih values and badge
6. DevTools → entry `status` is `"Lengkap"`, `suratPengantarId` is set
7. Navigate to `/input/surat?entryId=<id>` → entry pre-selected in dropdown

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/input/surat/page.tsx"
git commit -m "feat: add input surat page with comparison result"
```

---

## Task 14: History Page

**Files:**
- Create: `app/(app)/history/page.tsx`

- [ ] **Step 1: Create `app/(app)/history/page.tsx`**

```typescript
// app/(app)/history/page.tsx
'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { StatusBadge, SelisihBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { getEntries } from '@/lib/services/entries';
import { getSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { computeSelisih, fmtKg, fmtPct } from '@/lib/utils/comparison';
import { formatDate } from '@/lib/utils/date';
import { JENIS_SCRAP, TEAMS, SHIFTS, STATUS } from '@/lib/constants';
import type { Entry, Surat, Settings } from '@/lib/types';

const PAGE_SIZE = 20;
type SortKey = 'tanggal' | 'jenisScrap' | 'beratKg' | 'team';

function HistoryContent() {
  const { session } = useSession();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [suratList, setSuratList] = useState<Surat[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [page, setPage] = useState(0);
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [filterShift, setFilterShift] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('tanggal');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    Promise.all([getEntries(), getSurat(), getSettings()]).then(([e, s, st]) => {
      setEntries(e); setSuratList(s); setSettings(st);
    });
  }, []);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(v => !v);
    else { setSortKey(key); setSortAsc(true); }
    setPage(0);
  }

  const filtered = useMemo(() => entries
    .filter(e => session?.role === 'operator' ? e.team === session.team : true)
    .filter(e => !filterFrom || e.tanggal >= filterFrom)
    .filter(e => !filterTo || e.tanggal <= filterTo)
    .filter(e => !filterJenis || e.jenisScrap === filterJenis)
    .filter(e => !filterTeam || e.team === filterTeam)
    .filter(e => !filterShift || e.shift === filterShift)
    .filter(e => !filterStatus || e.status === filterStatus)
    .sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string')
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
    }),
    [entries, session, filterFrom, filterTo, filterJenis, filterTeam, filterShift, filterStatus, sortKey, sortAsc]
  );

  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  function rowClass(e: Entry) {
    if (e.status === STATUS.OVERDUE) return 'row-overdue';
    if (e.status !== STATUS.COMPLETE || !e.suratPengantarId) return '';
    const sr = suratList.find(s => s.id === e.suratPengantarId);
    if (!sr) return '';
    const r = computeSelisih(e.beratKg, sr.beratPengirim, settings);
    return r.label === 'danger' ? 'row-critical' : r.label === 'warn' ? 'row-warn' : '';
  }

  function thClass(key: SortKey) {
    return `sortable${sortKey === key ? ' sorted' : ''}`;
  }

  return (
    <div className="space-y-4">
      <div className="filters-bar">
        <div className="filter-group">
          <label>Dari</label>
          <input type="date" className="form-input w-36" value={filterFrom}
            onChange={e => { setFilterFrom(e.target.value); setPage(0); }} />
        </div>
        <div className="filter-group">
          <label>Sampai</label>
          <input type="date" className="form-input w-36" value={filterTo}
            onChange={e => { setFilterTo(e.target.value); setPage(0); }} />
        </div>
        <div className="filter-group">
          <label>Jenis Scrap</label>
          <select className="form-select w-40" value={filterJenis}
            onChange={e => { setFilterJenis(e.target.value); setPage(0); }}>
            <option value="">Semua</option>
            {JENIS_SCRAP.map(j => <option key={j}>{j}</option>)}
          </select>
        </div>
        {session?.role === 'admin' && (
          <div className="filter-group">
            <label>Team</label>
            <select className="form-select w-28" value={filterTeam}
              onChange={e => { setFilterTeam(e.target.value); setPage(0); }}>
              <option value="">Semua</option>
              {TEAMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
        )}
        <div className="filter-group">
          <label>Shift</label>
          <select className="form-select w-28" value={filterShift}
            onChange={e => { setFilterShift(e.target.value); setPage(0); }}>
            <option value="">Semua</option>
            {SHIFTS.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="filter-group">
          <label>Status</label>
          <select className="form-select w-44" value={filterStatus}
            onChange={e => { setFilterStatus(e.target.value); setPage(0); }}>
            <option value="">Semua</option>
            <option value={STATUS.PENDING}>{STATUS.PENDING}</option>
            <option value={STATUS.COMPLETE}>{STATUS.COMPLETE}</option>
            <option value={STATUS.OVERDUE}>{STATUS.OVERDUE}</option>
          </select>
        </div>
      </div>

      <div className="card p-0">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className={thClass('tanggal')} onClick={() => toggleSort('tanggal')}>
                  Tanggal {sortKey === 'tanggal' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th>Shift</th>
                <th className={thClass('team')} onClick={() => toggleSort('team')}>
                  Team {sortKey === 'team' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th className={thClass('jenisScrap')} onClick={() => toggleSort('jenisScrap')}>
                  Jenis {sortKey === 'jenisScrap' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th className={thClass('beratKg')} onClick={() => toggleSort('beratKg')}>
                  Aktual {sortKey === 'beratKg' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th>Pengirim</th>
                <th>Selisih</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 && (
                <tr><td colSpan={9} className="table-empty">Tidak ada data</td></tr>
              )}
              {paginated.map(e => {
                const sr = suratList.find(s => s.id === e.suratPengantarId);
                const comp = sr ? computeSelisih(e.beratKg, sr.beratPengirim, settings) : null;
                return (
                  <tr key={e.id} className={rowClass(e)}>
                    <td className="font-mono text-xs whitespace-nowrap">{formatDate(e.tanggal)}</td>
                    <td>{e.shift}</td>
                    <td>{e.team}</td>
                    <td>{e.jenisScrap}</td>
                    <td className="font-mono">{fmtKg(e.beratKg)}</td>
                    <td className="font-mono">{sr ? fmtKg(sr.beratPengirim) : '—'}</td>
                    <td>
                      {comp ? (
                        <div className="flex flex-col gap-1">
                          <span className={`font-mono text-xs ${comp.selisihKg < 0 ? 'text-rose' : 'text-emerald'}`}>
                            {comp.selisihKg >= 0 ? '+' : ''}{fmtKg(comp.selisihKg)}
                          </span>
                          <SelisihBadge result={comp} />
                        </div>
                      ) : '—'}
                    </td>
                    <td><StatusBadge status={e.status} /></td>
                    <td>
                      {(e.status === STATUS.PENDING || e.status === STATUS.OVERDUE) ? (
                        <Link href={`/input/surat?entryId=${e.id}`} className="btn-secondary btn-sm">
                          Cocokkan
                        </Link>
                      ) : (
                        <span className="text-fade text-xs">{sr?.nomorSurat ?? '—'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pagination px-4 py-3 border-t border-rim">
          <span>{filtered.length} entri ditemukan</span>
          <div className="pagination-controls">
            <button className="btn-secondary btn-sm" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>
              ← Prev
            </button>
            <span className="px-3 py-1 text-xs">{page + 1} / {Math.max(1, totalPages)}</span>
            <button className="btn-secondary btn-sm" onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  return <AuthGuard><HistoryContent /></AuthGuard>;
}
```

- [ ] **Step 2: Verify in browser**

Run: `npm run dev`
1. Navigate to `/history` — table renders all entries
2. Filter by jenis scrap → rows narrow correctly
3. Click "Aktual" column header → rows reorder; click again → reverse order
4. Entries with selisih >3% have red left border (`row-critical`)
5. Overdue entries have purple left border (`row-overdue`)
6. "Cocokkan" button links to `/input/surat?entryId=...`
7. Pagination controls work for >20 entries

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/history/page.tsx"
git commit -m "feat: add history page with filters, sort, and pagination"
```

---

## Task 15: Export Page

**Files:**
- Create: `app/(app)/export/page.tsx`

- [ ] **Step 1: Create `app/(app)/export/page.tsx`**

```typescript
// app/(app)/export/page.tsx
'use client';

import { useState, useEffect, useMemo } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { getEntries } from '@/lib/services/entries';
import { getSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { auditLog } from '@/lib/services/audit';
import { computeSelisih } from '@/lib/utils/comparison';
import { TEAMS } from '@/lib/constants';
import type { Entry, Surat, Settings } from '@/lib/types';

const COLUMNS = [
  'Tanggal', 'Shift', 'Team', 'Jenis Scrap',
  'Berat Aktual (kg)', 'Berat Pengirim (kg)',
  'Selisih (kg)', 'Selisih (%)', 'Status Selisih',
  'Status Entry', 'No. Surat Pengantar', 'User Input',
];

function ExportContent() {
  const { session } = useSession();
  const { showToast } = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [suratList, setSuratList] = useState<Surat[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterTeam, setFilterTeam] = useState('');

  useEffect(() => {
    Promise.all([getEntries(), getSurat(), getSettings()]).then(([e, s, st]) => {
      setEntries(e); setSuratList(s); setSettings(st);
    });
  }, []);

  const filtered = useMemo(() => entries
    .filter(e => session?.role === 'operator' ? e.team === session.team : true)
    .filter(e => !filterFrom || e.tanggal >= filterFrom)
    .filter(e => !filterTo || e.tanggal <= filterTo)
    .filter(e => !filterTeam || e.team === filterTeam),
    [entries, session, filterFrom, filterTo, filterTeam]
  );

  function buildRows(): (string | number)[][] {
    return filtered.map(e => {
      const sr = suratList.find(s => s.id === e.suratPengantarId);
      const comp = sr ? computeSelisih(e.beratKg, sr.beratPengirim, settings) : null;
      return [
        e.tanggal, e.shift, e.team, e.jenisScrap,
        e.beratKg,
        sr?.beratPengirim ?? '',
        comp?.selisihKg ?? '',
        comp ? parseFloat(comp.selisihPct.toFixed(2)) : '',
        comp?.labelText ?? '',
        e.status,
        sr?.nomorSurat ?? '',
        e.inputBy,
      ];
    });
  }

  async function exportCSV() {
    const rows = buildRows();
    const lines = [
      COLUMNS.join(','),
      ...rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scrap-monitor-${filterFrom || 'all'}-${filterTo || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (session) await auditLog('EXPORT_CSV', session.userId, 'export', '', `${rows.length} rows`);
    showToast('CSV berhasil diunduh', 'success');
  }

  async function exportXLSX() {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([COLUMNS, ...buildRows()]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Scrap Monitor');
    XLSX.writeFile(wb, `scrap-monitor-${filterFrom || 'all'}-${filterTo || 'all'}.xlsx`);
    if (session) await auditLog('EXPORT_XLSX', session.userId, 'export', '', `${filtered.length} rows`);
    showToast('Excel berhasil diunduh', 'success');
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="card space-y-4">
        <p className="section-title">Filter Export</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Dari Tanggal</label>
            <input type="date" className="form-input" value={filterFrom}
              onChange={e => setFilterFrom(e.target.value)} />
          </div>
          <div>
            <label className="form-label">Sampai Tanggal</label>
            <input type="date" className="form-input" value={filterTo}
              onChange={e => setFilterTo(e.target.value)} />
          </div>
        </div>

        {session?.role === 'admin' && (
          <div>
            <label className="form-label">Team</label>
            <select className="form-select" value={filterTeam}
              onChange={e => setFilterTeam(e.target.value)}>
              <option value="">Semua Team</option>
              {TEAMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
        )}

        <div className="p-4 bg-elevated rounded-lg">
          <p className="text-sm text-fade">
            <span className="text-prose font-semibold">{filtered.length}</span> entri akan diekspor
          </p>
          <p className="text-xs text-fade mt-1">Kolom: {COLUMNS.join(', ')}</p>
        </div>

        <div className="flex gap-3">
          <button className="btn-secondary flex-1" onClick={exportCSV} disabled={filtered.length === 0}>
            ⬇ Export CSV
          </button>
          <button className="btn-primary flex-1" onClick={exportXLSX} disabled={filtered.length === 0}>
            ⬇ Export Excel (.xlsx)
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ExportPage() {
  return <AuthGuard><ExportContent /></AuthGuard>;
}
```

- [ ] **Step 2: Verify in browser**

Run: `npm run dev`
1. Navigate to `/export`
2. Filter by date → entry count updates
3. Export CSV → `.csv` downloads; open in Excel/Sheets — 12 columns, correct data
4. Export Excel → `.xlsx` downloads with "Scrap Monitor" sheet
5. DevTools → `sms_audit_log`: EXPORT_CSV / EXPORT_XLSX entries present

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/export/page.tsx"
git commit -m "feat: add export page with CSV and XLSX download"
```

---

## End-to-End Verification

After all tasks complete, run the full verification sequence:

- [ ] First load → DevTools `sms_users` has 2 entries with hashed passwords (not plaintext)
- [ ] Login `admin/Admin@2026` → lands on `/dashboard`; `sms_session.expiresAt` ~8h ahead
- [ ] Wrong password → error toast, no session written
- [ ] Manually set `sms_session.expiresAt` to a past date in DevTools → navigate → redirects to `/login`
- [ ] Input 3 entries at `/input/aktual` → all in session cart + `sms_entries`
- [ ] Link surat at `/input/surat` → entry `status` becomes `"Lengkap"`, comparison card shows
- [ ] Create entry + surat with selisih >3% → red left-border row in `/history`
- [ ] Dashboard bar chart renders actuals per jenis scrap
- [ ] Mobile 390px: hamburger ☰ visible, sidebar opens as overlay, tables scroll horizontally
- [ ] Export CSV + XLSX → both download with 12 columns and correct data

---

## Self-Review

**Spec coverage:**
- F-01 Auth ✓ Tasks 7–8 (login, session watcher, AuthGuard, 8h expiry)
- F-02 Input Aktual ✓ Task 12 (form, session cart, auto-shift, kg/ton toggle)
- F-03 Input Surat ✓ Task 13 (pending dropdown, `?entryId` pre-select, status update to Lengkap)
- F-04 Komparasi ✓ Task 13 (inline comparison card); Tasks 11/14 (row highlights)
- F-05 Dashboard daily ✓ Task 11 (4 KPI cards, bar chart, recent 10 table)
- F-05 Dashboard historis ✓ Task 11 (preset buttons, cumulative chart, selisih trend table)
- F-06 Flags ✓ Task 10 Sidebar (overdue count badge); Tasks 6/11 (`checkOverdue` on mount + 5 min)
- F-07 Export ✓ Task 15 (CSV + XLSX, 12 columns, audit log on each download)

**Type consistency:**
- `Entry.suratPengantarId: string | null` — consistent across entries.ts, surat.ts, all pages ✓
- `SelisihResult.label: 'ok' | 'warn' | 'danger'` — used identically in Badge, dashboard, history ✓
- `STATUS.PENDING / COMPLETE / OVERDUE` string literals — used as constants, never hardcoded ✓
- `Session.role: 'admin' | 'operator'` matches `User.role` ✓

**No placeholders:** Every step has complete, runnable code ✓
