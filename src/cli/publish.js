/**
 * Publish Command — Full publishing pipeline:
 * Build → Upload Media → Publish Pages → Elementor Data → Report
 */

import { resolve, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { log } from '../utils/logger.js';
import { loadSiteConfig, findPages, buildPageMap } from '../utils/file-scanner.js';
import { getProjectProfile } from '../wordpress/credentials.js';
import { createApiClient } from '../wordpress/api-client.js';
import { parseHtmlFile } from '../parser/html-parser.js';
import { buildAst } from '../ast/ast-builder.js';
import { WarningCollector } from '../ast/warning-collector.js';
import { renderToElementor, serializeElementorData } from '../renderer/elementor-renderer.js';
import { uploadAndRewriteAssets } from '../wordpress/media-uploader.js';
import { publishPage, loadPublishMap, savePublishMap } from '../wordpress/page-publisher.js';
import { syncMenu } from '../wordpress/menu-manager.js';

/**
 * Handle the `wpep publish` command.
 * @param {object} options
 * @param {string}  [options.page]      - Publish single page
 * @param {boolean} [options.dryRun]    - Preview only
 * @param {boolean} [options.forceNew]  - Create new even if exists
 * @param {string}  [options.status]    - Override status
 */
export async function runPublish(options = {}) {
  const projectDir = resolve(process.cwd());

  // Verify project
  if (!existsSync(join(projectDir, 'site.config.json'))) {
    log.blank();
    log.error('No site.config.json found. Run this from a WPEP project directory.');
    log.blank();
    process.exit(1);
  }

  const config = loadSiteConfig(projectDir);

  // Get credentials
  const profile = getProjectProfile(config);
  if (!profile) {
    log.blank();
    log.error('No WordPress profile found. Run "wpep login" first.');
    log.blank();
    process.exit(1);
  }

  log.blank();
  log.header('WPEP Publish');
  log.blank();

  if (options.dryRun) {
    log.info('DRY RUN — no changes will be made');
    log.blank();
  }

  // Connect
  const apiClient = createApiClient(profile.url, profile.username, profile.appPassword);

  try {
    const userInfo = await apiClient.testConnection();
    log.success(`Connected to WordPress (${profile.url})`);
  } catch (err) {
    log.error(`Connection failed: ${err.message}`);
    log.detail('Run "wpep login" to update credentials');
    log.blank();
    process.exit(1);
  }

  // Find pages
  let pages = findPages(projectDir);
  const pageMap = buildPageMap(config, pages);

  // Filter to single page if --page flag
  if (options.page) {
    pages = pages.filter(p => p.name === options.page);
    if (pages.length === 0) {
      log.error(`Page "${options.page}" not found in pages/ directory.`);
      log.blank();
      process.exit(1);
    }
  }

  log.success(`${pages.length} page${pages.length > 1 ? 's' : ''} detected`);

  // Ensure .wpep directory
  const wpepDir = join(projectDir, '.wpep');
  mkdirSync(wpepDir, { recursive: true });

  const publishMapPath = join(wpepDir, 'publish-map.json');
  const mediaMapPath = join(wpepDir, 'media-map.json');
  const publishMap = loadPublishMap(publishMapPath);

  // Determine status
  const defaultStatus = options.status || config.settings?.defaultStatus || 'draft';

  // Process each page
  const results = [];
  let totalMediaUploaded = 0;
  let totalMediaCached = 0;

  for (const page of pages) {
    const pageConfig = pageMap.get(page.filename);
    const warnings = new WarningCollector();

    // 1. Parse + Build AST
    const parsed = parseHtmlFile(page.filepath, projectDir, warnings);
    const ast = buildAst(parsed, warnings, pageConfig);

    // 2. Upload media + rewrite URLs
    if (!options.dryRun && ast.assets.length > 0) {
      const mediaResult = await uploadAndRewriteAssets(ast, apiClient, projectDir, mediaMapPath);
      totalMediaUploaded += mediaResult.uploaded;
      totalMediaCached += mediaResult.cached;
    }

    // 3. Render to Elementor JSON
    const { elementorData, widgetCount } = renderToElementor(ast);
    const elementorDataJson = serializeElementorData(elementorData);

    // 4. Publish page
    const result = await publishPage({
      apiClient,
      elementorDataJson,
      title: pageConfig.title,
      slug: pageConfig.slug,
      status: defaultStatus,
      template: pageConfig.template,
      filename: page.filename,
      forceNew: options.forceNew,
      dryRun: options.dryRun,
      publishMap
    });

    // Update publish map
    if (result.pageId && !options.dryRun) {
      publishMap[page.filename] = {
        pageId: result.pageId,
        slug: pageConfig.slug,
        title: pageConfig.title,
        lastPublished: new Date().toISOString()
      };
    }

    results.push(result);
  }

  // Save publish map
  if (!options.dryRun) {
    savePublishMap(publishMapPath, publishMap);
  }

  // Sync menu (if not single-page publish and not dry-run)
  if (!options.page && !options.dryRun && config.menu) {
    await syncMenu(apiClient, config.menu, publishMap, profile.url);
  }

  // --- Deployment Summary ---
  log.blank();
  const totalMedia = totalMediaUploaded + totalMediaCached;
  if (totalMedia > 0) {
    log.success(`${totalMedia} image${totalMedia > 1 ? 's' : ''} uploaded (${totalMediaUploaded} new, ${totalMediaCached} cached)`);
  }
  log.success('Elementor data generated');
  log.blank();

  // Results table
  log.tableHeader(['Page', 'Status', 'Action']);
  for (const result of results) {
    if (result.action === 'failed') {
      log.tableRow(result.title, 'Error', result.error);
    } else {
      const statusDisplay = result.status === 'publish' ? 'Published' : 'Draft';
      const actionDisplay = result.action.charAt(0).toUpperCase() + result.action.slice(1);
      log.tableRow(result.title, statusDisplay, actionDisplay);
    }
  }

  log.blank();

  const failed = results.filter(r => r.action === 'failed');
  if (failed.length > 0) {
    log.error(`${failed.length} page${failed.length > 1 ? 's' : ''} failed to publish`);
  } else if (options.dryRun) {
    log.info('Dry run complete. No changes were made.');
  } else {
    log.success('Done!');
  }

  log.blank();
}
