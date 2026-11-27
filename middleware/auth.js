// middleware/auth.js
// Authentication and Authorization middleware functions for protected routes.

/**
 * Checks if the user has an active login session.
 * Blocks unauthenticated users from accessing cart, checkout, and orders.
 */
function requireLogin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      error: 'Authentication required. Please log in first.'
    });
  }
  next();
}

/**
 * Checks if the logged-in user has the 'admin' role.
 * Protects admin routes such as adding/editing/deleting food items and updating order status.
 */
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      error: 'Authentication required. Please log in as admin.'
    });
  }

  if (req.session.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Access denied. Admin privileges are required.'
    });
  }

  next();
}

module.exports = {
  requireLogin,
  requireAdmin
};
