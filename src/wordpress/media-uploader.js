/**
 * Media Uploader — Upload images to WordPress and rewrite URLs in the AST.
 */

import { readFileSync, existsSync, writeFileSync } from 'fs';
import { join, basename, extname, resolve } from 'path';
import { log } from '../utils/logger.js';

/** MIME type map for supported image formats */
const MIME_TYPES = {
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.gif':  'image/gif',
  '.webp': 'image/webp',
  '.svg':  'image/svg+xml',
  '.avif': 'image/avif',
  '.ico':  'image/x-icon'
};

/**
 * Upload all assets referenced in the AST to WordPress,
 * then rewrite URLs in the AST.
 *
 * @param {import('../ast/types.js').WpepDocument} doc - AST document
 * @param {import('../wordpress/api-client.js').WpApiClient} apiClient
 * @param {string} projectDir
 * @param {string} mediaMapPath - Path to media-map.json for caching
 * @returns {Promise<{ uploaded: number, cached: number, failed: number }>}
 */
export async function uploadAndRewriteAssets(doc, apiClient, projectDir, mediaMapPath) {
  // Load existing media map for caching
  let mediaMap = {};
  if (existsSync(mediaMapPath)) {
    try {
      mediaMap = JSON.parse(readFileSync(mediaMapPath, 'utf-8'));
    } catch {
      mediaMap = {};
    }
  }

  let uploaded = 0;
  let cached = 0;
  let failed = 0;

  for (const asset of doc.assets) {
    if (asset.type !== 'image') continue;

    // Resolve the full local path
    const localPath = resolve(projectDir, asset.localPath);

    // Check cache
    if (mediaMap[asset.localPath]) {
      asset.wpMediaId = mediaMap[asset.localPath].id;
      asset.wpUrl = mediaMap[asset.localPath].url;
      cached++;
      continue;
    }

    // Upload
    if (!existsSync(localPath)) {
      log.warn(`Image not found: ${asset.localPath}`);
      failed++;
      continue;
    }

    const ext = extname(localPath).toLowerCase();
    const mimeType = MIME_TYPES[ext];
    if (!mimeType) {
      log.warn(`Unsupported image format: ${ext} (${asset.localPath})`);
      failed++;
      continue;
    }

    try {
      const fileBuffer = readFileSync(localPath);
      const filename = basename(localPath);
      const result = await apiClient.uploadMedia(fileBuffer, filename, mimeType);

      asset.wpMediaId = result.id;
      asset.wpUrl = result.url;

      // Cache for future uploads
      mediaMap[asset.localPath] = { id: result.id, url: result.url };
      uploaded++;

      log.success(`Uploaded: ${filename}`);
    } catch (err) {
      log.error(`Failed to upload ${basename(localPath)}: ${err.message}`);
      failed++;
    }
  }

  // Save updated media map
  writeFileSync(mediaMapPath, JSON.stringify(mediaMap, null, 2));

  // Rewrite URLs in the AST
  rewriteAssetUrls(doc.root, doc.assets);

  return { uploaded, cached, failed };
}

/**
 * Recursively rewrite asset URLs in the AST tree.
 * Replaces local paths with WordPress media URLs.
 *
 * @param {import('../ast/types.js').WpepNode} node
 * @param {import('../ast/types.js').AssetRef[]} assets
 */
function rewriteAssetUrls(node, assets) {
  if (!node) return;

  // Build a lookup map
  const urlMap = new Map();
  for (const asset of assets) {
    if (asset.wpUrl) {
      urlMap.set(asset.localPath, asset.wpUrl);
    }
  }

  rewriteNode(node, urlMap);
}

/**
 * Rewrite URLs in a single node and recurse into children.
 */
function rewriteNode(node, urlMap) {
  if (node.type === 'image' && node.src && urlMap.has(node.src)) {
    node.src = urlMap.get(node.src);
  }

  if (node.type === 'video' && node.videoType === 'hosted' && node.url && urlMap.has(node.url)) {
    node.url = urlMap.get(node.url);
  }

  // Also rewrite URLs embedded in HTML content (raw HTML nodes, text nodes)
  if (node.type === 'html' && node.html) {
    for (const [localPath, wpUrl] of urlMap) {
      node.html = node.html.replaceAll(localPath, wpUrl);
    }
  }

  if (node.type === 'text' && node.html) {
    for (const [localPath, wpUrl] of urlMap) {
      node.html = node.html.replaceAll(localPath, wpUrl);
    }
  }

  if (node.children) {
    for (const child of node.children) {
      rewriteNode(child, urlMap);
    }
  }
}
