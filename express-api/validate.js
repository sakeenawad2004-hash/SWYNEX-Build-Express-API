// Runs the validation cases over real HTTP and records what was observed.
const fs = require('fs');
const { createApp } = require('./src/app');
const { loadCsv } = require('./src/data');

const keys = { 'test-viewer': { role: 'viewer' }, 'test-provider': { role: 'provider', provider: 'Provider A' }, 'test-admin': { role: 'admin' } };
const good = { provider: 'Provider A', category: 'Home', price: 100, status: 'open' };
const cases = [
  ['T01', 'Normal input', 'GET', '/listings', 'test-viewer', undefined, 200],
  ['T02', 'Missing or empty input', 'POST', '/listings', 'test-provider', {}, 400],
  ['T03', 'Constraint violation (negative price)', 'POST', '/listings', 'test-provider', { ...good, price: -5 }, 400],
  ['T04', 'Valid create', 'POST', '/listings', 'test-provider', good, 201],
  ['T05', 'No API key', 'GET', '/listings', null, undefined, 401],
  ['T06', 'Viewer tries to create', 'POST', '/listings', 'test-viewer', good, 403],
  ['T07', 'Provider edits another provider listing', 'PATCH', '/listings/LISTING-0001', 'test-provider', { price: 1 }, 403],
  ['T08', 'Unknown listing', 'GET', '/listings/LISTING-9999', 'test-viewer', undefined, 404],
  ['T09', 'Malformed JSON', 'POST', '/listings', 'test-provider', '{bad', 400],
  ['T10', 'Admin deletes', 'DELETE', '/listings/LISTING-0024', 'test-admin', undefined, 204],
];
const q = v => `"${String(v).replace(/"/g, '""')}"`;
const server = createApp(loadCsv('data/practice-data.csv'), keys).listen(0, async () => {
  const csv = ['test_id,test_case,expected,observed,pass_fail,evidence'];
  const log = [`Run: ${new Date().toISOString()} | Node ${process.version} | synthetic data`];
  let failed = 0;
  for (const [id, name, method, url, key, body, expected] of cases) {
    const headers = { 'content-type': 'application/json', ...(key && { 'x-api-key': key }) };
    const r = await fetch(`http://localhost:${server.address().port}${url}`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const text = await r.text();
    const ok = r.status === expected;
    if (!ok) failed++;
    const shown = url === '/listings' && method === 'GET' && r.ok ? `count=${JSON.parse(text).count}` : text || '(empty)';
    csv.push([id, q(name), `HTTP ${expected}`, `HTTP ${r.status}`, ok ? 'PASS' : 'FAIL', `evidence/test-log.txt ${id}`].join(','));
    log.push(`\n${id} ${name}\n${method} ${url} as ${key || 'no key'}${body === undefined ? '' : ' body=' + JSON.stringify(body)}\n-> ${r.status} ${shown}`);
  }
  fs.writeFileSync('output/validation-results.csv', csv.join('\n') + '\n');
  fs.writeFileSync('evidence/test-log.txt', log.join('\n') + '\n');
  console.log(`${cases.length - failed}/${cases.length} passed`);
  server.close();
  process.exitCode = failed ? 1 : 0;
});
