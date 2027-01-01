// server/db.js — Umred Smart Zone SQLite (sql.js) with atomic persist, backups, audit log
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const initSqlJs = require('sql.js');

const DB_PATH = path.join(__dirname, 'data', 'umred.db');
const BACKUP_DIR = path.join(__dirname, 'backups');
const MAX_BACKUPS = 5;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  full_name TEXT,
  ward TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT UNIQUE NOT NULL,
  category TEXT,
  sector TEXT,
  description TEXT,
  photo_url TEXT,
  status TEXT DEFAULT 'Submitted',
  priority TEXT DEFAULT 'Normal',
  reporter_name TEXT,
  assigned_to TEXT,
  field_notes TEXT DEFAULT '[]',
  timeline_json TEXT DEFAULT '[]',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT,
  priority TEXT DEFAULT 'Normal',
  sector TEXT,
  created_by TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT,
  type TEXT,
  sector TEXT,
  status TEXT,
  health_pct REAL,
  power_kw REAL,
  lat_x REAL,
  lat_y REAL,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS vans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_no TEXT,
  route_name TEXT,
  current_sector TEXT,
  next_sector TEXT,
  eta_mins INTEGER,
  progress_pct REAL,
  status TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS aqi_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sector TEXT,
  aqi INTEGER,
  pm25 REAL,
  pm10 REAL,
  humidity REAL,
  advisory TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_role TEXT,
  actor_name TEXT,
  action TEXT,
  entity_type TEXT,
  entity_id TEXT,
  details TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`;

let db = null;
let SQL = null;
let saveTimer = null;
let writeQueue = Promise.resolve();

function runAtomic() {
  try {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const tmp = DB_PATH + '.tmp';
    fs.writeFileSync(tmp, Buffer.from(db.export()));
    fs.renameSync(tmp, DB_PATH);
  } catch (e) { console.error('[db] persist failed:', e.message); }
}

function persist() {
  writeQueue = writeQueue.then(() => { runAtomic(); });
  return writeQueue;
}

function schedulePersist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { persist(); }, 200);
}

function q(sql, params = []) {
  if (!db) throw new Error('db not initialized');
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  if (!db) throw new Error('db not initialized');
  db.run(sql, params);
  schedulePersist();
  return db;
}

function lastId() {
  const rows = q('SELECT last_insert_rowid() AS id');
  return rows.length ? rows[0].id : null;
}

function audit(actor, action, entity, id, details) {
  try {
    run('INSERT INTO audit_logs (actor_role, actor_name, action, entity_type, entity_id, details) VALUES (?,?,?,?,?,?)',
      [actor?.role || null, actor?.username || actor?.name || 'system', action, entity, String(id || ''), JSON.stringify(details || {})]);
  } catch (e) { console.error('[audit] failed:', e.message); }
}

function rollbackBackup() {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    if (fs.existsSync(DB_PATH)) {
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const backup = path.join(BACKUP_DIR, `umred-${ts}.db`);
      fs.copyFileSync(DB_PATH, backup);
      // keep last 5
      const files = fs.readdirSync(BACKUP_DIR).filter(f => f.endsWith('.db')).sort();
      while (files.length > MAX_BACKUPS) {
        const old = files.shift();
        try { fs.unlinkSync(path.join(BACKUP_DIR, old)); } catch (e) {}
      }
    }
  } catch (e) { console.error('[backup] failed:', e.message); }
}

async function initDb() {
  SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }
  db.run(SCHEMA);
  rollbackBackup();
  seedIfEmpty();
  await persist();
  return db;
}

function seedIfEmpty() {
  if (q('SELECT COUNT(*) AS c FROM users')[0].c === 0) seedUsers();
  if (q('SELECT COUNT(*) AS c FROM tickets')[0].c === 0) seedTickets();
  if (q('SELECT COUNT(*) AS c FROM notices')[0].c === 0) seedNotices();
  if (q('SELECT COUNT(*) AS c FROM assets')[0].c === 0) seedAssets();
  if (q('SELECT COUNT(*) AS c FROM vans')[0].c === 0) seedVans();
  if (q('SELECT COUNT(*) AS c FROM aqi_readings')[0].c === 0) seedAqi();
}

function seedUsers() {
  const accounts = [
    { username: 'field', password: 'field123', role: 'field', full_name: 'Field Official', ward: 'Nagpur Road / Bypass' },
    { username: 'commissioner', password: 'admin123', role: 'higher', full_name: 'Commissioner', ward: 'Umred' },
    { username: 'developer', password: 'dev123', role: 'developer', full_name: 'Main Developer', ward: 'Umred' },
  ];
  accounts.forEach(a => {
    run('INSERT INTO users (username, password_hash, role, full_name, ward) VALUES (?,?,?,?,?)',
      [a.username, bcrypt.hashSync(a.password, 10), a.role, a.full_name, a.ward]);
  });
}

function loadSeed() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'pilot-seed.json'), 'utf8')); }
  catch (e) { return {}; }
}

function seedTickets() {
  (loadSeed().tickets || []).forEach(t => {
    run(`INSERT INTO tickets (ticket_code, category, sector, description, status, priority, reporter_name, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      [t.id, t.category, t.location, t.title, t.status || 'Submitted', t.priority || 'Normal', t.citizenName, t.date, t.date]);
  });
}
function seedNotices() {
  (loadSeed().notices || []).forEach(n => {
    run('INSERT INTO notices (title, body, priority, sector, created_by) VALUES (?,?,?,?,?)',
      [n.title, n.title, n.urgent ? 'Urgent' : 'Normal', null, 'system']);
  });
}
function seedAssets() {
  const seed = loadSeed();
  (seed.nodes?.streetlights || []).forEach(s => {
    run('INSERT INTO assets (code, name, type, sector, status, health_pct, power_kw, lat_x, lat_y) VALUES (?,?,?,?,?,?,?,?,?)',
      [s.id, s.name, 'streetlight', s.sector, s.fault ? 'fault' : (s.status || 'active'),
        s.fault ? 60 : 95, (s.powerWatts || 0) / 1000, 0, 0]);
  });
  (seed.nodes?.sensors || []).forEach(s => {
    run('INSERT INTO assets (code, name, type, sector, status, health_pct, power_kw, lat_x, lat_y) VALUES (?,?,?,?,?,?,?,?,?)',
      [s.id, s.name, s.type, s.sector, s.status === 'warning' ? 'warning' : 'normal', s.value, 0, 0, 0]);
  });
  if (seed.nodes?.aqiBoard) {
    run('INSERT INTO assets (code, name, type, sector, status, health_pct, power_kw, lat_x, lat_y) VALUES (?,?,?,?,?,?,?,?,?)',
      ['AQI-UMR-01', 'Umred AQI LED Board', 'aqi', seed.nodes.aqiBoard.location, 'online', 98, 0, 0, 0]);
  }
}
function seedVans() {
  (loadSeed().nodes?.garbageVans || []).forEach(v => {
    run('INSERT INTO vans (vehicle_no, route_name, current_sector, next_sector, eta_mins, progress_pct, status) VALUES (?,?,?,?,?,?,?)',
      [v.vehicleNumber, v.route, v.location, v.location, 8, v.binLoadPct, v.status]);
  });
}
function seedAqi() {
  const aqi = loadSeed().nodes?.aqiBoard;
  if (aqi) {
    run('INSERT INTO aqi_readings (sector, aqi, pm25, pm10, humidity, advisory) VALUES (?,?,?,?,?,?)',
      [aqi.location, aqi.aqi, aqi.pm25, aqi.pm10, aqi.humidityPct, aqi.category]);
  }
}

module.exports = { initDb, getDb: () => db, q, run, lastId, persist, schedulePersist, audit, DB_PATH };