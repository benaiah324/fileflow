const bcrypt = require('bcryptjs');
const express = require('express');
const passport = require('../config/passport');
const { prisma } = require('../lib/prisma');
const { requireAuth, sanitizeUser } = require('../middleware/auth');

const router = express.Router();
const SALT_ROUNDS = 12;

router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body;
    const redirectTo = req.body.redirect || req.query.redirect || '/drive';

    if (!email || !password) {
      const message = 'Email and password are required.';

      if (req.accepts('html')) {
        return res.redirect(`/signup?redirect=${encodeURIComponent(redirectTo)}&error=${encodeURIComponent(message)}`);
      }

      return res.status(400).json({ error: message });
    }

    if (password.length < 8) {
      const message = 'Password must be at least 8 characters.';

      if (req.accepts('html')) {
        return res.redirect(`/signup?redirect=${encodeURIComponent(redirectTo)}&error=${encodeURIComponent(message)}`);
      }

      return res.status(400).json({ error: message });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
      const message = 'An account with this email already exists.';

      if (req.accepts('html')) {
        return res.redirect(`/signup?redirect=${encodeURIComponent(redirectTo)}&error=${encodeURIComponent(message)}`);
      }

      return res.status(409).json({ error: message });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: name || null,
      },
    });

    req.login(user, (error) => {
      if (error) {
        return next(error);
      }

      if (req.accepts('html')) {
        return res.redirect(redirectTo);
      }

      return res.status(201).json({ user: sanitizeUser(user) });
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', (req, res, next) => {
  passport.authenticate('local', (error, user, info) => {
    if (error) {
      return next(error);
    }

    if (!user) {
      const message = info?.message || 'Invalid email or password.';
      const redirectTo = req.body.redirect || req.query.redirect;

      if (redirectTo && req.accepts('html')) {
        return res.redirect(`/login?redirect=${encodeURIComponent(redirectTo)}&error=${encodeURIComponent(message)}`);
      }

      return res.status(401).json({ error: message });
    }

    req.login(user, (loginError) => {
      if (loginError) {
        return next(loginError);
      }

      const redirectTo = req.body.redirect || req.query.redirect;

      if (redirectTo && req.accepts('html')) {
        return res.redirect(redirectTo);
      }

      return res.json({ user: sanitizeUser(user) });
    });
  })(req, res, next);
});

router.post('/logout', requireAuth, (req, res, next) => {
  req.logout((error) => {
    if (error) {
      return next(error);
    }

    req.session.destroy((destroyError) => {
      if (destroyError) {
        return next(destroyError);
      }

      res.clearCookie('connect.sid');

      if (req.accepts('html')) {
        return res.redirect('/login');
      }

      return res.json({ message: 'Logged out successfully.' });
    });
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
