/**
 * Same logic as Code.gs normalizeVoxerResponse() for testing API response shape.
 */
function normalizeVoxerResponse(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.data)) return parsed.data;
    if (Array.isArray(parsed.messages)) return parsed.messages;
    if (Array.isArray(parsed.items)) return parsed.items;
    if (Array.isArray(parsed.rows)) return parsed.rows;
  }
  return [];
}

module.exports = { normalizeVoxerResponse };
