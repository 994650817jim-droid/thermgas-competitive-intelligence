const cancelled = plant => /cancel/i.test(plant.status_update || '') && plant.status_update_status === 'Verified';
const included = plant => plant.type.startsWith('Li-ion') && !cancelled(plant);
function reason(plant) {
  if (cancelled(plant)) return 'Verified cancellation.';
  if (!plant.type.startsWith('Li-ion')) return 'Electrolyte-solvent facility.';
  if (/cancel/i.test(plant.status_update || '')) return 'Cancellation reported by a secondary source only; retained under the research rule.';
  return 'Cell plant with no verified cancellation in the reviewed evidence.';
}
module.exports = { cancelled, included, reason };
