'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Menu, LogOut, Sun, Moon } from 'lucide-react';
import { useSession } from '@/components/providers/SessionProvider';
import { useTheme } from '@/components/providers/ThemeProvider';

const TITLES: Record<string, string> = {
  '/dashboard':      'Dashboard',
  '/input/aktual':   'Input Berat Aktual',
  '/input/surat':    'Input Berat Pengirim',
  '/history':        'Riwayat',
  '/export':         'Export Data',
  '/settings':       'Pengaturan',
};

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { session, signOut } = useSession();
  const { theme, toggle } = useTheme();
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
          aria-label="Buka menu navigasi"
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        <h1 className="font-semibold text-sm leading-tight">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-xs text-fade hidden sm:block">
          {session?.username} · <span className="capitalize">{session?.role}</span>
        </span>
        <button
          className="btn-ghost btn-sm"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        >
          {theme === 'dark'
            ? <Sun size={15} aria-hidden="true" />
            : <Moon size={15} aria-hidden="true" />
          }
        </button>
        <button className="btn-ghost btn-sm" onClick={handleLogout} aria-label="Keluar">
          <LogOut size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}
