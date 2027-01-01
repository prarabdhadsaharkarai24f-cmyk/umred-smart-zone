const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const path = require('path');
const os = require('os');

try { require('dotenv').config(); } catch (e) { /* optional */ }

const { initDb, getDb, q, run, lastId, persist, schedulePersist, audit, DB_PATH } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'umred-super-secret-change-in-prod';
const PROJECT_ROOT = path.join(__dirname, '..');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const MAX_BODY = '1mb';

// ---------- App ----------
const app = express();
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors({ origin: '*', methods: ['GET','POST','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: MAX_BODY }));
app.use(express.urlencoded({ extended: true, limit: MAX_BODY }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(PROJECT_ROOT));

// Ensure uploads dir exists
try { fs.mkdirSync(UPLOADS_DIR, { recursive: true }); } catch (e) {}

const fs = require('fs');

// ---------- Multer (strict photo upload filter) ----------
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '');
    cb(null, `${Date.now()}-${safe}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype) || ALLOWED_IMAGE_EXTS.has(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
    }
  },
});

// ---------- asyncHandler ----------
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// ---------- Auth middleware ----------
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'missing or malformed token' });
  }
  try {
    req.user = jwt.verify(parts[1], JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'invalid or expired token' });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden: role not authorized' });
    next();
  };
}

// ---------- Validation helpers ----------
const SECTORS = ['Nagpur Road / Bypass', 'Balaji Town', 'Giradkar Layout', 'Bus Stand Junction', 'All Sectors'];
const TICKET_STATUSES = ['Submitted', 'In Progress', 'Resolved', 'Closed'];
const TICKET_PRIORITIES = ['Low', 'Normal', 'High', 'Critical'];
const TICKET_CATEGORIES = ['Streetlight', 'Drainage', 'Garbage', 'Water Supply', 'Road Patch'];
const NOTICE_PRIORITIES = ['Low', 'Normal', 'Urgent'];

function isStr(v, min = 1, max = 5000) {
  return typeof v === 'string' && v.trim().length >= min && v.length <= max;
}
function sanitizeStr(v, max = 5000) {
  if (v === null || v === undefined) return v;
  if (typeof v !== 'string') return null;
  return v.slice(0, max);
}
function validateTicketCreate(body) {
  if (!isStr(body.category, 1, 60) || !TICKET_CATEGORIES.includes(body.category)) return { error: 'category must be one of: ' + TICKET_CATEGORIES.join(', ') };
  if (!isStr(body.sector, 1, 120) || !SECTORS.includes(body.sector)) return { error: 'sector must be one of: ' + SECTORS.join(', ') };
  if (!isStr(body.description, 1, 5000)) return { error: 'description required (1-5000 chars)' };
  if (!isStr(body.reporter_name, 1, 120)) return { error: 'reporter_name required (1-120 chars)' };
  if (body.priority !== undefined && !TICKET_PRIORITIES.includes(body.priority)) return { error: 'priority must be: ' + TICKET_PRIORITIES.join(', ') };
  return null;
}
function validateTicketPatch(body) {
  if (body.status !== undefined && !TICKET_STATUSES.includes(body.status)) return { error: 'status must be one of: ' + TICKET_STATUSES.join(', ') };
  if (body.priority !== undefined && !TICKET_PRIORITIES.includes(body.priority)) return { error: 'priority must be: ' + TICKET_PRIORITIES.join(', ') };
  if (body.assigned_to !== undefined && body.assigned_to !== null && !isStr(body.assigned_to, 0, 120)) return { error: 'assigned_to invalid' };
  if (body.field_notes !== undefined && body.field_notes !== null && !isStr(body.field_notes, 0, 5000)) return { error: 'field_notes must be a string' };
  return null;
}
function validateNoticeCreate(body) {
  if (!isStr(body.title, 1, 300)) return { error: 'title required (1-300 chars)' };
  if (body.body !== undefined && body.body !== null && !isStr(body.body, 0, 5000)) return { error: 'body invalid' };
  if (body.priority !== undefined && !NOTICE_PRIORITIES.includes(body.priority)) return { error: 'priority must be one of: ' + NOTICE_PRIORITIES.join(', ') };
  if (body.sector !== undefined && body.sector !== null && !isStr(body.sector, 0, 120)) return { error: 'sector invalid' };
  return null;
}
function validateAssetPatch(body) {
  if (body.status !== undefined && !isStr(body.status, 1, 60)) return { error: 'status invalid' };
  if (body.health_pct !== undefined && (typeof body.health_pct !== 'number' || body.health_pct < 0 || body.health_pct > 100)) return { error: 'health_pct must be 0-100' };
  if (body.power_kw !== undefined && (typeof body.power_kw !== 'number' || body.power_kw < 0 || body.power_kw > 100000)) return { error: 'power_kw invalid' };
  return null;
}

// ---------- Rate limits ----------
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too many login attempts, try again in 15 minutes' },
});
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too many requests, try again shortly' },
});
app.use('/api/auth/login', loginLimiter);
app.use('/api', globalLimiter);

// ---------- Health ----------
function activeStreamCount() { return clients.size; }
app.get('/api/health', asyncHandler((req, res) => {
  try {
    const users = q('SELECT COUNT(*) AS c FROM users')[0].c;
    const tickets = q('SELECT COUNT(*) AS c FROM tickets')[0].c;
    res.json({
      ok: true,
      db: 'connected',
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round((process.memoryUsage().rss / 1024 / 1024) * 10) / 10,
      activeStreams: activeStreamCount(),
      ticketCount: tickets,
      userCount: users,
      version: '2.0.0',
      zone: 'Umred Model Smart Zone (~1 km²)',
    });
  } catch (e) {
    res.status(500).json({ ok: false, db: 'error', error: e.message });
  }
}));

// ---------- Auth ----------
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password || !isStr(username, 1, 120) || !isStr(password, 1, 128)) {
    return res.status(400).json({ error: 'username and password required' });
  }
  const lower = String(username).toLowerCase().trim();
  if (lower === 'citizen') {
    const token = jwt.sign({ role: 'citizen', username: 'citizen', name: 'Citizen' }, JWT_SECRET, { expiresIn: '30d' });
    return res.json({ token, role: 'citizen', username: 'citizen', name: 'Citizen' });
  }
  const users = q('SELECT * FROM users WHERE username = ?', [lower]);
  const u = users.length ? users[0] : null;
  if (!u) return res.status(401).json({ error: 'invalid credentials' });
  const ok = require('bcryptjs').compareSync(password, u.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid credentials' });
  audit({ role: u.role, username: u.username }, 'login', 'user', u.id, { success: true });
  const token = jwt.sign({ role: u.role, username: u.username, name: u.full_name || u.username, id: u.id }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, role: u.role, username: u.username, name: u.full_name || u.username, id: u.id });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ role: req.user.role, username: req.user.username, name: req.user.name, id: req.user.id });
});

// ---------- Tickets ----------
const TICKET_FIELDS = ['ticket_code', 'category', 'sector', 'description', 'photo_url', 'status', 'priority', 'reporter_name', 'assigned_to', 'field_notes', 'timeline_json', 'created_at', 'updated_at'];

function ticketRowsToApi(rows) {
  return rows.map(t => ({
    id: t.id,
    ticketCode: t.ticket_code,
    category: t.category,
    sector: t.sector,
    description: t.description,
    photoUrl: t.photo_url,
    status: t.status,
    priority: t.priority,
    reporterName: t.reporter_name,
    assignedTo: t.assigned_to,
    fieldNotes: t.field_notes ? JSON.parse(t.field_notes || '[]') : [],
    timeline: t.timeline_json ? JSON.parse(t.timeline_json || '[]') : [],
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }));
}

app.get('/api/tickets', (req, res) => {
  let sql = 'SELECT * FROM tickets';
  const params = [];
  const where = [];
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status).slice(0, 60)); }
  if (req.query.sector) { where.push('sector = ?'); params.push(String(req.query.sector).slice(0, 120)); }
  if (req.query.search) {
    const like = `%${String(req.query.search).slice(0, 200)}%`;
    where.push('(ticket_code LIKE ? OR description LIKE ? OR reporter_name LIKE ? OR sector LIKE ?)');
    params.push(like, like, like, like);
  }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY created_at DESC';
  try { res.json(ticketRowsToApi(q(sql, params))); } catch (e) { res.status(500).json({ error: 'query failed' }); }
});

app.get('/api/tickets/:code', (req, res) => {
  const rows = q('SELECT * FROM tickets WHERE ticket_code = ? OR id = ?', [String(req.params.code).slice(0, 120), Number(req.params.code) || 0]);
  if (!rows.length) return res.status(404).json({ error: 'ticket not found' });
  res.json(ticketRowsToApi(rows)[0]);
});

function nextTicketCode() {
  const rows = q("SELECT ticket_code FROM tickets WHERE ticket_code LIKE 'UMR-2026-%' ORDER BY ticket_code DESC LIMIT 1");
  let next = 1;
  if (rows.length) {
    const m = /UMR-2026-(\d+)/.exec(rows[0].ticket_code);
    if (m) next = parseInt(m[1], 10) + 1;
  }
  return `UMR-2026-${String(next).padStart(4, '0')}`;
}

app.post('/api/tickets', upload.single('photo'), (req, res) => {
  const body = req.body || {};
  const err = validateTicketCreate(body);
  if (err) return res.status(400).json({ error: err.error });
  const code = nextTicketCode();
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
  try {
    run(`INSERT INTO tickets (ticket_code, category, sector, description, photo_url, status, priority, reporter_name, timeline_json)
         VALUES (?,?,?,?,?,'Submitted',?,?,?)`,
      [code, sanitizeStr(body.category), sanitizeStr(body.sector), sanitizeStr(body.description), photoUrl,
        sanitizeStr(body.priority || 'Normal', 30), sanitizeStr(body.reporter_name, 120), '[]']);
    const id = lastId();
    const newTicket = ticketRowsToApi(q('SELECT * FROM tickets WHERE id = ?', [id]))[0];
    audit(req.user || { role: 'citizen', username: body.reporter_name }, 'ticket_create', 'ticket', id, { ticketCode: code });
    broadcast({ type: 'ticket_created', payload: newTicket });
    persist();
    res.status(201).json(newTicket);
  } catch (e) { res.status(500).json({ error: 'ticket creation failed' }); }
});

app.patch('/api/tickets/:id', authenticate, requireRoles('field', 'higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid ticket id' });
  const body = req.body || {};
  const err = validateTicketPatch(body);
  if (err) return res.status(400).json({ error: err.error });
  const existing = q('SELECT * FROM tickets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'ticket not found' });
  const t = existing[0];
  const updates = [];
  const params = [];
  try {
    if (body.status !== undefined) { updates.push('status = ?'); params.push(body.status); }
    if (body.priority !== undefined) { updates.push('priority = ?'); params.push(body.priority); }
    if (body.assigned_to !== undefined) { updates.push('assigned_to = ?'); params.push(body.assigned_to); }
    if (body.field_notes !== undefined) {
      const notes = t.field_notes ? JSON.parse(t.field_notes || '[]') : [];
      notes.push({ note: sanitizeStr(body.field_notes, 5000), at: new Date().toISOString(), by: req.user.username });
      updates.push('field_notes = ?'); params.push(JSON.stringify(notes));
      const timeline = t.timeline_json ? JSON.parse(t.timeline_json || '[]') : [];
      timeline.push({ action: `Status: ${body.status || t.status}`, at: new Date().toISOString(), by: req.user.username });
      updates.push('timeline_json = ?'); params.push(JSON.stringify(timeline));
    }
    if (!updates.length) return res.status(400).json({ error: 'no valid fields to update' });
    updates.push('updated_at = datetime("now")');
    params.push(id);
    run(`UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`, params);
    const updated = ticketRowsToApi(q('SELECT * FROM tickets WHERE id = ?', [id]))[0];
    audit(req.user, 'ticket_update', 'ticket', id, { status: body.status || t.status });
    broadcast({ type: 'ticket_updated', payload: updated });
    persist();
    res.json(updated);
  } catch (e) { res.status(500).json({ error: 'ticket update failed' }); }
});

app.delete('/api/tickets/:id', authenticate, requireRoles('developer', 'higher'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid ticket id' });
  const existing = q('SELECT * FROM tickets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'ticket not found' });
  run('DELETE FROM tickets WHERE id = ?', [id]);
  audit(req.user, 'ticket_delete', 'ticket', id, { code: existing[0].ticket_code });
  broadcast({ type: 'ticket_deleted', payload: { id } });
  persist();
  res.json({ status: 'deleted' });
});

// ---------- Notices ----------
app.get('/api/notices', (req, res) => {
  try {
    const rows = q('SELECT * FROM notices ORDER BY created_at DESC');
    res.json(rows.map(n => ({ id: n.id, title: n.title, body: n.body, priority: n.priority, sector: n.sector, createdBy: n.created_by, createdAt: n.created_at })));
  } catch (e) { res.status(500).json({ error: 'query failed' }); }
});

app.post('/api/notices', authenticate, requireRoles('higher', 'developer'), (req, res) => {
  const body = req.body || {};
  const err = validateNoticeCreate(body);
  if (err) return res.status(400).json({ error: err.error });
  try {
    run('INSERT INTO notices (title, body, priority, sector, created_by) VALUES (?,?,?,?,?)',
      [sanitizeStr(body.title, 300), sanitizeStr(body.body || ''), sanitizeStr(body.priority || 'Normal', 30), sanitizeStr(body.sector || null, 120), req.user.username]);
    const rows = q('SELECT * FROM notices ORDER BY created_at DESC LIMIT 1');
    const notice = { id: rows[0].id, title: rows[0].title, body: rows[0].body, priority: rows[0].priority, sector: rows[0].sector, createdBy: rows[0].created_by, createdAt: rows[0].created_at };
    audit(req.user, 'notice_publish', 'notice', notice.id, { title: notice.title });
    broadcast({ type: 'notice_created', payload: notice });
    persist();
    res.status(201).json(notice);
  } catch (e) { res.status(500).json({ error: 'notice creation failed' }); }
});

app.delete('/api/notices/:id', authenticate, requireRoles('higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid notice id' });
  const rows = q('SELECT * FROM notices WHERE id = ?', [id]);
  if (!rows.length) return res.status(404).json({ error: 'notice not found' });
  run('DELETE FROM notices WHERE id = ?', [id]);
  audit(req.user, 'notice_delete', 'notice', id, {});
  broadcast({ type: 'notice_deleted', payload: { id } });
  persist();
  res.json({ status: 'deleted' });
});

// ---------- Assets ----------
app.get('/api/assets', (req, res) => {
  try {
    const rows = q('SELECT * FROM assets ORDER BY code');
    res.json(rows.map(a => ({ id: a.id, code: a.code, name: a.name, type: a.type, sector: a.sector, status: a.status, healthPct: a.health_pct, powerKw: a.power_kw, latX: a.lat_x, latY: a.lat_y, updatedAt: a.updated_at })));
  } catch (e) { res.status(500).json({ error: 'query failed' }); }
});

app.patch('/api/assets/:id', authenticate, requireRoles('field', 'higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid asset id' });
  const body = req.body || {};
  const err = validateAssetPatch(body);
  if (err) return res.status(400).json({ error: err.error });
  const existing = q('SELECT * FROM assets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'asset not found' });
  const updates = [], params = [];
  try {
    if (body.status !== undefined) { updates.push('status = ?'); params.push(body.status); }
    if (body.health_pct !== undefined) { updates.push('health_pct = ?'); params.push(body.health_pct); }
    if (body.power_kw !== undefined) { updates.push('power_kw = ?'); params.push(body.power_kw); }
    if (!updates.length) return res.status(400).json({ error: 'no valid fields to update' });
    updates.push('updated_at = datetime("now")');
    params.push(id);
    run(`UPDATE assets SET ${updates.join(', ')} WHERE id = ?`, params);
    const updated = q('SELECT * FROM assets WHERE id = ?', [id])[0];
    audit(req.user, 'asset_toggle', 'asset', id, { status: body.status });
    broadcast({ type: 'asset_updated', payload: { id: updated.id, code: updated.code, status: updated.status, healthPct: updated.health_pct } });
    persist();
    res.json({ id: updated.id, code: updated.code, name: updated.name, type: updated.type, sector: updated.sector, status: updated.status, healthPct: updated.health_pct, powerKw: updated.power_kw, updatedAt: updated.updated_at });
  } catch (e) { res.status(500).json({ error: 'asset update failed' }); }
});

// ---------- Vans ----------
function gentleUpdateVans() {
  try {
    const rows = q('SELECT * FROM vans');
    rows.forEach(v => {
      const eta = Math.max(1, Math.min(45, (v.eta_mins || 8) + Math.floor(Math.random() * 3) - 1));
      const progress = Math.min(100, (v.progress_pct || 0) + Math.random() * 5);
      run('UPDATE vans SET eta_mins = ?, progress_pct = ?, updated_at = datetime("now") WHERE id = ?', [eta, progress, v.id]);
    });
    schedulePersist();
  } catch (e) {}
}
setInterval(gentleUpdateVans, 20000);

app.get('/api/vans', (req, res) => {
  try {
    const rows = q('SELECT * FROM vans ORDER BY vehicle_no');
    res.json(rows.map(v => ({ id: v.id, vehicleNo: v.vehicle_no, routeName: v.route_name, currentSector: v.current_sector, nextSector: v.next_sector, etaMins: v.eta_mins, progressPct: v.progress_pct, status: v.status, updatedAt: v.updated_at })));
  } catch (e) { res.status(500).json({ error: 'query failed' }); }
});

// ---------- AQI ----------
function gentleUpdateAqi() {
  try {
    const rows = q('SELECT * FROM aqi_readings');
    rows.forEach(a => {
      const aqi = Math.max(40, Math.min(220, (a.aqi || 142) + Math.floor(Math.random() * 5) - 2));
      run('UPDATE aqi_readings SET aqi = ?, updated_at = datetime("now") WHERE id = ?', [aqi, a.id]);
    });
    schedulePersist();
  } catch (e) {}
}
setInterval(gentleUpdateAqi, 30000);

app.get('/api/aqi', (req, res) => {
  try {
    const rows = q('SELECT * FROM aqi_readings ORDER BY id DESC');
    res.json(rows.map(a => ({ id: a.id, sector: a.sector, aqi: a.aqi, pm25: a.pm25, pm10: a.pm10, humidity: a.humidity, advisory: a.advisory, updatedAt: a.updated_at })));
  } catch (e) { res.status(500).json({ error: 'query failed' }); }
});

// ---------- Analytics ----------
app.get('/api/analytics/summary', (req, res) => {
  try {
    const tickets = q('SELECT * FROM tickets');
    const notices = q('SELECT * FROM notices');
    const assets = q('SELECT * FROM assets');

    const activeTickets = tickets.filter(t => t.status !== 'Resolved').length;
    const resolved = tickets.filter(t => t.status === 'Resolved');
    let avgResolutionHours = 0;
    if (resolved.length) {
      const sum = resolved.reduce((acc, t) => {
        const created = new Date(t.created_at).getTime();
        const updated = new Date(t.updated_at).getTime();
        return acc + (updated - created) / (1000 * 60 * 60);
      }, 0);
      avgResolutionHours = Math.round((sum / resolved.length) * 10) / 10;
    }
    const zoneHealth = tickets.length ? Math.round((resolved.length / tickets.length) * 100) : 100;
    const energySavedKwh = assets.reduce((acc, a) => acc + (a.power_kw || 0) * 4, 0);

    const wardRankings = {};
    tickets.forEach(t => {
      const s = t.sector || 'Unknown';
      if (!wardRankings[s]) wardRankings[s] = { total: 0, resolved: 0 };
      wardRankings[s].total++;
      if (t.status === 'Resolved') wardRankings[s].resolved++;
    });
    const wardList = Object.entries(wardRankings).map(([name, v]) => ({ name, total: v.total, resolved: v.resolved, pct: v.total ? Math.round((v.resolved / v.total) * 100) : 100 }));

    const categoryBreakdown = {};
    tickets.forEach(t => { categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + 1; });

    const dailyTrends = {};
    tickets.forEach(t => { const d = (t.created_at || '').slice(0, 10); dailyTrends[d] = (dailyTrends[d] || 0) + 1; });
    const trends = Object.entries(dailyTrends).sort().slice(-14).map(([d, c]) => ({ date: d, count: c }));

    res.json({ zoneHealth, activeTickets, resolvedCount: resolved.length, avgResolutionHours, energySavedKwh: Math.round(energySavedKwh * 10) / 10, wardRankings: wardList, categoryBreakdown, dailyTrends: trends, noticesCount: notices.length, assetsCount: assets.length });
  } catch (e) { res.status(500).json({ error: 'analytics failed' }); }
});

// ---------- Audit Logs ----------
app.get('/api/audit-logs', authenticate, requireRoles('higher', 'developer'), (req, res) => {
  try {
    const rows = q('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 500');
    res.json(rows.map(a => ({ id: a.id, actorRole: a.actor_role, actorName: a.actor_name, action: a.action, entityType: a.entity_type, entityId: a.entity_id, details: a.details, createdAt: a.created_at })));
  } catch (e) { res.status(500).json({ error: 'audit query failed' }); }
});

// ---------- SSE ----------
const clients = new Set();
function broadcast(event) {
  const data = JSON.stringify(event);
  clients.forEach(c => { try { c.write(`data: ${data}\n\n`); } catch (e) { clients.delete(c); } });
}
app.get('/api/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');
  // Heartbeat every 25s so proxies/Render never drop the stream
  const heartbeat = setInterval(() => {
    try { res.write(': ping\n\n'); } catch (e) { clearInterval(heartbeat); clients.delete(res); }
  }, 25000);
  clients.add(res);
  const cleanup = () => {
    clearInterval(heartbeat);
    clients.delete(res);
    try { res.end(); } catch (e) {}
  };
  req.on('close', cleanup);
  req.on('error', cleanup);
  res.on('error', cleanup);
});

// ---------- Error handling ----------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: 'upload error: ' + err.message });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'payload too large (max 1mb)' });
  }
  if (err && (err.status === 400 || err.statusCode === 400 || err.type === 'entity.parse.failed')) {
    return res.status(400).json({ error: 'malformed JSON body' });
  }
  console.error('[server] error:', err);
  res.status(500).json({ error: 'internal server error' });
});

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).json({ error: 'not found' });
});

// ---------- LAN IP helper ----------
function lanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of (nets[name] || [])) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return 'localhost';
}

// ---------- Graceful shutdown ----------
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received — flushing database and closing...`);
  server.close(() => {
    persist().then(() => {
      console.log('[server] database flushed — exiting');
      process.exit(0);
    }).catch(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('uncaughtException', (err) => {
  console.error('[server] UNCAUGHT EXCEPTION:', err);
  setTimeout(() => shutdown('uncaughtException'), 1000);
});
process.on('unhandledRejection', (err) => {
  console.error('[server] UNHANDLED REJECTION:', err);
});
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// ---------- Startup ----------
initDb().then(() => {
  const port = process.env.PORT || 3000;
  const ip = lanIp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log('Umred Smart Zone backend running (v2.0.0 hardened)');
    console.log(`  Local:   http://localhost:${port}`);
    console.log(`  LAN:     http://${ip}:${port}  (iPhone / same Wi-Fi)`);
    console.log(`  Health:  http://localhost:${port}/api/health`);
    console.log(`  Audit:   GET /api/audit-logs (higher/developer only)`);
  });
  // Warm-up: flush DB shortly after start
  setTimeout(() => persist(), 1500);
}).catch(e => {
  console.error('Failed to init DB:', e);
  process.exit(1);
});