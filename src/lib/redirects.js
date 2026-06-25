function buildDriveRedirect(folderId, params = {}) {
  const searchParams = new URLSearchParams(params);

  if (folderId) {
    searchParams.set('folderId', folderId);
  }

  const query = searchParams.toString();
  return query ? `/drive?${query}` : '/drive';
}

module.exports = { buildDriveRedirect };
