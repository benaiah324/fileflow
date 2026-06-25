const fs = require('fs/promises');

async function deleteStoredFile(filePath) {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

async function deleteStoredFiles(filePaths) {
  await Promise.all(filePaths.map((filePath) => deleteStoredFile(filePath)));
}

module.exports = { deleteStoredFile, deleteStoredFiles };
