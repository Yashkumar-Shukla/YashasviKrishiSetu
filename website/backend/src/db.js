const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE NOT NULL,
  farmer_code TEXT UNIQUE,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'farmer',          -- farmer | buyer | partner | admin
  lang TEXT DEFAULT 'hi',
  state TEXT, district TEXT, village TEXT,
  lat REAL, lng REAL, location_accuracy REAL, address TEXT, location_updated_at TEXT,
  is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS otps (
  phone TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS produce (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop TEXT NOT NULL, variety TEXT, grade TEXT,
  quantity_qtl REAL NOT NULL, moisture REAL, harvest_year INTEGER, expected_price REAL,
  status TEXT NOT NULL DEFAULT 'available',      -- available | pooled | sold
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                            -- testing | collection | logistics
  name TEXT NOT NULL, address TEXT, district TEXT, state TEXT,
  lat REAL NOT NULL, lng REAL NOT NULL,
  phone TEXT, services TEXT, capacity TEXT, rate_per_qtl_km REAL,
  owner_id INTEGER REFERENCES users(id),
  verified INTEGER DEFAULT 0, is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS pools (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  crop TEXT NOT NULL, variety TEXT, grade TEXT,
  center_lat REAL, center_lng REAL, radius_km REAL DEFAULT 25,
  target_qtl REAL, collection_center_id INTEGER REFERENCES partners(id),
  testing_center_id INTEGER REFERENCES partners(id),
  status TEXT NOT NULL DEFAULT 'open',           -- open | listed | closed
  created_by INTEGER REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS pool_members (
  pool_id INTEGER NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  produce_id INTEGER NOT NULL REFERENCES produce(id) ON DELETE CASCADE,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  quantity_qtl REAL NOT NULL, consent INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (pool_id, produce_id)
);
CREATE TABLE IF NOT EXISTS mandis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, district TEXT, state TEXT NOT NULL,
  lat REAL, lng REAL, geo_source TEXT,
  UNIQUE(name, district, state)
);
CREATE TABLE IF NOT EXISTS mandi_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mandi_id INTEGER NOT NULL REFERENCES mandis(id) ON DELETE CASCADE,
  commodity TEXT NOT NULL, variety TEXT DEFAULT '',
  arrival_date TEXT NOT NULL,                    -- YYYY-MM-DD
  min_price REAL, max_price REAL, modal_price REAL NOT NULL,
  source TEXT NOT NULL DEFAULT 'agmarknet',      -- agmarknet | demo
  UNIQUE(mandi_id, commodity, variety, arrival_date)
);
CREATE INDEX IF NOT EXISTS idx_prices_comm_date ON mandi_prices(commodity, arrival_date);
CREATE INDEX IF NOT EXISTS idx_users_geo ON users(lat, lng);
CREATE INDEX IF NOT EXISTS idx_partners_geo ON partners(type, lat, lng);
CREATE TABLE IF NOT EXISTS export_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  commodity TEXT NOT NULL,                       -- same name as mandi commodity, e.g. Wheat, Rice
  product TEXT NOT NULL,                         -- e.g. "Basmati rice 1121 (steam)"
  destination TEXT NOT NULL DEFAULT 'Global',
  fob_usd_mt REAL NOT NULL,                      -- FOB price in US$ per metric tonne
  price_date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'demo',           -- demo | apeda | trade | manual
  note TEXT,                                     -- e.g. export restriction / duty warning
  processing_cost REAL, port_cost REAL, exporter_margin_pct REAL,  -- optional per-row cost assumptions (₹/qtl, ₹/qtl, %)
  UNIQUE(commodity, product, destination)
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`);

db.tx = (fn) => {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
};
db.getMeta = (k) => db.prepare('SELECT value FROM meta WHERE key=?').get(k)?.value;
db.setMeta = (k, v) => db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));

module.exports = db;
