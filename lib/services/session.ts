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
