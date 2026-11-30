import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  AsnEmployee,
  BerakhlakScores,
  InstansiSettings,
  ROLE_LABELS,
  SipenaDatabase,
  UserRole,
} from './types/sipena';
import { MONTHS_ID, YEARS_LIST } from './utils/scoring';
import { DashboardView } from './components/DashboardView';
import { EvaluationView } from './components/EvaluationView';
import { RankingsView } from './components/RankingsView';
import { RecapView } from './components/RecapView';
import { ManageAsnView } from './components/ManageAsnView';
import { AndroidSimulator } from './components/AndroidSimulator';
import {
  googleDriveSignIn,
  initDriveAuth,
} from './services/googleDriveAuth';

type NavPage = 'dashboard' | 'evaluate' | 'rankings' | 'recap' | 'manage';

const NAV_ITEMS: Array<{ id: NavPage; label: string; short: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Beranda & Dashboard', short: 'Beranda', icon: LayoutDashboard },
  { id: 'evaluate', label: 'Penilaian Bawahan', short: 'Penilaian', icon: ClipboardCheck },
  { id: 'rankings', label: 'Peringkat 10 Terbaik & Bawah', short: 'Peringkat', icon: Award },
  { id: 'recap', label: 'Hasil & Rekap Bulanan', short: 'Rekap', icon: FileSpreadsheet },
  { id: 'manage', label: 'Kelola ASN, Foto & KOP', short: 'Kelola ASN', icon: Users },
];

export default function App() {
  const [db, setDb] = useState<SipenaDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [selectedAsnId, setSelectedAsnId] = useState<string>('asn-01');
  const [userRole, setUserRole] = useState<UserRole>('ADMIN_KASUBBAG');

  // Default period: November 2026 (within 2024..2050)
  const now = new Date();
  const initialYear = Math.min(2050, Math.max(2024, now.getFullYear()));
  const initialMonth = String(now.getMonth() + 1).padStart(2, '0');
  const [selectedYear, setSelectedYear] = useState<string>(String(initialYear));
  const [selectedMonth, setSelectedMonth] = useState<string>(initialMonth);
  const periodKey = `${selectedYear}-${selectedMonth}`;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [androidSimOpen, setAndroidSimOpen] = useState(false);

  // Google Drive Auth state (strictly optional for Drive sync, zero login gate on app entry)
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Gagal memuat data terpusat SIPENA.');
      const data = (await res.json()) as SipenaDatabase;
      setDb(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();

    // Real-time SSE sync so Admin edits & multi-user ratings automatically sync everywhere
    const evtSource = new EventSource('/api/events');
    evtSource.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as { type: string };
        if (msg.type === 'state-updated') {
          fetchState();
        }
      } catch {
        // ignore heartbeat/parse
      }
    };

    return () => {
      evtSource.close();
    };
  }, [fetchState]);

  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setDriveAccessToken(token);
        setDriveUserEmail(user.email || null);
      },
      () => {
        setDriveAccessToken(null);
        setDriveUserEmail(null);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async (): Promise<string | null> => {
    const res = await googleDriveSignIn();
    setDriveAccessToken(res.accessToken);
    setDriveUserEmail(res.user.email || null);
    return res.accessToken;
  };

  // API mutation handlers
  const handleSaveEvaluation = async (payload: {
    asnId: string;
    scores: BerakhlakScores;
    catatan: string;
  }) => {
    if (!db) return;
    const evaluatorName =
      userRole === 'ADMIN_KASUBBAG'
        ? db.settings.pejabatPenilai.nama
        : ROLE_LABELS[userRole].label;

    const res = await fetch('/api/evaluations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify({
        periodKey,
        asnId: payload.asnId,
        scores: payload.scores,
        catatan: payload.catatan,
        evaluatorRole: userRole,
        evaluatorName,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan penilaian.');
    }
    setDb(data.state);
  };

  const handleResetSingleEval = async (asnId: string) => {
    const res = await fetch(`/api/evaluations/${encodeURIComponent(periodKey)}/${encodeURIComponent(asnId)}`, {
      method: 'DELETE',
      headers: { 'x-sipena-role': userRole },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mereset penilaian.');
    setDb(data.state);
  };

  const handleResetAllPeriodEval = async () => {
    const res = await fetch(`/api/evaluations/${encodeURIComponent(periodKey)}`, {
      method: 'DELETE',
      headers: { 'x-sipena-role': userRole },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mereset seluruh penilaian.');
    setDb(data.state);
  };

  const handleAddEmployee = async (emp: Partial<AsnEmployee>) => {
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify(emp),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menambah pegawai ASN.');
    setDb(data.state);
  };

  const handleUpdateEmployee = async (id: string, updates: Partial<AsnEmployee>) => {
    const res = await fetch(`/api/employees/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui data ASN.');
    setDb(data.state);
  };

  const handleDeleteEmployee = async (id: string) => {
    const res = await fetch(`/api/employees/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-sipena-role': userRole },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus ASN.');
    setDb(data.state);
  };

  const handleUploadEmployeePhoto = async (
    id: string,
    payload: { base64Image?: string; driveFileId?: string; photoDriveUrl?: string }
  ) => {
    const res = await fetch(`/api/employees/${encodeURIComponent(id)}/photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengunggah foto ASN.');
    setDb(data.state);
  };

  const handleSyncDrivePhotoToEmployee = async (payload: {
    asnId: string;
    fileId: string;
    base64Image?: string;
  }) => {
    const res = await fetch('/api/drive/cache-employee-photo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
        ...(driveAccessToken ? { Authorization: `Bearer ${driveAccessToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyinkronkan foto dari Google Drive.');
    setDb(data.state);
  };

  const handleUpdateSettings = async (
    updates: Partial<InstansiSettings> & {
      kopBase64?: string;
      logoBase64?: string;
      resetKop?: boolean;
      resetLogo?: boolean;
    }
  ) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui pengaturan.');
    setDb(data.state);
  };

  const handleResetDefault50 = async (resetEvaluations: boolean) => {
    const res = await fetch('/api/reset-default', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify({ resetEvaluations }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mereset data default.');
    setDb(data.state);
  };

  const handleRestoreSnapshot = async (snapshot: SipenaDatabase) => {
    const res = await fetch('/api/restore-snapshot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sipena-role': userRole,
      },
      body: JSON.stringify({ snapshot }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memulihkan database.');
    setDb(data.state);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-sm w-full text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#0F294A] border-t-amber-400 rounded-full animate-spin mx-auto" />
          <div className="text-sm font-bold text-slate-900">Memuat SIPENA Cabdin Banyuwangi...</div>
          <p className="text-xs text-slate-500">Menyelaraskan database pusat & data 50 ASN</p>
        </div>
      </div>
    );
  }

  if (loadError || !db) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-red-200 p-8 max-w-md w-full text-center space-y-4">
          <h2 className="text-base font-bold text-red-700">Koneksi Server Terputus</h2>
          <p className="text-xs text-slate-600">{loadError || 'Data tidak tersedia.'}</p>
          <button
            type="button"
            onClick={fetchState}
            className="px-4 py-2 bg-[#0F294A] text-white text-xs font-bold rounded-lg"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col md:flex-row">
      {/* Left High-Contrast Navy Sidebar (Desktop >= md) */}
      <aside className="hidden md:flex md:w-[272px] md:flex-col md:fixed md:inset-y-0 bg-[#0B1E3B] text-white border-r border-slate-800 z-30">
        {/* Brand Block */}
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-12 bg-white rounded-lg p-1 flex items-center justify-center shrink-0">
            <img
              src={db.settings.logoUrl}
              alt="Logo Pemprov Jatim"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-white">SIPENA</div>
            <div className="text-[11px] text-amber-300 font-medium leading-tight">
              Cabdin Pendidikan Banyuwangi
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-blue-300'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Multi-User Role Switcher (No Password Barrier) */}
        <div className="p-4 border-t border-white/10 bg-[#08172E] space-y-2.5">
          <div className="text-[11px] font-semibold text-blue-200">
            Akun Penilai Aktif (Akses Terpusat)
          </div>
          <select
            value={userRole}
            onChange={(e) => setUserRole(e.target.value as UserRole)}
            className="w-full px-3 py-2 text-xs font-semibold bg-[#122D54] text-white border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="ADMIN_KASUBBAG">Admin / Kasubbag TU</option>
            <option value="TIM_PENILAI">Tim Penilai Kepegawaian</option>
            <option value="VERIFIKATOR">Verifikator</option>
          </select>
          <p className="text-[10px] text-slate-300 leading-relaxed">
            {ROLE_LABELS[userRole].description}
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Out Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[#0B1E3B] text-white flex flex-col h-full z-10">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={db.settings.logoUrl}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="w-8 h-9 object-contain bg-white rounded p-0.5"
                />
                <div>
                  <div className="text-sm font-bold">SIPENA</div>
                  <div className="text-[10px] text-amber-300">Cabdin Banyuwangi</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-3 space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActivePage(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold ${
                      isActive ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-white/10 space-y-2">
              <div className="text-[11px] text-blue-200">Akun Penilai Aktif</div>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#122D54] text-white border border-white/15 rounded-lg"
              >
                <option value="ADMIN_KASUBBAG">Admin / Kasubbag TU</option>
                <option value="TIM_PENILAI">Tim Penilai Kepegawaian</option>
                <option value="VERIFIKATOR">Verifikator</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-[272px] flex flex-col min-w-0">
        {/* Top Control Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {activeNavMeta.label}
              </h2>
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Tersinkron Terpusat · {ROLE_LABELS[userRole].short}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Period Selector: Bulan + Tahun (2024 - 2050) */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              <select
                aria-label="Pilih Bulan"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-2 py-1.5 text-xs font-semibold bg-white text-slate-800 rounded-md border border-slate-200 focus:outline-none"
              >
                {MONTHS_ID.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Pilih Tahun"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-2 py-1.5 text-xs font-mono font-semibold bg-white text-slate-800 rounded-md border border-slate-200 focus:outline-none tabular-nums"
              >
                {YEARS_LIST.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Android Simulator Toggle at Top-Right */}
            <button
              type="button"
              onClick={() => setAndroidSimOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F294A] hover:bg-[#173A67] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Versi Android</span>
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              employees={db.employees}
              evaluations={db.evaluations}
              periodKey={periodKey}
              settings={db.settings}
              onNavigateToEvaluate={(asnId) => {
                if (asnId) setSelectedAsnId(asnId);
                setActivePage('evaluate');
              }}
              onNavigateToRankings={() => setActivePage('rankings')}
            />
          )}

          {activePage === 'evaluate' && (
            <EvaluationView
              employees={db.employees}
              evaluations={db.evaluations}
              periodKey={periodKey}
              settings={db.settings}
              userRole={userRole}
              selectedAsnId={selectedAsnId}
              onSelectAsn={(id) => setSelectedAsnId(id)}
              onSaveEvaluation={handleSaveEvaluation}
              onResetSingle={handleResetSingleEval}
              onResetAllPeriod={handleResetAllPeriodEval}
            />
          )}

          {activePage === 'rankings' && (
            <RankingsView
              employees={db.employees}
              evaluations={db.evaluations}
              periodKey={periodKey}
              onSelectForEval={(asnId) => {
                setSelectedAsnId(asnId);
                setActivePage('evaluate');
              }}
            />
          )}

          {activePage === 'recap' && (
            <RecapView
              db={db}
              periodKey={periodKey}
              userRole={userRole}
              driveAccessToken={driveAccessToken}
              driveUserEmail={driveUserEmail}
              onGoogleSignIn={handleGoogleSignIn}
              onRestoreFromDriveSnapshot={handleRestoreSnapshot}
              onUpdateDriveSyncMeta={handleUpdateSettings}
            />
          )}

          {activePage === 'manage' && (
            <ManageAsnView
              employees={db.employees}
              settings={db.settings}
              userRole={userRole}
              driveAccessToken={driveAccessToken}
              driveUserEmail={driveUserEmail}
              onGoogleSignIn={handleGoogleSignIn}
              onAddEmployee={handleAddEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onUploadEmployeePhoto={handleUploadEmployeePhoto}
              onSyncDrivePhotoToEmployee={handleSyncDrivePhotoToEmployee}
              onUpdateSettings={handleUpdateSettings}
              onResetDefault50={handleResetDefault50}
            />
          )}
        </main>
      </div>

      {/* Responsive Mobile Bottom Navigation Bar (< md) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                active ? 'text-[#0F294A] font-bold' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] truncate max-w-[64px]">{item.short}</span>
            </button>
          );
        })}
      </nav>

      {/* Interactive Android Smartphone Simulator Modal */}
      {androidSimOpen && (
        <AndroidSimulator
          db={db}
          periodKey={periodKey}
          userRole={userRole}
          onSaveEvaluation={handleSaveEvaluation}
          onClose={() => setAndroidSimOpen(false)}
        />
      )}
    </div>
  );
}
