import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, extname, basename, relative } from 'path';

/**
 * Scans a WPEP project directory for pages, assets, styles, and config.
 */

/**
 * Load and parse site.config.json from the project root.
 * @param {string} projectDir - Absolute path to the WPEP project
 * @returns {object} Parsed config object
 * @throws {Error} If config file is missing or malformed
 */
export function loadSiteConfig(projectDir) {
  const configPath = join(projectDir, 'site.config.json');
  if (!existsSync(configPath)) {
    throw new Error(`site.config.json not found in ${projectDir}`);
  }
  try {
    const raw = readFileSync(configPath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse site.config.json: ${err.message}`);
  }
}

/**
 * Find all HTML page files in the project's pages/ directory.
 * @param {string} projectDir - Absolute path to the WPEP project
 * @returns {Array<{filename: string, filepath: string}>}
 */
export function findPages(projectDir) {
  const pagesDir = join(projectDir, 'pages');
  if (!existsSync(pagesDir)) {
    return [];
  }
  return readdirSync(pagesDir)
    .filter(f => extname(f).toLowerCase() === '.html')
    .map(f => ({
      filename: f,
      filepath: join(pagesDir, f),
      name: basename(f, '.html')
    }));
}

/**
 * Find all CSS files in the project's styles/ directory.
 * @param {string} projectDir - Absolute path to the WPEP project
 * @returns {Array<{filename: string, filepath: string}>}
 */
export function findStylesheets(projectDir) {
  const stylesDir = join(projectDir, 'styles');
  if (!existsSync(stylesDir)) {
    return [];
  }
  return readdirSync(stylesDir)
    .filter(f => extname(f).toLowerCase() === '.css')
    .map(f => ({
      filename: f,
      filepath: join(stylesDir, f)
    }));
}

/**
 * Find all image/media files in the project's assets/ directory (recursive).
 * @param {string} projectDir - Absolute path to the WPEP project
 * @returns {Array<{filename: string, filepath: string, relativePath: string}>}
 */
export function findAssets(projectDir) {
  const assetsDir = join(projectDir, 'assets');
  if (!existsSync(assetsDir)) {
    return [];
  }

  const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.avif', '.ico']);
  const results = [];

  function scanDir(dir) {
    const entries = readdirSync(dir);
    for (const entry of entries) {
      const fullPath = join(dir, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        scanDir(fullPath);
      } else if (imageExtensions.has(extname(entry).toLowerCase())) {
        results.push({
          filename: entry,
          filepath: fullPath,
          relativePath: relative(projectDir, fullPath)
        });
      }
    }
  }

  scanDir(assetsDir);
  return results;
}

/**
 * Build a page configuration map from site.config.json pages entries.
 * Falls back to sensible defaults for pages not listed in config.
 * @param {object} config - Parsed site.config.json
 * @param {Array<{filename: string}>} pages - Found page files
 * @returns {Map<string, {title: string, slug: string, template: string}>}
 */
export function buildPageMap(config, pages) {
  const configPages = config.pages || {};
  const map = new Map();

  for (const page of pages) {
    const configEntry = configPages[page.filename] || {};
    const name = basename(page.filename, '.html');
    map.set(page.filename, {
      title: configEntry.title || name.charAt(0).toUpperCase() + name.slice(1),
      slug: configEntry.slug || (name === 'index' ? 'home' : name),
      template: configEntry.template || config.settings?.pageTemplate || 'elementor_header_footer'
    });
  }

  return map;
}
