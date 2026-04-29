'use client';

import { useEffect, useState, useCallback } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { BarChart } from '@/components/ui/Chart';
import { StatusBadge, SelisihBadge } from '@/components/ui/Badge';
import { useSession } from '@/components/providers/SessionProvider';
import { getEntries } from '@/lib/services/entries';
import { getSurat } from '@/lib/services/surat';
import { getSettings } from '@/lib/services/settings';
import { checkOverdue } from '@/lib/utils/overdue';
import { computeSelisih, fmtKg } from '@/lib/utils/comparison';
import { formatDateTime, today, dateRangePreset, inRange } from '@/lib/utils/date';
import { JENIS_SCRAP, STATUS } from '@/lib/constants';
import type { Entry, Surat, Settings } from '@/lib/types';

type Tab = 'harian' | 'historis';
type Preset = '7d' | '14d' | '30d';

function DashboardContent() {
  const { session } = useSession();
  const [tab, setTab] = useState<Tab>('harian');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [suratList, setSuratList] = useState<Surat[]>([]);
  const [settings, setSettings] = useState<Settings>({
    selisihWarnPct: 1, selisihCriticalPct: 3, overdueThresholdHours: 24,
  });
  const [preset, setPreset] = useState<Preset>('7d');
  const [filterTeam, setFilterTeam] = useState('');

  const load = useCallback(async () => {
    await checkOverdue();
    const [e, s, st] = await Promise.all([getEntries(), getSurat(), getSettings()]);
    setEntries(e);
    setSuratList(s);
    setSettings(st);
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 5 * 60_000);
    return () => clearInterval(iv);
  }, [load]);

  const todayStr = today();
  const visible = entries.filter(e =>
    session?.role === 'operator' ? e.team === session.team : true
  );

  // Harian
  const daily = visible.filter(e => e.tanggal === todayStr);
  const dailyPending = daily.filter(e => e.status === STATUS.PENDING || e.status === STATUS.OVERDUE).length;
  const dailyCritical = daily.filter(e => {
    if (e.status !== STATUS.COMPLETE || !e.suratPengantarId) return false;
    const sr = suratList.find(s => s.id === e.suratPengantarId);
    return sr ? computeSelisih(e.beratKg, sr.beratPengirim, settings).label === 'danger' : false;
  }).length;
  const dailyKg = daily.reduce((s, e) => s + e.beratKg, 0);

  const dailyDatasets = [
    {
      label: 'Aktual (kg)',
      color: '#14b8a6',
      data: JENIS_SCRAP.map(j => daily.filter(e => e.jenisScrap === j).reduce((s, e) => s + e.beratKg, 0)),
    },
    {
      label: 'Pengirim (kg)',
      color: '#f59e0b',
      data: JENIS_SCRAP.map(j =>
        daily
          .filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId)
          .reduce((s, e) => {
            const sr = suratList.find(su => su.id === e.suratPengantarId);
            return s + (sr?.beratPengirim ?? 0);
          }, 0)
      ),
    },
  ];

  const recent = [...daily].sort((a, b) => b.inputAt.localeCompare(a.inputAt)).slice(0, 5);

  // Historis
  const { from, to } = dateRangePreset(preset);
  const hist = visible.filter(e =>
    inRange(e.tanggal, from, to) && (filterTeam ? e.team === filterTeam : true)
  );

  const histDatasets = [
    {
      label: 'Aktual (kg)',
      color: '#14b8a6',
      data: JENIS_SCRAP.map(j => hist.filter(e => e.jenisScrap === j).reduce((s, e) => s + e.beratKg, 0)),
    },
    {
      label: 'Pengirim (kg)',
      color: '#f59e0b',
      data: JENIS_SCRAP.map(j =>
        hist
          .filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId)
          .reduce((s, e) => {
            const sr = suratList.find(su => su.id === e.suratPengantarId);
            return s + (sr?.beratPengirim ?? 0);
          }, 0)
      ),
    },
  ];

  const trendRows = JENIS_SCRAP.map(j => {
    const je = hist.filter(e => e.jenisScrap === j && e.status === STATUS.COMPLETE && e.suratPengantarId);
    const aktual = je.reduce((s, e) => s + e.beratKg, 0);
    const pengirim = je.reduce((s, e) => {
      const sr = suratList.find(su => su.id === e.suratPengantarId);
      return s + (sr?.beratPengirim ?? 0);
    }, 0);
    return { jenis: j, aktual, pengirim, selisih: aktual - pengirim };
  });

  function rowClass(e: Entry) {
    if (e.status === STATUS.OVERDUE) return 'row-overdue';
    if (e.status !== STATUS.COMPLETE || !e.suratPengantarId) return '';
    const sr = suratList.find(s => s.id === e.suratPengantarId);
    if (!sr) return '';
    const r = computeSelisih(e.beratKg, sr.beratPengirim, settings);
    return r.label === 'danger' ? 'row-critical' : r.label === 'warn' ? 'row-warn' : '';
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 border-b border-rim">
        <button className={`tab-btn ${tab === 'harian' ? 'active' : ''}`} onClick={() => setTab('harian')}>Harian</button>
        <button className={`tab-btn ${tab === 'historis' ? 'active' : ''}`} onClick={() => setTab('historis')}>Historis</button>
      </div>

      {tab === 'harian' && (
        <div className="space-y-4">
          {/* KPI row — always 4 across on md+ */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="kpi-card kpi-card-accent">
              <span className="kpi-label">Total Masuk</span>
              <span className="kpi-value">{(dailyKg / 1000).toFixed(2)}<span className="kpi-unit">ton</span></span>
              <span className="kpi-sub">{fmtKg(dailyKg)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Entri Hari Ini</span>
              <span className="kpi-value">{daily.length}</span>
            </div>
            <div className={`kpi-card ${dailyPending > 0 ? 'kpi-card-warn' : ''}`}>
              <span className="kpi-label">Pending</span>
              <span className="kpi-value">{dailyPending}</span>
            </div>
            <div className={`kpi-card ${dailyCritical > 0 ? 'kpi-card-danger' : ''}`}>
              <span className="kpi-label">Selisih Kritis</span>
              <span className="kpi-value">{dailyCritical}</span>
            </div>
          </div>

          {/* Chart + Table side-by-side on desktop */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="card md:col-span-3">
              <p className="section-title mb-3">Aktual vs Pengirim — Hari Ini</p>
              <BarChart labels={JENIS_SCRAP as unknown as string[]} datasets={dailyDatasets} height={200} />
            </div>

            <div className="card p-0 md:col-span-2 flex flex-col">
              <div className="px-4 py-3 border-b border-rim shrink-0">
                <p className="section-title">5 Entri Terakhir</p>
              </div>
              <div className="table-wrap flex-1">
                <table>
                  <thead>
                    <tr>
                      <th>Jenis</th>
                      <th>Aktual</th>
                      <th>Pengirim</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.length === 0 && (
                      <tr><td colSpan={4} className="table-empty">Belum ada data hari ini</td></tr>
                    )}
                    {recent.map(e => {
                      const sr = suratList.find(s => s.id === e.suratPengantarId);
                      return (
                        <tr key={e.id} className={rowClass(e)}>
                          <td>
                            <div className="text-xs font-medium">{e.jenisScrap}</div>
                            <div className="text-xs text-fade">{e.team}</div>
                          </td>
                          <td className="font-mono text-xs">{fmtKg(e.beratKg)}</td>
                          <td className="font-mono text-xs">{sr ? fmtKg(sr.beratPengirim) : <span className="text-fade">—</span>}</td>
                          <td><StatusBadge status={e.status} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'historis' && (
        <div className="space-y-4">
          {/* Compact filter bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1">
              {(['7d', '14d', '30d'] as Preset[]).map(p => (
                <button
                  key={p}
                  className={`btn btn-sm ${preset === p ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setPreset(p)}
                >
                  {p === '7d' ? '7 Hari' : p === '14d' ? '14 Hari' : '30 Hari'}
                </button>
              ))}
            </div>
            <select className="form-select w-32" value={filterTeam} onChange={e => setFilterTeam(e.target.value)}>
              <option value="">Semua Team</option>
              <option>Red</option>
              <option>White</option>
            </select>
            <span className="text-xs text-fade ml-auto">{from} s/d {to}</span>
          </div>

          {/* Chart + trend table side-by-side on desktop */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="card md:col-span-3">
              <p className="section-title mb-3">Kumulatif per Jenis</p>
              <BarChart labels={JENIS_SCRAP as unknown as string[]} datasets={histDatasets} height={200} />
            </div>

            <div className="card p-0 md:col-span-2 flex flex-col">
              <div className="px-4 py-3 border-b border-rim shrink-0">
                <p className="section-title">Selisih Kumulatif</p>
              </div>
              <div className="table-wrap flex-1">
                <table>
                  <thead>
                    <tr>
                      <th>Jenis</th>
                      <th>Aktual</th>
                      <th>Pengirim</th>
                      <th>Selisih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trendRows.map(r => (
                      <tr key={r.jenis} className={r.selisih < 0 ? 'row-critical' : ''}>
                        <td className="text-xs font-medium">{r.jenis}</td>
                        <td className="font-mono text-xs">{fmtKg(r.aktual)}</td>
                        <td className="font-mono text-xs">{fmtKg(r.pengirim)}</td>
                        <td className={`font-mono text-xs font-semibold ${r.selisih < 0 ? 'text-rose' : 'text-emerald'}`}>
                          {r.selisih >= 0 ? '+' : ''}{fmtKg(r.selisih)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return <AuthGuard><DashboardContent /></AuthGuard>;
}
