import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import dotenv from 'dotenv';
import { createInitialDatabase, DEFAULT_KOP_URL, DEFAULT_LOGO_URL } from './src/data/defaultAsn.ts';
import type {
  AsnEmployee,
  BerakhlakScores,
  EvaluationRecord,
  InstansiSettings,
  SipenaDatabase,
  UserRole,
} from './src/types/sipena.ts';
import {
  calculateEvaluationMetrics,
  extractDriveFileId,
  getQuotaStats,
} from './src/utils/scoring.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function resolveWritableDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data'),
    path.join(os.tmpdir(), 'sipena-data'),
  ];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const probe = path.join(dir, '.write_test');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return path.join(os.tmpdir(), 'sipena-data');
}

const DATA_DIR = resolveWritableDataDir();
const PHOTOS_DIR = path.join(DATA_DIR, 'photos');
const DB_FILE = path.join(DATA_DIR, 'sipena_db.json');

if (!fs.existsSync(PHOTOS_DIR)) {
  fs.mkdirSync(PHOTOS_DIR, { recursive: true });
}

function loadDatabase(): SipenaDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as SipenaDatabase;
      if (parsed && Array.isArray(parsed.employees) && parsed.settings) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read sipena_db.json, initializing fresh DB:', err);
  }
  const initial = createInitialDatabase();
  saveDatabaseSync(initial);
  return initial;
}

function saveDatabaseSync(db: SipenaDatabase) {
  db.updatedAt = new Date().toISOString();
  db.version = (db.version || 0) + 1;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: SipenaDatabase = loadDatabase();

// SSE clients for real-time Admin <-> Penilai sync across browsers/devices
const sseClients = new Set<Response>();

function broadcastStateUpdate(reason: string) {
  const payload = JSON.stringify({
    type: 'state-updated',
    reason,
    version: db.version,
    updatedAt: db.updatedAt,
  });
  for (const client of sseClients) {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function saveBase64ImageToDisk(base64Data: string, prefix: string): string {
  const match = base64Data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  let ext = 'jpg';
  let rawBase64 = base64Data;
  if (match) {
    const mime = match[1].toLowerCase();
    rawBase64 = match[2];
    if (mime.includes('png')) ext = 'png';
    else if (mime.includes('webp')) ext = 'webp';
  }
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safePrefix}_${Date.now()}.${ext}`;
  const filePath = path.join(PHOTOS_DIR, filename);
  fs.writeFileSync(filePath, Buffer.from(rawBase64, 'base64'));
  return `/api/photos/${filename}`;
}

async function fetchImageFromDrive(fileId: string, bearerToken?: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  const candidates: Array<{ url: string; headers?: Record<string, string> }> = [];
  if (bearerToken) {
    candidates.push({
      url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      headers: { Authorization: bearerToken.startsWith('Bearer ') ? bearerToken : `Bearer ${bearerToken}` },
    });
  }
  candidates.push(
    { url: `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w800` },
    { url: `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w800` },
    { url: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}` }
  );

  for (const candidate of candidates) {
    try {
      const resp = await fetch(candidate.url, {
        headers: {
          ...(candidate.headers || {}),
          'User-Agent': 'Mozilla/5.0 (compatible; SIPENA-Banyuwangi/1.0)',
        },
        redirect: 'follow',
      });
      if (!resp.ok) continue;
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.toLowerCase().startsWith('image/')) continue;
      const arrayBuf = await resp.arrayBuffer();
      if (arrayBuf.byteLength < 100) continue;
      return { buffer: Buffer.from(arrayBuf), contentType };
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Serve stored photos & custom assets reliably
  app.use('/api/photos', express.static(PHOTOS_DIR, { maxAge: '7d' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version: db.version, updatedAt: db.updatedAt });
  });

  // SSE stream for real-time multi-user & admin sync
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'connected', version: db.version, updatedAt: db.updatedAt })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Get full centralized state
  app.get('/api/state', (_req, res) => {
    res.json(db);
  });

  // Save/update single evaluation (allowed for all penilai roles, enforces 80% Sangat Baik rule)
  app.post('/api/evaluations', (req: Request, res: Response) => {
    try {
      const { periodKey, asnId, scores, catatan, evaluatorRole, evaluatorName } = req.body as {
        periodKey: string;
        asnId: string;
        scores: BerakhlakScores;
        catatan?: string;
        evaluatorRole: UserRole;
        evaluatorName: string;
      };

      if (!periodKey || !asnId || !scores) {
        res.status(400).json({ error: 'Data penilaian tidak lengkap.' });
        return;
      }

      const employee = db.employees.find((e) => e.id === asnId);
      if (!employee) {
        res.status(404).json({ error: 'Data ASN tidak ditemukan.' });
        return;
      }

      const keys: Array<keyof BerakhlakScores> = [
        'berorientasiPelayanan',
        'akuntabel',
        'kompeten',
        'harmonis',
        'loyal',
        'adaptif',
        'kolaboratif',
      ];
      for (const k of keys) {
        const val = Number(scores[k]);
        if (!Number.isInteger(val) || val < 1 || val > 5) {
          res.status(400).json({ error: `Skor aspek ${k} harus antara 1 sampai 5.` });
          return;
        }
      }

      const metrics = calculateEvaluationMetrics(scores);
      const quota = getQuotaStats(db.employees, db.evaluations, periodKey, asnId);

      // Server-side 80% Sangat Baik quota guard
      if (metrics.predikat === 'Sangat Baik' && quota.isQuotaFullForTarget) {
        res.status(400).json({
          error: `Kuota predikat Sangat Baik (maks. 80% = ${quota.maxSangatBaik} dari ${quota.totalActive} ASN) untuk periode ini sudah terpenuhi. Silakan sesuaikan nilai maksimal menjadi Baik (skor <= 29).`,
        });
        return;
      }

      const id = `${periodKey}__${asnId}`;
      const record: EvaluationRecord = {
        id,
        periodKey,
        asnId,
        scores,
        totalScore: metrics.totalScore,
        nilai100: metrics.nilai100,
        predikat: metrics.predikat,
        catatan: catatan || '',
        evaluatorRole: evaluatorRole || 'ADMIN_KASUBBAG',
        evaluatorName: evaluatorName || db.settings.pejabatPenilai.nama,
        updatedAt: new Date().toISOString(),
      };

      db.evaluations[id] = record;
      saveDatabaseSync(db);
      broadcastStateUpdate('evaluation-saved');
      res.json({ record, state: db });
    } catch (err) {
      console.error('Error saving evaluation:', err);
      res.status(500).json({ error: 'Gagal menyimpan penilaian.' });
    }
  });

  // Reset single employee evaluation in period (Admin only)
  app.delete('/api/evaluations/:periodKey/:asnId', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.query.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mereset data penilaian.' });
      return;
    }
    const { periodKey, asnId } = req.params;
    const key = `${periodKey}__${asnId}`;
    if (db.evaluations[key]) {
      delete db.evaluations[key];
      saveDatabaseSync(db);
      broadcastStateUpdate('evaluation-reset-single');
    }
    res.json({ state: db });
  });

  // Reset ALL evaluations for a period (Admin only)
  app.delete('/api/evaluations/:periodKey', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.query.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mereset seluruh penilaian.' });
      return;
    }
    const { periodKey } = req.params;
    for (const key of Object.keys(db.evaluations)) {
      if (key.startsWith(`${periodKey}__`)) {
        delete db.evaluations[key];
      }
    }
    saveDatabaseSync(db);
    broadcastStateUpdate('evaluation-reset-all');
    res.json({ state: db });
  });

  // Add new replacement ASN employee (Admin only)
  app.post('/api/employees', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat menambah pegawai ASN.' });
      return;
    }
    const body = req.body as Partial<AsnEmployee>;
    if (!body.nama || !body.nip) {
      res.status(400).json({ error: 'Nama dan NIP wajib diisi.' });
      return;
    }

    const maxNo = db.employees.reduce((max, e) => Math.max(max, e.no), 0);
    const id = `asn-${Date.now()}`;
    const driveId = extractDriveFileId(body.photoDriveUrl || body.driveFileId);
    let photoUrl = body.photoUrl || '';
    if (photoUrl.startsWith('data:image/')) {
      photoUrl = saveBase64ImageToDisk(photoUrl, id);
    }

    const newEmp: AsnEmployee = {
      id,
      no: maxNo + 1,
      nama: body.nama.trim(),
      nip: body.nip.trim(),
      golRuang: (body.golRuang || '-').trim(),
      status: body.status === 'PPPK' ? 'PPPK' : 'PNS',
      kategoriJabatan: (body.kategoriJabatan || 'Jabatan Pelaksana').trim(),
      formasiJabatan: (body.formasiJabatan || 'Pengadministrasi Perkantoran').trim(),
      skpd: (body.skpd || 'CABANG DINAS PENDIDIKAN WILAYAH KAB. BANYUWANGI').trim(),
      isRetired: false,
      photoUrl: photoUrl || undefined,
      driveFileId: driveId || undefined,
      photoDriveUrl: body.photoDriveUrl || (driveId ? `https://drive.google.com/file/d/${driveId}/view` : undefined),
      updatedAt: new Date().toISOString(),
    };

    db.employees.push(newEmp);
    saveDatabaseSync(db);
    broadcastStateUpdate('employee-added');
    res.json({ employee: newEmp, state: db });
  });

  // Update ASN employee (Admin only)
  app.put('/api/employees/:id', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mengubah data ASN.' });
      return;
    }
    const { id } = req.params;
    const idx = db.employees.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'ASN tidak ditemukan.' });
      return;
    }

    const updates = req.body as Partial<AsnEmployee>;
    const existing = db.employees[idx];
    const driveId = updates.photoDriveUrl !== undefined
      ? extractDriveFileId(updates.photoDriveUrl)
      : updates.driveFileId !== undefined
        ? extractDriveFileId(updates.driveFileId)
        : existing.driveFileId;

    db.employees[idx] = {
      ...existing,
      ...updates,
      id: existing.id,
      driveFileId: driveId || undefined,
      photoDriveUrl: updates.photoDriveUrl !== undefined
        ? (updates.photoDriveUrl.trim() || undefined)
        : existing.photoDriveUrl,
      updatedAt: new Date().toISOString(),
    };

    saveDatabaseSync(db);
    broadcastStateUpdate('employee-updated');
    res.json({ employee: db.employees[idx], state: db });
  });

  // Delete ASN employee (Admin only)
  app.delete('/api/employees/:id', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.query.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat menghapus pegawai ASN.' });
      return;
    }
    const { id } = req.params;
    db.employees = db.employees.filter((e) => e.id !== id);
    // Re-number sequentially
    db.employees.forEach((e, i) => {
      e.no = i + 1;
    });
    for (const key of Object.keys(db.evaluations)) {
      if (key.endsWith(`__${id}`)) {
        delete db.evaluations[key];
      }
    }
    saveDatabaseSync(db);
    broadcastStateUpdate('employee-deleted');
    res.json({ state: db });
  });

  // Upload or attach photo 4x6 for an ASN (Admin only)
  app.post('/api/employees/:id/photo', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mengubah foto permanen ASN.' });
      return;
    }
    const { id } = req.params;
    const { base64Image, driveFileId, photoDriveUrl } = req.body as {
      base64Image?: string;
      driveFileId?: string;
      photoDriveUrl?: string;
    };

    const idx = db.employees.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'ASN tidak ditemukan.' });
      return;
    }

    let photoUrl = db.employees[idx].photoUrl;
    if (base64Image && base64Image.startsWith('data:image/')) {
      photoUrl = saveBase64ImageToDisk(base64Image, id);
    }

    const extractedId = extractDriveFileId(photoDriveUrl || driveFileId);
    db.employees[idx] = {
      ...db.employees[idx],
      photoUrl,
      driveFileId: extractedId || db.employees[idx].driveFileId,
      photoDriveUrl: photoDriveUrl || (extractedId ? `https://drive.google.com/file/d/${extractedId}/view` : db.employees[idx].photoDriveUrl),
      updatedAt: new Date().toISOString(),
    };

    saveDatabaseSync(db);
    broadcastStateUpdate('employee-photo-updated');
    res.json({ employee: db.employees[idx], state: db });
  });

  // Reliable proxy & local cache for Google Drive photo links
  app.get('/api/drive-photo/:fileId', async (req: Request, res: Response) => {
    const fileId = extractDriveFileId(req.params.fileId);
    if (!fileId) {
      res.status(400).send('Invalid Drive file ID');
      return;
    }

    // Check if already cached locally on disk
    const cachedFiles = fs.readdirSync(PHOTOS_DIR).filter((f) => f.startsWith(`drive_${fileId}_`));
    if (cachedFiles.length > 0) {
      res.sendFile(path.join(PHOTOS_DIR, cachedFiles[0]));
      return;
    }

    const bearer = req.headers.authorization || (typeof req.query.token === 'string' ? req.query.token : undefined);
    const result = await fetchImageFromDrive(fileId, bearer);
    if (!result) {
      res.status(404).send('Foto Google Drive tidak dapat diakses. Pastikan izin folder/file atau sambungkan akun Google Drive.');
      return;
    }

    let ext = 'jpg';
    if (result.contentType.includes('png')) ext = 'png';
    else if (result.contentType.includes('webp')) ext = 'webp';

    const cachedName = `drive_${fileId}_${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(PHOTOS_DIR, cachedName), result.buffer);
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(result.buffer);
  });

  // Fallback endpoint to scrape public Google Drive folder file IDs & names when not signed in via OAuth
  app.get('/api/drive/public-folder-list/:folderId', async (req: Request, res: Response) => {
    const folderId = req.params.folderId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!folderId) {
      res.status(400).json({ error: 'ID folder tidak valid' });
      return;
    }
    try {
      const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SIPENA-Banyuwangi/1.0)' },
      });
      if (!resp.ok) {
        res.status(resp.status).json({ error: 'Folder Drive memerlukan login Google atau akses publik.' });
        return;
      }
      const html = await resp.text();
      // Parse entries from embeddedfolderview HTML: id="entry-<FILE_ID>" ... <div class="flip-entry-title">NAME</div>
      const files: Array<{ id: string; name: string }> = [];
      const entryRegex = /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
      let match: RegExpExecArray | null;
      while ((match = entryRegex.exec(html)) !== null) {
        files.push({ id: match[1], name: match[2].trim() });
      }
      res.json({ files });
    } catch (err) {
      console.error('Public folder parse error:', err);
      res.status(500).json({ error: 'Gagal membaca daftar file publik Google Drive.' });
    }
  });

  // Sync a single Drive photo file into an ASN employee (downloads bytes via Drive API or public fallback and saves permanently)
  app.post('/api/drive/cache-employee-photo', async (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat menyinkronkan foto ke database permanen.' });
      return;
    }
    const { asnId, fileId, base64Image } = req.body as {
      asnId: string;
      fileId: string;
      base64Image?: string;
    };

    const idx = db.employees.findIndex((e) => e.id === asnId);
    if (idx === -1) {
      res.status(404).json({ error: 'ASN tidak ditemukan.' });
      return;
    }

    let photoUrl = db.employees[idx].photoUrl;
    if (base64Image && base64Image.startsWith('data:image/')) {
      photoUrl = saveBase64ImageToDisk(base64Image, asnId);
    } else if (fileId) {
      const bearer = req.headers.authorization;
      const downloaded = await fetchImageFromDrive(fileId, bearer);
      if (!downloaded) {
        res.status(422).json({ error: 'Gagal mengunduh file foto dari Google Drive.' });
        return;
      }
      const ext = downloaded.contentType.includes('png') ? 'png' : downloaded.contentType.includes('webp') ? 'webp' : 'jpg';
      const filename = `${asnId}_drive_${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(PHOTOS_DIR, filename), downloaded.buffer);
      photoUrl = `/api/photos/${filename}`;
    }

    db.employees[idx] = {
      ...db.employees[idx],
      photoUrl,
      driveFileId: fileId,
      photoDriveUrl: `https://drive.google.com/file/d/${fileId}/view`,
      updatedAt: new Date().toISOString(),
    };
    saveDatabaseSync(db);
    broadcastStateUpdate('employee-photo-synced');
    res.json({ employee: db.employees[idx], state: db });
  });

  // Update institution settings, pejabat penilai, KOP, or Logo (Admin only)
  app.put('/api/settings', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mengubah pengaturan instansi.' });
      return;
    }

    const updates = req.body as Partial<InstansiSettings> & {
      kopBase64?: string;
      logoBase64?: string;
      resetKop?: boolean;
      resetLogo?: boolean;
    };

    let kopUrl = updates.kopUrl ?? db.settings.kopUrl;
    let logoUrl = updates.logoUrl ?? db.settings.logoUrl;

    if (updates.resetKop) kopUrl = DEFAULT_KOP_URL;
    if (updates.resetLogo) logoUrl = DEFAULT_LOGO_URL;
    if (updates.kopBase64 && updates.kopBase64.startsWith('data:image/')) {
      kopUrl = saveBase64ImageToDisk(updates.kopBase64, 'kop_cabdin');
    }
    if (updates.logoBase64 && updates.logoBase64.startsWith('data:image/')) {
      logoUrl = saveBase64ImageToDisk(updates.logoBase64, 'logo_cabdin');
    }

    db.settings = {
      ...db.settings,
      ...(updates.namaPemprov !== undefined ? { namaPemprov: updates.namaPemprov } : {}),
      ...(updates.namaDinas !== undefined ? { namaDinas: updates.namaDinas } : {}),
      ...(updates.namaCabdin !== undefined ? { namaCabdin: updates.namaCabdin } : {}),
      ...(updates.alamat !== undefined ? { alamat: updates.alamat } : {}),
      ...(updates.telepon !== undefined ? { telepon: updates.telepon } : {}),
      ...(updates.drivePhotoFolderId !== undefined ? { drivePhotoFolderId: updates.drivePhotoFolderId } : {}),
      ...(updates.driveRecapFolderId !== undefined ? { driveRecapFolderId: updates.driveRecapFolderId } : {}),
      ...(updates.lastDriveSync !== undefined ? { lastDriveSync: updates.lastDriveSync } : {}),
      ...(updates.lastDriveBackupUrl !== undefined ? { lastDriveBackupUrl: updates.lastDriveBackupUrl } : {}),
      ...(updates.pejabatPenilai ? { pejabatPenilai: { ...db.settings.pejabatPenilai, ...updates.pejabatPenilai } } : {}),
      kopUrl,
      logoUrl,
    };

    saveDatabaseSync(db);
    broadcastStateUpdate('settings-updated');
    res.json({ settings: db.settings, state: db });
  });

  // Restore full database snapshot (e.g. from Google Drive backup) - Admin only
  app.post('/api/restore-snapshot', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat memulihkan database.' });
      return;
    }
    const snapshot = req.body.snapshot as SipenaDatabase;
    if (!snapshot || !Array.isArray(snapshot.employees) || !snapshot.settings) {
      res.status(400).json({ error: 'Format snapshot database tidak valid.' });
      return;
    }
    db = {
      ...snapshot,
      version: (db.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    saveDatabaseSync(db);
    broadcastStateUpdate('snapshot-restored');
    res.json({ state: db });
  });

  // Reset entire database to default 50 ASN (Admin only)
  app.post('/api/reset-default', (req: Request, res: Response) => {
    const role = (req.headers['x-sipena-role'] || req.body.role) as UserRole;
    if (role !== 'ADMIN_KASUBBAG') {
      res.status(403).json({ error: 'Hanya Admin (Kasubbag TU) yang dapat mereset ke 50 ASN default.' });
      return;
    }
    const { resetEvaluations } = req.body as { resetEvaluations?: boolean };
    const fresh = createInitialDatabase();
    if (!resetEvaluations) {
      // Keep evaluations if only resetting ASN list, or clear if requested
      fresh.evaluations = { ...db.evaluations };
    }
    db = {
      ...fresh,
      version: (db.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    saveDatabaseSync(db);
    broadcastStateUpdate('reset-default');
    res.json({ state: db });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIPENA Cabdin Banyuwangi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SIPENA server:', err);
  process.exit(1);
});
