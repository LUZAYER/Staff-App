import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { INITIAL_SCHEMA_SQL } from "./schema";

const globalForDb = globalThis as unknown as {
  __sksDb?: DatabaseSync;
  __sksDbPath?: string;
};

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH || "./data/shomiti.db";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function getStoragePath(): string {
  const configured = process.env.STORAGE_PATH || "./storage/uploads";
  const resolved = path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
  if (!fs.existsSync(resolved)) {
    fs.mkdirSync(resolved, { recursive: true });
  }
  return resolved;
}

export function getDb(): DatabaseSync {
  const dbPath = getDatabasePath();
  if (globalForDb.__sksDb && globalForDb.__sksDbPath === dbPath) {
    return globalForDb.__sksDb;
  }

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(INITIAL_SCHEMA_SQL);

  globalForDb.__sksDb = db;
  globalForDb.__sksDbPath = dbPath;
  return db;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback error if already aborted
    }
    throw err;
  }
}

export function getSettingsMap(): Record<string, string> {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM system_settings").all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}
