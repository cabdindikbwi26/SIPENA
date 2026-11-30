export type UserRole = 'ADMIN_KASUBBAG' | 'TIM_PENILAI' | 'VERIFIKATOR';

export type AsnStatus = 'PNS' | 'PPPK';

export type Predikat = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang';

export type BerakhlakKey =
  | 'berorientasiPelayanan'
  | 'akuntabel'
  | 'kompeten'
  | 'harmonis'
  | 'loyal'
  | 'adaptif'
  | 'kolaboratif';

export interface BerakhlakScores {
  berorientasiPelayanan: number; // 1..5
  akuntabel: number;             // 1..5
  kompeten: number;              // 1..5
  harmonis: number;              // 1..5
  loyal: number;                 // 1..5
  adaptif: number;               // 1..5
  kolaboratif: number;           // 1..5
}

export interface AsnEmployee {
  id: string;
  no: number;
  nama: string;
  nip: string;
  golRuang: string;
  status: AsnStatus;
  kategoriJabatan: string;
  formasiJabatan: string;
  skpd: string;
  isRetired?: boolean;
  retiredDate?: string;
  photoUrl?: string;        // Local cached URL (/api/photos/...) or uploaded data URL
  driveFileId?: string;     // Google Drive file ID in photo folder
  photoDriveUrl?: string;   // Shareable Google Drive link (https://drive.google.com/file/d/...)
  updatedAt?: string;
}

export interface EvaluationRecord {
  id: string;               // `${periodKey}__${asnId}`
  periodKey: string;        // `YYYY-MM` e.g. `2026-11`
  asnId: string;
  scores: BerakhlakScores;
  totalScore: number;       // 7..35
  nilai100: number;         // 0..100
  predikat: Predikat;
  catatan?: string;
  evaluatorRole: UserRole;
  evaluatorName: string;
  updatedAt: string;
}

export interface PejabatPenilai {
  nama: string;
  jabatan: string;
  pangkatGol: string;
  nip: string;
}

export interface InstansiSettings {
  namaPemprov: string;
  namaDinas: string;
  namaCabdin: string;
  alamat: string;
  telepon: string;
  kopUrl: string;
  logoUrl: string;
  pejabatPenilai: PejabatPenilai;
  drivePhotoFolderId: string;
  driveRecapFolderId: string;
  lastDriveSync?: string;
  lastDriveBackupUrl?: string;
}

export interface SipenaDatabase {
  version: number;
  updatedAt: string;
  employees: AsnEmployee[];
  evaluations: Record<string, EvaluationRecord>; // key: `${periodKey}__${asnId}`
  settings: InstansiSettings;
}

export const ROLE_LABELS: Record<UserRole, { label: string; short: string; description: string }> = {
  ADMIN_KASUBBAG: {
    label: 'Admin / Kasubbag TU',
    short: 'Kasubbag TU (Admin)',
    description: 'Akses penuh: Penilaian, Edit ASN, Pengaturan KOP/Logo, Reset Data & Sinkronisasi Drive',
  },
  TIM_PENILAI: {
    label: 'Tim Penilai Kepegawaian',
    short: 'Tim Penilai',
    description: 'Dapat mengisi penilaian BerAKHLAK, melihat peringkat, dan mengunduh rekap laporan',
  },
  VERIFIKATOR: {
    label: 'Verifikator',
    short: 'Verifikator',
    description: 'Dapat memverifikasi penilaian, memantau capaian 80%, dan mengunduh rekap PDF/Excel',
  },
};

export const DRIVE_FOLDER_REKAP = '1GQ3e6ujr-ELgNXTh7dkrpxV3Zh2jugoT';
export const DRIVE_FOLDER_FOTO = '1d1qDugsvBpJMfdlZmsfwrnTFXhuZzCAm';
