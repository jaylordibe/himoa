// Every feed the importer reads. Each source is configured and enabled on its
// own; a disabled source is skipped without error.
const sources = [
  { id: 'city-news', kind: 'news', url: 'https://feeds.example.test/city/news.xml', enabled: true },
  { id: 'arts-events', kind: 'event', url: 'https://feeds.example.test/arts/events.json', enabled: true },
];

module.exports = { sources };
