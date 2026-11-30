import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileDown,
  Lock,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AsnEmployee,
  BerakhlakKey,
  BerakhlakScores,
  EvaluationRecord,
  InstansiSettings,
  UserRole,
} from '../types/sipena';
import {
  BERAKHLAK_ASPECTS,
  SCALE_OPTIONS,
  calculateEvaluationMetrics,
  formatPeriodLabel,
  getQuotaStats,
} from '../utils/scoring';
import { AsnPhoto } from './AsnPhoto';
import { generateIndividualPdf } from '../utils/exportUtils';
import { ConfirmModal } from './ConfirmModal';

interface EvaluationViewProps {
  employees: AsnEmployee[];
  evaluations: Record<string, EvaluationRecord>;
  periodKey: string;
  settings: InstansiSettings;
  userRole: UserRole;
  selectedAsnId: string;
  onSelectAsn: (asnId: string) => void;
  onSaveEvaluation: (payload: {
    asnId: string;
    scores: BerakhlakScores;
    catatan: string;
  }) => Promise<void>;
  onResetSingle: (asnId: string) => Promise<void>;
  onResetAllPeriod: () => Promise<void>;
}

const DEFAULT_SCORES: BerakhlakScores = {
  berorientasiPelayanan: 4,
  akuntabel: 4,
  kompeten: 4,
  harmonis: 4,
  loyal: 4,
  adaptif: 4,
  kolaboratif: 4,
};

export const EvaluationView: React.FC<EvaluationViewProps> = ({
  employees,
  evaluations,
  periodKey,
  settings,
  userRole,
  selectedAsnId,
  onSelectAsn,
  onSaveEvaluation,
  onResetSingle,
  onResetAllPeriod,
}) => {
  const activeEmployees = useMemo(
    () => employees.filter((e) => !e.isRetired),
    [employees]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DONE' | 'PENDING'>('ALL');
  const [scores, setScores] = useState<BerakhlakScores>(DEFAULT_SCORES);
  const [catatan, setCatatan] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    mode: 'single' | 'all';
  }>({ open: false, mode: 'single' });

  const currentEmployee = useMemo(
    () => activeEmployees.find((e) => e.id === selectedAsnId) || activeEmployees[0],
    [activeEmployees, selectedAsnId]
  );

  const currentRecord = currentEmployee
    ? evaluations[`${periodKey}__${currentEmployee.id}`]
    : undefined;

  useEffect(() => {
    if (!currentEmployee) return;
    if (currentRecord) {
      setScores({ ...currentRecord.scores });
      setCatatan(currentRecord.catatan || '');
    } else {
      setScores({ ...DEFAULT_SCORES });
      setCatatan('');
    }
    setFeedbackMsg(null);
  }, [currentEmployee?.id, periodKey, currentRecord?.updatedAt]);

  const filteredEmployees = useMemo(() => {
    return activeEmployees.filter((emp) => {
      const hasEval = Boolean(evaluations[`${periodKey}__${emp.id}`]);
      if (statusFilter === 'DONE' && !hasEval) return false;
      if (statusFilter === 'PENDING' && hasEval) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        emp.nama.toLowerCase().includes(q) ||
        emp.nip.toLowerCase().includes(q) ||
        emp.skpd.toLowerCase().includes(q)
      );
    });
  }, [activeEmployees, evaluations, periodKey, statusFilter, searchQuery]);

  const quota = useMemo(
    () => getQuotaStats(employees, evaluations, periodKey, currentEmployee?.id),
    [employees, evaluations, periodKey, currentEmployee?.id]
  );

  const liveMetrics = useMemo(() => calculateEvaluationMetrics(scores), [scores]);
  const evaluatedCount = activeEmployees.filter(
    (e) => Boolean(evaluations[`${periodKey}__${e.id}`])
  ).length;

  const isExceedingQuota =
    liveMetrics.predikat === 'Sangat Baik' && quota.isQuotaFullForTarget;

  const handleScoreSelect = (key: BerakhlakKey, val: number) => {
    const nextScores = { ...scores, [key]: val };
    const nextMetrics = calculateEvaluationMetrics(nextScores);
    if (nextMetrics.predikat === 'Sangat Baik' && quota.isQuotaFullForTarget) {
      setFeedbackMsg({
        type: 'error',
        text: `Kuota Predikat Sangat Baik (maksimal 80% = ${quota.maxSangatBaik} dari ${quota.totalActive} pegawai) telah terpenuhi! Anda tidak dapat memberikan predikat Sangat Baik (total skor >= 30).`,
      });
      return;
    }
    setFeedbackMsg(null);
    setScores(nextScores);
  };

  const handleSave = async (moveToNext = false) => {
    if (!currentEmployee) return;
    if (isExceedingQuota) {
      setFeedbackMsg({
        type: 'error',
        text: `Tidak dapat menyimpan sebagai Sangat Baik karena kuota 80% (${quota.maxSangatBaik} ASN) sudah penuh.`,
      });
      return;
    }
    setIsSaving(true);
    setFeedbackMsg(null);
    try {
      await onSaveEvaluation({
        asnId: currentEmployee.id,
        scores,
        catatan,
      });
      setFeedbackMsg({
        type: 'success',
        text: `Penilaian ${currentEmployee.nama} berhasil disimpan permanen ke database pusat.`,
      });

      if (moveToNext) {
        const idx = activeEmployees.findIndex((e) => e.id === currentEmployee.id);
        const nextEmp =
          activeEmployees.slice(idx + 1).find((e) => !evaluations[`${periodKey}__${e.id}`]) ||
          activeEmployees[(idx + 1) % activeEmployees.length];
        if (nextEmp) {
          onSelectAsn(nextEmp.id);
        }
      }
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan penilaian.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!currentEmployee) return;
    const evalObj: EvaluationRecord = currentRecord || {
      id: `${periodKey}__${currentEmployee.id}`,
      periodKey,
      asnId: currentEmployee.id,
      scores,
      totalScore: liveMetrics.totalScore,
      nilai100: liveMetrics.nilai100,
      predikat: liveMetrics.predikat,
      catatan,
      evaluatorRole: userRole,
      evaluatorName: settings.pejabatPenilai.nama,
      updatedAt: new Date().toISOString(),
    };
    await generateIndividualPdf(currentEmployee, evalObj, periodKey, settings, true);
  };

  const handleConfirmReset = async () => {
    setIsSaving(true);
    try {
      if (confirmState.mode === 'single' && currentEmployee) {
        await onResetSingle(currentEmployee.id);
        setScores({ ...DEFAULT_SCORES });
        setCatatan('');
        setFeedbackMsg({
          type: 'success',
          text: `Penilaian ${currentEmployee.nama} telah direset.`,
        });
      } else if (confirmState.mode === 'all') {
        await onResetAllPeriod();
        setFeedbackMsg({
          type: 'success',
          text: `Seluruh penilaian pada periode ${formatPeriodLabel(periodKey)} berhasil direset.`,
        });
      }
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mereset data penilaian.',
      });
    } finally {
      setIsSaving(false);
      setConfirmState({ open: false, mode: 'single' });
    }
  };

  const predikatColor =
    liveMetrics.predikat === 'Sangat Baik'
      ? 'bg-blue-700 text-white'
      : liveMetrics.predikat === 'Baik'
        ? 'bg-emerald-600 text-white'
        : liveMetrics.predikat === 'Cukup'
          ? 'bg-amber-500 text-slate-950'
          : 'bg-red-600 text-white';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Panel: Fast ASN Selector (50 pegawai) */}
      <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col lg:max-h-[calc(100vh-120px)]">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daftar ASN ({activeEmployees.length})</h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {evaluatedCount} / {activeEmployees.length} sudah ternilai
              </p>
            </div>
            {userRole === 'ADMIN_KASUBBAG' && (
              <button
                type="button"
                onClick={() => setConfirmState({ open: true, mode: 'all' })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                title="Reset Semua Penilaian Periode Ini (Admin)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset ALL
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIP, atau sekolah..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'DONE', label: 'Sudah' },
              { id: 'PENDING', label: 'Belum' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as 'ALL' | 'DONE' | 'PENDING')}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto divide-y divide-slate-100 max-h-[340px] lg:max-h-none flex-1">
          {filteredEmployees.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Tidak ada ASN yang cocok dengan pencarian.
            </div>
          ) : (
            filteredEmployees.map((emp) => {
              const rec = evaluations[`${periodKey}__${emp.id}`];
              const isSelected = currentEmployee?.id === emp.id;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onSelectAsn(emp.id)}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#0F294A] text-white'
                      : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`text-xs font-mono w-5 shrink-0 tabular-nums ${
                        isSelected ? 'text-amber-300 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {emp.no}.
                    </span>
                    <AsnPhoto employee={emp} size="xs" aspect="4x6" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{emp.nama}</div>
                      <div
                        className={`text-[11px] truncate ${
                          isSelected ? 'text-blue-200' : 'text-slate-500'
                        }`}
                      >
                        {emp.skpd}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {rec ? (
                      <span
                        className={`text-xs font-mono font-bold tabular-nums ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        {rec.nilai100.toFixed(1)}
                      </span>
                    ) : (
                      <span
                        className={`text-[11px] ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        Belum
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Panel: BerAKHLAK Rating Form */}
      {currentEmployee ? (
        <div className="lg:col-span-8 space-y-5">
          {/* 80% Quota Status Banner */}
          <div
            className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              quota.isQuotaFullForTarget
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-blue-50/70 border-blue-200 text-slate-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {quota.isQuotaFullForTarget ? (
                <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
              )}
              <div className="text-xs leading-relaxed">
                <span className="font-bold">
                  Aturan Kuota Maksimal 80% Predikat Sangat Baik:
                </span>{' '}
                {quota.isQuotaFullForTarget ? (
                  <span>
                    Kuota Sangat Baik ({quota.maxSangatBaik} dari {quota.totalActive} pegawai) pada
                    periode {formatPeriodLabel(periodKey)} <strong>sudah terpenuhi</strong>. Skor
                    otomatis dibatasi maksimal 29 (Predikat Baik).
                  </span>
                ) : (
                  <span>
                    Terpakai <strong>{quota.currentSangatBaikAll}</strong> dari maksimal{' '}
                    <strong>{quota.maxSangatBaik}</strong> ASN ({quota.remainingQuota} slot tersisa)
                    untuk periode {formatPeriodLabel(periodKey)}.
                  </span>
                )}
              </div>
            </div>
            <div className="font-mono text-xs font-bold tabular-nums shrink-0">
              {quota.currentSangatBaikAll} / {quota.maxSangatBaik}
            </div>
          </div>

          {/* Selected ASN Profile & Live Score Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <AsnPhoto employee={currentEmployee} size="lg" aspect="4x6" />
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-slate-500 font-medium">
                    No. Urut {currentEmployee.no} · {currentEmployee.status} · Gol. {currentEmployee.golRuang}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">
                    {currentEmployee.nama}
                  </h2>
                  <div className="text-xs font-mono text-slate-600 tabular-nums">
                    NIP. {currentEmployee.nip}
                  </div>
                  <div className="text-xs text-slate-600">
                    {currentEmployee.formasiJabatan} ·{' '}
                    <span className="font-semibold text-slate-800">{currentEmployee.skpd}</span>
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 shrink-0">
                <div className="text-left sm:text-right">
                  <div className="text-[11px] text-slate-500">Nilai Akhir (Skala 100)</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                    {liveMetrics.nilai100.toFixed(1)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Skor: {liveMetrics.totalScore} / 35
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${predikatColor}`}>
                  {liveMetrics.predikat}
                </span>
              </div>
            </div>

            {currentRecord && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Terakhir dinilai oleh <strong className="text-slate-700">{currentRecord.evaluatorName}</strong>
                </span>
                <span className="font-mono tabular-nums">
                  {new Date(currentRecord.updatedAt).toLocaleString('id-ID')}
                </span>
              </div>
            )}
          </div>

          {/* Feedback Alert */}
          {feedbackMsg && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
                feedbackMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedbackMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
          )}

          {/* 7 Aspek BerAKHLAK with Round Radio Buttons */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Instrumen Penilaian 7 Aspek BerAKHLAK
                </h3>
                <p className="text-xs text-slate-500">
                  Klik lingkaran skala 1 s.d. 5 untuk setiap nilai dasar ASN
                </p>
              </div>
              <div className="text-[11px] text-slate-500">
                1: Tidak Pernah · 2: Jarang · 3: Kadang · 4: Sering · 5: Selalu
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {BERAKHLAK_ASPECTS.map((aspect) => {
                const selectedVal = scores[aspect.key];
                const otherSum = liveMetrics.totalScore - selectedVal;

                return (
                  <div
                    key={aspect.key}
                    className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900">
                        {aspect.no}. {aspect.label}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {aspect.description}
                      </p>
                    </div>

                    {/* 5 Round Radio Buttons */}
                    <div className="grid grid-cols-5 gap-2 shrink-0">
                      {SCALE_OPTIONS.map((opt) => {
                        const isChecked = selectedVal === opt.value;
                        const wouldExceedQuota =
                          quota.isQuotaFullForTarget &&
                          calculateEvaluationMetrics({
                            ...scores,
                            [aspect.key]: opt.value,
                          }).predikat === 'Sangat Baik' &&
                          otherSum + opt.value >= 30;

                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={wouldExceedQuota}
                            onClick={() => handleScoreSelect(aspect.key, opt.value)}
                            title={
                              wouldExceedQuota
                                ? 'Terkunci: Kuota 80% Sangat Baik telah terpenuhi'
                                : `${opt.value} - ${opt.label}`
                            }
                            className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all min-w-[54px] min-h-[56px] ${
                              isChecked
                                ? 'border-[#0F294A] bg-blue-50/80 text-[#0F294A]'
                                : wouldExceedQuota
                                  ? 'border-slate-200 bg-slate-100 text-slate-300 cursor-not-allowed opacity-60'
                                  : 'border-slate-200 bg-white hover:border-blue-400 text-slate-700 cursor-pointer'
                            }`}
                          >
                            {/* Round Radio Visual */}
                            <span
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                isChecked
                                  ? 'border-[#0F294A] bg-[#0F294A]'
                                  : wouldExceedQuota
                                    ? 'border-slate-300 bg-slate-200'
                                    : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isChecked && <span className="w-2 h-2 rounded-full bg-white" />}
                            </span>
                            <span className="text-[11px] font-bold font-mono mt-1 tabular-nums">
                              {opt.value}
                            </span>
                            <span className="text-[9px] leading-none text-center truncate max-w-[50px]">
                              {opt.short}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Catatan & Action Buttons */}
            <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan / Rekomendasi Pembinaan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Tuliskan catatan kinerja atau arahan pembinaan untuk pegawai ini..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-rose-600" />
                    Unduh PDF Individu
                  </button>

                  {userRole === 'ADMIN_KASUBBAG' && currentRecord && (
                    <button
                      type="button"
                      onClick={() => setConfirmState({ open: true, mode: 'single' })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Nama Ini
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSaving || isExceedingQuota}
                    onClick={() => handleSave(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F294A] bg-white border border-[#0F294A] hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    Simpan
                  </button>
                  <button
                    type="button"
                    disabled={isSaving || isExceedingQuota}
                    onClick={() => handleSave(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0F294A] hover:bg-[#173A67] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <span>Simpan & Lanjut ASN Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Tidak ada ASN aktif yang tersedia untuk dinilai.
        </div>
      )}

      <ConfirmModal
        isOpen={confirmState.open}
        variant="danger"
        isLoading={isSaving}
        title={
          confirmState.mode === 'all'
            ? 'Reset Semua Penilaian Periode Ini?'
            : `Reset Penilaian ${currentEmployee?.nama}?`
        }
        message={
          confirmState.mode === 'all'
            ? `Anda yakin ingin menghapus seluruh data penilaian pada periode ${formatPeriodLabel(periodKey)}? Tindakan ini bersifat permanen.`
            : `Penilaian BerAKHLAK milik ${currentEmployee?.nama} pada periode ${formatPeriodLabel(periodKey)} akan dihapus.`
        }
        confirmLabel={confirmState.mode === 'all' ? 'Ya, Reset Semua' : 'Ya, Reset'}
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmState({ open: false, mode: 'single' })}
      />
    </div>
  );
};
