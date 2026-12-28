import { hash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { seed } from './seed.js';

const schema = `
  CREATE TABLE equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assetTag TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    branch TEXT NOT NULL,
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

function isOriginalDemo(db) {
  const equipment = db.prepare('SELECT * FROM equipment ORDER BY id').all();
  const maintenance = db.prepare('SELECT * FROM maintenance ORDER BY id').all();
  if (equipment.length !== 24 || maintenance.length !== 48) return false;

  // Compare every v1 value against the released sample, independent of installation date.
  const anchor = Date.parse(equipment[0].nextServiceDate);
  for (const row of equipment) row.nextServiceDate = Date.parse(row.nextServiceDate) - anchor;
  for (const row of maintenance) row.serviceDate = Date.parse(row.serviceDate) - anchor;
  const original = '94edeae070fc940ac3ad42b02ca63fccf8e1c3c79484966b9c9c04ec0e8193b1';
  return hash('sha256', JSON.stringify([equipment, maintenance])) === original;
}

function migrateV1(db) {
  const pristine = isOriginalDemo(db);
  db.exec("ALTER TABLE equipment ADD COLUMN branch TEXT NOT NULL DEFAULT 'Army'");
  if (pristine) {
    db.exec('DELETE FROM equipment'); // Sample maintenance rows cascade.
    seed(db);
    return;
  }
  // Preserve all customized records. Users can edit the assigned branch in the dashboard.
  db.exec(`
    UPDATE equipment SET branch = 'Air Force' WHERE location LIKE '%hangar%'
      OR name LIKE '%aircraft%' OR name LIKE '%helicopter%';
    UPDATE equipment SET branch = 'Navy' WHERE location LIKE '%dock%'
      OR name LIKE '%vessel%' OR name LIKE '%boat%';
  `);
}

export function openDatabase(filename = join(import.meta.dirname, 'data', 'equipment.sqlite')) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE');
    // Mark initialization on disk so deleting every item never triggers a reseed.
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version === 0) {
      db.exec(schema);
      seed(db);
    } else if (version === 1) migrateV1(db);
    if (version < 2) db.exec('PRAGMA user_version = 2');
    db.exec('COMMIT');
    return db;
  } catch (error) {
    db.close(); // Rolls back any uncommitted setup.
    throw error;
  }
}
