const express = require("express");
const { getFolderBreadcrumbs, getOwnedFolder } = require("../lib/folders");
const { getOwnedFile } = require("../lib/files");
const { escapeHtml, formatFileSize, pageLayout } = require("../lib/html");
const { prisma } = require("../lib/prisma");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.get("/signup", (req, res) => {
  const redirectTo = req.query.redirect || "/drive";
  const error = req.query.error
    ? `<div class="message error">${escapeHtml(req.query.error)}</div>`
    : "";

  const body = `
    <div class="card">
      <h1>Create account</h1>
      <p>Sign up to start uploading files to your drive.</p>
      ${error}
      <form method="POST" action="/auth/register">
        <input type="hidden" name="redirect" value="${escapeHtml(redirectTo)}">
        <label for="name">Name</label>
        <input id="name" name="name" type="text" autocomplete="name">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required autocomplete="email">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required autocomplete="new-password" minlength="8">
        <button type="submit">Create account</button>
      </form>
      <p class="auth-footer">Already have an account? <a href="/login?redirect=${encodeURIComponent(redirectTo)}">Sign in</a></p>
    </div>
  `;

  res.type("html").send(pageLayout("Sign up", body, req.user));
});

router.get("/login", (req, res) => {
  const redirectTo = req.query.redirect || "/drive";
  const error = req.query.error
    ? `<div class="message error">${escapeHtml(req.query.error)}</div>`
    : "";

  const body = `
    <div class="card">
      <h1>Sign in</h1>
      <p>Log in to upload files to your drive.</p>
      ${error}
      <form method="POST" action="/auth/login">
        <input type="hidden" name="redirect" value="${escapeHtml(redirectTo)}">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required autocomplete="email">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required autocomplete="current-password">
        <button type="submit">Sign in</button>
      </form>
      <p class="auth-footer">Don't have an account? <a href="/signup?redirect=${encodeURIComponent(redirectTo)}">Sign up</a></p>
    </div>
  `;

  res.type("html").send(pageLayout("Sign in", body, req.user));
});

router.get("/drive", requireAuth, async (req, res, next) => {
  try {
    const folderId = req.query.folderId || null;

    if (folderId) {
      const currentFolder = await getOwnedFolder(req.user.id, folderId);

      if (!currentFolder) {
        return res.redirect("/drive?error=Folder+not+found");
      }
    }

    const [folders, files, breadcrumbs] = await Promise.all([
      prisma.folder.findMany({
        where: {
          userId: req.user.id,
          parentId: folderId,
        },
        orderBy: { name: "asc" },
      }),
      prisma.file.findMany({
        where: {
          userId: req.user.id,
          folderId,
        },
        orderBy: { createdAt: "desc" },
      }),
      folderId
        ? getFolderBreadcrumbs(req.user.id, folderId)
        : Promise.resolve([]),
    ]);

    const successMessage = req.query.success
      ? `<div class="message success">${escapeHtml(req.query.success)}</div>`
      : "";
    const errorMessage = req.query.error
      ? `<div class="message error">${escapeHtml(req.query.error)}</div>`
      : "";

    const breadcrumbHtml = [
      '<a href="/drive">My Drive</a>',
      ...breadcrumbs.map(
        (folder) =>
          `<a href="/drive?folderId=${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</a>`,
      ),
    ].join(" <span>/</span> ");

    const folderRows = folders.length
      ? folders
          .map(
            (folder) => `
          <tr>
            <td>
              <a class="folder-link" href="/drive?folderId=${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</a>
            </td>
            <td>${escapeHtml(folder.createdAt.toLocaleString())}</td>
            <td>
              <div class="row-actions">
                <form class="inline-form" method="POST" action="/folders/${escapeHtml(folder.id)}">
                  <input type="hidden" name="_method" value="PATCH">
                  <input type="text" name="name" value="${escapeHtml(folder.name)}" required>
                  <button type="submit" class="secondary">Rename</button>
                </form>
                <form method="POST" action="/folders/${escapeHtml(folder.id)}">
                  <input type="hidden" name="_method" value="DELETE">
                  <button type="submit" class="secondary">Delete</button>
                </form>
                <a class="button secondary" href="/folder/${escapeHtml(folder.id)}/share">Share</a>
              </div>
            </td>
          </tr>
        `,
          )
          .join("")
      : '<tr><td colspan="3" class="empty">No folders here yet.</td></tr>';

    const fileRows = files.length
      ? files
          .map(
            (file) => `
          <tr>
            <td>
              <a class="file-link" href="/file/${escapeHtml(file.id)}">${escapeHtml(file.originalName)}</a>
            </td>
            <td>${escapeHtml(formatFileSize(file.size))}</td>
            <td>${escapeHtml(file.createdAt.toLocaleString())}</td>
            <td>
              <form method="POST" action="/files/${escapeHtml(file.id)}">
                <input type="hidden" name="_method" value="DELETE">
                <button type="submit" class="secondary">Delete</button>
              </form>
            </td>
          </tr>
        `,
          )
          .join("")
      : '<tr><td colspan="4" class="empty">No files in this folder.</td></tr>';

    const folderIdField = folderId
      ? `<input type="hidden" name="folderId" value="${escapeHtml(folderId)}">`
      : "";
    const createFolderParentField = folderId
      ? `<input type="hidden" name="parentId" value="${escapeHtml(folderId)}">`
      : "";

    const shareCurrentFolder = folderId
      ? `<div class="actions"><a class="button secondary" href="/folder/${escapeHtml(folderId)}/share">Share this folder</a></div>`
      : "";

    const body = `
      <div class="card">
        <div class="toolbar">
          <div>
            <h1>My Drive</h1>
            <p>Signed in as ${escapeHtml(req.user.email)}</p>
          </div>
          <form method="POST" action="/auth/logout">
            <button type="submit" class="secondary">Sign out</button>
          </form>
        </div>
        <nav class="breadcrumbs">${breadcrumbHtml}</nav>
        ${successMessage}
        ${errorMessage}
        ${shareCurrentFolder}

        <h2 class="section-title">Create folder</h2>
        <form class="inline-form" method="POST" action="/folders">
          ${createFolderParentField}
          <input type="text" name="name" placeholder="New folder name" required>
          <button type="submit">Create folder</button>
        </form>

        <h2 class="section-title">Upload file</h2>
        <form method="POST" action="/files/upload" enctype="multipart/form-data">
          ${folderIdField}
          <label for="file">Choose a file</label>
          <input id="file" name="file" type="file" required>
          <button type="submit">Upload</button>
        </form>

        <h2 class="section-title">Folders</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Created</th>
              <th>Actions</th>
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

    res.type("html").send(pageLayout("My Drive", body, req.user));
  } catch (error) {
    next(error);
  }
});

router.get("/folder/:id/share", requireAuth, async (req, res, next) => {
  try {
    const folder = await getOwnedFolder(req.user.id, req.params.id);

    if (!folder) {
      return res
        .status(404)
        .type("html")
        .send(
          pageLayout(
            "Folder not found",
            `
        <div class="card">
          <h1>Folder not found</h1>
          <p>This folder does not exist or you do not have access to it.</p>
          <div class="actions">
            <a class="button" href="/drive">Back to My Drive</a>
          </div>
        </div>
      `,
          ),
        );
    }

    const errorMessage = req.query.error
      ? `<div class="message error">${escapeHtml(req.query.error)}</div>`
      : "";

    const shareLinkBlock = req.query.link
      ? `
        <div class="message success">
          Share link created. Anyone with this link can view the folder and its contents until it expires.
        </div>
        <label for="share-link">Share link</label>
        <input id="share-link" class="share-link" type="text" readonly value="${escapeHtml(req.query.link)}">
        <p>Expires: ${escapeHtml(new Date(req.query.expiresAt).toLocaleString())}</p>
      `
      : "";

    const backHref = folder.parentId
      ? `/drive?folderId=${encodeURIComponent(folder.parentId)}`
      : "/drive";

    const body = `
      <div class="card">
        <h1>Share folder</h1>
        <p>Share <strong>${escapeHtml(folder.name)}</strong> and all of its contents with a link.</p>
        ${errorMessage}
        ${shareLinkBlock}
        <form method="POST" action="/folders/${escapeHtml(folder.id)}/share">
          <label for="duration">Link duration</label>
          <input id="duration" name="duration" type="text" list="duration-options" placeholder="e.g. 1d, 10d, 24h" required>
          <datalist id="duration-options">
            <option value="1d"></option>
            <option value="7d"></option>
            <option value="10d"></option>
            <option value="30d"></option>
          </datalist>
          <p>Use d for days, h for hours, or m for minutes (e.g. 1d, 10d, 24h).</p>
          <div class="actions">
            <button type="submit">Generate share link</button>
            <a class="button secondary" href="${backHref}">Back to folder</a>
          </div>
        </form>
      </div>
    `;

    res.type("html").send(pageLayout(`Share ${folder.name}`, body, req.user));
  } catch (error) {
    next(error);
  }
});

router.get("/file/:id", requireAuth, async (req, res, next) => {
  try {
    const file = await getOwnedFile(req.user.id, req.params.id);

    if (!file) {
      return res
        .status(404)
        .type("html")
        .send(
          pageLayout(
            "File not found",
            `
        <div class="card">
          <h1>File not found</h1>
          <p>The file you are looking for does not exist or you do not have access to it.</p>
          <div class="actions">
            <a class="button" href="/drive">Back to My Drive</a>
          </div>
        </div>
      `,
          ),
        );
    }

    const backHref = file.folderId
      ? `/drive?folderId=${encodeURIComponent(file.folderId)}`
      : "/drive";

    const body = `
      <div class="card">
        <h1>${escapeHtml(file.originalName)}</h1>
        <p>File details</p>
        <ul class="details-list">
          <li><span>Name</span><span>${escapeHtml(file.originalName)}</span></li>
          <li><span>Size</span><span>${escapeHtml(formatFileSize(file.size))}</span></li>
          <li><span>Type</span><span>${escapeHtml(file.mimeType)}</span></li>
          <li><span>Uploaded</span><span>${escapeHtml(file.createdAt.toLocaleString())}</span></li>
        </ul>
        <div class="actions">
          <a class="button" href="/files/${escapeHtml(file.id)}/download">Download</a>
          <a class="button secondary" href="${backHref}">Back to folder</a>
        </div>
      </div>
    `;

    res.type("html").send(pageLayout(file.originalName, body, req.user));
  } catch (error) {
    next(error);
  }
});

router.get("/upload", (_req, res) => {
  res.redirect("/drive");
});

router.get("/", (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect("/drive");
  }

  return res.redirect("/signup");
});

module.exports = router;
