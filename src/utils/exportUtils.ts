import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AsnEmployee,
  EvaluationRecord,
  InstansiSettings,
} from '../types/sipena';
import {
  BERAKHLAK_ASPECTS,
  formatPeriodLabel,
  getDisplayPhotoUrl,
  getLowestAspects,
  getQuotaStats,
  getScaleLabel,
} from './scoring';

async function loadImageAsDataUrl(src?: string | null): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) return src;
  try {
    const resp = await fetch(src);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function buildRecapWorkbook(
  employees: AsnEmployee[],
  evaluations: Record<string, EvaluationRecord>,
  periodKey: string,
  settings: InstansiSettings
): { workbook: XLSX.WorkBook; fileName: string; blob: Blob } {
  const periodLabel = formatPeriodLabel(periodKey);
  const activeEmployees = employees.filter((e) => !e.isRetired);
  const quota = getQuotaStats(employees, evaluations, periodKey);

  // SHEET 1: Rekap Hasil Penilaian BerAKHLAK Lengkap
  const sheet1Rows: Array<Array<string | number>> = [
    [settings.namaPemprov],
    [settings.namaDinas],
    [settings.namaCabdin],
    [`${settings.alamat} · ${settings.telepon}`],
    [],
    [`REKAPITULASI HASIL PENILAIAN KINERJA & PERILAKU ASN (BerAKHLAK)`],
    [`Periode Penilaian: ${periodLabel} · Kuota Sangat Baik Maks 80%: ${quota.currentSangatBaikAll}/${quota.maxSangatBaik} ASN`],
    [],
    [
      'NO',
      'NAMA PEGAWAI',
      'NIP',
      'GOL/RUANG',
      'STATUS',
      'JABATAN',
      'UNIT KERJA / SKPD',
      '1. Berorientasi Pelayanan',
      '2. Akuntabel',
      '3. Kompeten',
      '4. Harmonis',
      '5. Loyal',
      '6. Adaptif',
      '7. Kolaboratif',
      'TOTAL SKOR (Maks 35)',
      'NILAI (Skala 100)',
      'PREDIKAT',
      'PENILAI TERAKHIR',
    ],
  ];

  let evaluatedCount = 0;
  let scoreSum = 0;

  activeEmployees.forEach((emp, idx) => {
    const rec = evaluations[`${periodKey}__${emp.id}`];
    if (rec) {
      evaluatedCount++;
      scoreSum += rec.nilai100;
    }
    sheet1Rows.push([
      idx + 1,
      emp.nama,
      emp.nip,
      emp.golRuang,
      emp.status,
      emp.formasiJabatan,
      emp.skpd,
      rec ? rec.scores.berorientasiPelayanan : '-',
      rec ? rec.scores.akuntabel : '-',
      rec ? rec.scores.kompeten : '-',
      rec ? rec.scores.harmonis : '-',
      rec ? rec.scores.loyal : '-',
      rec ? rec.scores.adaptif : '-',
      rec ? rec.scores.kolaboratif : '-',
      rec ? rec.totalScore : '-',
      rec ? rec.nilai100 : '-',
      rec ? rec.predikat : 'Belum Ternilai',
      rec ? rec.evaluatorName : '-',
    ]);
  });

  sheet1Rows.push([]);
  sheet1Rows.push([
    '',
    'RINGKASAN',
    `Total ASN Aktif: ${activeEmployees.length}`,
    `Sudah Ternilai: ${evaluatedCount}`,
    `Belum Ternilai: ${activeEmployees.length - evaluatedCount}`,
    `Rata-Rata Capaian: ${evaluatedCount > 0 ? (scoreSum / evaluatedCount).toFixed(2) : '0.00'}`,
  ]);
  sheet1Rows.push([]);
  sheet1Rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', `Banyuwangi, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`]);
  sheet1Rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', settings.pejabatPenilai.jabatan]);
  sheet1Rows.push([]);
  sheet1Rows.push([]);
  sheet1Rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', settings.pejabatPenilai.nama]);
  sheet1Rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', settings.pejabatPenilai.pangkatGol]);
  sheet1Rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', `NIP. ${settings.pejabatPenilai.nip}`]);

  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
  ws1['!cols'] = [
    { wch: 5 },
    { wch: 32 },
    { wch: 24 },
    { wch: 11 },
    { wch: 9 },
    { wch: 34 },
    { wch: 36 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 26 },
  ];

  // SHEET 2: Top 10 Terbaik & 10 Terbawah
  const evaluatedList = activeEmployees
    .map((emp) => ({
      emp,
      rec: evaluations[`${periodKey}__${emp.id}`],
    }))
    .filter((item): item is { emp: AsnEmployee; rec: EvaluationRecord } => Boolean(item.rec));

  const top10 = [...evaluatedList]
    .sort((a, b) => b.rec.nilai100 - a.rec.nilai100 || b.rec.totalScore - a.rec.totalScore)
    .slice(0, 10);

  const bottom10 = [...evaluatedList]
    .sort((a, b) => a.rec.nilai100 - b.rec.nilai100 || a.rec.totalScore - b.rec.totalScore)
    .slice(0, 10);

  const sheet2Rows: Array<Array<string | number>> = [
    [settings.namaCabdin],
    [`PEMETAAN PERINGKAT TOP 10 TERBAIK & 10 TERBAWAH — PERIODE ${periodLabel.toUpperCase()}`],
    [],
    ['A. TOP 10 ASN TERBAIK'],
    ['PERINGKAT', 'NAMA', 'NIP', 'UNIT KERJA / SKPD', 'TOTAL SKOR', 'NILAI 100', 'PREDIKAT'],
    ...top10.map((item, i) => [
      i + 1,
      item.emp.nama,
      item.emp.nip,
      item.emp.skpd,
      item.rec.totalScore,
      item.rec.nilai100,
      item.rec.predikat,
    ]),
    [],
    ['B. 10 ASN TERBAWAH (PRIORITAS PEMBINAAN / COACHING)'],
    ['PERINGKAT', 'NAMA', 'NIP', 'UNIT KERJA / SKPD', 'TOTAL SKOR', 'NILAI 100', 'PREDIKAT', 'ASPEK TERENDAH & REKOMENDASI PEMBINAAN'],
    ...bottom10.map((item, i) => {
      const lowest = getLowestAspects(item.rec.scores);
      const tips = lowest.map((a) => `${a.label}: ${a.coachingTip}`).join(' | ');
      return [
        i + 1,
        item.emp.nama,
        item.emp.nip,
        item.emp.skpd,
        item.rec.totalScore,
        item.rec.nilai100,
        item.rec.predikat,
        tips,
      ];
    }),
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
  ws2['!cols'] = [
    { wch: 11 },
    { wch: 32 },
    { wch: 24 },
    { wch: 36 },
    { wch: 13 },
    { wch: 12 },
    { wch: 15 },
    { wch: 65 },
  ];

  // SHEET 3: Ringkasan Cetak & Panduan Unduh PDF
  const predikatCounts = {
    'Sangat Baik': 0,
    Baik: 0,
    Cukup: 0,
    Kurang: 0,
    'Belum Ternilai': 0,
  };
  activeEmployees.forEach((emp) => {
    const rec = evaluations[`${periodKey}__${emp.id}`];
    if (!rec) predikatCounts['Belum Ternilai']++;
    else predikatCounts[rec.predikat]++;
  });

  const sheet3Rows: Array<Array<string | number>> = [
    [settings.namaPemprov],
    [settings.namaDinas],
    [settings.namaCabdin],
    [`RINGKASAN EKSEKUTIF PENILAIAN & STATUS CETAK PDF — ${periodLabel.toUpperCase()}`],
    [],
    ['INDIKATOR CAPAIAN', 'JUMLAH', 'PERSENTASE / KETERANGAN'],
    ['Total ASN Terdaftar (Aktif)', activeEmployees.length, '100%'],
    ['ASN Sudah Ternilai', evaluatedCount, `${activeEmployees.length ? ((evaluatedCount / activeEmployees.length) * 100).toFixed(1) : 0}%`],
    ['ASN Belum Ternilai', activeEmployees.length - evaluatedCount, `${activeEmployees.length ? (((activeEmployees.length - evaluatedCount) / activeEmployees.length) * 100).toFixed(1) : 0}%`],
    ['Predikat Sangat Baik (Maks Kuota 80%)', predikatCounts['Sangat Baik'], `Batas Maksimal Kuota: ${quota.maxSangatBaik} Pegawai`],
    ['Predikat Baik', predikatCounts.Baik, `${evaluatedCount ? ((predikatCounts.Baik / evaluatedCount) * 100).toFixed(1) : 0}% dari ternilai`],
    ['Predikat Cukup', predikatCounts.Cukup, `${evaluatedCount ? ((predikatCounts.Cukup / evaluatedCount) * 100).toFixed(1) : 0}% dari ternilai`],
    ['Predikat Kurang', predikatCounts.Kurang, `${evaluatedCount ? ((predikatCounts.Kurang / evaluatedCount) * 100).toFixed(1) : 0}% dari ternilai`],
    ['Rata-Rata Nilai Skala 100', evaluatedCount > 0 ? Number((scoreSum / evaluatedCount).toFixed(2)) : 0, 'Skala Maksimal 100.00'],
    [],
    ['PEJABAT PENILAI RESMI', settings.pejabatPenilai.nama, `${settings.pejabatPenilai.pangkatGol} · NIP ${settings.pejabatPenilai.nip}`],
    ['CATATAN', 'Gunakan tombol Unduh Rekap PDF atau Unduh PDF Individu di aplikasi SIPENA untuk dokumen PDF bertanda tangan resmi & pas foto 4x6.'],
  ];

  const ws3 = XLSX.utils.aoa_to_sheet(sheet3Rows);
  ws3['!cols'] = [{ wch: 38 }, { wch: 24 }, { wch: 52 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, ws1, 'Rekap BerAKHLAK Lengkap');
  XLSX.utils.book_append_sheet(workbook, ws2, 'Top 10 & 10 Terbawah');
  XLSX.utils.book_append_sheet(workbook, ws3, 'Ringkasan & Cetak PDF');

  const outArray = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([outArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `SIPENA_Rekap_BerAKHLAK_${periodKey}_Cabdin_Banyuwangi.xlsx`;

  return { workbook, fileName, blob };
}

export async function generateIndividualPdf(
  employee: AsnEmployee,
  evaluation: EvaluationRecord | undefined,
  periodKey: string,
  settings: InstansiSettings,
  download = true
): Promise<{ fileName: string; blob: Blob }> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const periodLabel = formatPeriodLabel(periodKey);

  const logoData = await loadImageAsDataUrl(settings.logoUrl);
  const photoUrl = getDisplayPhotoUrl(employee);
  const photoData = await loadImageAsDataUrl(photoUrl);

  // Header KOP Resmi
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', 15, 11, 20, 24);
    } catch {
      // ignore if invalid format
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(settings.namaPemprov, 114, 15, { align: 'center' });
  doc.setFontSize(12);
  doc.text(settings.namaDinas, 114, 20.5, { align: 'center' });
  doc.setFontSize(11.5);
  doc.text(settings.namaCabdin, 114, 26, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(settings.alamat, 114, 31, { align: 'center' });
  doc.text(settings.telepon, 114, 35, { align: 'center' });

  doc.setLineWidth(0.8);
  doc.line(15, 38.5, 195, 38.5);
  doc.setLineWidth(0.25);
  doc.line(15, 39.5, 195, 39.5);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LEMBAR PENILAIAN PERILAKU KERJA ASN (BerAKHLAK)', 105, 47, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Periode Penilaian: ${periodLabel}`, 105, 52.5, { align: 'center' });

  // Identity box + Pas Foto 4x6 (28mm x 42mm)
  const photoX = 166;
  const photoY = 58;
  const photoW = 28;
  const photoH = 42;
  doc.setDrawColor(148, 163, 184);
  doc.rect(photoX, photoY, photoW, photoH);
  if (photoData) {
    try {
      const fmt = photoData.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(photoData, fmt, photoX + 0.5, photoY + 0.5, photoW - 1, photoH - 1);
    } catch {
      doc.setFontSize(7.5);
      doc.text('PAS FOTO\n4 x 6', photoX + photoW / 2, photoY + photoH / 2, { align: 'center' });
    }
  } else {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('PAS FOTO\n4 x 6', photoX + photoW / 2, photoY + photoH / 2 - 1, { align: 'center' });
    doc.setTextColor(0, 0, 0);
  }

  const infoRows: Array<[string, string]> = [
    ['Nama Lengkap', employee.nama],
    ['NIP', employee.nip],
    ['Status / Gol. Ruang', `${employee.status} · ${employee.golRuang}`],
    ['Kategori Jabatan', employee.kategoriJabatan],
    ['Formasi Jabatan', employee.formasiJabatan],
    ['Unit Kerja / SKPD', employee.skpd],
  ];

  let yPos = 61;
  doc.setFontSize(9.5);
  infoRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 15, yPos);
    doc.text(':', 53, yPos);
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(val, 104);
    doc.text(wrapped, 56, yPos);
    yPos += Math.max(6.2, wrapped.length * 4.8);
  });

  // Table 7 Aspek BerAKHLAK
  const tableStartY = Math.max(yPos + 4, 106);
  const tableBody = BERAKHLAK_ASPECTS.map((aspect) => {
    const score = evaluation ? evaluation.scores[aspect.key] : null;
    return [
      String(aspect.no),
      `${aspect.label}\n${aspect.description}`,
      score ? String(score) : '-',
      score ? getScaleLabel(score) : 'Belum Dinilai',
    ];
  });

  autoTable(doc, {
    startY: tableStartY,
    head: [['No', 'Aspek Nilai Dasar BerAKHLAK', 'Skor (1-5)', 'Keterangan']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 41, 74],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 112 },
      2: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      3: { halign: 'center', cellWidth: 36 },
    },
    margin: { left: 15, right: 15 },
  });

  const afterTableY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Summary box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(15, afterTableY, 180, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('REKAPITULASI CAPAIAN NILAI', 20, afterTableY + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Total Skor: ${evaluation ? evaluation.totalScore : 0} / 35`,
    20,
    afterTableY + 14
  );
  doc.text(
    `Nilai Akhir (Skala 100): ${evaluation ? evaluation.nilai100.toFixed(2) : '0.00'}`,
    78,
    afterTableY + 14
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Predikat Kinerja: ${evaluation ? evaluation.predikat.toUpperCase() : 'BELUM TERNILAI'}`,
    136,
    afterTableY + 14
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const catatanText = evaluation?.catatan
    ? `Catatan Penilai: ${evaluation.catatan}`
    : 'Catatan Penilai: Pertahankan dan tingkatkan terus pengamalan core values ASN BerAKHLAK.';
  doc.text(doc.splitTextToSize(catatanText, 170), 20, afterTableY + 20);

  // Signature block
  const sigY = Math.min(afterTableY + 34, 242);
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setFontSize(9.5);
  doc.text(`Banyuwangi, ${todayStr}`, 128, sigY);
  doc.text('Pejabat Penilai,', 128, sigY + 5);
  doc.text(settings.pejabatPenilai.jabatan, 128, sigY + 10);

  doc.setFont('helvetica', 'bold');
  doc.text(settings.pejabatPenilai.nama, 128, sigY + 30);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.pejabatPenilai.pangkatGol, 128, sigY + 35);
  doc.text(`NIP. ${settings.pejabatPenilai.nip}`, 128, sigY + 40);

  const safeName = employee.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `SIPENA_BerAKHLAK_${safeName}_${periodKey}.pdf`;
  if (download) {
    doc.save(fileName);
  }
  return { fileName, blob: doc.output('blob') };
}

export async function generateRecapPdf(
  employees: AsnEmployee[],
  evaluations: Record<string, EvaluationRecord>,
  periodKey: string,
  settings: InstansiSettings,
  download = true
): Promise<{ fileName: string; blob: Blob }> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const periodLabel = formatPeriodLabel(periodKey);
  const activeEmployees = employees.filter((e) => !e.isRetired);
  const quota = getQuotaStats(employees, evaluations, periodKey);

  const logoData = await loadImageAsDataUrl(settings.logoUrl);
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', 14, 9, 17, 20);
    } catch {
      // ignore
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(settings.namaPemprov, 152, 13, { align: 'center' });
  doc.setFontSize(12);
  doc.text(settings.namaDinas, 152, 18, { align: 'center' });
  doc.setFontSize(11.5);
  doc.text(settings.namaCabdin, 152, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`${settings.alamat} · ${settings.telepon}`, 152, 28, { align: 'center' });

  doc.setLineWidth(0.7);
  doc.line(14, 31, 283, 31);
  doc.setLineWidth(0.2);
  doc.line(14, 32, 283, 32);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `REKAPITULASI PENILAIAN ASN BerAKHLAK — PERIODE ${periodLabel.toUpperCase()}`,
    148.5,
    38,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Total ASN Aktif: ${activeEmployees.length} · Kuota Sangat Baik (Maks 80%): ${quota.currentSangatBaikAll}/${quota.maxSangatBaik} ASN`,
    148.5,
    43,
    { align: 'center' }
  );

  const rows = activeEmployees.map((emp, idx) => {
    const rec = evaluations[`${periodKey}__${emp.id}`];
    return [
      String(idx + 1),
      emp.nama,
      emp.nip,
      `${emp.status} (${emp.golRuang})`,
      emp.skpd,
      rec ? String(rec.scores.berorientasiPelayanan) : '-',
      rec ? String(rec.scores.akuntabel) : '-',
      rec ? String(rec.scores.kompeten) : '-',
      rec ? String(rec.scores.harmonis) : '-',
      rec ? String(rec.scores.loyal) : '-',
      rec ? String(rec.scores.adaptif) : '-',
      rec ? String(rec.scores.kolaboratif) : '-',
      rec ? String(rec.totalScore) : '-',
      rec ? rec.nilai100.toFixed(1) : '-',
      rec ? rec.predikat : 'Belum Ternilai',
    ];
  });

  autoTable(doc, {
    startY: 47,
    head: [[
      'No',
      'Nama Pegawai',
      'NIP',
      'Status/Gol',
      'Unit Kerja / SKPD',
      'P1',
      'P2',
      'P3',
      'P4',
      'P5',
      'P6',
      'P7',
      'Skor',
      'Nilai',
      'Predikat',
    ]],
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 41, 74],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      halign: 'center',
    },
    styles: {
      fontSize: 7.2,
      cellPadding: 1.8,
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 44 },
      2: { cellWidth: 34 },
      3: { halign: 'center', cellWidth: 20 },
      4: { cellWidth: 50 },
      5: { halign: 'center', cellWidth: 8 },
      6: { halign: 'center', cellWidth: 8 },
      7: { halign: 'center', cellWidth: 8 },
      8: { halign: 'center', cellWidth: 8 },
      9: { halign: 'center', cellWidth: 8 },
      10: { halign: 'center', cellWidth: 8 },
      11: { halign: 'center', cellWidth: 8 },
      12: { halign: 'center', cellWidth: 11, fontStyle: 'bold' },
      13: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
      14: { halign: 'center', cellWidth: 25 },
    },
    margin: { left: 14, right: 14 },
  });

  // Signature on final page
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let sigY = finalY + 8;
  if (sigY > 165) {
    doc.addPage();
    sigY = 25;
  }
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  doc.setFontSize(9);
  doc.text(`Banyuwangi, ${todayStr}`, 205, sigY);
  doc.text(settings.pejabatPenilai.jabatan, 205, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.pejabatPenilai.nama, 205, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.pejabatPenilai.pangkatGol, 205, sigY + 28);
  doc.text(`NIP. ${settings.pejabatPenilai.nip}`, 205, sigY + 33);

  const fileName = `SIPENA_Rekap_PDF_${periodKey}_Cabdin_Banyuwangi.pdf`;
  if (download) {
    doc.save(fileName);
  }
  return { fileName, blob: doc.output('blob') };
}
