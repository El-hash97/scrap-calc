'use client';

import { useState, useEffect, FormEvent } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useToast } from '@/components/providers/ToastProvider';
import { getSettings, updateSettings } from '@/lib/services/settings';
import type { Settings } from '@/lib/types';

function SettingsContent() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1,
    selisihCriticalPct: 3,
    overdueThresholdHours: 24,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (settings.selisihWarnPct <= 0 || settings.selisihCriticalPct <= 0 || settings.overdueThresholdHours <= 0) {
      showToast('Semua nilai harus lebih dari 0', 'error');
      return;
    }
    if (settings.selisihWarnPct >= settings.selisihCriticalPct) {
      showToast('Batas peringatan harus lebih kecil dari batas kritis', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateSettings(settings);
      showToast('Pengaturan berhasil disimpan', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <form onSubmit={handleSubmit} className="card space-y-5">
        <p className="section-title">Parameter Selisih Berat</p>

        <div className="space-y-4">
          <div>
            <label className="form-label">
              Batas Peringatan Selisih <span className="req">*</span>
            </label>
            <div className="input-group">
              <input
                type="number" className="form-input" min="0.1" max="100" step="0.1"
                value={settings.selisihWarnPct}
                onChange={e => setSettings(s => ({ ...s, selisihWarnPct: parseFloat(e.target.value) || 0 }))}
              />
              <span className="input-addon">%</span>
            </div>
            <p className="form-hint">Selisih di atas nilai ini akan ditandai peringatan (kuning)</p>
          </div>

          <div>
            <label className="form-label">
              Batas Kritis Selisih <span className="req">*</span>
            </label>
            <div className="input-group">
              <input
                type="number" className="form-input" min="0.1" max="100" step="0.1"
                value={settings.selisihCriticalPct}
                onChange={e => setSettings(s => ({ ...s, selisihCriticalPct: parseFloat(e.target.value) || 0 }))}
              />
              <span className="input-addon">%</span>
            </div>
            <p className="form-hint">Selisih di atas nilai ini akan ditandai kritis (merah)</p>
          </div>
        </div>

        <div className="border-t border-rim pt-5">
          <p className="section-title mb-4">Parameter Overdue</p>
          <div>
            <label className="form-label">
              Batas Waktu Overdue <span className="req">*</span>
            </label>
            <div className="input-group">
              <input
                type="number" className="form-input" min="1" max="168" step="1"
                value={settings.overdueThresholdHours}
                onChange={e => setSettings(s => ({ ...s, overdueThresholdHours: parseInt(e.target.value) || 0 }))}
              />
              <span className="input-addon">jam</span>
            </div>
            <p className="form-hint">
              Entri yang belum dilengkapi surat pengantar setelah batas ini akan berstatus Overdue
            </p>
          </div>
        </div>

        <div className="border-t border-rim pt-4">
          <div className="p-3 bg-elevated rounded-lg text-xs space-y-1 mb-4">
            <div className="flex justify-between">
              <span className="text-fade">Peringatan aktif pada</span>
              <span className="font-mono text-accent">&gt; {settings.selisihWarnPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fade">Kritis aktif pada</span>
              <span className="font-mono text-rose">&gt; {settings.selisihCriticalPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fade">Overdue setelah</span>
              <span className="font-mono text-fade">{settings.overdueThresholdHours} jam</span>
            </div>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SettingsPage() {
  return <AuthGuard requiredRole="admin"><SettingsContent /></AuthGuard>;
}
