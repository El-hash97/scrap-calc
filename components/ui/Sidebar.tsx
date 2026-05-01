'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LayoutDashboard, ClipboardList, FileText, History, Download, Settings } from 'lucide-react';
import { getEntries } from '@/lib/services/entries';
import { useSession } from '@/components/providers/SessionProvider';
import { STATUS } from '@/lib/constants';

const NAV = [
  { href: '/dashboard',    label: 'Dashboard',            icon: LayoutDashboard },
  { href: '/input/aktual', label: 'Input Berat Aktual',  icon: ClipboardList },
  { href: '/input/surat',  label: 'Input Berat Pengirim', icon: FileText },
  { href: '/history',      label: 'Riwayat',               icon: History },
  { href: '/export',       label: 'Export Data',           icon: Download },
  { href: '/settings',     label: 'Pengaturan',            icon: Settings, adminOnly: true },
];

interface Props { open: boolean; onClose: () => void; }

export function Sidebar({ open, onClose }: Props) {
  const pathname = usePathname();
  const { session } = useSession();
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
          {NAV.filter(n => !n.adminOnly || session?.role === 'admin').map(n => {
            const active = pathname === n.href ||
              (n.href !== '/dashboard' && pathname.startsWith(n.href));
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={onClose}
                className={`nav-link ${active ? 'active' : ''}`}
              >
                <n.icon size={16} aria-hidden="true" />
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
