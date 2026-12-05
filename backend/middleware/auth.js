// JWT authentication middleware.
const jwt = require('jsonwebtoken');

// Checks the "Authorization: Bearer <token>" header and sets req.user = { id, role, name }.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in first.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only.' });
    next();
  });
}

// Allows the customer whose id is in the URL, or an admin.
function selfOrAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role === 'admin' || String(req.user.id) === String(req.params.id)) return next();
    res.status(403).json({ error: 'You can only access your own account.' });
  });
}

module.exports = { requireAuth, requireAdmin, selfOrAdmin };
