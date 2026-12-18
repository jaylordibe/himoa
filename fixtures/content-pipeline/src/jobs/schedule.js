const { importAll, reportNothingStored } = require('../content/importer');
const { drain } = require('./worker');
const { sendDigest } = require('../digest/digest.service');

// Every scheduled entry point. A job here only calls its owner's export.
const jobs = [
  { name: 'import-content', every: '15m', run: importAll },
  { name: 'deliver-items', every: '1m', run: drain },
  { name: 'send-digest', at: '07:00', run: sendDigest },
  { name: 'report-nothing-stored', at: '23:30', run: reportNothingStored },
];

module.exports = { jobs };
