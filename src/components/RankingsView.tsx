import React, { useMemo, useState } from 'react';
import { Award, Medal, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { AsnEmployee, EvaluationRecord } from '../types/sipena';
import {
  BERAKHLAK_ASPECTS,
  formatPeriodLabel,
  getLowestAspects,
} from '../utils/scoring';
import { AsnPhoto } from './AsnPhoto';

interface RankingsViewProps {
  employees: AsnEmployee[];
  evaluations: Record<string, EvaluationRecord>;
  periodKey: string;
  onSelectForEval: (asnId: string) => void;
}

export const RankingsView: React.FC<RankingsViewProps> = ({
  employees,
  evaluations,
  periodKey,
  onSelectForEval,
}) => {
  const [activeTab, setActiveTab] = useState<'TOP10' | 'BOTTOM10'>('TOP10');
  const periodLabel = formatPeriodLabel(periodKey);

  const evaluatedItems = useMemo(() => {
    return employees
      .filter((e) => !e.isRetired)
      .map((emp) => ({
        emp,
        rec: evaluations[`${periodKey}__${emp.id}`],
      }))
      .filter((item): item is { emp: AsnEmployee; rec: EvaluationRecord } => Boolean(item.rec));
  }, [employees, evaluations, periodKey]);

  const top10 = useMemo(
    () =>
      [...evaluatedItems]
        .sort((a, b) => b.rec.nilai100 - a.rec.nilai100 || b.rec.totalScore - a.rec.totalScore)
        .slice(0, 10),
    [evaluatedItems]
  );

  const bottom10 = useMemo(
    () =>
      [...evaluatedItems]
        .sort((a, b) => a.rec.nilai100 - b.rec.nilai100 || a.rec.totalScore - b.rec.totalScore)
        .slice(0, 10),
    [evaluatedItems]
  );

  const podiumOrder = [top10[1], top10[0], top10[2]]; // Silver, Gold, Bronze

  return (
    <div className="space-y-6">
      {/* Header & Switcher */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Pemetaan Peringkat Kinerja ASN BerAKHLAK
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Periode {periodLabel} · Total ASN sudah ternilai: {evaluatedItems.length} pegawai
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('TOP10')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'TOP10'
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Top 10 Terbaik
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('BOTTOM10')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'BOTTOM10'
                ? 'bg-rose-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingDown className="w-4 h-4" />
            10 Terbawah (Coaching)
          </button>
        </div>
      </div>

      {evaluatedItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Award className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">Belum Ada Data Peringkat</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Silakan isi penilaian ASN pada periode {periodLabel} terlebih dahulu agar podium Top 10
            Terbaik dan daftar 10 Terbawah dapat ditampilkan.
          </p>
        </div>
      ) : activeTab === 'TOP10' ? (
        <div className="space-y-6">
          {/* Podium Kehormatan Juara 1, 2, 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            {podiumOrder.map((item, idx) => {
              if (!item) return null;
              const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
              const isGold = rank === 1;
              const isSilver = rank === 2;
              const medalStyle = isGold
                ? 'from-amber-400 to-yellow-500 text-slate-950 border-amber-300'
                : isSilver
                  ? 'from-slate-300 to-slate-400 text-slate-950 border-slate-300'
                  : 'from-orange-300 to-amber-600 text-white border-orange-300';

              return (
                <div
                  key={item.emp.id}
                  onClick={() => onSelectForEval(item.emp.id)}
                  className={`bg-white rounded-xl border p-5 cursor-pointer transition-all hover:shadow-md ${
                    isGold
                      ? 'border-amber-300 md:-translate-y-2 order-first md:order-none'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r text-xs font-bold ${medalStyle}`}
                    >
                      <Medal className="w-3.5 h-3.5" />
                      Juara {rank}
                    </span>
                    <span className="text-lg font-bold font-mono text-emerald-700 tabular-nums">
                      {item.rec.nilai100.toFixed(1)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <AsnPhoto employee={item.emp} size="md" aspect="3x4" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {item.emp.nama}
                      </h3>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                        NIP. {item.emp.nip}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 truncate">{item.emp.skpd}</p>
                      <p className="text-[11px] font-semibold text-blue-700 mt-1">
                        {item.rec.predikat} · Skor {item.rec.totalScore}/35
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Peringkat 4 - 10 Detail dengan Pas Foto 3x4 & Rincian Skor */}
          {top10.length > 3 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  Peringkat 4 s.d. 10 & Rincian 7 Aspek BerAKHLAK
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {top10.slice(3).map((item, idx) => {
                  const rank = idx + 4;
                  return (
                    <div
                      key={item.emp.id}
                      onClick={() => onSelectForEval(item.emp.id)}
                      className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                          #{rank}
                        </span>
                        <AsnPhoto employee={item.emp} size="sm" aspect="3x4" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {item.emp.nama}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {item.emp.skpd} · {item.emp.status} ({item.emp.golRuang})
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 justify-between lg:justify-end">
                        <div className="flex items-center gap-1.5">
                          {BERAKHLAK_ASPECTS.map((asp) => (
                            <div
                              key={asp.key}
                              title={asp.label}
                              className="px-2 py-1 rounded bg-slate-100 text-center min-w-[34px]"
                            >
                              <div className="text-[9px] text-slate-500 leading-none">
                                P{asp.no}
                              </div>
                              <div className="text-xs font-mono font-bold text-slate-800 mt-0.5 tabular-nums">
                                {item.rec.scores[asp.key]}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="text-right min-w-[78px]">
                          <div className="text-base font-bold font-mono text-emerald-700 tabular-nums">
                            {item.rec.nilai100.toFixed(1)}
                          </div>
                          <div className="text-[11px] text-slate-500">{item.rec.predikat}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* 10 Terbawah + Indikator Aspek Terendah & Rekomendasi Pembinaan */
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5 bg-rose-50/40">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Pemetaan 10 ASN Prioritas Pembinaan & Coaching
              </h3>
              <p className="text-xs text-slate-500">
                Menampilkan aspek BerAKHLAK terendah dan langkah perbaikan yang direkomendasikan
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {bottom10.map((item, idx) => {
              const lowestAspects = getLowestAspects(item.rec.scores);
              return (
                <div
                  key={item.emp.id}
                  onClick={() => onSelectForEval(item.emp.id)}
                  className="p-4 sm:px-5 hover:bg-slate-50 cursor-pointer transition-colors space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <AsnPhoto employee={item.emp} size="sm" aspect="3x4" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {item.emp.nama}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {item.emp.skpd} · NIP. {item.emp.nip}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="text-base font-bold font-mono text-rose-700 tabular-nums">
                          {item.rec.nilai100.toFixed(1)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Skor {item.rec.totalScore}/35 · {item.rec.predikat}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-rose-50/60 border border-rose-100 rounded-lg p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-rose-900">
                      Aspek Terendah (Skor {item.rec.scores[lowestAspects[0].key]}):{' '}
                      {lowestAspects.map((a) => a.label).join(', ')}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      <strong>Rekomendasi Pembinaan:</strong>{' '}
                      {lowestAspects.map((a) => a.coachingTip).join(' ')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
