import express from 'express';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, equipmentInput, maintenanceInput, parseId } from './validation.js';

const font = fileURLToPath(import.meta.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'));
const equipmentQuery = `
  SELECT e.*, (SELECT MAX(serviceDate) FROM maintenance WHERE equipmentId = e.id) AS lastServiceDate
  FROM equipment e`;
const maintenanceQuery = `
  SELECT m.*, e.name AS equipmentName, e.assetTag
  FROM maintenance m JOIN equipment e ON e.id = m.equipmentId`;

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/dashboard', (req, res) => res.redirect(process.env.DASHBOARD_URL || 'http://localhost:3000'));
  app.get('/fonts/inter.woff2', (req, res) => res.sendFile(font));
  app.use(express.static(join(import.meta.dirname, 'public')));

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PATCH'].includes(req.method) && !req.is('application/json')) {
      throw new ApiError(415, 'Set Content-Type to application/json.');
    }
    next();
  });
  app.use('/api', express.json({ limit: '16kb' }));

  function findEquipment(id) {
    const item = db.prepare(`${equipmentQuery} WHERE e.id = ?`).get(id);
    if (!item) throw new ApiError(404, 'Equipment not found.');
    return item;
  }

  function findMaintenance(id) {
    const record = db.prepare(`${maintenanceQuery} WHERE m.id = ?`).get(id);
    if (!record) throw new ApiError(404, 'Maintenance record not found.');
    return record;
  }

  app.get('/api/equipment', (req, res) => {
    res.json(db.prepare(`${equipmentQuery} ORDER BY e.id DESC`).all());
  });

  app.get('/api/equipment/:id', (req, res) => {
    res.json(findEquipment(parseId(req.params.id)));
  });

  app.post('/api/equipment', (req, res) => {
    const input = equipmentInput(req.body);
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO equipment (assetTag, name, branch, category, status, location, nextServiceDate)
      VALUES (:assetTag, :name, :branch, :category, :status, :location, :nextServiceDate)
    `).run(input);
    res.status(201).location(`/api/equipment/${lastInsertRowid}`).json(findEquipment(lastInsertRowid));
  });

  app.patch('/api/equipment/:id', (req, res) => {
    const id = parseId(req.params.id);
    const input = equipmentInput(req.body, findEquipment(id));
    db.prepare(`
      UPDATE equipment SET assetTag = :assetTag, name = :name, branch = :branch, category = :category,
        status = :status, location = :location, nextServiceDate = :nextServiceDate
      WHERE id = :id
    `).run({ ...input, id });
    res.json(findEquipment(id));
  });

  app.delete('/api/equipment/:id', (req, res) => {
    const { changes } = db.prepare('DELETE FROM equipment WHERE id = ?').run(parseId(req.params.id));
    if (!changes) throw new ApiError(404, 'Equipment not found.');
    res.status(204).end();
  });

  app.get('/api/maintenance', (req, res) => {
    const { equipmentId } = req.query;
    const filter = equipmentId === undefined ? '' : ' WHERE m.equipmentId = ?';
    const params = equipmentId === undefined ? [] : [parseId(equipmentId)];
    const sql = `${maintenanceQuery}${filter} ORDER BY m.serviceDate DESC, m.id DESC`;
    res.json(db.prepare(sql).all(...params));
  });

  app.post('/api/maintenance', (req, res) => {
    const input = maintenanceInput(req.body);
    findEquipment(input.equipmentId);
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO maintenance (equipmentId, serviceDate, type, notes)
      VALUES (:equipmentId, :serviceDate, :type, :notes)
    `).run(input);
    res.status(201).json(findMaintenance(lastInsertRowid));
  });

  app.patch('/api/maintenance/:id', (req, res) => {
    const id = parseId(req.params.id);
    const { serviceDate, type, notes } = maintenanceInput(req.body, findMaintenance(id));
    db.prepare('UPDATE maintenance SET serviceDate = ?, type = ?, notes = ? WHERE id = ?')
      .run(serviceDate, type, notes, id);
    res.json(findMaintenance(id));
  });

  app.delete('/api/maintenance/:id', (req, res) => {
    const { changes } = db.prepare('DELETE FROM maintenance WHERE id = ?').run(parseId(req.params.id));
    if (!changes) throw new ApiError(404, 'Maintenance record not found.');
    res.status(204).end();
  });

  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof ApiError) return res.status(error.status).json({ error: error.message });
    if (error.errcode === 2067) { // SQLITE_CONSTRAINT_UNIQUE
      return res.status(409).json({ error: 'Asset tag already exists.' });
    }
    if (error.status === 413) return res.status(413).json({ error: 'Request body exceeds 16 KB.' });
    if (error.status === 415) return res.status(415).json({ error: 'Unsupported request encoding.' });
    if (error.status === 400) return res.status(400).json({ error: 'Malformed request.' });
    console.error(error);
    res.status(500).json({ error: 'Unable to complete the request.' });
  });
  return app;
}
