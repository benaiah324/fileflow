const { prisma } = require('./prisma');

async function getOwnedFolder(userId, folderId) {
  if (!folderId) {
    return null;
  }

  return prisma.folder.findFirst({
    where: {
      id: folderId,
      userId,
    },
  });
}

async function getFolderSubtreeIds(folderId) {
  const folderIds = [folderId];
  let queue = [folderId];

  while (queue.length > 0) {
    const children = await prisma.folder.findMany({
      where: { parentId: { in: queue } },
      select: { id: true },
    });

    queue = children.map((child) => child.id);
    folderIds.push(...queue);
  }

  return folderIds;
}

async function isFolderDescendant(folderId, potentialAncestorId) {
  if (folderId === potentialAncestorId) {
    return true;
  }

  let currentId = folderId;

  while (currentId) {
    const folder = await prisma.folder.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });

    if (!folder || !folder.parentId) {
      return false;
    }

    if (folder.parentId === potentialAncestorId) {
      return true;
    }

    currentId = folder.parentId;
  }

  return false;
}

async function getFolderBreadcrumbs(userId, folderId) {
  const breadcrumbs = [];
  let currentId = folderId;

  while (currentId) {
    const folder = await prisma.folder.findFirst({
      where: {
        id: currentId,
        userId,
      },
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
    currentId = folder.parentId;
  }

  return breadcrumbs;
}

module.exports = {
  getOwnedFolder,
  getFolderSubtreeIds,
  isFolderDescendant,
  getFolderBreadcrumbs,
};
