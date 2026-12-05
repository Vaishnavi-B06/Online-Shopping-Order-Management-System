// Shared error helpers.
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Wraps async route handlers so any thrown error reaches errorHandler.
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: 'API route not found.' });
}

// Central error handler: turns errors into clean JSON with proper status codes.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err.status) return res.status(err.status).json({ error: err.message });
  switch (err.code) {
    case 'ER_DUP_ENTRY': return res.status(409).json({ error: 'That value already exists (for example, the email or name is already used).' });
    case 'ER_ROW_IS_REFERENCED_2': return res.status(409).json({ error: 'Cannot delete this record because other records (like orders) depend on it.' });
    case 'ER_NO_REFERENCED_ROW_2': return res.status(400).json({ error: 'Invalid reference: the related record does not exist.' });
    case 'ECONNREFUSED': case 'ER_ACCESS_DENIED_ERROR': case 'ER_BAD_DB_ERROR': case 'ENOTFOUND':
      return res.status(500).json({ error: 'Database connection problem. Check the values in your .env file.' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON sent to the server.' });
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = { HttpError, asyncHandler, notFound, errorHandler };
