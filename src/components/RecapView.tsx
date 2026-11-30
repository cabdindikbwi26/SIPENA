import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RefreshCw,
  Search,
  AlertTriangle,
} from 'lucide-react';
import {
  AsnEmployee,
  EvaluationRecord,
  InstansiSettings,
  SipenaDatabase,
  UserRole,
} from '../types/sipena';
import { formatPeriodLabel, getQuotaStats } from '../utils/scoring';
import { buildRecapWorkbook, generateRecapPdf } from '../utils/exportUtils';
import { AsnPhoto } from './AsnPhoto';
import { ConfirmModal } from './ConfirmModal';
import {
  findDriveFileByName,
  uploadBlobToDriveFolder,
} from '../services/googleDriveAuth';

interface RecapViewProps {
  db: SipenaDatabase;
  periodKey: string;
  userRole: UserRole;
  driveAccessToken: string | null;
  driveUserEmail: string | null;
  onGoogleSignIn: () => Promise<string | null>;
  onRestoreFromDriveSnapshot: (snapshot: SipenaDatabase) => Promise<void>;
  onUpdateDriveSyncMeta: (meta: { lastDriveSync: string; lastDriveBackupUrl?: string }) => Promise<void>;
}

export const RecapView: React.FC<RecapViewProps> = ({
  db,
  periodKey,
  userRole,
  driveAccessToken,
  driveUserEmail,
  onGoogleSignIn,
  onRestoreFromDriveSnapshot,
  onUpdateDriveSyncMeta,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PNS' | 'PPPK'>('ALL');
  const [predikatFilter, setPredikatFilter] = useState<string>('ALL');
  const [isBusy, setIsBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [confirmDriveAction, setConfirmDriveAction] = useState<'UPLOAD' | 'RESTORE' | null>(null);

  const activeEmployees = useMemo(
    () => db.employees.filter((e) => !e.isRetired),
    [db.employees]
  );

  const periodLabel = formatPeriodLabel(periodKey);
  const quota = getQuotaStats(db.employees, db.evaluations, periodKey);

  const filteredRows = useMemo(() => {
    return activeEmployees.filter((emp) => {
      if (statusFilter !== 'ALL' && emp.status !== statusFilter) return false;
      const rec = db.evaluations[`${periodKey}__${emp.id}`];
      const pred = rec ? rec.predikat : 'Belum Ternilai';
      if (predikatFilter !== 'ALL' && pred !== predikatFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        emp.nama.toLowerCase().includes(q) ||
        emp.nip.toLowerCase().includes(q) ||
        emp.skpd.toLowerCase().includes(q)
      );
    });
  }, [activeEmployees, db.evaluations, periodKey, statusFilter, predikatFilter, searchQuery]);

  const handleDownloadExcel = () => {
    const { workbook, fileName } = buildRecapWorkbook(
      db.employees,
      db.evaluations,
      periodKey,
      db.settings
    );
    // Download directly via browser
    import('xlsx').then((XLSX) => {
      XLSX.writeFile(workbook, fileName);
    });
  };

  const handleDownloadPdf = async () => {
    setIsBusy(true);
    try {
      await generateRecapPdf(db.employees, db.evaluations, periodKey, db.settings, true);
    } finally {
      setIsBusy(false);
    }
  };

  const executeDriveUpload = async () => {
    setIsBusy(true);
    setDriveStatus(null);
    try {
      let token = driveAccessToken;
      if (!token) {
        token = await onGoogleSignIn();
      }
      if (!token) {
        throw new Error('Login Google diperlukan untuk menyimpan hasil ke Google Drive.');
      }

      const folderId = db.settings.driveRecapFolderId;

      // 1. Upload Excel (.xlsx)
      const { fileName: xlsxName, blob: xlsxBlob } = buildRecapWorkbook(
        db.employees,
        db.evaluations,
        periodKey,
        db.settings
      );
      const uploadedXlsx = await uploadBlobToDriveFolder({
        folderId,
        fileName: xlsxName,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        blob: xlsxBlob,
        accessToken: token,
        overwriteExisting: true,
      });

      // 2. Upload Recap PDF
      const { fileName: pdfName, blob: pdfBlob } = await generateRecapPdf(
        db.employees,
        db.evaluations,
        periodKey,
        db.settings,
        false
      );
      await uploadBlobToDriveFolder({
        folderId,
        fileName: pdfName,
        mimeType: 'application/pdf',
        blob: pdfBlob,
        accessToken: token,
        overwriteExisting: true,
      });

      // 3. Upload Master Database JSON backup
      const jsonBlob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const uploadedDb = await uploadBlobToDriveFolder({
        folderId,
        fileName: 'sipena_master_database.json',
        mimeType: 'application/json',
        blob: jsonBlob,
        accessToken: token,
        overwriteExisting: true,
      });

      await onUpdateDriveSyncMeta({
        lastDriveSync: new Date().toISOString(),
        lastDriveBackupUrl: uploadedXlsx.webViewLink || uploadedDb.webViewLink,
      });

      setDriveStatus({
        type: 'success',
        text: `Berhasil! Rekap Excel (${xlsxName}), Rekap PDF (${pdfName}), dan Master Database permanen telah tersimpan di Google Drive.`,
      });
    } catch (err) {
      setDriveStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan rekap ke Google Drive.',
      });
    } finally {
      setIsBusy(false);
      setConfirmDriveAction(null);
    }
  };

  const executeDriveRestore = async () => {
    setIsBusy(true);
    setDriveStatus(null);
    try {
      let token = driveAccessToken;
      if (!token) {
        token = await onGoogleSignIn();
      }
      if (!token) {
        throw new Error('Login Google diperlukan untuk memulihkan database dari Google Drive.');
      }

      const file = await findDriveFileByName(
        db.settings.driveRecapFolderId,
        'sipena_master_database.json',
        token
      );
      if (!file) {
        throw new Error('File backup sipena_master_database.json belum ditemukan di folder Google Drive.');
      }

      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) throw new Error('Gagal mengunduh master database dari Google Drive.');
      const snapshot = (await res.json()) as SipenaDatabase;
      await onRestoreFromDriveSnapshot(snapshot);
      setDriveStatus({
        type: 'success',
        text: 'Database pusat berhasil diselaraskan & dipulihkan dari backup Google Drive!',
      });
    } catch (err) {
      setDriveStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memulihkan database dari Drive.',
      });
    } finally {
      setIsBusy(false);
      setConfirmDriveAction(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Export / Drive Action Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Hasil & Rekapitulasi Bulanan BerAKHLAK ({periodLabel})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Data tersimpan permanen di server pusat & folder Google Drive Cabdin Banyuwangi · Kuota Sangat Baik: {quota.currentSangatBaikAll}/{quota.maxSangatBaik}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel (.xlsx)
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Unduh Rekap PDF
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDriveAction('UPLOAD')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0F294A] hover:bg-[#173A67] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4 text-amber-300" />
              Simpan ke Google Drive
            </button>
          </div>
        </div>

        {/* Google Drive Folder Info & Connection Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-xs">
              <div className="font-semibold text-slate-800">
                Penyimpanan Permanen Google Drive Rekap & Penilaian
              </div>
              <div className="text-slate-500 truncate">
                Folder ID: <span className="font-mono">{db.settings.driveRecapFolderId}</span>
                {driveUserEmail && (
                  <span className="ml-2 text-emerald-700 font-medium">
                    · Terhubung: {driveUserEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!driveAccessToken && (
              <button
                type="button"
                onClick={() => onGoogleSignIn()}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                Sign in with Google
              </button>
            )}

            {userRole === 'ADMIN_KASUBBAG' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmDriveAction('RESTORE')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat dari Drive
              </button>
            )}

            <a
              href={`https://drive.google.com/drive/folders/${db.settings.driveRecapFolderId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-semibold text-blue-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Buka Folder Drive
            </a>
          </div>
        </div>

        {driveStatus && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
              driveStatus.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {driveStatus.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{driveStatus.text}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pegawai, NIP, atau unit sekolah..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PNS' | 'PPPK')}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">Semua Status (PNS & PPPK)</option>
            <option value="PNS">PNS Saja</option>
            <option value="PPPK">PPPK Saja</option>
          </select>
          <select
            value={predikatFilter}
            onChange={(e) => setPredikatFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">Semua Predikat</option>
            <option value="Sangat Baik">Sangat Baik</option>
            <option value="Baik">Baik</option>
            <option value="Cukup">Cukup</option>
            <option value="Kurang">Kurang</option>
            <option value="Belum Ternilai">Belum Ternilai</option>
          </select>
        </div>
      </div>

      {/* Full 50 ASN Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0F294A] text-white text-[11px] font-semibold">
                <th className="py-3 px-3 text-center">No</th>
                <th className="py-3 px-3">Pegawai & NIP</th>
                <th className="py-3 px-2.5 text-center">Status / Gol</th>
                <th className="py-3 px-3">Jabatan & Unit Kerja</th>
                <th className="py-3 px-2 text-center" title="Berorientasi Pelayanan">P1</th>
                <th className="py-3 px-2 text-center" title="Akuntabel">P2</th>
                <th className="py-3 px-2 text-center" title="Kompeten">P3</th>
                <th className="py-3 px-2 text-center" title="Harmonis">P4</th>
                <th className="py-3 px-2 text-center" title="Loyal">P5</th>
                <th className="py-3 px-2 text-center" title="Adaptif">P6</th>
                <th className="py-3 px-2 text-center" title="Kolaboratif">P7</th>
                <th className="py-3 px-2.5 text-right">Total</th>
                <th className="py-3 px-2.5 text-right">Nilai</th>
                <th className="py-3 px-3 text-center">Predikat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.map((emp) => {
                const rec = db.evaluations[`${periodKey}__${emp.id}`];
                const predClass = !rec
                  ? 'text-slate-400 font-normal'
                  : rec.predikat === 'Sangat Baik'
                    ? 'text-blue-700 font-bold'
                    : rec.predikat === 'Baik'
                      ? 'text-emerald-700 font-bold'
                      : rec.predikat === 'Cukup'
                        ? 'text-amber-700 font-bold'
                        : 'text-rose-700 font-bold';

                return (
                  <tr key={emp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono text-slate-500 tabular-nums">
                      {emp.no}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5 min-w-[210px]">
                        <AsnPhoto employee={emp} size="xs" aspect="4x6" />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate max-w-[200px]">
                            {emp.nama}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {emp.nip}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <span className="font-semibold text-slate-800">{emp.status}</span>
                      <div className="text-[11px] text-slate-500">{emp.golRuang}</div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[200px]">
                      <div className="font-medium text-slate-800 truncate max-w-[220px]">
                        {emp.skpd}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                        {emp.formasiJabatan}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.berorientasiPelayanan : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.akuntabel : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.kompeten : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.harmonis : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.loyal : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.adaptif : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {rec ? rec.scores.kolaboratif : '-'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {rec ? rec.totalScore : '-'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {rec ? rec.nilai100.toFixed(1) : '-'}
                    </td>
                    <td className={`py-2.5 px-3 text-center whitespace-nowrap ${predClass}`}>
                      {rec ? rec.predikat : 'Belum Ternilai'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Dialog for Google Drive Write/Restore */}
      <ConfirmModal
        isOpen={confirmDriveAction !== null}
        variant={confirmDriveAction === 'RESTORE' ? 'warning' : 'primary'}
        isLoading={isBusy}
        title={
          confirmDriveAction === 'UPLOAD'
            ? 'Simpan Rekap & Database ke Google Drive?'
            : 'Pulihkan Database dari Google Drive?'
        }
        message={
          confirmDriveAction === 'UPLOAD'
            ? `Aplikasi akan mengunggah/memperbarui 3 file pada folder Google Drive (${db.settings.driveRecapFolderId}):\n1. Rekap Excel BerAKHLAK (.xlsx)\n2. Rekap PDF Resmi (.pdf)\n3. Backup Master Database (sipena_master_database.json)`
            : `Aplikasi akan mengunduh sipena_master_database.json dari Google Drive dan menimpa data lokal saat ini agar sama persis dengan arsip Drive.`
        }
        confirmLabel={confirmDriveAction === 'UPLOAD' ? 'Ya, Simpan ke Drive' : 'Ya, Pulihkan'}
        onConfirm={confirmDriveAction === 'UPLOAD' ? executeDriveUpload : executeDriveRestore}
        onCancel={() => setConfirmDriveAction(null)}
      />
    </div>
  );
};
