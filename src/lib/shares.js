const { getFolderSubtreeIds } = require('./folders');
const { prisma } = require('./prisma');

const DURATION_PATTERN = /^(\d+)([dhm])$/i;

function parseDuration(duration) {
  if (!duration || typeof duration !== 'string') {
    return null;
  }

  const match = DURATION_PATTERN.exec(duration.trim());

  if (!match) {
    return null;
  }

  const value = Number.parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  if (value <= 0) {
    return null;
  }

  const multipliers = {
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
}

function getShareUrl(req, token) {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/share/${token}`;
}

async function getActiveShare(token) {
  const share = await prisma.folderShare.findUnique({
    where: { id: token },
    include: {
      folder: {
        select: {
          id: true,
          name: true,
          userId: true,
        },
      },
    },
  });

  if (!share) {
    return null;
  }

  if (share.expiresAt <= new Date()) {
    return null;
  }

  return share;
}

async function isFolderWithinShare(folderId, shareRootFolderId) {
  const subtreeIds = await getFolderSubtreeIds(shareRootFolderId);
  return subtreeIds.includes(folderId);
}

async function getShareBreadcrumbs(shareRootFolderId, folderId) {
  const breadcrumbs = [];
  let currentId = folderId;

  while (currentId) {
    const folder = await prisma.folder.findUnique({
      where: { id: currentId },
      select: {
        id: true,
        name: true,
        parentId: true,
      },
    });

    if (!folder) {
      break;
    }

    breadcrumbs.unshift(folder);

    if (folder.id === shareRootFolderId) {
      break;
    }

    currentId = folder.parentId;
  }

  return breadcrumbs;
}

async function getSharedFolderContents(share, folderId) {
  const targetFolderId = folderId || share.folderId;

  if (!(await isFolderWithinShare(targetFolderId, share.folderId))) {
    return null;
  }

  const [folders, files, breadcrumbs] = await Promise.all([
    prisma.folder.findMany({
      where: { parentId: targetFolderId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    }),
    prisma.file.findMany({
      where: { folderId: targetFolderId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        createdAt: true,
      },
    }),
    getShareBreadcrumbs(share.folderId, targetFolderId),
  ]);

  return {
    folderId: targetFolderId,
    folders,
    files,
    breadcrumbs,
  };
}

async function getSharedFile(share, fileId) {
  const file = await prisma.file.findUnique({
    where: { id: fileId },
  });

  if (!file || !file.folderId) {
    return null;
  }

  if (!(await isFolderWithinShare(file.folderId, share.folderId))) {
    return null;
  }

  return file;
}

module.exports = {
  parseDuration,
  getShareUrl,
  getActiveShare,
  isFolderWithinShare,
  getShareBreadcrumbs,
  getSharedFolderContents,
  getSharedFile,
};
