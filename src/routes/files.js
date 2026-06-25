const express = require('express');
const { upload } = require('../config/upload');
const { deleteStoredFile } = require('../lib/filesystem');
const { getOwnedFile } = require('../lib/files');
const { uploadFileToStorage } = require('../lib/storage');
const { getOwnedFolder } = require('../lib/folders');
const { prisma } = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');
const { buildDriveRedirect } = require('../lib/redirects');

const router = express.Router();

router.post('/upload', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const folderId = req.body.folderId || null;

    if (!req.file) {
      if (req.accepts('html')) {
        return res.redirect(buildDriveRedirect(folderId, { error: 'No file selected.' }));
      }

      return res.status(400).json({ error: 'No file provided.' });
    }

    if (folderId) {
      const folder = await getOwnedFolder(req.user.id, folderId);

      if (!folder) {
        if (req.accepts('html')) {
          return res.redirect(buildDriveRedirect(null, { error: 'Folder not found.' }));
        }

        return res.status(404).json({ error: 'Folder not found.' });
      }
    }

    const storedFile = await uploadFileToStorage(req.file, req.user.id);

    const file = await prisma.file.create({
      data: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        path: storedFile.path,
        url: storedFile.url,
        userId: req.user.id,
        folderId,
      },
    });

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(folderId, { success: 'File uploaded successfully.' }));
    }

    return res.status(201).json({
      file: {
        id: file.id,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        folderId: file.folderId,
        createdAt: file.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const folderId = req.query.folderId || null;

    if (folderId) {
      const folder = await getOwnedFolder(req.user.id, folderId);

      if (!folder) {
        return res.status(404).json({ error: 'Folder not found.' });
      }
    }

    const files = await prisma.file.findMany({
      where: {
        userId: req.user.id,
        folderId,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        folderId: true,
        createdAt: true,
      },
    });

    return res.json({ files });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const file = await getOwnedFile(req.user.id, req.params.id);

    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }

    if (file.url) {
      return res.redirect(file.url);
    }

    return res.download(file.path, file.originalName);
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const file = await getOwnedFile(req.user.id, req.params.id);

    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }

    return res.json({
      file: {
        id: file.id,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        folderId: file.folderId,
        createdAt: file.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const file = await getOwnedFile(req.user.id, req.params.id);

    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }

    const folderId = req.body.folderId === undefined ? undefined : (req.body.folderId || null);

    if (folderId) {
      const folder = await getOwnedFolder(req.user.id, folderId);

      if (!folder) {
        return res.status(404).json({ error: 'Destination folder not found.' });
      }
    }

    const updatedFile = await prisma.file.update({
      where: { id: file.id },
      data: {
        ...(folderId !== undefined ? { folderId } : {}),
      },
    });

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(updatedFile.folderId, { success: 'File moved.' }));
    }

    return res.json({ file: updatedFile });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const file = await getOwnedFile(req.user.id, req.params.id);

    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }

    await prisma.file.delete({
      where: { id: file.id },
    });

    await deleteStoredFile(file.path);

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(file.folderId, { success: 'File deleted.' }));
    }

    return res.json({ message: 'File deleted.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
