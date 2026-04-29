'use client';

import { useState, useEffect, FormEvent, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { SelisihBadge, StatusBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { getPendingEntries, getEntryById } from '@/lib/services/entries';
import { addSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { auditLog } from '@/lib/services/audit';
import { computeSelisih, fmtKg, fmtPct } from '@/lib/utils/comparison';
import { formatDate, today } from '@/lib/utils/date';
import type { Entry, Settings, Surat } from '@/lib/types';

function InputSuratContent() {
  const { session } = useSession();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const preSelectedId = searchParams.get('entryId') ?? '';

  const [pending, setPending] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [selectedEntryId, setSelectedEntryId] = useState(preSelectedId);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState(today());
  const [beratInput, setBeratInput] = useState('');
  const [satuan, setSatuan] = useState<'kg' | 'ton'>('kg');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ surat: Surat; entry: Entry } | null>(null);

  useEffect(() => {
    Promise.all([getPendingEntries(), getSettings()]).then(([p, s]) => {
      setPending(p);
      setSettings(s);
    });
  }, []);

  useEffect(() => {
    if (!selectedEntryId) { setSelectedEntry(null); return; }
    getEntryById(selectedEntryId).then(e => setSelectedEntry(e ?? null));
  }, [selectedEntryId]);

  const beratPengirimKg = satuan === 'ton'
    ? parseFloat(beratInput || '0') * 1000
    : parseFloat(beratInput || '0');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedEntryId) { showToast('Pilih entri aktual terlebih dahulu', 'error'); return; }
    if (!nomorSurat.trim()) { showToast('Nomor surat harus diisi', 'error'); return; }
    if (!beratInput || isNaN(beratPengirimKg) || beratPengirimKg <= 0) {
      showToast('Berat pengirim harus diisi dan lebih dari 0', 'error');
      return;
    }
    if (!session || !selectedEntry) return;

    setSubmitting(true);
    try {
      const surat = await addSurat({
        nomorSurat: nomorSurat.trim(),
        tanggalSurat,
        jenisScrap: selectedEntry.jenisScrap,
        beratPengirim: beratPengirimKg,
        entryId: selectedEntryId,
        inputBy: session.username,
        inputAt: new Date().toISOString(),
      });
      await auditLog('CREATE_SURAT', session.userId, 'surat', surat.id, `linked to ${selectedEntryId}`);
      setResult({ surat, entry: selectedEntry });
      showToast('Surat pengantar berhasil disimpan', 'success');
      setNomorSurat('');
      setBeratInput('');
      const updated = await getPendingEntries();
      setPending(updated);
      setSelectedEntryId('');
      setSelectedEntry(null);
    } catch {
      showToast('Gagal menyimpan surat pengantar', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const comparison = result
    ? computeSelisih(result.entry.beratKg, result.surat.beratPengirim, settings)
    : null;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <form onSubmit={handleSubmit} className="card space-y-4">
        <p className="section-title">Form Input Surat Pengantar</p>

        <div>
          <label className="form-label">Entri Aktual (Pending) <span className="req">*</span></label>
          <select className="form-select" value={selectedEntryId}
            onChange={e => setSelectedEntryId(e.target.value)}>
            <option value="">-- Pilih entri aktual --</option>
            {pending.map(e => (
              <option key={e.id} value={e.id}>
                {formatDate(e.tanggal)} · {e.jenisScrap} · {e.beratKg.toLocaleString('id-ID')} kg · {e.team} · {e.inputBy}
              </option>
            ))}
          </select>
          {selectedEntry && (
            <div className="mt-2 p-3 bg-elevated rounded-lg text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-fade">Jenis</span><span>{selectedEntry.jenisScrap}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Berat Aktual</span>
                <span className="font-mono">{fmtKg(selectedEntry.beratKg)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Team / Shift</span>
                <span>{selectedEntry.team} / {selectedEntry.shift}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fade">Status</span>
                <StatusBadge status={selectedEntry.status} />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">No. Surat Pengantar <span className="req">*</span></label>
            <input type="text" className="form-input" placeholder="SP-2026-001"
              value={nomorSurat} onChange={e => setNomorSurat(e.target.value)} />
          </div>
          <div>
            <label className="form-label">Tanggal Surat <span className="req">*</span></label>
            <input type="date" className="form-input" value={tanggalSurat}
              onChange={e => setTanggalSurat(e.target.value)} />
          </div>
        </div>

        <div>
          <label className="form-label">Berat Pengirim <span className="req">*</span></label>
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
        </div>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan & Cocokkan'}
        </button>
      </form>

      {result && comparison && (
        <div className="card space-y-3">
          <p className="section-title">Hasil Komparasi</p>
          <div>
            <div className="comparison-row">
              <span className="comparison-label">Berat Aktual</span>
              <span className="comparison-value">{fmtKg(result.entry.beratKg)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Berat Pengirim</span>
              <span className="comparison-value">{fmtKg(result.surat.beratPengirim)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Selisih</span>
              <span className={`comparison-value ${comparison.selisihKg < 0 ? 'text-rose' : 'text-emerald'}`}>
                {comparison.selisihKg >= 0 ? '+' : ''}{fmtKg(comparison.selisihKg)}
              </span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Persentase Selisih</span>
              <span className="comparison-value">{fmtPct(comparison.selisihPct)}</span>
            </div>
            <div className="comparison-row">
              <span className="comparison-label">Status</span>
              <SelisihBadge result={comparison} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InputSuratPage() {
  return (
    <AuthGuard>
      <Suspense>
        <InputSuratContent />
      </Suspense>
    </AuthGuard>
  );
}
