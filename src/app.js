const cookieParser = require('cookie-parser');
const cors = require('cors');
const express = require('express');
const multer = require('multer');
const passport = require('./config/passport');
const { createSessionMiddleware } = require('./config/session');
const authRoutes = require('./routes/auth');
const fileRoutes = require('./routes/files');
const folderRoutes = require('./routes/folders');
const shareRoutes = require('./routes/shares');
const pageRoutes = require('./routes/pages');
const { buildDriveRedirect } = require('./lib/redirects');

const app = express();

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, _res, next) => {
  if (req.body?._method) {
    req.method = req.body._method.toUpperCase();
    delete req.body._method;
  }
  next();
});
app.use(cookieParser());
app.use(createSessionMiddleware());
app.use(passport.initialize());
app.use(passport.session());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/folders', folderRoutes);
app.use('/share', shareRoutes);
app.use('/files', fileRoutes);
app.use('/', pageRoutes);

app.use((error, req, res, _next) => {
  console.error(error);

  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'File is too large. Maximum size is 50 MB.'
      : error.message;

    if (req.accepts('html')) {
      const folderId = req.body?.folderId || req.query?.folderId || null;
      return res.redirect(buildDriveRedirect(folderId, { error: message }));
    }

    return res.status(400).json({ error: message });
  }

  if (req.accepts('html')) {
    return res.redirect(buildDriveRedirect(null, { error: 'Internal server error.' }));
  }

  res.status(500).json({ error: 'Internal server error.' });
});

module.exports = app;
