const { prisma } = require('./prisma');

async function getOwnedFile(userId, fileId) {
  return prisma.file.findFirst({
    where: {
      id: fileId,
      userId,
    },
  });
}

module.exports = { getOwnedFile };
