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
