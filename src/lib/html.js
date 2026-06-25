function formatFileSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function pageLayout(title, body, user = null) {
  const displayName = user?.name || user?.email || "User";
  const userInitial = displayName.charAt(0).toUpperCase();

  const navHtml = user
    ? `
      <div class="nav-user">
        <div class="nav-avatar">${escapeHtml(userInitial)}</div>
        <div class="nav-user-meta">
          <strong>${escapeHtml(displayName)}</strong>
          <span>Signed in</span>
        </div>
      </div>
      <div class="nav-links">
        <a href="/drive" class="active">My Drive</a>
        <form class="nav-form" method="POST" action="/auth/logout">
          <button type="submit">Sign out</button>
        </form>
      </div>
    `
    : `
      <div class="nav-links">
        <a href="/" class="active">Home</a>
        <a href="/login">Sign in</a>
        <a href="/signup">Create account</a>
      </div>
    `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, "Segoe UI", system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top left, #f8fbff 0%, #eef4ff 38%, #f7f9fc 100%);
      color: #14213d;
    }
    .top-nav {
      background: linear-gradient(135deg, #102a43 0%, #2563eb 100%);
      color: #fff;
      box-shadow: 0 14px 35px rgba(37, 99, 235, 0.2);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .top-nav-inner {
      max-width: 1120px;
      margin: 0 auto;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .top-nav-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      letter-spacing: 0.02em;
      font-size: 1.05rem;
    }
    .brand-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.18);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.2);
      font-size: 1rem;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .nav-links a, .nav-form button {
      color: #fff;
      text-decoration: none;
      padding: 8px 12px;
      border-radius: 999px;
      font-weight: 600;
      border: 0;
      cursor: pointer;
      background: transparent;
      font: inherit;
      transition: background 0.2s ease, transform 0.2s ease;
    }
    .nav-links a:hover, .nav-links a.active, .nav-form button:hover {
      background: rgba(255, 255, 255, 0.16);
      transform: translateY(-1px);
    }
    .nav-user {
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(255, 255, 255, 0.13);
      padding: 8px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(4px);
    }
    .nav-avatar {
      width: 34px;
      height: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: #fff;
      color: #1d4ed8;
      font-weight: 700;
    }
    .nav-user-meta {
      display: flex;
      flex-direction: column;
      line-height: 1.1;
    }
    .nav-user-meta span {
      font-size: 0.75rem;
      opacity: 0.8;
      margin-top: 2px;
    }
    .container {
      max-width: 1120px;
      margin: 32px auto 48px;
      padding: 0 16px;
    }
    .card {
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid #dbeafe;
      border-radius: 18px;
      padding: 24px;
      box-shadow: 0 18px 45px rgba(15, 23, 42, 0.08);
      backdrop-filter: blur(8px);
    }
    h1 { margin: 0 0 8px; font-size: 1.6rem; color: #0f172a; }
    p { margin: 0 0 16px; color: #475569; line-height: 1.55; }
    label { display: block; font-weight: 600; margin-bottom: 8px; }
    input[type="email"],
    input[type="password"],
    input[type="text"] {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #dadce0;
      border-radius: 8px;
      margin-bottom: 16px;
      font: inherit;
    }
    input[type="file"] {
      width: 100%;
      margin-bottom: 16px;
    }
    button, .button {
      display: inline-block;
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 10px 16px;
      font: inherit;
      cursor: pointer;
      text-decoration: none;
      box-shadow: 0 8px 18px rgba(37, 99, 235, 0.2);
    }
    button.secondary, .button.secondary {
      background: #fff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      box-shadow: none;
    }
    .message {
      padding: 12px 14px;
      border-radius: 8px;
      margin-bottom: 16px;
    }
    .message.success {
      background: #e6f4ea;
      color: #137333;
    }
    .message.error {
      background: #fce8e6;
      color: #c5221f;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 24px;
    }
    th, td {
      text-align: left;
      padding: 12px 8px;
      border-bottom: 1px solid #e8eaed;
      font-size: 0.95rem;
    }
    th { color: #5f6368; font-weight: 600; }
    .empty {
      padding: 16px 0;
      color: #5f6368;
    }
    .auth-footer {
      margin-top: 16px;
      color: #5f6368;
      font-size: 0.95rem;
    }
    .auth-footer a {
      color: #1a73e8;
      text-decoration: none;
    }
    .auth-footer a:hover {
      text-decoration: underline;
    }
    .breadcrumbs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
      color: #5f6368;
      font-size: 0.95rem;
    }
    .breadcrumbs a {
      color: #1a73e8;
      text-decoration: none;
    }
    .breadcrumbs a:hover {
      text-decoration: underline;
    }
    .section-title {
      margin: 24px 0 8px;
      font-size: 1rem;
      color: #5f6368;
    }
    .inline-form {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .inline-form input[type="text"] {
      flex: 1;
      min-width: 180px;
      margin-bottom: 0;
    }
    .row-actions {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .row-actions form {
      display: inline;
    }
    .row-actions button {
      padding: 6px 10px;
      font-size: 0.85rem;
    }
    .folder-link, .file-link {
      color: #1a73e8;
      text-decoration: none;
      font-weight: 600;
    }
    .folder-link:hover, .file-link:hover {
      text-decoration: underline;
    }
    .details-list {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .details-list li {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 0;
      border-bottom: 1px solid #e8eaed;
    }
    .details-list span:first-child {
      color: #5f6368;
      font-weight: 600;
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 24px;
    }
    .share-link {
      width: 100%;
      font-family: monospace;
      font-size: 0.9rem;
    }
  </style>
</head>
<body>
  <nav class="top-nav">
    <div class="top-nav-inner">
      <div class="top-nav-brand">
        <span class="brand-mark">📁</span>
        <span>FileFlow</span>
      </div>
      ${navHtml}
    </div>
  </nav>
  <div class="container">
    ${body}
  </div>
</body>
</html>`;
}

module.exports = {
  formatFileSize,
  escapeHtml,
  pageLayout,
};
