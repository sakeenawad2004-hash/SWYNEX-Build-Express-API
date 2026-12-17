const fs = require('fs');
const FIELDS = ['listing_id', 'provider', 'category', 'price', 'status'];
const CATEGORIES = ['Electronics', 'Office', 'Home', 'Accessories'];
const STATUSES = ['open', 'pending', 'closed'];

// Returns a list of problems. partial = true for PATCH.
function validate(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length)
    return ['body must be a non-empty JSON object'];
  const errors = [];
  const allowed = ['provider', 'category', 'price', 'status'];
  for (const k of Object.keys(body)) if (!allowed.includes(k)) errors.push(`unknown or read-only field: ${k}`);
  if (!partial) for (const k of allowed) if (!(k in body)) errors.push(`${k} is required`);
  if ('provider' in body && (typeof body.provider !== 'string' || !body.provider.trim())) errors.push('provider must be a non-empty string');
  if ('category' in body && !CATEGORIES.includes(body.category)) errors.push(`category must be one of ${CATEGORIES.join(', ')}`);
  if ('price' in body && !(Number.isFinite(body.price) && body.price > 0)) errors.push('price must be a number greater than 0');
  if ('status' in body && !STATUSES.includes(body.status)) errors.push(`status must be one of ${STATUSES.join(', ')}`);
  return errors;
}

// Fails loudly on bad rows: missing values are never silently replaced.
function loadCsv(file) {
  const [header, ...rows] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  if (header !== FIELDS.join(',')) throw new Error('unexpected CSV header');
  const seen = new Set();
  return rows.map((line, i) => {
    const cells = line.split(',');
    if (cells.length !== FIELDS.length || cells.some(c => !c.trim())) throw new Error(`row ${i + 2}: missing or extra value`);
    const [listing_id, provider, category, price, status] = cells;
    const errors = validate({ provider, category, price: Number(price), status });
    if (errors.length || seen.has(listing_id)) throw new Error(`row ${i + 2}: ${errors.join('; ') || 'duplicate id'}`);
    seen.add(listing_id);
    return { listing_id, provider, category, price: Number(price), status };
  });
}
module.exports = { validate, loadCsv, CATEGORIES, STATUSES };
