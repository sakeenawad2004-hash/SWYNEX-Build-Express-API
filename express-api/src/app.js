const express = require('express');
const { validate, CATEGORIES, STATUSES } = require('./data');

// keys: { "<api key>": { role: "viewer" | "provider" | "admin", provider?: "Provider A" } }
function createApp(initial, keys) {
  const listings = initial.map(l => ({ ...l }));
  let nextId = Math.max(0, ...listings.map(l => Number(l.listing_id.split('-')[1]))) + 1;
  const app = express();
  const fail = (res, code, error, details) => res.status(code).json({ error, details });

  const auth = (...roles) => (req, res, next) => {
    const key = req.get('x-api-key');
    if (!key || !Object.hasOwn(keys, key)) return fail(res, 401, 'missing or invalid API key');
    if (!roles.includes(keys[key].role)) return fail(res, 403, 'role not allowed');
    req.user = keys[key];
    next();
  };
  const anyRole = auth('viewer', 'provider', 'admin');
  const writer = auth('provider', 'admin');
  const owns = (user, provider) => user.role === 'admin' || user.provider === provider;
  const find = (req, res, next) => {
    req.listing = listings.find(l => l.listing_id === req.params.id);
    req.listing ? next() : fail(res, 404, 'listing not found');
  };
  const json = express.json({ limit: '10kb' });

  app.get('/health', (req, res) => res.json({ ok: true }));

  app.get('/listings', anyRole, (req, res) => {
    const { category, status } = req.query;
    if (category !== undefined && !CATEGORIES.includes(category)) return fail(res, 400, 'invalid category filter');
    if (status !== undefined && !STATUSES.includes(status)) return fail(res, 400, 'invalid status filter');
    const data = listings.filter(l => (!category || l.category === category) && (!status || l.status === status));
    res.json({ count: data.length, data });
  });

  app.get('/listings/:id', anyRole, find, (req, res) => res.json(req.listing));

  app.post('/listings', writer, json, (req, res) => {
    const errors = validate(req.body);
    if (errors.length) return fail(res, 400, 'validation failed', errors);
    if (!owns(req.user, req.body.provider)) return fail(res, 403, 'you can only create your own listings');
    const listing = { listing_id: `LISTING-${String(nextId++).padStart(4, '0')}`, ...req.body };
    listings.push(listing);
    res.status(201).json(listing);
  });

  app.patch('/listings/:id', writer, find, json, (req, res) => {
    if (!owns(req.user, req.listing.provider)) return fail(res, 403, 'not your listing');
    const errors = validate(req.body, true);
    if (errors.length) return fail(res, 400, 'validation failed', errors);
    if (req.body.provider && !owns(req.user, req.body.provider)) return fail(res, 403, 'cannot transfer a listing');
    Object.assign(req.listing, req.body);
    res.json(req.listing);
  });

  app.delete('/listings/:id', auth('admin'), find, (req, res) => {
    listings.splice(listings.indexOf(req.listing), 1);
    res.status(204).end();
  });

  app.use((req, res) => fail(res, 404, 'route not found'));
  app.use((err, req, res, next) =>
    fail(res, err.status || 500, err.status ? 'invalid request body' : 'server error'));
  return app;
}
module.exports = { createApp };
