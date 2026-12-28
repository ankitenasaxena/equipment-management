import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { seed } from './seed.js';

const schema = `
  CREATE TABLE equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assetTag TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL,
    location TEXT NOT NULL,
    nextServiceDate TEXT
  ) STRICT;

  CREATE TABLE maintenance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    equipmentId INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
    serviceDate TEXT NOT NULL,
    type TEXT NOT NULL,
    notes TEXT NOT NULL
  ) STRICT;
  CREATE INDEX service_history ON maintenance(equipmentId, serviceDate);
`;

export function openDatabase(filename = join(import.meta.dirname, 'data', 'equipment.sqlite')) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE');
    // Mark initialization on disk so deleting every item never triggers a reseed.
    if (db.prepare('PRAGMA user_version').get().user_version === 0) {
      db.exec(schema);
      seed(db);
      db.exec('PRAGMA user_version = 1');
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    db.close(); // Rolls back any uncommitted setup.
    throw error;
  }
}
