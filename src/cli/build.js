/**
 * Build Command — Parse HTML/CSS, generate WPEP AST, render to Elementor JSON.
 *
 * `wpep build` validates your project and shows conversion results + warnings.
 * `wpep build --ast` also dumps the raw AST for debugging.
 */

import { resolve, join } from 'path';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { log } from '../utils/logger.js';
import { loadSiteConfig, findPages, buildPageMap } from '../utils/file-scanner.js';
import { parseHtmlFile } from '../parser/html-parser.js';
import { buildAst } from '../ast/ast-builder.js';
import { WarningCollector } from '../ast/warning-collector.js';
import { renderToElementor, serializeElementorData, validateElementorData } from '../renderer/elementor-renderer.js';

/**
 * Handle the `wpep build` command.
 * @param {object} options
 * @param {boolean} [options.ast] - Dump raw AST
 * @param {boolean} [options.verbose] - Verbose output
 */
export async function runBuild(options = {}) {
  const projectDir = resolve(process.cwd());

  // Verify project
  if (!existsSync(join(projectDir, 'site.config.json'))) {
    log.blank();
    log.error('No site.config.json found in the current directory.');
    log.detail('Make sure you are inside a WPEP project directory.');
    log.blank();
    process.exit(1);
  }

  log.blank();
  log.header('WPEP Build');
  log.blank();

  // Load config
  const config = loadSiteConfig(projectDir);
  const pages = findPages(projectDir);
  const pageMap = buildPageMap(config, pages);

  if (pages.length === 0) {
    log.warn('No HTML pages found in pages/ directory.');
    log.blank();
    process.exit(1);
  }

  // Ensure build output directory
  const buildDir = join(projectDir, '.wpep', 'build');
  mkdirSync(buildDir, { recursive: true });

  log.line('Parsing pages...');

  const results = [];
  const allWarnings = new WarningCollector();
  let totalWidgets = 0;
  let totalAssets = 0;

  for (const page of pages) {
    const pageConfig = pageMap.get(page.filename);
    const pageWarnings = new WarningCollector();

    try {
      // Step 1: Parse HTML + CSS
      const parsed = parseHtmlFile(page.filepath, projectDir, pageWarnings);

      // Step 2: Build AST
      const ast = buildAst(parsed, pageWarnings, pageConfig);

      // Step 3: Render to Elementor JSON
      const { elementorData, widgetCount } = renderToElementor(ast);

      // Step 4: Validate Elementor JSON
      const validation = validateElementorData(elementorData);
      if (!validation.valid) {
        for (const err of validation.errors) {
          pageWarnings.error(`Elementor JSON validation: ${err}`);
        }
      }

      totalWidgets += widgetCount;
      totalAssets += ast.assets.length;

      // Merge page warnings into global
      for (const w of pageWarnings.toArray()) {
        allWarnings.add(w.level, `[${page.filename}] ${w.message}`, {
          source: w.source,
          line: w.line,
          suggestion: w.suggestion
        });
      }

      // Write outputs
      const elementorJson = serializeElementorData(elementorData);
      const outputBasename = page.name;

      writeFileSync(
        join(buildDir, `${outputBasename}.elementor.json`),
        JSON.stringify(elementorData, null, 2)
      );

      if (options.ast) {
        writeFileSync(
          join(buildDir, `${outputBasename}.ast.json`),
          JSON.stringify(ast, null, 2)
        );
      }

      const warnCount = pageWarnings.counts.warn + pageWarnings.counts.error;
      const warnText = warnCount > 0 ? ` (${warnCount} warning${warnCount > 1 ? 's' : ''})` : '';
      log.success(`${page.filename} → ${widgetCount} widgets${warnText}`);

      results.push({
        page: page.filename,
        widgetCount,
        assetCount: ast.assets.length,
        warnings: pageWarnings.toArray(),
        elementorData,
        ast
      });
    } catch (err) {
      log.error(`Failed to process ${page.filename}: ${err.message}`);
      allWarnings.error(`Failed to process ${page.filename}: ${err.message}`, {
        source: page.filename
      });

      if (options.verbose) {
        console.error(err.stack);
      }
    }
  }

  // Print warnings
  const warns = allWarnings.byLevel('warn');
  const errors = allWarnings.byLevel('error');
  const infos = allWarnings.byLevel('info');

  if (warns.length > 0 || errors.length > 0) {
    log.blank();
    log.line('Warnings:');
    for (const w of [...errors, ...warns]) {
      if (w.level === 'error') {
        log.error(w.message);
      } else {
        log.warn(w.message);
      }
      if (w.suggestion) {
        log.detail(w.suggestion);
      }
    }
  }

  if (options.verbose && infos.length > 0) {
    log.blank();
    log.line('Info:');
    for (const w of infos) {
      log.info(w.message);
      if (w.suggestion) {
        log.detail(w.suggestion);
      }
    }
  }

  // Summary
  log.blank();
  log.line('Summary:');
  log.success(`${pages.length} page${pages.length > 1 ? 's' : ''} parsed`);
  log.success(`${totalWidgets} widgets generated`);
  log.success(`${totalAssets} image${totalAssets !== 1 ? 's' : ''} found`);

  if (warns.length > 0) {
    log.warn(`${warns.length} warning${warns.length > 1 ? 's' : ''}`);
  }
  if (errors.length > 0) {
    log.error(`${errors.length} error${errors.length > 1 ? 's' : ''}`);
  }

  log.blank();
  log.line(`Output: ${buildDir}/`);

  if (options.ast) {
    log.info('AST dumps saved (--ast flag)');
  }

  log.blank();

  return { results, warnings: allWarnings };
}
