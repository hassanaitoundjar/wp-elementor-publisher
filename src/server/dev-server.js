import express from 'express';
import livereload from 'livereload';
import connectLivereload from 'connect-livereload';
import { readFileSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { log } from '../utils/logger.js';
import { findPages, loadSiteConfig } from '../utils/file-scanner.js';

/**
 * Start the local development server with LiveReload.
 * Serves pages and assets from the project directory.
 *
 * @param {string} projectDir - Absolute path to the WPEP project
 * @param {number} port - Port to listen on
 */
export function createDevServer(projectDir, port = 3456) {
  const app = express();
  const pagesDir = join(projectDir, 'pages');
  const stylesDir = join(projectDir, 'styles');
  const assetsDir = join(projectDir, 'assets');

  // Load site config for dashboard
  let config;
  try {
    config = loadSiteConfig(projectDir);
  } catch {
    config = { site: { name: 'WPEP Project' }, pages: {} };
  }

  // --- LiveReload ---
  const lrServer = livereload.createServer({
    exts: ['html', 'css', 'js', 'json', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'],
    delay: 200
  });
  lrServer.watch([pagesDir, stylesDir, assetsDir]);
  app.use(connectLivereload());

  // --- Static files ---
  app.use('/styles', express.static(stylesDir));
  app.use('/assets', express.static(assetsDir));

  // --- Dashboard (root) ---
  app.get('/', (req, res) => {
    const pages = findPages(projectDir);
    const html = buildDashboardHtml(config, pages);
    res.type('html').send(html);
  });

  // --- Page routes ---
  // Serve HTML pages by name (e.g., /about → pages/about.html)
  app.get('/:pageName', (req, res) => {
    const pageName = req.params.pageName;
    const filePath = join(pagesDir, `${pageName}.html`);

    if (existsSync(filePath)) {
      let html = readFileSync(filePath, 'utf-8');
      // Rewrite stylesheet paths for dev server
      html = html.replace(/href="\.\.\/styles\//g, 'href="/styles/');
      html = html.replace(/src="\.\.\/assets\//g, 'src="/assets/');
      res.type('html').send(html);
    } else {
      res.status(404).type('html').send(build404Html(pageName));
    }
  });

  // Also serve index.html at /home and /index
  app.get('/home', (req, res) => {
    const filePath = join(pagesDir, 'index.html');
    if (existsSync(filePath)) {
      let html = readFileSync(filePath, 'utf-8');
      html = html.replace(/href="\.\.\/styles\//g, 'href="/styles/');
      html = html.replace(/src="\.\.\/assets\//g, 'src="/assets/');
      res.type('html').send(html);
    } else {
      res.status(404).send('index.html not found');
    }
  });

  const server = app.listen(port, () => {
    log.blank();
    log.header('WPEP Dev Server');
    log.blank();
    log.success(`Server running at http://localhost:${port}`);
    log.success('LiveReload active — watching for changes');
    log.blank();

    const pages = findPages(projectDir);
    log.line('Pages:');
    for (const page of pages) {
      const route = page.name === 'index' ? '/' : `/${page.name}`;
      log.line(`  http://localhost:${port}${route}`);
    }
    log.blank();
    log.subheader('Press Ctrl+C to stop');
    log.blank();
  });

  return { app, server, lrServer };
}

/**
 * Build the dashboard HTML page that lists all pages in the project.
 */
function buildDashboardHtml(config, pages) {
  const siteName = config.site?.name || 'WPEP Project';
  const pageLinks = pages.map(page => {
    const configEntry = config.pages?.[page.filename] || {};
    const title = configEntry.title || page.name;
    const slug = page.name === 'index' ? '/' : `/${page.name}`;
    return `
      <a href="${slug}" class="page-card">
        <span class="page-title">${title}</span>
        <span class="page-file">${page.filename}</span>
      </a>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WPEP Dev — ${siteName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f0f1a;
      color: #e0e0e0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .dashboard {
      max-width: 600px;
      width: 100%;
      padding: 40px 20px;
    }
    .logo {
      font-size: 14px;
      font-weight: 600;
      color: #e94560;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    h1 {
      font-size: 28px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 32px;
    }
    .pages-label {
      font-size: 12px;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 12px;
    }
    .page-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      background: #1a1a2e;
      border: 1px solid #2a2a3e;
      border-radius: 8px;
      margin-bottom: 8px;
      text-decoration: none;
      transition: all 0.15s ease;
    }
    .page-card:hover {
      background: #222240;
      border-color: #e94560;
      transform: translateX(4px);
    }
    .page-title {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
    }
    .page-file {
      font-size: 13px;
      color: #666;
      font-family: 'SF Mono', Monaco, monospace;
    }
    .footer {
      margin-top: 40px;
      font-size: 13px;
      color: #555;
      text-align: center;
    }
    .footer code {
      background: #1a1a2e;
      padding: 2px 8px;
      border-radius: 4px;
      color: #e94560;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="dashboard">
    <div class="logo">WPEP Dev Server</div>
    <h1>${siteName}</h1>
    <div class="pages-label">Pages</div>
    ${pageLinks}
    <div class="footer">
      LiveReload active · Run <code>wpep build</code> to validate · <code>Ctrl+C</code> to stop
    </div>
  </div>
</body>
</html>`;
}

/**
 * Build a 404 error page.
 */
function build404Html(pageName) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>404 — Page Not Found</title>
  <style>
    body { font-family: -apple-system, sans-serif; background: #0f0f1a; color: #e0e0e0;
           display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .msg { text-align: center; }
    h1 { font-size: 48px; color: #e94560; }
    p { color: #888; margin-top: 12px; }
    a { color: #e94560; }
  </style>
</head>
<body>
  <div class="msg">
    <h1>404</h1>
    <p><strong>${pageName}.html</strong> not found in pages/</p>
    <p><a href="/">← Back to Dashboard</a></p>
  </div>
</body>
</html>`;
}
