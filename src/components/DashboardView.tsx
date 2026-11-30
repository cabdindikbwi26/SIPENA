import React from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AsnEmployee, EvaluationRecord, InstansiSettings } from '../types/sipena';
import { formatPeriodLabel, getQuotaStats } from '../utils/scoring';
import { InteractivePieChart } from './InteractivePieChart';
import { AsnPhoto } from './AsnPhoto';

interface DashboardViewProps {
  employees: AsnEmployee[];
  evaluations: Record<string, EvaluationRecord>;
  periodKey: string;
  settings: InstansiSettings;
  onNavigateToEvaluate: (asnId?: string) => void;
  onNavigateToRankings: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  employees,
  evaluations,
  periodKey,
  settings,
  onNavigateToEvaluate,
  onNavigateToRankings,
}) => {
  const activeEmployees = employees.filter((e) => !e.isRetired);
  const periodLabel = formatPeriodLabel(periodKey);
  const quota = getQuotaStats(employees, evaluations, periodKey);

  const evaluatedItems = activeEmployees
    .map((emp) => ({
      emp,
      rec: evaluations[`${periodKey}__${emp.id}`],
    }))
    .filter((item): item is { emp: AsnEmployee; rec: EvaluationRecord } => Boolean(item.rec));

  const totalActive = activeEmployees.length;
  const evaluatedCount = evaluatedItems.length;
  const pendingCount = totalActive - evaluatedCount;

  const avgScore =
    evaluatedCount > 0
      ? evaluatedItems.reduce((sum, item) => sum + item.rec.nilai100, 0) / evaluatedCount
      : 0;

  const predikatCounts = {
    'Sangat Baik': 0,
    Baik: 0,
    Cukup: 0,
    Kurang: 0,
  };
  evaluatedItems.forEach((item) => {
    predikatCounts[item.rec.predikat]++;
  });

  const top10 = [...evaluatedItems]
    .sort((a, b) => b.rec.nilai100 - a.rec.nilai100 || b.rec.totalScore - a.rec.totalScore)
    .slice(0, 10);

  const bottom10 = [...evaluatedItems]
    .sort((a, b) => a.rec.nilai100 - b.rec.nilai100 || a.rec.totalScore - b.rec.totalScore)
    .slice(0, 10);

  const quotaPct =
    quota.maxSangatBaik > 0
      ? Math.min(100, Math.round((quota.currentSangatBaikAll / quota.maxSangatBaik) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Official KOP & Instansi Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-[#0B1E3B] via-[#102A52] to-[#173D73] px-6 py-4 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-16 bg-white rounded-lg p-1.5 flex items-center justify-center shrink-0">
              <img
                src={settings.logoUrl}
                alt="Logo Pemerintah Provinsi Jawa Timur"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-300 tracking-wide">
                {settings.namaPemprov} · {settings.namaDinas}
              </p>
              <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {settings.namaCabdin}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                {settings.alamat} · {settings.telepon}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="bg-white/10 border border-white/15 rounded-lg px-3.5 py-2 text-left">
              <div className="text-[11px] text-blue-200">Pejabat Penilai (Kasubbag TU)</div>
              <div className="text-xs font-semibold text-white">{settings.pejabatPenilai.nama}</div>
              <div className="text-[11px] text-slate-300 font-mono tabular-nums">
                NIP. {settings.pejabatPenilai.nip}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToEvaluate()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Mulai Penilaian
            </button>
          </div>
        </div>

        {/* Official KOP Preview Strip */}
        <div className="bg-slate-50/80 border-t border-slate-200 px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={settings.kopUrl}
              alt="KOP Resmi Cabang Dinas Pendidikan Banyuwangi"
              referrerPolicy="no-referrer"
              className="h-12 w-auto object-contain rounded border border-slate-200 bg-white px-2 py-0.5"
            />
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Periode Aktif: {periodLabel}</span>
              <span className="mx-2 text-slate-300">|</span>
              <span>Kuota Sangat Baik Maksimal 80%:</span>{' '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {quota.currentSangatBaikAll} / {quota.maxSangatBaik} ASN
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-[220px]">
            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  quota.isQuotaFullForAll ? 'bg-amber-500' : 'bg-emerald-600'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
            <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
              {quotaPct}% Kuota
            </span>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total ASN Terdaftar</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {totalActive}
            </span>
            <span className="text-xs text-slate-500">Pegawai Aktif</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            PNS: {activeEmployees.filter((e) => e.status === 'PNS').length} · PPPK:{' '}
            {activeEmployees.filter((e) => e.status === 'PPPK').length}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Sudah Ternilai</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-700 font-mono tabular-nums">
              {evaluatedCount}
            </span>
            <span className="text-xs text-slate-500">
              ({totalActive > 0 ? ((evaluatedCount / totalActive) * 100).toFixed(0) : 0}%)
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Periode {periodLabel}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Belum Ternilai</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-amber-600 font-mono tabular-nums">
              {pendingCount}
            </span>
            <span className="text-xs text-slate-500">Menunggu Evaluasi</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {pendingCount === 0 ? 'Seluruh ASN sudah ternilai' : 'Klik Mulai Penilaian untuk lanjut'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Rata-Rata Capaian</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {avgScore.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">/ 100</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Sangat Baik: {predikatCounts['Sangat Baik']} dari maks {quota.maxSangatBaik}
          </p>
        </div>
      </div>

      {/* 2 Interactive Pie Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <InteractivePieChart
          title="Status Penyelesaian Penilaian"
          subtitle={`Proporsi pegawai sudah vs belum ternilai (${periodLabel})`}
          centerLabel="Progres"
          centerValue={`${totalActive > 0 ? Math.round((evaluatedCount / totalActive) * 100) : 0}%`}
          slices={[
            { label: 'Sudah Ternilai', value: evaluatedCount, color: '#059669' },
            { label: 'Belum Ternilai', value: pendingCount, color: '#CBD5E1' },
          ]}
        />

        <InteractivePieChart
          title="Distribusi Predikat Kinerja BerAKHLAK"
          subtitle="Proporsi capaian predikat pegawai yang telah dinilai"
          centerLabel="Ternilai"
          centerValue={evaluatedCount}
          slices={[
            { label: 'Sangat Baik', value: predikatCounts['Sangat Baik'], color: '#1D4ED8' },
            { label: 'Baik', value: predikatCounts.Baik, color: '#10B981' },
            { label: 'Cukup', value: predikatCounts.Cukup, color: '#F59E0B' },
            { label: 'Kurang', value: predikatCounts.Kurang, color: '#DC2626' },
          ]}
        />
      </div>

      {/* Quick Ranking Preview Widgets: Top 10 Terbaik & 10 Terbawah */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top 10 Terbaik */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Top 10 ASN Terbaik</h3>
                <p className="text-xs text-slate-500">Capaian tertinggi periode {periodLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateToRankings}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              Lihat Detail
            </button>
          </div>
          {top10.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">Belum ada data penilaian pada periode {periodLabel}.</p>
              <button
                type="button"
                onClick={() => onNavigateToEvaluate()}
                className="mt-3 px-4 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-lg hover:bg-[#173A67]"
              >
                Isi Penilaian Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {top10.map((item, index) => (
                <button
                  key={item.emp.id}
                  type="button"
                  onClick={() => onNavigateToEvaluate(item.emp.id)}
                  className="w-full px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                        index === 0
                          ? 'bg-amber-400 text-slate-950'
                          : index === 1
                            ? 'bg-slate-300 text-slate-900'
                            : index === 2
                              ? 'bg-orange-300 text-slate-900'
                              : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <AsnPhoto employee={item.emp} size="xs" aspect="3x4" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {item.emp.nama}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{item.emp.skpd}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-emerald-700 font-mono tabular-nums">
                      {item.rec.nilai100.toFixed(1)}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.rec.predikat}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 10 Terbawah */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">10 ASN Terbawah (Pembinaan)</h3>
                <p className="text-xs text-slate-500">Prioritas coaching & penguatan BerAKHLAK</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateToRankings}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              Lihat Coaching
            </button>
          </div>
          {bottom10.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">Belum ada data evaluasi untuk pemetaan pembinaan.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {bottom10.map((item, index) => (
                <button
                  key={item.emp.id}
                  type="button"
                  onClick={() => onNavigateToEvaluate(item.emp.id)}
                  className="w-full px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-rose-50 text-rose-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {index + 1}
                    </span>
                    <AsnPhoto employee={item.emp} size="xs" aspect="3x4" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {item.emp.nama}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{item.emp.skpd}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-rose-700 font-mono tabular-nums">
                      {item.rec.nilai100.toFixed(1)}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.rec.predikat}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
