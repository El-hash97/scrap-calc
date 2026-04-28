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
