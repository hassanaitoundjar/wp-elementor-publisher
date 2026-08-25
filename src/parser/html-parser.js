/**
 * HTML Parser — Parses HTML files into a cheerio DOM and extracts
 * structural information needed by the AST builder.
 */

import * as cheerio from 'cheerio';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { parseCssFile, parseCssString } from './css-resolver.js';

/**
 * Parsed HTML page result.
 * @typedef {object} ParsedPage
 * @property {cheerio.CheerioAPI} $ - Cheerio instance
 * @property {string} title          - Page title (from <title>)
 * @property {string} source         - Source filename
 * @property {import('./css-resolver.js').ResolvedRule[]} cssRules - Resolved CSS rules
 * @property {string[]} linkedStylesheets - Paths to linked CSS files
 */

/**
 * Parse an HTML file and its linked CSS.
 * @param {string} htmlFilePath - Absolute path to the HTML file
 * @param {string} projectDir   - Absolute path to the project root
 * @param {import('../ast/warning-collector.js').WarningCollector} warnings
 * @returns {ParsedPage}
 */
export function parseHtmlFile(htmlFilePath, projectDir, warnings) {
  const htmlContent = readFileSync(htmlFilePath, 'utf-8');
  return parseHtmlString(htmlContent, htmlFilePath, projectDir, warnings);
}

/**
 * Parse an HTML string and resolve linked CSS.
 * @param {string} htmlContent
 * @param {string} sourcePath  - Path used for resolving relative CSS links
 * @param {string} projectDir  - Project root
 * @param {import('../ast/warning-collector.js').WarningCollector} warnings
 * @returns {ParsedPage}
 */
export function parseHtmlString(htmlContent, sourcePath, projectDir, warnings) {
  const $ = cheerio.load(htmlContent, {
    decodeEntities: false
  });

  // Extract page title
  const title = $('title').text().trim() || 'Untitled';

  // Find and parse linked stylesheets
  const linkedStylesheets = [];
  let cssRules = [];

  $('link[rel="stylesheet"]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;

    // Resolve the CSS file path relative to the HTML file
    let cssPath;
    if (href.startsWith('/')) {
      cssPath = join(projectDir, href);
    } else {
      cssPath = join(dirname(sourcePath), href);
    }

    linkedStylesheets.push(cssPath);

    try {
      const rules = parseCssFile(cssPath, warnings);
      cssRules = cssRules.concat(rules);
    } catch (err) {
      warnings.warn(`Could not load stylesheet: ${href}`, {
        source: href,
        suggestion: `Ensure the file exists at ${cssPath}`
      });
    }
  });

  // Also parse <style> blocks
  $('style').each((_, el) => {
    const cssContent = $(el).html();
    if (cssContent) {
      const rules = parseCssString(cssContent, warnings, sourcePath);
      cssRules = cssRules.concat(rules);
    }
  });

  // Extract source filename from path
  const source = sourcePath.split('/').pop() || sourcePath;

  return {
    $,
    title,
    source,
    cssRules,
    linkedStylesheets
  };
}

/**
 * Get the body content elements (excludes <head>, <script>, <style>, etc.).
 * @param {cheerio.CheerioAPI} $
 * @returns {cheerio.Cheerio}
 */
export function getBodyElements($) {
  return $('body').children().not('script, style, link, noscript');
}

/**
 * Detect if an element is a structural container (section, main, article, etc.).
 * @param {string} tagName
 * @returns {boolean}
 */
export function isStructuralElement(tagName) {
  return ['section', 'main', 'article', 'header', 'footer', 'nav', 'aside'].includes(tagName);
}

/**
 * Detect if an element is a container-like div (has children that are block elements).
 * @param {object} element - Cheerio element
 * @param {cheerio.CheerioAPI} $
 * @returns {boolean}
 */
export function isContainerDiv(element, $) {
  const tag = element.tagName?.toLowerCase();
  if (tag !== 'div') return false;

  // A div is "structural" if it contains block-level children
  const blockTags = new Set([
    'div', 'section', 'article', 'header', 'footer', 'nav', 'aside',
    'main', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol',
    'table', 'form', 'blockquote', 'figure', 'hr'
  ]);

  let hasBlockChild = false;
  $(element).children().each((_, child) => {
    if (blockTags.has(child.tagName?.toLowerCase())) {
      hasBlockChild = true;
    }
  });

  return hasBlockChild;
}

/**
 * Check if an anchor element should be treated as a button.
 * @param {object} element - Cheerio element
 * @param {cheerio.CheerioAPI} $
 * @returns {boolean}
 */
export function isButtonLink(element, $) {
  const classes = ($(element).attr('class') || '').toLowerCase().split(/\s+/);
  const dataWpep = $(element).attr('data-wpep');

  return (
    classes.includes('btn') ||
    classes.includes('button') ||
    classes.some(c => c.startsWith('btn-')) ||
    dataWpep === 'button'
  );
}

/**
 * Detect if a <video> or <iframe> contains a YouTube/Vimeo embed.
 * @param {object} element
 * @param {cheerio.CheerioAPI} $
 * @returns {{ videoType: 'hosted'|'youtube'|'vimeo', url: string } | null}
 */
export function detectVideoType(element, $) {
  const tag = element.tagName?.toLowerCase();

  if (tag === 'video') {
    const src = $(element).attr('src') || $(element).find('source').first().attr('src') || '';
    return { videoType: 'hosted', url: src };
  }

  if (tag === 'iframe') {
    const src = $(element).attr('src') || '';
    if (src.includes('youtube.com') || src.includes('youtu.be')) {
      return { videoType: 'youtube', url: src };
    }
    if (src.includes('vimeo.com')) {
      return { videoType: 'vimeo', url: src };
    }
  }

  return null;
}
