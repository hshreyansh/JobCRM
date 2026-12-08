const { ROLES } = require('../config/constants');

/**
 * Attach req.userRole from the `x-user-role` header (defaults to Viewer).
 */
function parseRole(req, res, next) {
  const headerRole = req.headers['x-user-role'];
  if (!headerRole) {
    req.userRole = 'Viewer';
    return next();
  }
  if (!ROLES.includes(headerRole)) {
    return res.status(400).json({ error: `Invalid role "${headerRole}". Allowed: ${ROLES.join(', ')}` });
  }
  req.userRole = headerRole;
  return next();
}

/**
 * Enforce that only a Recruiter can perform mutating actions.
 */
function requireRecruiter(req, res, next) {
  if (req.userRole !== 'Recruiter') {
    return res.status(403).json({
      error: 'Permission denied: only Recruiter role can perform this action.',
    });
  }
  return next();
}

module.exports = { parseRole, requireRecruiter };
