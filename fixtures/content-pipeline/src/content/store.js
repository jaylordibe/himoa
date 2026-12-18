const _items = [];

// Saves an item unless one with the same id is already stored.
// Returns true when the item was new.
function save(item) {
  if (_items.some((existing) => existing.id === item.id)) return false;
  _items.push({ ...item, storedAt: new Date().toISOString() });
  return true;
}

function findById(id) {
  return _items.find((item) => item.id === id) ?? null;
}

function listSince(isoTimestamp) {
  return _items.filter((item) => item.storedAt >= isoTimestamp);
}

function clear() {
  _items.length = 0;
}

module.exports = { save, findById, listSince, clear, _items };
