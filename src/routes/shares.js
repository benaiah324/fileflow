const express = require("express");
const { escapeHtml, formatFileSize, pageLayout } = require("../lib/html");
const {
  getActiveShare,
  getSharedFile,
  getSharedFolderContents,
} = require("../lib/shares");

const router = express.Router();

function renderSharePage(share, contents, user = null) {
  const { folders, files, breadcrumbs } = contents;
  const token = share.id;

  const breadcrumbHtml = [
    `<a href="/share/${escapeHtml(token)}">${escapeHtml(share.folder.name)}</a>`,
    ...breadcrumbs
      .filter((folder) => folder.id !== share.folder.id)
      .map(
        (folder) =>
          `<a href="/share/${escapeHtml(token)}?folderId=${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</a>`,
      ),
  ].join(" <span>/</span> ");

  const folderRows = folders.length
    ? folders
        .map(
          (folder) => `
        <tr>
          <td>
            <a class="folder-link" href="/share/${escapeHtml(token)}?folderId=${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</a>
          </td>
          <td>${escapeHtml(folder.createdAt.toLocaleString())}</td>
        </tr>
      `,
        )
        .join("")
    : '<tr><td colspan="2" class="empty">No subfolders.</td></tr>';

  const fileRows = files.length
    ? files
        .map(
          (file) => `
        <tr>
          <td>${escapeHtml(file.originalName)}</td>
          <td>${escapeHtml(formatFileSize(file.size))}</td>
          <td>${escapeHtml(file.createdAt.toLocaleString())}</td>
          <td>
            <a class="button secondary" href="/share/${escapeHtml(token)}/files/${escapeHtml(file.id)}/download">Download</a>
          </td>
        </tr>
      `,
        )
        .join("")
    : '<tr><td colspan="4" class="empty">No files in this folder.</td></tr>';

  const body = `
    <div class="card">
      <h1>Shared folder</h1>
      <p>Viewing <strong>${escapeHtml(share.folder.name)}</strong>. This link expires ${escapeHtml(share.expiresAt.toLocaleString())}.</p>
      <nav class="breadcrumbs">${breadcrumbHtml}</nav>

      <h2 class="section-title">Folders</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          ${folderRows}
        </tbody>
      </table>

      <h2 class="section-title">Files</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Size</th>
            <th>Uploaded</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${fileRows}
        </tbody>
      </table>
    </div>
  `;

  return pageLayout(`Shared: ${share.folder.name}`, body, user);
}

router.get("/:token", async (req, res, next) => {
  try {
    const share = await getActiveShare(req.params.token);

    if (!share) {
      if (req.accepts("html")) {
        return res
          .status(404)
          .type("html")
          .send(
            pageLayout(
              "Share expired",
              `
          <div class="card">
            <h1>Link not available</h1>
            <p>This share link was not found or has expired.</p>
          </div>
        `,
            ),
          );
      }

      return res
        .status(404)
        .json({ error: "Share link not found or expired." });
    }

    const folderId = req.query.folderId || null;
    const contents = await getSharedFolderContents(share, folderId);

    if (!contents) {
      if (req.accepts("html")) {
        return res
          .status(404)
          .type("html")
          .send(
            pageLayout(
              "Not found",
              `
          <div class="card">
            <h1>Folder not found</h1>
            <p>This folder is not part of the shared link.</p>
          </div>
        `,
            ),
          );
      }

      return res.status(404).json({ error: "Folder not found in this share." });
    }

    if (req.accepts("html")) {
      return res.type("html").send(renderSharePage(share, contents, req.user));
    }

    return res.json({
      share: {
        id: share.id,
        expiresAt: share.expiresAt,
        rootFolder: share.folder,
      },
      ...contents,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/:token/files/:fileId/download", async (req, res, next) => {
  try {
    const share = await getActiveShare(req.params.token);

    if (!share) {
      return res
        .status(404)
        .json({ error: "Share link not found or expired." });
    }

    const file = await getSharedFile(share, req.params.fileId);

    if (!file) {
      return res.status(404).json({ error: "File not found in this share." });
    }

    if (file.url) {
      return res.redirect(file.url);
    }

    return res.download(file.path, file.originalName);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
