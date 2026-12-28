import { localDate } from './dates.js';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, message) {
  if (!condition) throw new ApiError(400, message);
}

export function parseId(value) {
  check(typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0,
    'ID must be a positive integer.');
  return Number(value);
}

function checkFields(body, allowed) {
  check(body && typeof body === 'object' && !Array.isArray(body), 'Expected a JSON object.');
  const keys = Object.keys(body);
  check(keys.length > 0, 'Provide at least one field.');
  const extra = keys.find(key => !allowed.includes(key));
  check(extra === undefined, `Unknown field: ${extra}.`);
}

function text(value, label, limit) {
  check(typeof value === 'string' && value.trim().length > 0, `${label} is required.`);
  check(value.trim().length <= limit, `${label} must be ${limit} characters or fewer.`);
  return value.trim();
}

function date(value, label) {
  const format = `${label} must be a valid date (YYYY-MM-DD).`;
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000'), format);
  const parsed = new Date(value);
  check(Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value, format);
  return value;
}

export function equipmentInput(body, current = {}) {
  checkFields(body, ['assetTag', 'name', 'branch', 'category', 'status', 'location', 'nextServiceDate']);
  const data = { ...current, ...body };
  const assetTag = text(data.assetTag, 'Asset tag', 30);
  check(/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(assetTag),
    'Asset tag must start with a letter or number and use only letters, numbers, dashes or underscores.');
  const name = text(data.name, 'Equipment name', 100);
  const location = text(data.location, 'Location', 100);
  const { branch, category, status, nextServiceDate = null } = data;
  check(['Army', 'Navy', 'Air Force'].includes(branch), 'Select Army, Navy or Air Force for the branch.');
  check(['Vehicles', 'Vessels', 'Aircraft', 'Communications', 'Power', 'Optics', 'Medical', 'Support'].includes(category),
    'Select a valid equipment category.');
  check(['Available', 'In maintenance', 'Out of service'].includes(status), 'Select a valid equipment status.');
  if (nextServiceDate !== null) date(nextServiceDate, 'Next service date');
  return { assetTag: assetTag.toUpperCase(), name, branch, category, status, location, nextServiceDate };
}

export function maintenanceInput(body, current) {
  const allowed = ['serviceDate', 'type', 'notes'];
  if (!current) allowed.push('equipmentId');
  checkFields(body, allowed);
  const data = { ...current, ...body };
  const { equipmentId, serviceDate, type } = data;
  check(Number.isSafeInteger(equipmentId) && equipmentId > 0, 'Equipment ID must be a positive integer.');
  date(serviceDate, 'Service date');
  check(serviceDate <= localDate(), 'Service date cannot be in the future.');
  check(['Inspection', 'Preventive', 'Repair'].includes(type), 'Select a valid maintenance type.');
  const notes = text(data.notes, 'Notes', 500);
  return { equipmentId, serviceDate, type, notes };
}
