# Scrap Monitor — Next.js Architecture Design
**Date:** 2026-04-28  
**Stack:** Next.js 16.2.4 · Tailwind CSS v4 · TypeScript · localStorage (v1, backend-ready)

---

## Constraints & Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Storage | localStorage now, backend later | v1 scope; async service layer enables migration |
| State management | React Context + plain async functions | No external deps; migration-friendly |
| Auth guard | Per-page `AuthGuard` HOC | Granular role control; easy to add `requiredRole` |
| Data filtering | UI layer reads session from context | Simpler service layer; pages own their filter logic |

---

## Folder Structure

```
app/
  globals.css                      # Tailwind v4 @theme + component classes
  layout.tsx                       # Server: fonts (Outfit + IBM Plex Mono), providers
  page.tsx                         # Server: redirect → /dashboard
  login/
    page.tsx                       # Client: login form
  (app)/
    layout.tsx                     # Server: sidebar + topbar shell
    dashboard/page.tsx
    input/
      aktual/page.tsx
      surat/page.tsx               # reads ?entryId via useSearchParams
    history/page.tsx
    export/page.tsx

lib/
  types.ts                         # All shared TypeScript interfaces
  constants.ts                     # JENIS_SCRAP, TEAMS, SHIFTS, STATUS, STORAGE_KEYS
  crypto.ts                        # hashPassword(password, userId), generateId(prefix)
  services/
    storage.ts                     # ONLY file that touches localStorage: read<T>(), write<T>()
    users.ts                       # getUsers(), getUserById(), updateUser(), seedIfNeeded()
    entries.ts                     # getEntries(), addEntry(), updateEntry(), deleteEntry()
    surat.ts                       # getSurat(), addSurat()
    session.ts                     # login(), logout(), checkSession(), getSession(), setSession()
    settings.ts                    # getSettings(), updateSettings()
    audit.ts                       # auditLog(action, userId, entityType, entityId, detail)
  utils/
    date.ts                        # today(), nowTime(), detectShift(), formatDate(), formatDateTime(), dateRangePreset(), inRange()
    comparison.ts                  # computeSelisih(), fmtKg(), fmtPct(), selisihLabel()
    overdue.ts                     # checkOverdue() — marks PENDING entries >24h as OVERDUE

components/
  providers/
    SessionProvider.tsx            # 'use client': session context, 60s watcher, visibilitychange
    ToastProvider.tsx              # 'use client': toast array state, useToast() hook, toast renderer
  auth/
    AuthGuard.tsx                  # 'use client': redirects unauthenticated/wrong-role users
  ui/
    Sidebar.tsx                    # 'use client': nav links, active state, overdue badge
    Topbar.tsx                     # 'use client': page title, user info, logout
    Modal.tsx                      # 'use client': inline confirm dialog
    Badge.tsx                      # Pure JSX: statusBadge(), selisihBadge()
    Chart.tsx                      # 'use client': Chart.js bar chart wrapper
```

---

## Types (`lib/types.ts`)

```ts
export interface Entry {
  id: string; tanggal: string; shift: string; team: string;
  jenisScrap: string; beratKg: number; catatan: string; status: string;
  suratPengantarId: string | null; inputBy: string; inputAt: string;
  overdueAt: string | null; resolvedAt: string | null;
}
export interface Surat {
  id: string; nomorSurat: string; tanggalSurat: string;
  jenisScrap: string; beratPengirim: number;
  entryId: string; inputBy: string; inputAt: string;
}
export interface User {
  id: string; username: string; passwordHash: string;
  role: 'admin' | 'operator'; team: string;
  active: boolean; createdAt: string; lastLogin: string;
}
export interface Session {
  userId: string; username: string;
  role: 'admin' | 'operator'; team: string;
  loginAt: string; expiresAt: string;
}
export interface Settings {
  selisihWarnPct: number;        // default 1.0
  selisihCriticalPct: number;    // default 3.0
  overdueThresholdHours: number; // default 24
}
export interface AuditEntry {
  id: string; timestamp: string; userId: string;
  action: string; entityType: string; entityId: string; detail: string;
}
```

---

## Service Layer

`lib/services/storage.ts` is the **only** file that calls `localStorage`:
```ts
export function read<T>(key: string, fallback: T): T
export function write<T>(key: string, value: T): void
```

All other services import from `storage.ts` and expose **async functions**:
```ts
// lib/services/entries.ts
export async function getEntries(): Promise<Entry[]>
export async function addEntry(data: Omit<Entry, 'id'>): Promise<Entry>
export async function updateEntry(id: string, patch: Partial<Entry>): Promise<void>
export async function deleteEntry(id: string): Promise<void>
export async function getPendingEntries(): Promise<Entry[]>
export async function getEntryById(id: string): Promise<Entry | undefined>
```

**Migration path:** Replace `storage.ts` implementations with `fetch()` calls. Every service stays the same. Every UI component stays the same.

### Seeding (`lib/services/users.ts`)
`seedIfNeeded()` runs on first app load (called from `SessionProvider` mount). Seeds:
- `admin / Admin@2026` → role: admin, team: Red
- `operator / Op@2026` → role: operator, team: Red

Passwords hashed with SHA-256: `hash(PEPPER + password + userId)` where `PEPPER = 'SMS_TMMIN_CASTING_2026'`.

---

## Auth & Session

### `lib/services/session.ts`
- `login(username, password)` — hash + compare, write session with `expiresAt = now + 8h`
- `logout()` — clears `sms_session`
- `checkSession()` — returns `Session | null`, clears storage if expired

### `SessionProvider`
```tsx
'use client'
// Exposes: { session: Session | null, loading: boolean, refresh(), signOut() }
// Checks session: on mount, every 60s, on visibilitychange
```

### `AuthGuard`
```tsx
'use client'
interface Props { children: ReactNode; requiredRole?: 'admin' | 'operator' }
// If !session → router.replace('/login')
// If requiredRole && session.role !== requiredRole → router.replace('/dashboard')
// While loading → <LoadingSpinner />
```

Usage in every protected page:
```tsx
export default function DashboardPage() {
  return <AuthGuard><Dashboard /></AuthGuard>
}
```

---

## Component Architecture

### Providers
Both mounted in `app/layout.tsx` (server component wrapping client providers):
```tsx
<SessionProvider>
  <ToastProvider>{children}</ToastProvider>
</SessionProvider>
```

`ToastProvider` manages `Toast[]` state, auto-dismisses after 3500ms, renders stack fixed bottom-right.

### App Shell (`app/(app)/layout.tsx`)
Server component. Layout: `flex h-screen` with `<Sidebar>` (240px) + `<div flex-col>` containing `<Topbar>` + `<main>`.

### Sidebar
- `usePathname()` for active link highlighting
- Nav links: Dashboard, Input Aktual, Input Surat, Riwayat, Export
- Overdue badge: loads `getEntries()` on mount, counts `OVERDUE` status, shows red pill
- Collapses to hamburger below `md` breakpoint

### Topbar
- Derives page title from `usePathname()`
- Shows `session.username` + logout button

### Modal
Inline component, no global stack:
```tsx
<Modal open={open} title="..." body="..." confirmLabel="Hapus" danger onConfirm={...} onClose={...} />
```

### Chart
```tsx
'use client'
// useRef<Chart> to hold instance
// useEffect: destroy previous → create new on data change
```

---

## Page Architecture

All pages: `AuthGuard` wrapper → `useEffect` fetches from services → `useState` drives rendering.

### `/login`
No `AuthGuard`. Redirects to `/dashboard` if session already active.

### `/dashboard`
- Loads `getEntries()` + `getSurat()` on mount
- Calls `checkOverdue()` on mount + every 5 min
- Two tabs (Harian/Historis) via `useState`
- Role filter applied in component: operator sees only `session.team` entries

### `/input/aktual`
- Cart: `useState<string[]>` of entry IDs
- Operators: `team` locked, `tanggal` readonly
- Submit → `addEntry()` → push ID to cart

### `/input/surat`
- `useSearchParams()` for `?entryId` pre-selection
- Loads `getPendingEntries()` on mount
- Submit → `addSurat()` → show comparison result inline

### `/history`
- All data loaded once on mount
- Filtering + sorting in-memory
- Pagination via `useState` page index (20 rows/page)
- Operator sees only `session.team` entries

### `/export`
- Preview: in-memory filter + count
- CSV: client-side `URL.createObjectURL`
- XLSX: SheetJS `XLSX.writeFile`
- Both fire `auditLog()` after download

---

## localStorage Schema

| Key | Type | Notes |
|---|---|---|
| `sms_users` | `User[]` | Seeded on first load |
| `sms_entries` | `Entry[]` | Core data |
| `sms_surat` | `Surat[]` | Linked to entries |
| `sms_session` | `Session` | Single active session object |
| `sms_settings` | `Settings` | Defaults: warn=1%, critical=3%, overdue=24h |
| `sms_audit_log` | `AuditEntry[]` | Capped at 500 entries |

---

## Styling

- **Tailwind v4** with `@theme` block defining tokens: `--color-canvas` `--color-surface` `--color-elevated` `--color-rim` `--color-prose` `--color-fade` `--color-accent` `--color-teal` `--color-emerald` `--color-rose`
- **Fonts:** Outfit (UI) + IBM Plex Mono (data) via `next/font/google`, injected as CSS vars `--fui` / `--fmono`
- **Component classes** in `@layer components`: `.card` `.btn-*` `.form-input` `.form-select` `.kpi-card` `.badge-*` `.alert-*` `.nav-link` `.tab-btn`
- **Row status:** left border — `row-critical` (rose), `row-warn` (amber), `row-overdue` (purple)

---

## CDN Dependencies (npm packages)
- `chart.js` — bar charts
- `xlsx` — Excel export
