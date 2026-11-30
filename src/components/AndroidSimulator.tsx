import React, { useState } from 'react';
import {
  Award,
  BatteryCharging,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Home,
  Search,
  Signal,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  BerakhlakKey,
  BerakhlakScores,
  SipenaDatabase,
  UserRole,
} from '../types/sipena';
import {
  BERAKHLAK_ASPECTS,
  calculateEvaluationMetrics,
  formatPeriodLabel,
  getQuotaStats,
} from '../utils/scoring';
import { AsnPhoto } from './AsnPhoto';

interface AndroidSimulatorProps {
  db: SipenaDatabase;
  periodKey: string;
  userRole: UserRole;
  onSaveEvaluation: (payload: {
    asnId: string;
    scores: BerakhlakScores;
    catatan: string;
  }) => Promise<void>;
  onClose: () => void;
}

type MobileTab = 'home' | 'eval' | 'rank' | 'recap' | 'asn';

export const AndroidSimulator: React.FC<AndroidSimulatorProps> = ({
  db,
  periodKey,
  onSaveEvaluation,
  onClose,
}) => {
  const [tab, setTab] = useState<MobileTab>('home');
  const [search, setSearch] = useState('');
  const activeEmployees = db.employees.filter((e) => !e.isRetired);
  const [selectedId, setSelectedId] = useState<string>(activeEmployees[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const selectedEmp =
    activeEmployees.find((e) => e.id === selectedId) || activeEmployees[0];
  const existingEval = selectedEmp
    ? db.evaluations[`${periodKey}__${selectedEmp.id}`]
    : undefined;

  const [scores, setScores] = useState<BerakhlakScores>(
    existingEval?.scores || {
      berorientasiPelayanan: 4,
      akuntabel: 4,
      kompeten: 4,
      harmonis: 4,
      loyal: 4,
      adaptif: 4,
      kolaboratif: 4,
    }
  );

  const quota = getQuotaStats(db.employees, db.evaluations, periodKey, selectedEmp?.id);
  const liveMetrics = calculateEvaluationMetrics(scores);

  const evaluatedList = activeEmployees
    .map((emp) => ({ emp, rec: db.evaluations[`${periodKey}__${emp.id}`] }))
    .filter((x) => Boolean(x.rec));

  const avgScore =
    evaluatedList.length > 0
      ? evaluatedList.reduce((acc, x) => acc + x.rec!.nilai100, 0) / evaluatedList.length
      : 0;

  const top10 = [...evaluatedList]
    .sort((a, b) => b.rec!.nilai100 - a.rec!.nilai100)
    .slice(0, 10);

  const handleSelectEmployee = (id: string) => {
    setSelectedId(id);
    const ev = db.evaluations[`${periodKey}__${id}`];
    setScores(
      ev?.scores || {
        berorientasiPelayanan: 4,
        akuntabel: 4,
        kompeten: 4,
        harmonis: 4,
        loyal: 4,
        adaptif: 4,
        kolaboratif: 4,
      }
    );
    setTab('eval');
  };

  const handleMobileSave = async () => {
    if (!selectedEmp) return;
    if (liveMetrics.predikat === 'Sangat Baik' && quota.isQuotaFullForTarget) {
      setToast(`Kuota 80% Sangat Baik (${quota.maxSangatBaik} ASN) penuh!`);
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setSaving(true);
    try {
      await onSaveEvaluation({ asnId: selectedEmp.id, scores, catatan: existingEval?.catatan || '' });
      setToast(`Nilai ${selectedEmp.nama} tersimpan!`);
      setTimeout(() => setToast(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const nowTime = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={onClose}
          className="mb-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-slate-900 text-xs font-bold shadow-lg hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
          Tutup Simulator Android
        </button>

        {/* Realistic Android Smartphone Frame */}
        <div className="w-[375px] h-[740px] max-h-[85vh] bg-slate-900 rounded-[44px] p-3 shadow-2xl border-[3px] border-slate-700 flex flex-col">
          {/* Inner Screen */}
          <div className="flex-1 bg-slate-50 rounded-[34px] overflow-hidden flex flex-col relative">
            {/* Android Status Bar */}
            <div className="h-7 bg-[#0B1E3B] text-white px-5 flex items-center justify-between text-[11px] font-medium shrink-0">
              <span className="font-mono tabular-nums">{nowTime}</span>
              <div className="w-16 h-3.5 bg-slate-950 rounded-full" />
              <div className="flex items-center gap-1.5">
                <Signal className="w-3 h-3" />
                <Wifi className="w-3 h-3" />
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
              </div>
            </div>

            {/* Mobile App Top Bar */}
            <div className="h-12 bg-[#0F294A] text-white px-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={db.settings.logoUrl}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="w-6 h-7 object-contain bg-white rounded p-0.5 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">SIPENA Banyuwangi</div>
                  <div className="text-[10px] text-amber-300 truncate">
                    {formatPeriodLabel(periodKey)}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded text-white">
                {evaluatedList.length}/{activeEmployees.length}
              </span>
            </div>

            {toast && (
              <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold text-center shadow">
                {toast}
              </div>
            )}

            {/* Mobile Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-20">
              {tab === 'home' && (
                <>
                  <div className="bg-gradient-to-br from-[#0F294A] to-[#1D4E89] text-white rounded-2xl p-4 space-y-2">
                    <div className="text-[11px] text-amber-300 font-semibold">
                      Cabang Dinas Pendidikan Kab. Banyuwangi
                    </div>
                    <div className="text-sm font-bold leading-snug">
                      Evaluasi ASN BerAKHLAK Terpadu
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <div className="bg-white/10 rounded-xl p-2 text-center">
                        <div className="text-lg font-bold font-mono tabular-nums">
                          {activeEmployees.length}
                        </div>
                        <div className="text-[10px] text-blue-100">ASN</div>
                      </div>
                      <div className="bg-white/10 rounded-xl p-2 text-center">
                        <div className="text-lg font-bold font-mono text-emerald-300 tabular-nums">
                          {evaluatedList.length}
                        </div>
                        <div className="text-[10px] text-blue-100">Ternilai</div>
                      </div>
                      <div className="bg-white/10 rounded-xl p-2 text-center">
                        <div className="text-lg font-bold font-mono text-amber-300 tabular-nums">
                          {avgScore.toFixed(1)}
                        </div>
                        <div className="text-[10px] text-blue-100">Rata-rata</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Kuota Sangat Baik (80%)</span>
                      <span className="font-mono tabular-nums">
                        {quota.currentSangatBaikAll}/{quota.maxSangatBaik}
                      </span>
                    </div>
                    <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{
                          width: `${
                            quota.maxSangatBaik > 0
                              ? Math.min(
                                  100,
                                  (quota.currentSangatBaikAll / quota.maxSangatBaik) * 100
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab('eval')}
                    className="w-full min-h-[48px] bg-[#0F294A] text-white text-xs font-bold rounded-2xl flex items-center justify-center gap-2 shadow cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4 text-amber-300" />
                    Mulai Penilaian BerAKHLAK
                  </button>
                </>
              )}

              {tab === 'eval' && selectedEmp && (
                <div className="space-y-3">
                  <select
                    value={selectedEmp.id}
                    onChange={(e) => handleSelectEmployee(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl"
                  >
                    {activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.no}. {emp.nama} {db.evaluations[`${periodKey}__${emp.id}`] ? '(✓)' : ''}
                      </option>
                    ))}
                  </select>

                  <div className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center gap-3">
                    <AsnPhoto employee={selectedEmp} size="sm" aspect="4x6" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {selectedEmp.nama}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{selectedEmp.skpd}</div>
                      <div className="text-xs font-mono font-bold text-blue-700 mt-0.5 tabular-nums">
                        Nilai: {liveMetrics.nilai100.toFixed(1)} · {liveMetrics.predikat}
                      </div>
                    </div>
                  </div>

                  {BERAKHLAK_ASPECTS.map((asp) => (
                    <div
                      key={asp.key}
                      className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2"
                    >
                      <div className="text-xs font-bold text-slate-900">
                        {asp.no}. {asp.label}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5].map((val) => {
                          const checked = scores[asp.key] === val;
                          const wouldBreakQuota =
                            quota.isQuotaFullForTarget &&
                            calculateEvaluationMetrics({
                              ...scores,
                              [asp.key as BerakhlakKey]: val,
                            }).predikat === 'Sangat Baik';
                          return (
                            <button
                              key={val}
                              type="button"
                              disabled={wouldBreakQuota}
                              onClick={() => setScores({ ...scores, [asp.key]: val })}
                              className={`min-h-[44px] rounded-xl border text-xs font-bold font-mono flex items-center justify-center transition-colors ${
                                checked
                                  ? 'bg-[#0F294A] border-[#0F294A] text-white'
                                  : wouldBreakQuota
                                    ? 'bg-slate-100 text-slate-300 border-slate-200'
                                    : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleMobileSave}
                    className="w-full min-h-[48px] bg-emerald-700 text-white text-xs font-bold rounded-2xl flex items-center justify-center gap-2 shadow cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'Menyimpan...' : 'Simpan Nilai ASN'}
                  </button>
                </div>
              )}

              {tab === 'rank' && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 px-1">
                    Top 10 ASN Terbaik ({formatPeriodLabel(periodKey)})
                  </div>
                  {top10.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                      Belum ada penilaian pada periode ini.
                    </div>
                  ) : (
                    top10.map((item, idx) => (
                      <div
                        key={item.emp.id}
                        className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <AsnPhoto employee={item.emp} size="xs" aspect="3x4" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {item.emp.nama}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {item.emp.skpd}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          {item.rec!.nilai100.toFixed(1)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {(tab === 'recap' || tab === 'asn') && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari ASN..."
                      className="w-full min-h-[44px] pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                  {activeEmployees
                    .filter(
                      (e) =>
                        !search.trim() ||
                        e.nama.toLowerCase().includes(search.toLowerCase()) ||
                        e.skpd.toLowerCase().includes(search.toLowerCase())
                    )
                    .map((emp) => {
                      const rec = db.evaluations[`${periodKey}__${emp.id}`];
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => handleSelectEmployee(emp.id)}
                          className="w-full bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-left min-h-[56px]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AsnPhoto employee={emp} size="xs" aspect="4x6" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {emp.no}. {emp.nama}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {emp.skpd}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                              {rec ? rec.nilai100.toFixed(1) : '-'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {rec ? rec.predikat : 'Belum'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Android Bottom Navigation Bar */}
            <div className="h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1 shrink-0">
              {[
                { id: 'home', label: 'Beranda', icon: Home },
                { id: 'eval', label: 'Nilai', icon: ClipboardCheck },
                { id: 'rank', label: 'Peringkat', icon: Award },
                { id: 'recap', label: 'Rekap', icon: FileSpreadsheet },
                { id: 'asn', label: 'ASN', icon: Users },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as MobileTab)}
                    className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                      active ? 'text-[#0F294A] font-bold' : 'text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px]">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
