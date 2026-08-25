/**
 * AST Builder — Converts parsed HTML elements into a WPEP AST tree.
 *
 * Pipeline: Cheerio DOM → AST Builder → WpepDocument
 *
 * The builder walks the DOM tree, classifying each element into the
 * appropriate AST node type and resolving CSS styles via the resolver.
 */

import { nanoid } from 'nanoid';
import { createNode, createDocument } from './types.js';
import { detectComponent, isWpepButton } from './component-resolver.js';
import {
  getBodyElements,
  isStructuralElement,
  isContainerDiv,
  isButtonLink,
  detectVideoType
} from '../parser/html-parser.js';
import { resolveStylesForElement } from '../parser/css-resolver.js';

/**
 * Build a WPEP AST document from a parsed HTML page.
 * @param {import('../parser/html-parser.js').ParsedPage} parsedPage
 * @param {import('./warning-collector.js').WarningCollector} warnings
 * @param {object} pageConfig
 * @param {string} pageConfig.title
 * @param {string} pageConfig.slug
 * @returns {import('./types.js').WpepDocument}
 */
export function buildAst(parsedPage, warnings, pageConfig) {
  const { $, cssRules, source } = parsedPage;

  // Create the root container
  const rootContainer = createNode('container', 'body', {
    id: generateId(),
    layout: 'column',
    isFullWidth: true,
    children: []
  });

  // Walk top-level body elements
  const bodyChildren = getBodyElements($);

  bodyChildren.each((_, element) => {
    const node = buildNodeFromElement(element, $, cssRules, warnings);
    if (node) {
      rootContainer.children.push(node);
    }
  });

  // Build the document
  const doc = createDocument({
    source,
    title: pageConfig.title || parsedPage.title,
    slug: pageConfig.slug,
    root: rootContainer
  });

  // Collect asset references
  doc.assets = collectAssets(rootContainer);
  doc.warnings = warnings.toArray();

  return doc;
}

/**
 * Recursively build an AST node from a cheerio element.
 * @param {object} element - Cheerio element
 * @param {import('cheerio').CheerioAPI} $
 * @param {import('../parser/css-resolver.js').ResolvedRule[]} cssRules
 * @param {import('./warning-collector.js').WarningCollector} warnings
 * @returns {import('./types.js').WpepNode|null}
 */
function buildNodeFromElement(element, $, cssRules, warnings) {
  const tagName = element.tagName?.toLowerCase();
  if (!tagName) return null;

  // Skip non-content elements
  if (['script', 'style', 'link', 'meta', 'noscript', 'br'].includes(tagName)) {
    return null;
  }

  // Resolve CSS styles for this element
  const styles = resolveStylesForElement(element, $, cssRules);
  const attribs = element.attribs || {};
  const id = generateId();

  // Check for data-wpep component
  const { isComponent, componentName } = detectComponent(attribs);
  if (isComponent) {
    warnings.info(`Component "${componentName}" detected but not expanded (post-V1 feature)`, {
      source: `data-wpep="${componentName}"`
    });
    // Fall through to normal processing for now
  }

  // --- Heading: h1–h6 ---
  if (/^h[1-6]$/.test(tagName)) {
    return buildHeadingNode(element, $, tagName, id, styles, attribs);
  }

  // --- Horizontal rule: <hr> ---
  if (tagName === 'hr') {
    return buildDividerNode(id, styles, attribs);
  }

  // --- Image: <img> ---
  if (tagName === 'img') {
    return buildImageNode(element, $, id, styles, attribs);
  }

  // --- Video: <video> ---
  if (tagName === 'video') {
    return buildVideoNode(element, $, id, styles, attribs);
  }

  // --- Iframe (video embed or raw HTML) ---
  if (tagName === 'iframe') {
    const videoInfo = detectVideoType(element, $);
    if (videoInfo) {
      return createNode('video', tagName, {
        id,
        styles,
        attributes: attribs,
        videoType: videoInfo.videoType,
        url: videoInfo.url,
        autoplay: false,
        loop: false,
        muted: false
      });
    }
    // Non-video iframe → raw HTML
    return buildRawHtmlNode(element, $, id, styles, attribs, 'Iframe preserved as HTML widget');
  }

  // --- Anchor: <a> ---
  if (tagName === 'a') {
    if (isButtonLink(element, $) || isWpepButton(attribs)) {
      return buildButtonNode(element, $, id, styles, attribs);
    }
    // Inline links within text are handled by their parent text node
    // But standalone <a> gets treated as a link/text
    return buildTextNode(element, $, id, styles, attribs);
  }

  // --- Form: <form> → raw HTML ---
  if (tagName === 'form') {
    return buildRawHtmlNode(element, $, id, styles, attribs, 'Form elements preserved as HTML widget');
  }

  // --- Lists: <ul>, <ol> ---
  if (tagName === 'ul' || tagName === 'ol') {
    return buildListNode(element, $, tagName, id, styles, attribs);
  }

  // --- Paragraph: <p> ---
  if (tagName === 'p') {
    return buildTextNode(element, $, id, styles, attribs);
  }

  // --- Structural containers: <section>, <main>, <article>, etc. ---
  if (isStructuralElement(tagName)) {
    return buildContainerNode(element, $, cssRules, warnings, id, styles, attribs);
  }

  // --- Divs ---
  if (tagName === 'div') {
    if (isContainerDiv(element, $)) {
      return buildContainerNode(element, $, cssRules, warnings, id, styles, attribs);
    }
    // Div with only inline content → text node
    if (hasOnlyInlineContent(element, $)) {
      return buildTextNode(element, $, id, styles, attribs);
    }
    // Default: treat as container
    return buildContainerNode(element, $, cssRules, warnings, id, styles, attribs);
  }

  // --- Blockquote ---
  if (tagName === 'blockquote') {
    return buildTextNode(element, $, id, styles, attribs);
  }

  // --- Figure ---
  if (tagName === 'figure') {
    return buildContainerNode(element, $, cssRules, warnings, id, styles, attribs);
  }

  // --- Table, pre, code blocks → raw HTML fallback ---
  if (['table', 'pre', 'code', 'canvas', 'svg'].includes(tagName)) {
    return buildRawHtmlNode(element, $, id, styles, attribs, `<${tagName}> preserved as HTML widget`);
  }

  // --- Catch-all: wrap in text if inline, raw HTML if block ---
  if (isInlineElement(tagName)) {
    return buildTextNode(element, $, id, styles, attribs);
  }

  return buildRawHtmlNode(element, $, id, styles, attribs, `<${tagName}> not natively supported`);
}

// ─── Node Builders ──────────────────────────────────────────────────────

function buildHeadingNode(element, $, tagName, id, styles, attribs) {
  const level = parseInt(tagName.charAt(1), 10);
  const text = $(element).text().trim();
  const link = $(element).find('a').first().attr('href') || undefined;

  return createNode('heading', tagName, {
    id, styles, attributes: attribs,
    level,
    text,
    link,
    children: []
  });
}

function buildTextNode(element, $, id, styles, attribs) {
  const html = $(element).html()?.trim() || '';
  return createNode('text', element.tagName?.toLowerCase() || 'p', {
    id, styles, attributes: attribs,
    html,
    children: []
  });
}

function buildImageNode(element, $, id, styles, attribs) {
  const src = $(element).attr('src') || '';
  const alt = $(element).attr('alt') || '';
  const width = parseInt($(element).attr('width'), 10) || undefined;
  const height = parseInt($(element).attr('height'), 10) || undefined;

  // Check if image is wrapped in a link
  const parentTag = $(element).parent()[0]?.tagName?.toLowerCase();
  const link = parentTag === 'a' ? $(element).parent().attr('href') : undefined;

  return createNode('image', 'img', {
    id, styles, attributes: attribs,
    src, alt, width, height, link,
    children: []
  });
}

function buildButtonNode(element, $, id, styles, attribs) {
  const text = $(element).text().trim();
  const url = $(element).attr('href') || '#';
  const target = $(element).attr('target') || '_self';

  return createNode('button', 'a', {
    id, styles, attributes: attribs,
    text, url, target,
    children: []
  });
}

function buildDividerNode(id, styles, attribs) {
  const weight = styles.border?.width ? parseInt(styles.border.width) : undefined;
  const color = styles.border?.color || styles.color || undefined;

  return createNode('divider', 'hr', {
    id, styles, attributes: attribs,
    weight, color,
    children: []
  });
}

function buildVideoNode(element, $, id, styles, attribs) {
  const info = detectVideoType(element, $);
  return createNode('video', 'video', {
    id, styles, attributes: attribs,
    videoType: info?.videoType || 'hosted',
    url: info?.url || '',
    autoplay: $(element).attr('autoplay') !== undefined,
    loop: $(element).attr('loop') !== undefined,
    muted: $(element).attr('muted') !== undefined,
    children: []
  });
}

function buildListNode(element, $, tagName, id, styles, attribs) {
  const ordered = tagName === 'ol';
  const items = [];
  $(element).children('li').each((_, li) => {
    items.push($(li).html()?.trim() || '');
  });

  return createNode('list', tagName, {
    id, styles, attributes: attribs,
    ordered, items,
    children: []
  });
}

function buildContainerNode(element, $, cssRules, warnings, id, styles, attribs) {
  const container = createNode('container', element.tagName?.toLowerCase() || 'div', {
    id, styles, attributes: attribs,
    layout: 'column',
    isFullWidth: false,
    children: []
  });

  // Recursively process children
  $(element).children().each((_, child) => {
    const childNode = buildNodeFromElement(child, $, cssRules, warnings);
    if (childNode) {
      container.children.push(childNode);
    }
  });

  return container;
}

function buildRawHtmlNode(element, $, id, styles, attribs, reason) {
  const html = $.html(element) || '';
  return createNode('html', element.tagName?.toLowerCase() || 'div', {
    id, styles, attributes: attribs,
    html, reason,
    children: []
  });
}

// ─── Helpers ────────────────────────────────────────────────────────────

/**
 * Check if an element contains only inline content (text, <a>, <span>, <strong>, <em>, etc.).
 */
function hasOnlyInlineContent(element, $) {
  const inlineTags = new Set([
    'a', 'span', 'strong', 'em', 'b', 'i', 'u', 'small', 'sub', 'sup',
    'abbr', 'cite', 'code', 'mark', 'time', 'br', 'img'
  ]);

  let onlyInline = true;
  $(element).children().each((_, child) => {
    if (!inlineTags.has(child.tagName?.toLowerCase())) {
      onlyInline = false;
    }
  });

  return onlyInline;
}

/**
 * Check if a tag is an inline element.
 */
function isInlineElement(tagName) {
  return ['span', 'strong', 'em', 'b', 'i', 'u', 'small', 'sub', 'sup',
    'abbr', 'cite', 'mark', 'time', 'label', 'data'].includes(tagName);
}

/**
 * Generate a short unique ID for AST nodes.
 * @returns {string}
 */
function generateId() {
  return nanoid(8);
}

/**
 * Recursively collect all asset references from the AST tree.
 * @param {import('./types.js').WpepNode} node
 * @returns {import('./types.js').AssetRef[]}
 */
function collectAssets(node) {
  const assets = [];

  if (node.type === 'image' && node.src) {
    // Only collect local paths (not http:// URLs)
    if (!node.src.startsWith('http://') && !node.src.startsWith('https://')) {
      assets.push({
        localPath: node.src,
        type: 'image',
        referencedBy: [node.id]
      });
    }
  }

  if (node.type === 'video' && node.videoType === 'hosted' && node.url) {
    if (!node.url.startsWith('http://') && !node.url.startsWith('https://')) {
      assets.push({
        localPath: node.url,
        type: 'video',
        referencedBy: [node.id]
      });
    }
  }

  if (node.children) {
    for (const child of node.children) {
      assets.push(...collectAssets(child));
    }
  }

  return assets;
}
