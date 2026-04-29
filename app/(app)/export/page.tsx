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
