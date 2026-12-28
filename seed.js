import { localDate } from './dates.js';

// Fictional assets. Day offsets keep the first demo relevant whenever it is installed.
// Name, category, status, location, days until service, days since service, work type, notes.
const assets = [
  ['Atlas Utility Vehicle', 'Vehicles', 'Available', 'Depot Alpha', 42, 18, 'Preventive', 'Changed oil and checked tire pressure.'],
  ['Falcon Field Radio', 'Communications', 'In maintenance', 'Base Echo', 3, 1, 'Inspection', 'Found a worn charging connector. Replacement scheduled.'],
  ['Titan Portable Generator', 'Power', 'Available', 'Hangar 3', 28, 32, 'Preventive', 'Replaced the air filter and cleaned the housing.'],
  ['Hawk Rangefinder', 'Optics', 'Available', 'Depot Delta', 53, 7, 'Inspection', 'Checked the display and cleaned the lens.'],
  ['Vanguard Transport Truck', 'Vehicles', 'Out of service', 'Hangar 2', 6, 4, 'Inspection', 'Awaiting a replacement battery.'],
  ['Sentinel Medical Kit', 'Medical', 'Available', 'Base Echo', 15, 15, 'Preventive', 'Restocked supplies and renewed the inventory label.'],
  ['Orion Satellite Terminal', 'Communications', 'In maintenance', 'Depot Alpha', 2, 2, 'Repair', 'Replaced the damaged stand. Final check pending.'],
  ['Pioneer Field Shelter', 'Support', 'Available', 'Depot Delta', 36, 24, 'Repair', 'Repaired an outer seam and checked all zippers.'],
  ['Crest Utility Vehicle', 'Vehicles', 'Available', 'Hangar 3', 23, 37, 'Inspection', 'Checked tire wear and exterior lights.'],
  ['Meridian Field Radio', 'Communications', 'Available', 'Depot Delta', 48, 12, 'Repair', 'Replaced the belt clip and tested the charger.'],
  ['Volt Portable Generator', 'Power', 'In maintenance', 'Depot Alpha', 4, 3, 'Inspection', 'Routine inspection found a cracked filter cover.'],
  ['Summit Binoculars', 'Optics', 'Out of service', 'Base Echo', 12, 5, 'Inspection', 'Damaged focus wheel. Spare part ordered.'],
  ['Beacon Transport Truck', 'Vehicles', 'Available', 'Hangar 2', 31, 29, 'Preventive', 'Completed routine lubrication and fluid checks.'],
  ['Echo Medical Kit', 'Medical', 'Available', 'Base Echo', 16, 14, 'Inspection', 'Checked case latches and supply dates.'],
  ['Polaris Satellite Terminal', 'Communications', 'Available', 'Hangar 3', 55, 5, 'Repair', 'Replaced the carrying handle and checked case seals.'],
  ['Alpine Field Shelter', 'Support', 'In maintenance', 'Depot Alpha', 5, 2, 'Inspection', 'Identified a bent pole. Replacement pending.'],
  ['Ridge Utility Vehicle', 'Vehicles', 'In maintenance', 'Hangar 2', 7, 3, 'Repair', 'Fitted new wiper blades. Awaiting a final service check.'],
  ['Relay Field Radio', 'Communications', 'Available', 'Depot Delta', 19, 41, 'Preventive', 'Cleaned battery contacts and checked the casing.'],
  ['Nova Portable Generator', 'Power', 'Out of service', 'Hangar 3', 9, 6, 'Inspection', 'Damaged starter assembly. Awaiting repair.'],
  ['Horizon Binoculars', 'Optics', 'Available', 'Base Echo', 44, 16, 'Preventive', 'Cleaned optics and fitted new lens covers.'],
  ['Granite Transport Truck', 'Vehicles', 'Available', 'Depot Alpha', 35, 25, 'Repair', 'Replaced a broken mirror and checked the mount.'],
  ['Haven Medical Kit', 'Medical', 'Available', 'Depot Delta', 21, 9, 'Preventive', 'Restocked dressings and replaced the seal.'],
  ['Aurora Satellite Terminal', 'Communications', 'Available', 'Hangar 3', 18, 42, 'Inspection', 'Inspected mounting hardware and storage case.'],
  ['Trail Field Shelter', 'Support', 'Available', 'Depot Alpha', 49, 11, 'Inspection', 'Checked poles, fabric and fasteners.'],
];

export function seed(db) {
  const addAsset = db.prepare(`
    INSERT INTO equipment (assetTag, name, category, status, location, nextServiceDate)
    VALUES (?, ?, ?, ?, ?, ?)`);
  const addService = db.prepare(`
    INSERT INTO maintenance (equipmentId, serviceDate, type, notes) VALUES (?, ?, ?, ?)`);

  for (const [index, row] of assets.toReversed().entries()) {
    const [name, category, status, location, until, since, type, notes] = row;
    const tag = `EQ-${1001 + index}`;
    const { lastInsertRowid } = addAsset.run(tag, name, category, status, location, localDate(until));
    addService.run(lastInsertRowid, localDate(-since - 60), 'Inspection', 'Initial condition and inventory checks completed.');
    addService.run(lastInsertRowid, localDate(-since), type, notes);
  }
}
