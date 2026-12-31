const express = require('express');
const cors = require('cors');
try { require('dotenv').config(); } catch (e) { /* optional */ }
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const os = require('os');

const { initDb, getDb, q, run, lastId, persist, schedulePersist } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'umred-super-secret-change-in-prod';
const PROJECT_ROOT = path.join(__dirname, '..');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// ---------- App ----------
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(PROJECT_ROOT));
app.use('/uploads', express.static(UPLOADS_DIR));

// ---------- Multer (photo uploads) ----------
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '');
    cb(null, `${Date.now()}-${safe}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/') || file.mimetype.startsWith('application/pdf')),
});

// ---------- Auth middleware ----------
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'missing or malformed token' });
  }
  try {
    const decoded = jwt.verify(parts[1], JWT_SECRET);
    req.user = decoded;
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

// ---------- Health ----------
app.get('/api/health', (req, res) => {
  try {
    const users = q('SELECT COUNT(*) AS c FROM users')[0].c;
    const tickets = q('SELECT COUNT(*) AS c FROM tickets')[0].c;
    res.json({ status: 'ok', zone: 'Umred Model Smart Zone (~1 km²)', version: '1.0.0', uptime: process.uptime(), db: users ? 'connected' : 'empty', users, tickets });
  } catch (e) {
    res.status(500).json({ status: 'error', error: e.message });
  }
});

// ---------- Auth ----------
app.post('/api/auth/login', express.json(), (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });

  const lower = String(username).toLowerCase().trim();

  // Citizen: instant JWT, no password check
  if (lower === 'citizen') {
    const token = jwt.sign({ role: 'citizen', username: 'citizen', name: 'Citizen' }, JWT_SECRET, { expiresIn: '30d' });
    return res.json({ token, role: 'citizen', username: 'citizen', name: 'Citizen' });
  }

  const users = q('SELECT * FROM users WHERE username = ?', [lower]);
  const u = users.length ? users[0] : null;
  if (!u) return res.status(401).json({ error: 'invalid credentials' });

  const ok = require('bcryptjs').compareSync(password, u.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid credentials' });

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
  if (req.query.status) { where.push('status = ?'); params.push(req.query.status); }
  if (req.query.sector) { where.push('sector = ?'); params.push(req.query.sector); }
  if (req.query.search) {
    const like = `%${req.query.search}%`;
    where.push('(ticket_code LIKE ? OR description LIKE ? OR reporter_name LIKE ? OR sector LIKE ?)');
    params.push(like, like, like, like);
  }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY created_at DESC';
  res.json(ticketRowsToApi(q(sql, params)));
});

app.get('/api/tickets/:code', (req, res) => {
  const rows = q('SELECT * FROM tickets WHERE ticket_code = ? OR id = ?', [req.params.code, Number(req.params.code) || 0]);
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
  const { category, sector, description, reporter_name, priority } = req.body;
  if (!category || !sector || !description || !reporter_name) {
    return res.status(400).json({ error: 'category, sector, description and reporter_name are required' });
  }
  const code = nextTicketCode();
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
  run(`INSERT INTO tickets (ticket_code, category, sector, description, photo_url, status, priority, reporter_name, timeline_json)
       VALUES (?,?,?,?,?,'Submitted',?,?,?)`,
    [code, category, sector, description, photoUrl, priority || 'Normal', reporter_name, '[]']);
  const id = lastId();
  const newTicket = ticketRowsToApi(q('SELECT * FROM tickets WHERE id = ?', [id]))[0];
  broadcast({ type: 'ticket_created', payload: newTicket });
  persist();
  res.status(201).json(newTicket);
});

app.patch('/api/tickets/:id', authenticate, requireRoles('field', 'higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid ticket id' });
  const existing = q('SELECT * FROM tickets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'ticket not found' });
  const t = existing[0];

  const { status, priority, assigned_to, field_notes } = req.body;
  const updates = [];
  const params = [];
  if (status !== undefined) { updates.push('status = ?'); params.push(status); }
  if (priority !== undefined) { updates.push('priority = ?'); params.push(priority); }
  if (assigned_to !== undefined) { updates.push('assigned_to = ?'); params.push(assigned_to); }
  if (field_notes !== undefined) {
    const notes = t.field_notes ? JSON.parse(t.field_notes || '[]') : [];
    notes.push({ note: field_notes, at: new Date().toISOString(), by: req.user.username });
    updates.push('field_notes = ?'); params.push(JSON.stringify(notes));
    // timeline entry
    const timeline = t.timeline_json ? JSON.parse(t.timeline_json || '[]') : [];
    timeline.push({ action: `Status: ${status || t.status}`, at: new Date().toISOString(), by: req.user.username });
    updates.push('timeline_json = ?'); params.push(JSON.stringify(timeline));
  }
  updates.push('updated_at = datetime("now")');
  params.push(id);

  run(`UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`, params);
  const updated = ticketRowsToApi(q('SELECT * FROM tickets WHERE id = ?', [id]))[0];
  broadcast({ type: 'ticket_updated', payload: updated });
  persist();
  res.json(updated);
});

app.delete('/api/tickets/:id', authenticate, requireRoles('developer', 'higher'), (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid ticket id' });
  const existing = q('SELECT * FROM tickets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'ticket not found' });
  run('DELETE FROM tickets WHERE id = ?', [id]);
  broadcast({ type: 'ticket_deleted', payload: { id } });
  persist();
  res.json({ status: 'deleted' });
});

// ---------- Notices ----------
app.get('/api/notices', (req, res) => {
  const rows = q('SELECT * FROM notices ORDER BY created_at DESC');
  res.json(rows.map(n => ({
    id: n.id, title: n.title, body: n.body, priority: n.priority, sector: n.sector,
    createdBy: n.created_by, createdAt: n.created_at,
  })));
});

app.post('/api/notices', authenticate, requireRoles('higher', 'developer'), (req, res) => {
  const { title, body, priority, sector } = req.body;
  if (!title) return res.status(400).json({ error: 'title required' });
  run('INSERT INTO notices (title, body, priority, sector, created_by) VALUES (?,?,?,?,?)',
    [title, body || '', priority || 'Normal', sector || null, req.user.username]);
  const rows = q('SELECT * FROM notices ORDER BY created_at DESC LIMIT 1');
  const notice = { id: rows[0].id, title: rows[0].title, body: rows[0].body, priority: rows[0].priority, sector: rows[0].sector, createdBy: rows[0].created_by, createdAt: rows[0].created_at };
  broadcast({ type: 'notice_created', payload: notice });
  persist();
  res.status(201).json(notice);
});

app.delete('/api/notices/:id', authenticate, requireRoles('higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  run('DELETE FROM notices WHERE id = ?', [id]);
  broadcast({ type: 'notice_deleted', payload: { id } });
  persist();
  res.json({ status: 'deleted' });
});

// ---------- Assets ----------
app.get('/api/assets', (req, res) => {
  const rows = q('SELECT * FROM assets ORDER BY code');
  res.json(rows.map(a => ({
    id: a.id, code: a.code, name: a.name, type: a.type, sector: a.sector, status: a.status,
    healthPct: a.health_pct, powerKw: a.power_kw, latX: a.lat_x, latY: a.lat_y, updatedAt: a.updated_at,
  })));
});

app.patch('/api/assets/:id', authenticate, requireRoles('field', 'higher', 'developer'), (req, res) => {
  const id = Number(req.params.id);
  const existing = q('SELECT * FROM assets WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'asset not found' });
  const { status, health_pct, power_kw } = req.body;
  const updates = [], params = [];
  if (status !== undefined) { updates.push('status = ?'); params.push(status); }
  if (health_pct !== undefined) { updates.push('health_pct = ?'); params.push(health_pct); }
  if (power_kw !== undefined) { updates.push('power_kw = ?'); params.push(power_kw); }
  updates.push('updated_at = datetime("now")');
  params.push(id);
  run(`UPDATE assets SET ${updates.join(', ')} WHERE id = ?`, params);
  const updated = q('SELECT * FROM assets WHERE id = ?', [id])[0];
  broadcast({ type: 'asset_updated', payload: { id: updated.id, code: updated.code, status: updated.status, healthPct: updated.health_pct } });
  persist();
  res.json({ id: updated.id, code: updated.code, name: updated.name, type: updated.type, sector: updated.sector, status: updated.status, healthPct: updated.health_pct, powerKw: updated.power_kw, updatedAt: updated.updated_at });
});

// ---------- Vans (live telemetry) ----------
function gentleUpdateVans() {
  const rows = q('SELECT * FROM vans');
  rows.forEach(v => {
    const eta = Math.max(1, Math.min(45, (v.eta_mins || 8) + Math.floor(Math.random() * 3) - 1));
    const progress = Math.min(100, (v.progress_pct || 0) + Math.random() * 5);
    run('UPDATE vans SET eta_mins = ?, progress_pct = ?, updated_at = datetime("now") WHERE id = ?',
      [eta, progress, v.id]);
  });
  schedulePersist();
}
setInterval(gentleUpdateVans, 20000);

app.get('/api/vans', (req, res) => {
  const rows = q('SELECT * FROM vans ORDER BY vehicle_no');
  res.json(rows.map(v => ({
    id: v.id, vehicleNo: v.vehicle_no, routeName: v.route_name, currentSector: v.current_sector,
    nextSector: v.next_sector, etaMins: v.eta_mins, progressPct: v.progress_pct, status: v.status, updatedAt: v.updated_at,
  })));
});

// ---------- AQI ----------
function gentleUpdateAqi() {
  const rows = q('SELECT * FROM aqi_readings');
  rows.forEach(a => {
    const aqi = Math.max(40, Math.min(220, (a.aqi || 142) + Math.floor(Math.random() * 5) - 2));
    run('UPDATE aqi_readings SET aqi = ?, updated_at = datetime("now") WHERE id = ?', [aqi, a.id]);
  });
  schedulePersist();
}
setInterval(gentleUpdateAqi, 30000);

app.get('/api/aqi', (req, res) => {
  const rows = q('SELECT * FROM aqi_readings ORDER BY id DESC');
  res.json(rows.map(a => ({
    id: a.id, sector: a.sector, aqi: a.aqi, pm25: a.pm25, pm10: a.pm10, humidity: a.humidity, advisory: a.advisory, updatedAt: a.updated_at,
  })));
});

// ---------- Analytics ----------
app.get('/api/analytics/summary', (req, res) => {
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
  tickets.forEach(t => {
    const d = (t.created_at || '').slice(0, 10);
    dailyTrends[d] = (dailyTrends[d] || 0) + 1;
  });
  const trends = Object.entries(dailyTrends).sort().slice(-14).map(([d, c]) => ({ date: d, count: c }));

  res.json({
    zoneHealth,
    activeTickets,
    resolvedCount: resolved.length,
    avgResolutionHours,
    energySavedKwh: Math.round(energySavedKwh * 10) / 10,
    wardRankings: wardList,
    categoryBreakdown,
    dailyTrends: trends,
    noticesCount: notices.length,
    assetsCount: assets.length,
  });
});

// ---------- SSE ----------
const clients = new Set();
function broadcast(event) {
  const data = JSON.stringify(event);
  clients.forEach(c => c.write(`data: ${data}\n\n`));
}
app.get('/api/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');
  clients.add(res);
  req.on('close', () => { clients.delete(res); res.end(); });
  req.on('error', () => { clients.delete(res); res.end(); });
});

// ---------- Error handling ----------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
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

initDb().then(() => {
  const port = process.env.PORT || 3000;
  const ip = lanIp();
  app.listen(port, '0.0.0.0', () => {
    console.log('Umred Smart Zone backend running');
    console.log(`  Local:   http://localhost:${port}`);
    console.log(`  LAN:     http://${ip}:${port}  (iPhone / same Wi-Fi)`);
    console.log(`  Health:  http://localhost:${port}/api/health`);
  });
}).catch(e => {
  console.error('Failed to init DB:', e);
  process.exit(1);
});
