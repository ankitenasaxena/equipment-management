import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../app.js';
import { openDatabase } from '../database.js';

const equipment = {
  assetTag: 'eq-test', name: 'Demo Field Radio', branch: 'Army', category: 'Communications',
  status: 'Available', location: 'Depot Blue', nextServiceDate: '2024-12-01',
};
const service = { type: 'Inspection', serviceDate: '2024-05-01', notes: 'Case checked.' };

async function withApi(run, filename = ':memory:') {
  const db = openDatabase(filename);
  const server = createApp(db).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api`;
    await run(async (method, path, expected, body, type = 'application/json') => {
      const response = await fetch(base + path, {
        method,
        headers: { 'Content-Type': type },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      assert.equal(response.status, expected, `${method} ${path} returned ${response.status}`);
      if (expected === 204) return;
      const data = await response.json();
      if (expected >= 400) assert.match(data.error, /\S/);
      return data;
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
}

test('a new database is seeded once, even if the inventory is later emptied', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'equipment-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'test.sqlite');
  await withApi(async request => {
    const rows = await request('GET', '/equipment', 200);
    assert.equal(rows.length, 24);
    const counts = ['Available', 'In maintenance', 'Out of service']
      .map(status => rows.filter(item => item.status === status).length);
    assert.deepEqual(counts, [16, 5, 3]);
    const branches = ['Army', 'Navy', 'Air Force'].map(branch => rows.filter(item => item.branch === branch).length);
    assert.deepEqual(branches, [8, 8, 8]);
    assert.equal((await request('GET', '/maintenance', 200)).length, 48);
    for (const row of rows) await request('DELETE', `/equipment/${row.id}`, 204);
  }, file);
  await withApi(async request => {
    assert.deepEqual(await request('GET', '/equipment', 200), []);
    assert.deepEqual(await request('GET', '/maintenance', 200), []);
  }, file);
});

test('a customized version 1 database retains its equipment and maintenance history', t => {
  const dir = mkdtempSync(join(tmpdir(), 'equipment-migration-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'legacy.sqlite');
  const legacy = openDatabase(file);
  legacy.exec(`
    ALTER TABLE equipment DROP COLUMN branch;
    PRAGMA user_version = 1;
    UPDATE equipment SET name = 'Demo Rescue Boat' WHERE id = 1;
    UPDATE maintenance SET notes = 'Custom inspection notes' WHERE id = 1;
  `);
  const history = legacy.prepare('SELECT * FROM maintenance ORDER BY id').all();
  const assets = legacy.prepare('SELECT * FROM equipment ORDER BY id').all();
  legacy.close();
  const db = openDatabase(file);
  t.after(() => db.close());
  const migrated = db.prepare('SELECT * FROM equipment ORDER BY id').all();
  assert.equal(migrated[0].branch, 'Navy');
  assert.deepEqual(migrated.map(({ branch, ...item }) => item), assets.map(item => ({ ...item })));
  assert.deepEqual(db.prepare('SELECT * FROM maintenance ORDER BY id').all(), history);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2);
});

test('equipment changes are visible in the list and detail endpoints', () => withApi(async request => {
  const item = await request('POST', '/equipment', 201, equipment);
  const path = `/equipment/${item.id}`;
  assert.deepEqual(item, { ...equipment, id: item.id, assetTag: 'EQ-TEST', lastServiceDate: null });
  assert.deepEqual((await request('GET', '/equipment', 200))[0], item);
  await request('POST', '/equipment', 409, { ...equipment, assetTag: ' EQ-TEST ' });
  const patch = { branch: 'Navy', status: 'In maintenance', nextServiceDate: null };
  const updated = await request('PATCH', path, 200, patch);
  assert.deepEqual(updated, { ...item, ...patch });
  assert.deepEqual(await request('GET', path, 200), updated);
  assert.deepEqual((await request('GET', '/equipment', 200))[0], updated);
  await request('DELETE', path, 204);
  await request('GET', path, 404);
  await request('PATCH', path, 404, patch);
  await request('DELETE', path, 404);
}));

test('vessels and aircraft can be added and updated across branches', () => withApi(async request => {
  const vessel = { ...equipment, name: 'Demo Rescue Boat', branch: 'Navy', category: 'Vessels' };
  const item = await request('POST', '/equipment', 201, vessel);
  const update = { name: 'Demo Transport Aircraft', branch: 'Air Force', category: 'Aircraft' };
  const updated = await request('PATCH', `/equipment/${item.id}`, 200, update);
  assert.deepEqual(updated, { ...item, ...update });
  assert.equal((await request('PATCH', `/equipment/${item.id}`, 200, { location: 'Hangar 3' })).branch, 'Air Force');
}));

test('maintenance is ordered by service date and updates only the last service', () => withApi(async request => {
  const item = await request('POST', '/equipment', 201, equipment);
  const entry = { ...service, equipmentId: item.id };
  const latest = await request('POST', '/maintenance', 201, entry);
  assert.equal(latest.equipmentName, item.name);
  assert.equal(latest.assetTag, item.assetTag);
  const older = await request('POST', '/maintenance', 201, { ...entry, serviceDate: '2024-02-29' });
  const history = await request('GET', `/maintenance?equipmentId=${item.id}`, 200);
  assert.deepEqual(history, [latest, older]);
  const detail = await request('GET', `/equipment/${item.id}`, 200);
  assert.deepEqual(detail, { ...item, lastServiceDate: service.serviceDate });
  await request('DELETE', `/equipment/${item.id}`, 204);
  const remaining = await request('GET', '/maintenance', 200);
  assert.ok(remaining.every(record => record.equipmentId !== item.id));
  await request('POST', '/maintenance', 404, entry);
}));

test('editing and deleting service records recalculates the last service date', () => withApi(async request => {
  const item = await request('POST', '/equipment', 201, equipment);
  const entry = await request('POST', '/maintenance', 201, { ...service, equipmentId: item.id });
  const path = `/maintenance/${entry.id}`;
  const itemPath = `/equipment/${item.id}`;
  for (const invalid of [
    {}, { equipmentId: 1 }, { type: 'Other' }, { notes: '' }, { serviceDate: '9999-01-01' },
  ]) await request('PATCH', path, 400, invalid);
  const edit = { type: 'Repair', notes: 'Replaced case.' };
  assert.deepEqual(await request('PATCH', path, 200, edit), { ...entry, ...edit });
  const updated = await request('PATCH', path, 200, { serviceDate: '2024-01-02' });
  assert.deepEqual(updated, { ...entry, ...edit, serviceDate: '2024-01-02' });
  assert.deepEqual(await request('GET', itemPath, 200), { ...item, lastServiceDate: updated.serviceDate });
  await request('DELETE', path, 204);
  assert.deepEqual(await request('GET', itemPath, 200), item);
  await request('PATCH', path, 404, edit);
  await request('DELETE', path, 404);
}));

test('invalid requests return JSON errors without changing inventory', () => withApi(async request => {
  const before = await request('GET', '/equipment', 200);
  const id = before[0].id;
  await request('POST', '/equipment', 415, 'test', 'text/plain');
  await request('POST', '/equipment', 400, '{');
  await request('POST', '/equipment', 400, { name: 'Missing fields' });
  await request('POST', '/equipment', 400, { ...equipment, branch: undefined });
  await request('GET', '/equipment/1abc', 400);
  await request('GET', '/maintenance?equipmentId=-1', 400);
  for (const patch of [
    {}, { name: '  ' }, { branch: 'Unknown' }, { status: 'Unknown' }, { category: 'Unknown' },
    { assetTag: '!!!' }, { nextServiceDate: '2024-02-30' }, { id: 12 },
  ]) await request('PATCH', `/equipment/${id}`, 400, patch);
  for (const invalid of [{ type: 'Other' }, { notes: '' }, { serviceDate: '9999-01-01' }]) {
    await request('POST', '/maintenance', 400, { ...service, equipmentId: id, ...invalid });
  }
  assert.deepEqual(await request('GET', '/equipment', 200), before);
}));
