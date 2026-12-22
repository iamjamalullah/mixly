import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(env.databasePath);
  fs.mkdirSync(dbDir, { recursive: true });

  const db = new DatabaseSync(env.databasePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  dbInstance = db;
  return db;
}

export function runMigrations(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const candidateDirs = [
    path.join(__dirname, 'migrations'),
    path.join(__dirname, '..', '..', 'src', 'db', 'migrations'),
    path.resolve(process.cwd(), 'backend', 'src', 'db', 'migrations'),
    path.resolve(process.cwd(), 'dist', 'db', 'migrations'),
  ];

  let migrationsDir: string | null = null;
  for (const dir of candidateDirs) {
    if (fs.existsSync(dir)) {
      migrationsDir = dir;
      break;
    }
  }
  if (!migrationsDir) return;

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const checkStmt = db.prepare('SELECT 1 FROM schema_migrations WHERE filename = ?');
  const insertStmt = db.prepare('INSERT INTO schema_migrations (filename) VALUES (?)');

  for (const file of files) {
    const alreadyApplied = checkStmt.get(file);
    if (alreadyApplied) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    db.exec('BEGIN;');
    try {
      db.exec(sql);
      insertStmt.run(file);
      db.exec('COMMIT;');
      console.log(`[db] Applied migration: ${file}`);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}
