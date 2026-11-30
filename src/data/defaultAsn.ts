import type { AsnEmployee, InstansiSettings, SipenaDatabase } from '../types/sipena.ts';

export const DEFAULT_KOP_URL = '/assets/aistudio/Screenshot_1_47673a02.png';
export const DEFAULT_LOGO_URL = '/assets/aistudio/pngwing.com_a39c7bb9.png';

export const DEFAULT_SETTINGS: InstansiSettings = {
  namaPemprov: 'PEMERINTAH PROVINSI JAWA TIMUR',
  namaDinas: 'DINAS PENDIDIKAN',
  namaCabdin: 'CABANG DINAS PENDIDIKAN WILAYAH KABUPATEN BANYUWANGI',
  alamat: 'Jalan Basuki Rahmat Nomor 46, Banyuwangi, Jawa Timur 68413',
  telepon: 'Telepon/Faksimile (0333) 4465696',
  kopUrl: DEFAULT_KOP_URL,
  logoUrl: DEFAULT_LOGO_URL,
  pejabatPenilai: {
    nama: 'SETYO AGUNG WAHYUDI, S.Pd.',
    jabatan: 'Kepala Sub Bagian Tata Usaha',
    pangkatGol: 'Penata Tingkat I - III/d',
    nip: '197804302000121003',
  },
  drivePhotoFolderId: '1d1qDugsvBpJMfdlZmsfwrnTFXhuZzCAm',
  driveRecapFolderId: '1GQ3e6ujr-ELgNXTh7dkrpxV3Zh2jugoT',
};

export const DEFAULT_50_ASN: AsnEmployee[] = [
  { id: 'asn-01', no: 1, nama: 'ABDUL ROKHIM', nip: '19790213 201407 1 001', golRuang: 'II/b', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN PESANGGARAN' },
  { id: 'asn-02', no: 2, nama: 'ADISTI RUSMITA', nip: '19801130 201407 2 006', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 CLURING' },
  { id: 'asn-03', no: 3, nama: 'AGUS EKO BUDIARTO', nip: '19820825 201407 1 002', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN KALIBARU' },
  { id: 'asn-04', no: 4, nama: 'AGUS HUZAINI ST', nip: '19760714 201407 1 002', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN SRONO' },
  { id: 'asn-05', no: 5, nama: 'ANIK PUJIASTUTI S.Pd.', nip: '19700528 199103 2 002', golRuang: 'III/c', status: 'PNS', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/c)', skpd: 'SMAN 1 GLAGAH' },
  { id: 'asn-06', no: 6, nama: 'ARI WULANDARI RETNOSARI', nip: '19750512 201407 2 003', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 KALIPURO' },
  { id: 'asn-07', no: 7, nama: 'ATI KARLINAH', nip: '19810131 201407 2 004', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GLAGAH' },
  { id: 'asn-08', no: 8, nama: 'BINTARI PURWANINGSIH S.TP', nip: '19760304 201407 2 005', golRuang: 'III/d', status: 'PNS', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/d)', skpd: 'SMAN 1 GENTENG' },
  { id: 'asn-09', no: 9, nama: 'BUDI WALUYO A.Ma.Pd.SD', nip: '19700609 200701 1 013', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SLB NEGERI BANYUWANGI' },
  { id: 'asn-10', no: 10, nama: 'DENNY FAHRUDIN MARDIANSYAH S.Si', nip: '19940327 202421 1 001', golRuang: 'XI', status: 'PPPK', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pranata Laboratorium Pendidikan Keahlian Ahli Pertama (III/a)', skpd: 'SMAN 1 ROGOJAMPI' },
  { id: 'asn-11', no: 11, nama: 'DEWI WIJAYANTI', nip: '19840717 201407 2 004', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 BANYUWANGI' },
  { id: 'asn-12', no: 12, nama: 'DIDIK SUBIYANTO S.Sos', nip: '19730703 201407 1 002', golRuang: 'III/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/d)', skpd: 'SMAN 2 TARUNA BHAYANGKARA JAWA TIMUR' },
  { id: 'asn-13', no: 13, nama: 'DWI PRASTIYOWATI', nip: '19841111 201407 2 004', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN WONGSOREJO' },
  { id: 'asn-14', no: 14, nama: 'EDI SUWONO', nip: '19690615 201407 1 005', golRuang: 'II/b', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 2 TEGALSARI' },
  { id: 'asn-15', no: 15, nama: 'EMMA KHOLIDAH ZUHRO', nip: '19770906 201407 2 003', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 MUNCAR' },
  { id: 'asn-16', no: 16, nama: 'ERLINA NOVITASARI S.Pd', nip: '19831103 202421 2 018', golRuang: 'XI', status: 'PPPK', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Pranata Laboratorium Pendidikan', skpd: 'SMAN 1 CLURING' },
  { id: 'asn-17', no: 17, nama: 'ERMA HARIANI SE', nip: '19740523 201407 2 002', golRuang: 'III/d', status: 'PNS', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/d)', skpd: 'SMKN DARUL ULUM MUNCAR' },
  { id: 'asn-18', no: 18, nama: 'EVY KUSMALA A.Md', nip: '19770503 202521 2 002', golRuang: 'VII', status: 'PPPK', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Pengelola Layanan Operasional', skpd: 'SMAN 1 ROGOJAMPI' },
  { id: 'asn-19', no: 19, nama: 'GALUH ENDAH RINI', nip: '19860707 201407 2 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SLB NEGERI BANYUWANGI' },
  { id: 'asn-20', no: 20, nama: 'HARUN MAWARDI', nip: '19800222 201407 1 003', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GIRI' },
  { id: 'asn-21', no: 21, nama: 'HELMY ROSYADI S.Pd.', nip: '19751028 201407 1 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN IHYA ULUMMUDIN SINGOJURUH' },
  { id: 'asn-22', no: 22, nama: 'HIDAYANTI', nip: '19780727 201407 2 006', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 ROGOJAMPI' },
  { id: 'asn-23', no: 23, nama: 'ISNA ARFIA MITA A.Md', nip: '19960909 202421 2 002', golRuang: 'VII', status: 'PPPK', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pustakawan Keterampilan Terampil (II/b)', skpd: 'SMKN KALIBARU' },
  { id: 'asn-24', no: 24, nama: 'KARYATI', nip: '19770414 201407 2 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 BANYUWANGI' },
  { id: 'asn-25', no: 25, nama: 'KATIRIN S.Pd.', nip: '19810712 202421 1 008', golRuang: 'XI', status: 'PPPK', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Guru Keahlian Ahli Pertama (III/a)', skpd: 'SMKN DARUL ULUM MUNCAR' },
  { id: 'asn-26', no: 26, nama: 'MOH. MASHUDI', nip: '19761213 201407 1 002', golRuang: 'I/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GIRI' },
  { id: 'asn-27', no: 27, nama: 'MOHAMMAD SOLIKIN', nip: '19720613 201407 1 003', golRuang: 'II/b', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 2 TARUNA BHAYANGKARA JAWA TIMUR' },
  { id: 'asn-28', no: 28, nama: 'MUADI', nip: '19790705 201407 1 002', golRuang: 'II/a', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Operator Layanan Operasional', skpd: 'SMAN GLENMORE' },
  { id: 'asn-29', no: 29, nama: 'MUHAMMAD ZAENURI S.AP', nip: '19750426 199702 1 001', golRuang: 'III/d', status: 'PNS', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/d)', skpd: 'SMAN 1 GAMBIRAN' },
  { id: 'asn-30', no: 30, nama: 'NUNING HARIYATI', nip: '19790908 201407 2 001', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GENTENG' },
  { id: 'asn-31', no: 31, nama: 'NUR HOLIS', nip: '19750318 201407 1 001', golRuang: 'I/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Operator Layanan Operasional', skpd: 'SMKN 1 BANYUWANGI' },
  { id: 'asn-32', no: 32, nama: 'NURHAWATIFI', nip: '19770509 201407 2 004', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 BANYUWANGI' },
  { id: 'asn-33', no: 33, nama: 'NURHOLILAH', nip: '19850728 201407 2 002', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 BANYUWANGI' },
  { id: 'asn-34', no: 34, nama: 'NURWAKIT', nip: '19710318 201407 1 001', golRuang: 'II/b', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN GLENMORE' },
  { id: 'asn-35', no: 35, nama: 'RIRIS ARIFATURINI AWAL Amd., Gz.', nip: '19921013 202421 2 002', golRuang: 'VII', status: 'PPPK', kategoriJabatan: 'Jabatan Fungsional', formasiJabatan: 'Pranata Laboratorium Pendidikan Keterampilan Terampil (II/c)', skpd: 'SMAN 2 TARUNA BHAYANGKARA JAWA TIMUR' },
  { id: 'asn-36', no: 36, nama: 'RIZAL KURNIA VITALIS', nip: '19840229 201407 1 001', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN DARUSSHOLAH SINGOJURUH' },
  { id: 'asn-37', no: 37, nama: 'SAHRONI', nip: '19700611 201407 1 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Operator Layanan Operasional', skpd: 'SMAN 1 BANYUWANGI' },
  { id: 'asn-38', no: 38, nama: 'SATUNI HERTI SAPTANINGSIH', nip: '19700728 201407 2 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 2 TARUNA BHAYANGKARA JAWA TIMUR' },
  { id: 'asn-39', no: 39, nama: 'SITI ROSIDAH', nip: '19841003 201407 2 004', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 TEGALDLIMO' },
  { id: 'asn-40', no: 40, nama: 'SIYAMI', nip: '19761117 201407 2 003', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GLAGAH' },
  { id: 'asn-41', no: 41, nama: 'SLAMET SUPRAPTO', nip: '19730110 201407 1 003', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 GIRI' },
  { id: 'asn-42', no: 42, nama: 'SOFYAN HADI', nip: '19851220 201407 1 003', golRuang: 'I/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Operator Layanan Operasional', skpd: 'SMAN 1 GENTENG' },
  { id: 'asn-43', no: 43, nama: 'SUNINGRUM WIJAYANTI', nip: '19840520 201407 2 005', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN DARUL ULUM MUNCAR' },
  { id: 'asn-44', no: 44, nama: 'SURYADI', nip: '19751223 201407 1 001', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 WONGSOREJO' },
  { id: 'asn-45', no: 45, nama: 'SUSANTI SISWORINI S.H.', nip: '19681006 201407 2 002', golRuang: 'III/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Arsiparis Keahlian Ahli Muda (III/d)', skpd: 'SMAN 1 BANYUWANGI' },
  { id: 'asn-46', no: 46, nama: 'TITIN IKA NUPIYANTI', nip: '19800914 201407 2 004', golRuang: 'II/c', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN PURWOHARJO' },
  { id: 'asn-47', no: 47, nama: 'TITIS TRI WAHYUNI', nip: '19851124 201407 2 005', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 TEGALDLIMO' },
  { id: 'asn-48', no: 48, nama: 'YANTO DWI HARTONO', nip: '19720925 201407 1 001', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 GLAGAH' },
  { id: 'asn-49', no: 49, nama: 'YENIK HENDRIYANI A.Md', nip: '19760716 201407 2 002', golRuang: 'III/b', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMAN 1 BANGOREJO' },
  { id: 'asn-50', no: 50, nama: 'YUKI HAIRUNNISA', nip: '19840107 201407 2 002', golRuang: 'II/d', status: 'PNS', kategoriJabatan: 'Jabatan Pelaksana', formasiJabatan: 'Pengadministrasi Perkantoran', skpd: 'SMKN 1 GLAGAH' },
];

export function createInitialDatabase(): SipenaDatabase {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    employees: DEFAULT_50_ASN.map((e) => ({ ...e })),
    evaluations: {},
    settings: {
      ...DEFAULT_SETTINGS,
      pejabatPenilai: { ...DEFAULT_SETTINGS.pejabatPenilai },
    },
  };
}
