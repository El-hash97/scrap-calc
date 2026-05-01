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
  const [jenisScrap, setJenisScrap] = useState<string>(JENIS_SCRAP[0]);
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
        <p className="section-title">Form Input Berat Aktual</p>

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
