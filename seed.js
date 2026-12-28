import { localDate } from './dates.js';

// Fictional assets. Day offsets keep the first demo relevant whenever it is installed.
// Name, branch, category, status, location, days until service, days since service, work type, notes.
const assets = [
  ['Atlas Utility Vehicle', 'Army', 'Vehicles', 'Available', 'Depot Alpha', 42, 18, 'Preventive', 'Changed oil and checked tire pressure.'],
  ['Marlin Support Vessel', 'Navy', 'Vessels', 'In maintenance', 'Dock Bravo', 3, 1, 'Inspection', 'Found a worn deck seal. Replacement scheduled.'],
  ['Stratus Transport Aircraft', 'Air Force', 'Aircraft', 'Available', 'Hangar 3', 28, 32, 'Preventive', 'Replaced cabin filters and cleaned the interior.'],
  ['Falcon Field Radio', 'Army', 'Communications', 'Available', 'Base Echo', 53, 7, 'Inspection', 'Checked the display and tested the charger.'],
  ['Nimbus Utility Helicopter', 'Air Force', 'Aircraft', 'Out of service', 'Hangar 2', 6, 4, 'Inspection', 'Awaiting a replacement battery.'],
  ['Coral Rescue Boat', 'Navy', 'Vessels', 'Available', 'Pier Delta', 15, 15, 'Preventive', 'Replaced worn ropes and inspected the storage lockers.'],
  ['Titan Portable Generator', 'Army', 'Power', 'In maintenance', 'Depot Alpha', 2, 2, 'Repair', 'Replaced the damaged starter. Final check pending.'],
  ['Hawk Rangefinder', 'Navy', 'Optics', 'Available', 'Dock Bravo', 36, 24, 'Repair', 'Fitted a new lens cover and checked the display.'],
  ['Vanguard Transport Truck', 'Army', 'Vehicles', 'Available', 'Base Echo', 23, 37, 'Inspection', 'Checked tire wear and exterior lights.'],
  ['Sentinel Medical Kit', 'Navy', 'Medical', 'Available', 'Pier Delta', 48, 12, 'Preventive', 'Restocked supplies and renewed the inventory label.'],
  ['Orion Satellite Terminal', 'Air Force', 'Communications', 'In maintenance', 'Hangar 3', 4, 3, 'Inspection', 'Routine inspection found a cracked stand. Replacement scheduled.'],
  ['Pioneer Field Shelter', 'Army', 'Support', 'Out of service', 'Depot Alpha', 12, 5, 'Inspection', 'Bent frame identified. Spare parts ordered.'],
  ['Aster Transport Aircraft', 'Air Force', 'Aircraft', 'Available', 'Hangar 2', 31, 29, 'Preventive', 'Completed scheduled cabin lighting checks.'],
  ['Pelican Rescue Boat', 'Navy', 'Vessels', 'Available', 'Dock Bravo', 16, 14, 'Inspection', 'Checked the hull finish and safety rails.'],
  ['Crest Utility Vehicle', 'Air Force', 'Vehicles', 'Available', 'Hangar 3', 55, 5, 'Repair', 'Replaced the door handle and checked the seals.'],
  ['Meridian Field Radio', 'Navy', 'Communications', 'In maintenance', 'Pier Delta', 5, 2, 'Inspection', 'Identified a damaged battery cover. Replacement pending.'],
  ['Beacon Transport Truck', 'Army', 'Vehicles', 'In maintenance', 'Depot Alpha', 7, 3, 'Repair', 'Fitted new wiper blades. Awaiting a final service check.'],
  ['Cirrus Utility Helicopter', 'Air Force', 'Aircraft', 'Available', 'Hangar 2', 19, 41, 'Preventive', 'Cleaned cabin windows and checked the interior lights.'],
  ['Tidal Support Vessel', 'Navy', 'Vessels', 'Out of service', 'Dock Bravo', 9, 6, 'Inspection', 'Damaged access ladder. Awaiting repair.'],
  ['Summit Binoculars', 'Army', 'Optics', 'Available', 'Base Echo', 44, 16, 'Preventive', 'Cleaned optics and fitted new lens covers.'],
  ['Volt Portable Generator', 'Air Force', 'Power', 'Available', 'Hangar 3', 35, 25, 'Repair', 'Replaced the filter cover and cleaned the housing.'],
  ['Haven Medical Kit', 'Army', 'Medical', 'Available', 'Depot Alpha', 21, 9, 'Preventive', 'Restocked dressings and replaced the seal.'],
  ['Polaris Satellite Terminal', 'Navy', 'Communications', 'Available', 'Pier Delta', 18, 42, 'Inspection', 'Inspected mounting hardware and storage case.'],
  ['Trail Field Shelter', 'Air Force', 'Support', 'Available', 'Hangar 2', 49, 11, 'Inspection', 'Checked poles, fabric and fasteners.'],
];

export function seed(db) {
  const addAsset = db.prepare(`
    INSERT INTO equipment (id, assetTag, name, branch, category, status, location, nextServiceDate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const addService = db.prepare(`
    INSERT INTO maintenance (id, equipmentId, serviceDate, type, notes) VALUES (?, ?, ?, ?, ?)`);

  // Keep example IDs stable on both fresh installs and upgrades of the untouched demo.
  for (const [index, row] of assets.toReversed().entries()) {
    const [name, branch, category, status, location, until, since, type, notes] = row;
    const id = index + 1;
    addAsset.run(id, `EQ-${1000 + id}`, name, branch, category, status, location, localDate(until));
    addService.run(2 * id - 1, id, localDate(-since - 60), 'Inspection', 'Initial condition and inventory checks completed.');
    addService.run(2 * id, id, localDate(-since), type, notes);
  }
}
