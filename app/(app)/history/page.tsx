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
