const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { deleteStoredFiles } = require('../lib/filesystem');
const {
  getOwnedFolder,
  getFolderSubtreeIds,
  isFolderDescendant,
} = require('../lib/folders');
const { prisma } = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');
const { buildDriveRedirect } = require('../lib/redirects');
const { getShareUrl, parseDuration } = require('../lib/shares');

const router = express.Router();

function sendHtmlError(res, folderId, message, statusCode = 400) {
  if (res.req.accepts('html')) {
    return res.redirect(buildDriveRedirect(folderId, { error: message }));
  }

  return res.status(statusCode).json({ error: message });
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const parentId = req.query.parentId || null;

    if (parentId) {
      const parentFolder = await getOwnedFolder(req.user.id, parentId);

      if (!parentFolder) {
        return res.status(404).json({ error: 'Parent folder not found.' });
      }
    }

    const folders = await prisma.folder.findMany({
      where: {
        userId: req.user.id,
        parentId,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        parentId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.json({ folders });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const folder = await prisma.folder.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
      include: {
        children: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        files: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            size: true,
            createdAt: true,
          },
        },
      },
    });

    if (!folder) {
      return res.status(404).json({ error: 'Folder not found.' });
    }

    return res.json({ folder });
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const name = req.body.name?.trim();
    const parentId = req.body.parentId || null;

    if (!name) {
      return sendHtmlError(res, parentId, 'Folder name is required.');
    }

    if (parentId) {
      const parentFolder = await getOwnedFolder(req.user.id, parentId);

      if (!parentFolder) {
        return sendHtmlError(res, parentId, 'Parent folder not found.', 404);
      }
    }

    const folder = await prisma.folder.create({
      data: {
        name,
        userId: req.user.id,
        parentId,
      },
    });

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(parentId, { success: 'Folder created.' }));
    }

    return res.status(201).json({ folder });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/share', requireAuth, async (req, res, next) => {
  try {
    const folder = await getOwnedFolder(req.user.id, req.params.id);

    if (!folder) {
      return res.status(404).json({ error: 'Folder not found.' });
    }

    const durationMs = parseDuration(req.body.duration);

    if (!durationMs) {
      const message = 'Invalid duration. Use formats like 1d, 10d, or 24h.';

      if (req.accepts('html')) {
        return res.redirect(`/folder/${folder.id}/share?error=${encodeURIComponent(message)}`);
      }

      return res.status(400).json({ error: message });
    }

    const share = await prisma.folderShare.create({
      data: {
        id: uuidv4(),
        folderId: folder.id,
        userId: req.user.id,
        expiresAt: new Date(Date.now() + durationMs),
      },
    });

    const shareUrl = getShareUrl(req, share.id);

    if (req.accepts('html')) {
      return res.redirect(`/folder/${folder.id}/share?link=${encodeURIComponent(shareUrl)}&expiresAt=${encodeURIComponent(share.expiresAt.toISOString())}`);
    }

    return res.status(201).json({
      share: {
        id: share.id,
        url: shareUrl,
        expiresAt: share.expiresAt,
        folderId: share.folderId,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const folder = await getOwnedFolder(req.user.id, req.params.id);

    if (!folder) {
      return res.status(404).json({ error: 'Folder not found.' });
    }

    const name = req.body.name?.trim();
    const parentId = req.body.parentId === undefined ? undefined : (req.body.parentId || null);

    if (!name && parentId === undefined) {
      return sendHtmlError(res, folder.parentId, 'Nothing to update.');
    }

    if (parentId !== undefined && parentId === folder.id) {
      return sendHtmlError(res, folder.parentId, 'A folder cannot be moved into itself.');
    }

    if (parentId !== undefined && parentId) {
      const destinationFolder = await getOwnedFolder(req.user.id, parentId);

      if (!destinationFolder) {
        return sendHtmlError(res, folder.parentId, 'Destination folder not found.', 404);
      }

      if (await isFolderDescendant(parentId, folder.id)) {
        return sendHtmlError(res, folder.parentId, 'A folder cannot be moved into one of its subfolders.');
      }
    }

    const updatedFolder = await prisma.folder.update({
      where: { id: folder.id },
      data: {
        ...(name ? { name } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
      },
    });

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(updatedFolder.parentId, { success: 'Folder updated.' }));
    }

    return res.json({ folder: updatedFolder });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const folder = await getOwnedFolder(req.user.id, req.params.id);

    if (!folder) {
      return res.status(404).json({ error: 'Folder not found.' });
    }

    const subtreeIds = await getFolderSubtreeIds(folder.id);
    const filesToDelete = await prisma.file.findMany({
      where: {
        folderId: { in: subtreeIds },
      },
      select: { path: true },
    });

    await prisma.folder.delete({
      where: { id: folder.id },
    });

    await deleteStoredFiles(filesToDelete.map((file) => file.path));

    if (req.accepts('html')) {
      return res.redirect(buildDriveRedirect(folder.parentId, { success: 'Folder deleted.' }));
    }

    return res.json({ message: 'Folder deleted.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
