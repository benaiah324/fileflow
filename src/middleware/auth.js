function requireAuth(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }

  if (req.accepts('html')) {
    return res.redirect(`/login?redirect=${encodeURIComponent(req.originalUrl)}`);
  }

  return res.status(401).json({ error: 'Authentication required.' });
}

function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  const { password, ...safeUser } = user;
  return safeUser;
}

module.exports = { requireAuth, sanitizeUser };
