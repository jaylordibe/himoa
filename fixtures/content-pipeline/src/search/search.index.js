const entries = new Map();

// Indexes one stored item by the words a reader would search for.
function indexItem(item) {
  const text = item.kind === 'event' ? `${item.title} ${item.venue}` : item.title;
  entries.set(item.id, text.toLowerCase());
}

function search(term) {
  const needle = term.toLowerCase();
  return [...entries].filter(([, text]) => text.includes(needle)).map(([id]) => id);
}

module.exports = { indexItem, search };
