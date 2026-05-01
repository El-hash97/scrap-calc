'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge, SelisihBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { getEntries, updateEntry, deleteEntry } from '@/lib/services/entries';
import { getSurat, updateSurat, deleteSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { auditLog } from '@/lib/services/audit';
import { computeSelisih, fmtKg, fmtPct } from '@/lib/utils/comparison';
import { formatDate, formatDateTime } from '@/lib/utils/date';
import { JENIS_SCRAP, TEAMS, SHIFTS, STATUS } from '@/lib/constants';
import type { Entry, Surat, Settings } from '@/lib/types';

const PAGE_SIZE = 20;
type SortKey = 'tanggal' | 'jenisScrap' | 'beratKg' | 'team';

/* ── Edit modal ─────────────────────────────────────────── */
interface EditModalProps {
  entry: Entry;
  surat: Surat | null;
  isAdmin: boolean;
  onSave: (entryPatch: Partial<Entry>, suratPatch?: Partial<Surat>) => Promise<void>;
  onClose: () => void;
}

function EditModal({ entry, surat, isAdmin, onSave, onClose }: EditModalProps) {
  const [tanggal, setTanggal] = useState(entry.tanggal);
  const [shift, setShift] = useState(entry.shift);
  const [team, setTeam] = useState(entry.team);
  const [jenisScrap, setJenisScrap] = useState(entry.jenisScrap);
  const [beratInput, setBeratInput] = useState(String(entry.beratKg));
  const [catatan, setCatatan] = useState(entry.catatan);
  const [beratPengirimInput, setBeratPengirimInput] = useState(surat ? String(surat.beratPengirim) : '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const beratKg = parseFloat(beratInput);
    if (isNaN(beratKg) || beratKg <= 0) return;
    setSaving(true);
    try {
      const entryPatch: Partial<Entry> = { tanggal, shift, team, jenisScrap, beratKg, catatan };
      const suratPatch: Partial<Surat> | undefined = surat && beratPengirimInput
        ? { beratPengirim: parseFloat(beratPengirimInput) || surat.beratPengirim }
        : undefined;
      await onSave(entryPatch, suratPatch);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 overflow-y-auto">
      <div className="card w-full max-w-md my-4 flex flex-col gap-4">
        <h2 className="text-base font-semibold">Edit Entri</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Tanggal</label>
            <input type="date" className="form-input" value={tanggal}
              onChange={e => setTanggal(e.target.value)} readOnly={!isAdmin} />
          </div>
          <div>
            <label className="form-label">Shift</label>
            <select className="form-select" value={shift} onChange={e => setShift(e.target.value)}>
              {SHIFTS.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Team</label>
            <select className="form-select" value={team}
              onChange={e => setTeam(e.target.value)} disabled={!isAdmin}>
              {TEAMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Jenis Scrap</label>
            <select className="form-select" value={jenisScrap} onChange={e => setJenisScrap(e.target.value)}>
              {JENIS_SCRAP.map(j => <option key={j}>{j}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="form-label">Berat Aktual (kg)</label>
          <input type="number" className="form-input" min="0" step="0.1"
            value={beratInput} onChange={e => setBeratInput(e.target.value)} />
        </div>

        {surat && (
          <div>
            <label className="form-label">Berat Pengirim (kg)</label>
            <input type="number" className="form-input" min="0" step="0.1"
              value={beratPengirimInput} onChange={e => setBeratPengirimInput(e.target.value)} />
          </div>
        )}

        <div>
          <label className="form-label">Catatan</label>
          <input type="text" className="form-input" value={catatan}
            onChange={e => setCatatan(e.target.value)} />
        </div>

        <div className="flex gap-2 justify-end">
          <button className="btn-secondary btn-sm" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main page ───────────────────────────────────────────── */
function HistoryContent() {
  const { session } = useSession();
  const { showToast } = useToast();
  const isAdmin = session?.role === 'admin';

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

  const [editEntry, setEditEntry] = useState<Entry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Entry | null>(null);

  async function load() {
    const [e, s, st] = await Promise.all([getEntries(), getSurat(), getSettings()]);
    setEntries(e); setSuratList(s); setSettings(st);
  }

  useEffect(() => { load(); }, []);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(v => !v);
    else { setSortKey(key); setSortAsc(true); }
    setPage(0);
  }

  const filtered = useMemo(() => entries
    .filter(e => !isAdmin ? e.team === session?.team : true)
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
    [entries, isAdmin, session, filterFrom, filterTo, filterJenis, filterTeam, filterShift, filterStatus, sortKey, sortAsc]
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

  async function handleSaveEdit(entryPatch: Partial<Entry>, suratPatch?: Partial<Surat>) {
    if (!editEntry || !session) return;
    await updateEntry(editEntry.id, entryPatch);
    if (suratPatch && editEntry.suratPengantarId) {
      await updateSurat(editEntry.suratPengantarId, suratPatch);
    }
    await auditLog('UPDATE_ENTRY', session.userId, 'entry', editEntry.id, 'edited via riwayat');
    await load();
    setEditEntry(null);
    showToast('Entri berhasil diperbarui', 'success');
  }

  async function handleDelete() {
    if (!deleteTarget || !session) return;
    if (deleteTarget.suratPengantarId) {
      await deleteSurat(deleteTarget.suratPengantarId);
    }
    await deleteEntry(deleteTarget.id);
    await auditLog('DELETE_ENTRY', session.userId, 'entry', deleteTarget.id, 'deleted via riwayat');
    await load();
    setDeleteTarget(null);
    showToast('Entri berhasil dihapus', 'success');
  }

  const editSurat = editEntry?.suratPengantarId
    ? suratList.find(s => s.id === editEntry.suratPengantarId) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Filters */}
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
        {isAdmin && (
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
                    <td className="whitespace-nowrap">
                      <div className="font-mono text-xs">{formatDate(e.tanggal)}</div>
                      <div className="text-xs text-fade">{formatDateTime(e.inputAt)}</div>
                    </td>
                    <td>{e.shift}</td>
                    <td>{e.team}</td>
                    <td>{e.jenisScrap}</td>
                    <td className="font-mono text-xs">{fmtKg(e.beratKg)}</td>
                    <td className="font-mono text-xs">
                      {sr ? (
                        <div>
                          <div>{fmtKg(sr.beratPengirim)}</div>
                          <div className="text-fade text-xs">{formatDateTime(sr.inputAt)}</div>
                        </div>
                      ) : '—'}
                    </td>
                    <td>
                      {comp ? (
                        <div className="flex flex-col gap-1">
                          <span className={`font-mono text-xs ${comp.selisihKg < 0 ? 'text-rose' : 'text-emerald'}`}>
                            {comp.selisihKg >= 0 ? '+' : ''}{fmtKg(comp.selisihKg)}
                          </span>
                          <span className="text-xs text-fade">{fmtPct(comp.selisihPct)}</span>
                          <SelisihBadge result={comp} />
                        </div>
                      ) : '—'}
                    </td>
                    <td><StatusBadge status={e.status} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        {(e.status === STATUS.PENDING || e.status === STATUS.OVERDUE) && (
                          <Link href={`/input/surat?entryId=${e.id}`} className="btn-secondary btn-sm">
                            Cocokkan
                          </Link>
                        )}
                        <button
                          className="btn-ghost btn-sm"
                          onClick={() => setEditEntry(e)}
                          aria-label="Edit entri"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          className="btn-danger btn-sm"
                          onClick={() => setDeleteTarget(e)}
                          aria-label="Hapus entri"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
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

      {editEntry && (
        <EditModal
          entry={editEntry}
          surat={editSurat}
          isAdmin={isAdmin}
          onSave={handleSaveEdit}
          onClose={() => setEditEntry(null)}
        />
      )}

      <Modal
        open={!!deleteTarget}
        title="Hapus Entri"
        body={deleteTarget
          ? `Hapus entri ${deleteTarget.jenisScrap} ${fmtKg(deleteTarget.beratKg)} (${formatDate(deleteTarget.tanggal)})? Surat pengantar terkait juga akan dihapus.`
          : ''}
        confirmLabel="Hapus"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default function HistoryPage() {
  return <AuthGuard><HistoryContent /></AuthGuard>;
}
