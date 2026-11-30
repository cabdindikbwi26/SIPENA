import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FolderSync,
  ImagePlus,
  Link2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AsnEmployee,
  AsnStatus,
  InstansiSettings,
  UserRole,
} from '../types/sipena';
import { extractDriveFileId } from '../utils/scoring';
import { AsnPhoto } from './AsnPhoto';
import { ConfirmModal } from './ConfirmModal';
import {
  DriveFileItem,
  dataUrlToBlob,
  downloadDriveFileAsDataUrl,
  listDriveFolderFiles,
  uploadBlobToDriveFolder,
} from '../services/googleDriveAuth';

interface ManageAsnViewProps {
  employees: AsnEmployee[];
  settings: InstansiSettings;
  userRole: UserRole;
  driveAccessToken: string | null;
  driveUserEmail: string | null;
  onGoogleSignIn: () => Promise<string | null>;
  onAddEmployee: (emp: Partial<AsnEmployee>) => Promise<void>;
  onUpdateEmployee: (id: string, updates: Partial<AsnEmployee>) => Promise<void>;
  onDeleteEmployee: (id: string) => Promise<void>;
  onUploadEmployeePhoto: (
    id: string,
    payload: { base64Image?: string; driveFileId?: string; photoDriveUrl?: string }
  ) => Promise<void>;
  onSyncDrivePhotoToEmployee: (payload: {
    asnId: string;
    fileId: string;
    base64Image?: string;
  }) => Promise<void>;
  onUpdateSettings: (
    updates: Partial<InstansiSettings> & {
      kopBase64?: string;
      logoBase64?: string;
      resetKop?: boolean;
      resetLogo?: boolean;
    }
  ) => Promise<void>;
  onResetDefault50: (resetEvaluations: boolean) => Promise<void>;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/\.(jpg|jpeg|png|webp|gif|bmp)$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function readFileAsCompressedDataUrl(file: File, maxWidth = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.88));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export const ManageAsnView: React.FC<ManageAsnViewProps> = ({
  employees,
  settings,
  userRole,
  driveAccessToken,
  driveUserEmail,
  onGoogleSignIn,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onUploadEmployeePhoto,
  onSyncDrivePhotoToEmployee,
  onUpdateSettings,
  onResetDefault50,
}) => {
  const isAdmin = userRole === 'ADMIN_KASUBBAG';
  const [activeSubTab, setActiveSubTab] = useState<'ASN' | 'INSTANSI'>('ASN');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRetired, setShowRetired] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Edit / Add Employee Modal
  const [editingEmp, setEditingEmp] = useState<AsnEmployee | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formState, setFormState] = useState<Partial<AsnEmployee>>({
    nama: '',
    nip: '',
    golRuang: 'II/c',
    status: 'PNS',
    kategoriJabatan: 'Jabatan Pelaksana',
    formasiJabatan: 'Pengadministrasi Perkantoran',
    skpd: '',
    photoDriveUrl: '',
  });

  // Photo upload ref
  const photoUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [photoTargetEmpId, setPhotoTargetEmpId] = useState<string | null>(null);

  // Drive Sync Matching Modal
  const [unmatchedDriveFiles, setUnmatchedDriveFiles] = useState<
    Array<{ file: DriveFileItem; selectedAsnId: string }>
  >([]);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  // Confirm modals
  const [deleteTarget, setDeleteTarget] = useState<AsnEmployee | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Pejabat & Instansi Settings state
  const [pejabatForm, setPejabatForm] = useState({ ...settings.pejabatPenilai });
  const [instansiForm, setInstansiForm] = useState({
    namaPemprov: settings.namaPemprov,
    namaDinas: settings.namaDinas,
    namaCabdin: settings.namaCabdin,
    alamat: settings.alamat,
    telepon: settings.telepon,
    drivePhotoFolderId: settings.drivePhotoFolderId,
    driveRecapFolderId: settings.driveRecapFolderId,
  });

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (!showRetired && e.isRetired) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        e.nama.toLowerCase().includes(q) ||
        e.nip.toLowerCase().includes(q) ||
        e.skpd.toLowerCase().includes(q)
      );
    });
  }, [employees, showRetired, searchQuery]);

  const openEditModal = (emp: AsnEmployee) => {
    setEditingEmp(emp);
    setFormState({
      nama: emp.nama,
      nip: emp.nip,
      golRuang: emp.golRuang,
      status: emp.status,
      kategoriJabatan: emp.kategoriJabatan,
      formasiJabatan: emp.formasiJabatan,
      skpd: emp.skpd,
      photoDriveUrl: emp.photoDriveUrl || (emp.driveFileId ? `https://drive.google.com/file/d/${emp.driveFileId}/view` : ''),
    });
  };

  const openAddModal = () => {
    setFormState({
      nama: '',
      nip: '',
      golRuang: 'II/c',
      status: 'PNS',
      kategoriJabatan: 'Jabatan Pelaksana',
      formasiJabatan: 'Pengadministrasi Perkantoran',
      skpd: 'CABANG DINAS PENDIDIKAN WILAYAH KAB. BANYUWANGI',
      photoDriveUrl: '',
    });
    setIsAddModalOpen(true);
  };

  const handleSaveEmployeeForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      if (editingEmp) {
        await onUpdateEmployee(editingEmp.id, formState);
        // If Drive URL was pasted, also cache photo if possible
        const fileId = extractDriveFileId(formState.photoDriveUrl);
        if (fileId && fileId !== editingEmp.driveFileId) {
          try {
            let base64Image: string | undefined;
            if (driveAccessToken) {
              base64Image = await downloadDriveFileAsDataUrl(fileId, driveAccessToken);
            }
            await onSyncDrivePhotoToEmployee({
              asnId: editingEmp.id,
              fileId,
              base64Image,
            });
          } catch {
            // Link saved even if immediate preview fetch needs OAuth
          }
        }
        setStatusMsg({ type: 'success', text: `Data ${formState.nama} berhasil diperbarui.` });
        setEditingEmp(null);
      } else if (isAddModalOpen) {
        await onAddEmployee(formState);
        setStatusMsg({
          type: 'success',
          text: `ASN Pengganti ${formState.nama} berhasil ditambahkan.`,
        });
        setIsAddModalOpen(false);
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data ASN.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleTriggerPhotoUpload = (empId: string) => {
    if (!isAdmin) return;
    setPhotoTargetEmpId(empId);
    photoUploadInputRef.current?.click();
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !photoTargetEmpId) return;

    const targetEmp = employees.find((item) => item.id === photoTargetEmpId);
    if (!targetEmp) return;

    setIsBusy(true);
    setStatusMsg(null);
    try {
      const base64Image = await readFileAsCompressedDataUrl(file, 600);
      let driveFileId: string | undefined;
      let photoDriveUrl: string | undefined;

      // Permanently upload to Google Drive folder 1d1qDugsvBpJMfdlZmsfwrnTFXhuZzCAm if connected
      if (driveAccessToken) {
        const { blob, mimeType } = dataUrlToBlob(base64Image);
        const safeNip = targetEmp.nip.replace(/\s+/g, '');
        const ext = mimeType.includes('png') ? 'png' : 'jpg';
        const fileName = `${safeNip}_${targetEmp.nama.replace(/[^a-zA-Z0-9 ]/g, '').trim()}.${ext}`;
        const uploaded = await uploadBlobToDriveFolder({
          folderId: settings.drivePhotoFolderId,
          fileName,
          mimeType,
          blob,
          accessToken: driveAccessToken,
          overwriteExisting: true,
        });
        driveFileId = uploaded.id;
        photoDriveUrl = uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;
      }

      await onUploadEmployeePhoto(targetEmp.id, {
        base64Image,
        driveFileId,
        photoDriveUrl,
      });

      setStatusMsg({
        type: 'success',
        text: driveFileId
          ? `Pas foto 4x6 ${targetEmp.nama} tersimpan permanen di server & Google Drive!`
          : `Pas foto 4x6 ${targetEmp.nama} tersimpan permanen di server pusat. Sambungkan Google Drive jika ingin otomatis mencadangkan ke folder Drive.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunggah foto 4x6.',
      });
    } finally {
      setIsBusy(false);
      setPhotoTargetEmpId(null);
    }
  };

  const handleSyncPhotosFromDrive = async () => {
    if (!isAdmin) return;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      let token = driveAccessToken;
      let files: DriveFileItem[] = [];

      if (token) {
        files = await listDriveFolderFiles(settings.drivePhotoFolderId, token, true);
      } else {
        // Try public folder listing fallback first, or prompt Google Sign-In
        const publicRes = await fetch(
          `/api/drive/public-folder-list/${encodeURIComponent(settings.drivePhotoFolderId)}`
        );
        if (publicRes.ok) {
          const parsed = (await publicRes.json()) as { files: Array<{ id: string; name: string }> };
          if (parsed.files && parsed.files.length > 0) {
            files = parsed.files.map((f) => ({
              id: f.id,
              name: f.name,
              mimeType: 'image/jpeg',
            }));
          }
        }
        if (files.length === 0) {
          token = await onGoogleSignIn();
          if (token) {
            files = await listDriveFolderFiles(settings.drivePhotoFolderId, token, true);
          }
        }
      }

      if (files.length === 0) {
        setStatusMsg({
          type: 'error',
          text: 'Tidak ditemukan file foto di folder Google Drive tersebut, atau akun Google belum memiliki izin akses ke folder.',
        });
        return;
      }

      let matchedCount = 0;
      const unmatched: Array<{ file: DriveFileItem; selectedAsnId: string }> = [];

      for (const file of files) {
        const cleanFileName = normalizeText(file.name);
        const matchEmp = employees.find((emp) => {
          const cleanNip = normalizeText(emp.nip);
          const cleanName = normalizeText(emp.nama);
          // Match by NIP or full/partial name (>= 5 chars)
          if (cleanNip.length >= 8 && cleanFileName.includes(cleanNip)) return true;
          if (cleanName.length >= 5 && cleanFileName.includes(cleanName)) return true;
          // Match by first two words of name
          const words = emp.nama
            .toLowerCase()
            .replace(/[^a-z ]/g, '')
            .split(' ')
            .filter((w) => w.length >= 3);
          if (words.length >= 2 && words.slice(0, 2).every((w) => cleanFileName.includes(w))) {
            return true;
          }
          if (words.length === 1 && words[0].length >= 5 && cleanFileName.includes(words[0])) {
            return true;
          }
          return false;
        });

        if (matchEmp) {
          let base64Image: string | undefined;
          if (token) {
            try {
              base64Image = await downloadDriveFileAsDataUrl(file.id, token);
            } catch {
              base64Image = undefined;
            }
          }
          await onSyncDrivePhotoToEmployee({
            asnId: matchEmp.id,
            fileId: file.id,
            base64Image,
          });
          matchedCount++;
        } else {
          unmatched.push({ file, selectedAsnId: '' });
        }
      }

      if (unmatched.length > 0) {
        setUnmatchedDriveFiles(unmatched);
        setSyncModalOpen(true);
      }

      setStatusMsg({
        type: 'success',
        text: `Sinkronisasi Google Drive selesai: ${matchedCount} foto ASN berhasil dicocokkan & disimpan permanen.${
          unmatched.length > 0 ? ` ${unmatched.length} file foto siap dipetakan manual.` : ''
        }`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan foto dari Google Drive.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyManualMapping = async () => {
    setIsBusy(true);
    let count = 0;
    try {
      for (const item of unmatchedDriveFiles) {
        if (!item.selectedAsnId) continue;
        let base64Image: string | undefined;
        if (driveAccessToken) {
          try {
            base64Image = await downloadDriveFileAsDataUrl(item.file.id, driveAccessToken);
          } catch {
            base64Image = undefined;
          }
        }
        await onSyncDrivePhotoToEmployee({
          asnId: item.selectedAsnId,
          fileId: item.file.id,
          base64Image,
        });
        count++;
      }
      setSyncModalOpen(false);
      setUnmatchedDriveFiles([]);
      setStatusMsg({
        type: 'success',
        text: `${count} foto Google Drive berhasil dipasangkan secara permanen ke ASN terpilih.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memasangkan foto Drive.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveInstansi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      await onUpdateSettings({
        ...instansiForm,
        pejabatPenilai: pejabatForm,
      });
      setStatusMsg({
        type: 'success',
        text: 'Pengaturan Pejabat Penilai, KOP, dan Instansi berhasil diperbarui secara terpusat.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAssetUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'KOP' | 'LOGO'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isAdmin) return;
    setIsBusy(true);
    try {
      const base64 = await readFileAsCompressedDataUrl(file, kind === 'KOP' ? 1400 : 500);
      await onUpdateSettings(kind === 'KOP' ? { kopBase64: base64 } : { logoBase64: base64 });
      setStatusMsg({
        type: 'success',
        text: `${kind === 'KOP' ? 'KOP Cabdin Banyuwangi' : 'Logo Cabdin Banyuwangi'} berhasil diunggah permanen.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={photoUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* Top Navigation Tabs & Admin Lock Notice */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Kelola Data ASN, Foto 4x6 & Pengaturan Cabdin
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Setiap perubahan oleh Admin langsung tersinkronisasi ke seluruh perangkat penilai secara otomatis.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveSubTab('ASN')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              activeSubTab === 'ASN'
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar 50 ASN & Foto 4x6
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('INSTANSI')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              activeSubTab === 'INSTANSI'
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pejabat, KOP & Logo Cabdin
          </button>
        </div>
      </div>

      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex items-center gap-2.5">
          <Lock className="w-4 h-4 shrink-0 text-amber-700" />
          <span>
            Anda masuk sebagai <strong>{userRole === 'TIM_PENILAI' ? 'Tim Penilai Kepegawaian' : 'Verifikator'}</strong>.
            Pengubahan data ASN, foto permanen, KOP/Logo, dan reset data hanya dapat dilakukan oleh akun <strong>Admin / Kasubbag TU</strong>.
          </span>
        </div>
      )}

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {activeSubTab === 'ASN' ? (
        <div className="space-y-5">
          {/* Google Drive Photo Sync Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Sinkronisasi Otomatis Pas Foto 4x6 Google Drive
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Folder Foto ASN: <span className="font-mono">{settings.drivePhotoFolderId}</span>
                  {driveUserEmail && (
                    <span className="ml-2 text-emerald-700 font-semibold">
                      · Google Terhubung ({driveUserEmail})
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!driveAccessToken && (
                  <button
                    type="button"
                    onClick={() => onGoogleSignIn()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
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

                {isAdmin && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleSyncPhotosFromDrive}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F294A] hover:bg-[#173A67] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    <FolderSync className="w-4 h-4 text-amber-300" />
                    {isBusy ? 'Menyinkronkan...' : 'Sinkronisasi Foto dari Google Drive'}
                  </button>
                )}

                <a
                  href={`https://drive.google.com/drive/folders/${settings.drivePhotoFolderId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Folder Foto
                </a>
              </div>
            </div>

            {/* Search + Action Bar */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-1 items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama, NIP, atau sekolah..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={showRetired}
                    onChange={(e) => setShowRetired(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F294A]"
                  />
                  Tampilkan Pensiun
                </label>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Tambah ASN Pengganti
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Default 50 ASN
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ASN Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredEmployees.map((emp) => (
              <div
                key={emp.id}
                className={`bg-white rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                  emp.isRetired ? 'border-amber-200 bg-amber-50/30 opacity-85' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="relative group shrink-0">
                    <AsnPhoto employee={emp} size="md" aspect="4x6" />
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleTriggerPhotoUpload(emp.id)}
                        className="mt-1.5 w-full inline-flex items-center justify-center gap-1 py-1 text-[10px] font-semibold bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded border border-slate-200 transition-colors cursor-pointer"
                        title="Upload Pas Foto 4x6 Permanen"
                      >
                        <Camera className="w-3 h-3" />
                        Foto 4x6
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        #{emp.no} · {emp.status} ({emp.golRuang})
                      </span>
                      {emp.isRetired && (
                        <span className="text-[10px] font-bold text-amber-800">PENSIUN</span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">
                      {emp.nama}
                    </h4>
                    <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                      NIP. {emp.nip}
                    </div>
                    <div className="text-xs text-slate-600 leading-snug">{emp.formasiJabatan}</div>
                    <div className="text-xs font-semibold text-blue-900">{emp.skpd}</div>

                    {/* Google Drive Photo Link per ASN */}
                    <div className="pt-1">
                      {emp.photoDriveUrl || emp.driveFileId ? (
                        <a
                          href={
                            emp.photoDriveUrl ||
                            `https://drive.google.com/file/d/${emp.driveFileId}/view`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                        >
                          <Link2 className="w-3 h-3" />
                          Link Foto Google Drive Tersinkron
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Link2 className="w-3 h-3" />
                          Belum tertaut link Drive
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(emp)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit & Link
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEmployee(emp.id, {
                            isRetired: !emp.isRetired,
                            retiredDate: !emp.isRetired ? new Date().toISOString() : undefined,
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          emp.isRetired
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        {emp.isRetired ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Aktifkan
                          </>
                        ) : (
                          <>
                            <UserMinus className="w-3.5 h-3.5" />
                            Pensiun
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(emp)}
                        className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                        title="Hapus ASN"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* TAB 2: Pengaturan Pejabat Penilai, KOP & Logo Cabdin Banyuwangi */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveInstansi}
            className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-5"
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Building2 className="w-5 h-5 text-[#0F294A]" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pengaturan Pejabat Penilai & Identitas Cabdin
                </h3>
                <p className="text-xs text-slate-500">
                  Tercetak otomatis pada PDF Individu, Rekap Excel, dan Dashboard
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pejabat Penilai (Kasubbag TU)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={pejabatForm.nama}
                  onChange={(e) => setPejabatForm({ ...pejabatForm, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pangkat & Golongan
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={pejabatForm.pangkatGol}
                  onChange={(e) => setPejabatForm({ ...pejabatForm, pangkatGol: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIP Pejabat Penilai
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={pejabatForm.nip}
                  onChange={(e) => setPejabatForm({ ...pejabatForm, nip: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jabatan Penilai
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={pejabatForm.jabatan}
                  onChange={(e) => setPejabatForm({ ...pejabatForm, jabatan: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Instansi Cabang Dinas
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={instansiForm.namaCabdin}
                  onChange={(e) =>
                    setInstansiForm({ ...instansiForm, namaCabdin: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={instansiForm.alamat}
                  onChange={(e) => setInstansiForm({ ...instansiForm, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Folder Drive Foto ASN
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={instansiForm.drivePhotoFolderId}
                  onChange={(e) =>
                    setInstansiForm({ ...instansiForm, drivePhotoFolderId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Folder Drive Rekap & Data
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={instansiForm.driveRecapFolderId}
                  onChange={(e) =>
                    setInstansiForm({ ...instansiForm, driveRecapFolderId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-60"
                />
              </div>
            </div>

            {isAdmin && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F294A] hover:bg-[#173A67] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Simpan Pengaturan Instansi
                </button>
              </div>
            )}
          </form>

          {/* Upload KOP & Logo Cabdin Banyuwangi */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Upload KOP Cabdin Banyuwangi</h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ resetKop: true })}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Default Resmi
                  </button>
                )}
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center">
                <img
                  src={settings.kopUrl}
                  alt="Preview KOP Cabdin Banyuwangi"
                  referrerPolicy="no-referrer"
                  className="max-h-24 w-auto object-contain"
                />
              </div>
              {isAdmin && (
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4" />
                  Unggah Gambar KOP Baru
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAssetUpload(e, 'KOP')}
                  />
                </label>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Upload Logo Cabdin / Pemprov Jatim
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ resetLogo: true })}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Default Resmi
                  </button>
                )}
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center">
                <img
                  src={settings.logoUrl}
                  alt="Preview Logo Pemprov Jawa Timur"
                  referrerPolicy="no-referrer"
                  className="h-24 w-auto object-contain"
                />
              </div>
              {isAdmin && (
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4" />
                  Unggah Gambar Logo Baru
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAssetUpload(e, 'LOGO')}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit / Tambah ASN */}
      {(editingEmp || isAddModalOpen) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEmployeeForm}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingEmp ? `Edit Data ASN: ${editingEmp.nama}` : 'Tambah ASN Pengganti Manual'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingEmp(null);
                  setIsAddModalOpen(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  required
                  type="text"
                  value={formState.nama || ''}
                  onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Baru</label>
                  <input
                    required
                    type="text"
                    value={formState.nip || ''}
                    onChange={(e) => setFormState({ ...formState, nip: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={formState.status || 'PNS'}
                      onChange={(e) =>
                        setFormState({ ...formState, status: e.target.value as AsnStatus })
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                    >
                      <option value="PNS">PNS</option>
                      <option value="PPPK">PPPK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gol. Ruang
                    </label>
                    <input
                      type="text"
                      value={formState.golRuang || ''}
                      onChange={(e) => setFormState({ ...formState, golRuang: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Jabatan
                  </label>
                  <input
                    type="text"
                    value={formState.kategoriJabatan || ''}
                    onChange={(e) =>
                      setFormState({ ...formState, kategoriJabatan: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Formasi Jabatan
                  </label>
                  <input
                    type="text"
                    value={formState.formasiJabatan || ''}
                    onChange={(e) =>
                      setFormState({ ...formState, formasiJabatan: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Kerja / Sekolah (SKPD)
                </label>
                <input
                  required
                  type="text"
                  value={formState.skpd || ''}
                  onChange={(e) => setFormState({ ...formState, skpd: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Foto Google Drive (Opsional)
                </label>
                <input
                  type="text"
                  value={formState.photoDriveUrl || ''}
                  onChange={(e) => setFormState({ ...formState, photoDriveUrl: e.target.value })}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Tempelkan link file foto dari Google Drive agar tersinkronisasi otomatis.
                </p>
              </div>
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingEmp(null);
                  setIsAddModalOpen(false);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0F294A] hover:bg-[#173A67] rounded-lg disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {isBusy ? 'Menyimpan...' : 'Simpan Data ASN'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Mapping Modal for Unmatched Drive Photos */}
      {syncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pemetaan Foto Google Drive ke Pegawai ASN
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih pegawai yang sesuai untuk foto di Google Drive yang namanya berbeda
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {unmatchedDriveFiles.map((item, idx) => (
                <div
                  key={item.file.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {item.file.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">ID: {item.file.id}</div>
                  </div>
                  <select
                    value={item.selectedAsnId}
                    onChange={(e) => {
                      const next = [...unmatchedDriveFiles];
                      next[idx] = { ...next[idx], selectedAsnId: e.target.value };
                      setUnmatchedDriveFiles(next);
                    }}
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg max-w-xs"
                  >
                    <option value="">-- Pilih ASN --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.no}. {emp.nama}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleApplyManualMapping}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0F294A] hover:bg-[#173A67] rounded-lg"
              >
                {isBusy ? 'Menyimpan...' : 'Pasangkan Foto Terpilih'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete ASN Confirm Modal */}
      <ConfirmModal
        isOpen={deleteTarget !== null}
        variant="danger"
        isLoading={isBusy}
        title={`Hapus ${deleteTarget?.nama}?`}
        message="Data pegawai dan riwayat penilaiannya akan dihapus permanen. Jika pegawai hanya pensiun dan Anda ingin mempertahankan histori, gunakan tombol Pensiun."
        confirmLabel="Ya, Hapus Permanen"
        onConfirm={async () => {
          if (!deleteTarget) return;
          setIsBusy(true);
          try {
            await onDeleteEmployee(deleteTarget.id);
            setStatusMsg({ type: 'success', text: `${deleteTarget.nama} berhasil dihapus.` });
          } finally {
            setIsBusy(false);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Reset Default 50 ASN Confirm Modal */}
      <ConfirmModal
        isOpen={resetConfirmOpen}
        variant="danger"
        isLoading={isBusy}
        title="Kembalikan ke Format Default 50 ASN?"
        message="Daftar pegawai dan penilaian akan dikembalikan ke format awal 50 ASN sesuai lampiran PDF resmi Cabdin Banyuwangi. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Reset Default 50 ASN"
        onConfirm={async () => {
          setIsBusy(true);
          try {
            await onResetDefault50(true);
            setStatusMsg({
              type: 'success',
              text: 'Data berhasil dikembalikan ke format default 50 ASN resmi.',
            });
          } finally {
            setIsBusy(false);
            setResetConfirmOpen(false);
          }
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};
