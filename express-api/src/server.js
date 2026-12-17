const path = require('path');
const { createApp } = require('./app');
const { loadCsv } = require('./data');

const { VIEWER_KEY, PROVIDER_KEY, ADMIN_KEY, PROVIDER_NAME = 'Provider A', PORT = 3000 } = process.env;
if (!VIEWER_KEY || !PROVIDER_KEY || !ADMIN_KEY) {
  console.error('Set VIEWER_KEY, PROVIDER_KEY and ADMIN_KEY (see README).');
  process.exit(1);
}
const keys = {
  [VIEWER_KEY]: { role: 'viewer' },
  [PROVIDER_KEY]: { role: 'provider', provider: PROVIDER_NAME },
  [ADMIN_KEY]: { role: 'admin' },
};
const data = loadCsv(path.join(__dirname, '..', 'data', 'practice-data.csv'));
createApp(data, keys).listen(PORT, () => console.log(`API on http://localhost:${PORT} (${data.length} listings)`));
