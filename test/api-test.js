/**
 * Fetches the Voxer cloud API and validates response shape (JSON array or wrapped).
 * Run: node test/api-test.js
 */
const config = require('./config');
const { normalizeVoxerResponse } = require('./normalize');

const TIMEOUT_MS = 15000;

async function run() {
  console.log('Fetching:', config.cloudFunctionUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(config.fullUrl, {
      signal: controller.signal,
      redirect: 'follow'
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      console.error('FAIL: Request timeout after', TIMEOUT_MS, 'ms');
      process.exit(1);
    }
    console.error('FAIL: Fetch error', err.message);
    process.exit(1);
  }
  clearTimeout(timeout);

  if (!response.ok) {
    console.error('FAIL: HTTP', response.status, await response.text().then(t => t.slice(0, 200)));
    process.exit(1);
  }

  let parsed;
  try {
    const text = await response.text();
    parsed = JSON.parse(text);
  } catch (e) {
    console.error('FAIL: Invalid JSON', e.message);
    process.exit(1);
  }

  const rows = normalizeVoxerResponse(parsed);
  if (!Array.isArray(rows)) {
    console.error('FAIL: Response is not an array and has no data/messages/items/rows');
    process.exit(1);
  }

  console.log('OK: API returned', rows.length, 'rows');
  if (rows.length > 0) {
    const first = rows[0];
    const keys = Object.keys(first);
    console.log('OK: First row keys:', keys.join(', '));
    const hasSubject = keys.some(k => k === 'Subject' || k === 'subject');
    const hasDate = keys.some(k => k === 'Date' || k === 'date');
    if (!hasSubject || !hasDate) {
      console.warn('WARN: Expected Subject and Date columns for script filtering');
    }
  }
  console.log('API test passed.');
}

run();
