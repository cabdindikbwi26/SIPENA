import type {
  AsnEmployee,
  BerakhlakKey,
  BerakhlakScores,
  EvaluationRecord,
  Predikat,
} from '../types/sipena.ts';

export interface BerakhlakAspectMeta {
  key: BerakhlakKey;
  no: number;
  label: string;
  shortLabel: string;
  description: string;
  coachingTip: string;
}

export const BERAKHLAK_ASPECTS: BerakhlakAspectMeta[] = [
  {
    key: 'berorientasiPelayanan',
    no: 1,
    label: 'Berorientasi Pelayanan',
    shortLabel: 'Pelayanan',
    description: 'Memahami dan memenuhi kebutuhan masyarakat, ramah, cekatan, solutif, dan dapat diandalkan.',
    coachingTip: 'Tingkatkan responsivitas pelayanan administrasi sekolah/masyarakat dan penyelesaian layanan tepat waktu.',
  },
  {
    key: 'akuntabel',
    no: 2,
    label: 'Akuntabel',
    shortLabel: 'Akuntabel',
    description: 'Melaksanakan tugas dengan jujur, bertanggung jawab, cermat, disiplin, dan berintegritas tinggi.',
    coachingTip: 'Perkuat ketertiban pelaporan pertanggungjawaban dokumen, arsip, serta kedisiplinan jam kerja.',
  },
  {
    key: 'kompeten',
    no: 3,
    label: 'Kompeten',
    shortLabel: 'Kompeten',
    description: 'Meningkatkan kompetensi diri untuk menjawab tantangan yang selalu berubah dan membantu orang lain belajar.',
    coachingTip: 'Ikuti pelatihan teknis tata kelola perkantoran/arsip digital serta penguasaan aplikasi kedinasan.',
  },
  {
    key: 'harmonis',
    no: 4,
    label: 'Harmonis',
    shortLabel: 'Harmonis',
    description: 'Menghargai setiap orang apapun latar belakangnya, suka menolong, dan membangun lingkungan kerja kondusif.',
    coachingTip: 'Bangun komunikasi empatik antar rekan kerja di unit sekolah maupun dengan Cabang Dinas.',
  },
  {
    key: 'loyal',
    no: 5,
    label: 'Loyal',
    shortLabel: 'Loyal',
    description: 'Memegang teguh ideologi Pancasila, UUD 1945, setia pada NKRI, menjaga nama baik sesama ASN & instansi.',
    coachingTip: 'Tingkatkan kepatuhan terhadap instruksi kedinasan, kerahasiaan data negara, dan komitmen organisasi.',
  },
  {
    key: 'adaptif',
    no: 6,
    label: 'Adaptif',
    shortLabel: 'Adaptif',
    description: 'Cepat menyesuaikan diri menghadapi perubahan, terus berinovasi, dan bertindak proaktif.',
    coachingTip: 'Dorong inisiatif digitalisasi arsip dan kecepatan beradaptasi dengan regulasi pendidikan terbaru.',
  },
  {
    key: 'kolaboratif',
    no: 7,
    label: 'Kolaboratif',
    shortLabel: 'Kolaboratif',
    description: 'Memberi kesempatan kepada berbagai pihak untuk berkontribusi dan terbuka dalam bekerja sama.',
    coachingTip: 'Perluas sinergi lintas bidang antara tenaga kependidikan sekolah dan tim Cabdin Banyuwangi.',
  },
];

export const SCALE_OPTIONS = [
  { value: 1, label: 'Tidak Pernah', short: 'TP' },
  { value: 2, label: 'Jarang', short: 'JR' },
  { value: 3, label: 'Kadang-kadang', short: 'KK' },
  { value: 4, label: 'Sering', short: 'SR' },
  { value: 5, label: 'Selalu', short: 'SL' },
] as const;

export const MONTHS_ID = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

export const YEARS_LIST: string[] = Array.from({ length: 2050 - 2024 + 1 }, (_, i) => String(2024 + i));

export function getScaleLabel(score: number): string {
  const found = SCALE_OPTIONS.find((s) => s.value === score);
  return found ? found.label : '-';
}

export function calculateEvaluationMetrics(scores: BerakhlakScores): {
  totalScore: number;
  nilai100: number;
  predikat: Predikat;
} {
  const totalScore =
    (scores.berorientasiPelayanan || 0) +
    (scores.akuntabel || 0) +
    (scores.kompeten || 0) +
    (scores.harmonis || 0) +
    (scores.loyal || 0) +
    (scores.adaptif || 0) +
    (scores.kolaboratif || 0);

  const nilai100 = Math.round((totalScore / 35) * 10000) / 100;

  let predikat: Predikat = 'Kurang';
  if (nilai100 >= 85) {
    predikat = 'Sangat Baik';
  } else if (nilai100 >= 70) {
    predikat = 'Baik';
  } else if (nilai100 >= 55) {
    predikat = 'Cukup';
  } else {
    predikat = 'Kurang';
  }

  return { totalScore, nilai100, predikat };
}

export function getQuotaStats(
  employees: AsnEmployee[],
  evaluations: Record<string, EvaluationRecord>,
  periodKey: string,
  excludeAsnId?: string
) {
  const activeEmployees = employees.filter((e) => !e.isRetired);
  const totalActive = activeEmployees.length;
  const maxSangatBaik = Math.floor(totalActive * 0.8);

  let currentSangatBaikAll = 0;
  let currentSangatBaikOthers = 0;

  for (const emp of activeEmployees) {
    const rec = evaluations[`${periodKey}__${emp.id}`];
    if (rec && rec.predikat === 'Sangat Baik') {
      currentSangatBaikAll++;
      if (emp.id !== excludeAsnId) {
        currentSangatBaikOthers++;
      }
    }
  }

  return {
    totalActive,
    maxSangatBaik,
    currentSangatBaikAll,
    currentSangatBaikOthers,
    isQuotaFullForAll: currentSangatBaikAll >= maxSangatBaik,
    isQuotaFullForTarget: currentSangatBaikOthers >= maxSangatBaik,
    remainingQuota: Math.max(0, maxSangatBaik - currentSangatBaikAll),
  };
}

export function formatPeriodLabel(periodKey: string): string {
  const [year, month] = periodKey.split('-');
  const m = MONTHS_ID.find((item) => item.value === month);
  return `${m ? m.label : month} ${year}`;
}

export function extractDriveFileId(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Direct ID
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
    return trimmed;
  }
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match && match[1]) return match[1];
  }
  return null;
}

export function getDisplayPhotoUrl(emp: AsnEmployee): string | null {
  if (emp.photoUrl) return emp.photoUrl;
  const fileId = emp.driveFileId || extractDriveFileId(emp.photoDriveUrl);
  if (fileId) {
    return `/api/drive-photo/${fileId}`;
  }
  return null;
}

export function getLowestAspects(scores: BerakhlakScores): BerakhlakAspectMeta[] {
  const values = BERAKHLAK_ASPECTS.map((aspect) => ({
    aspect,
    val: scores[aspect.key],
  }));
  const minVal = Math.min(...values.map((v) => v.val));
  return values.filter((v) => v.val === minVal).map((v) => v.aspect);
}
