/**
 * Page Publisher — Creates/updates WordPress pages with Elementor data.
 *
 * Handles the full publishing flow:
 * 1. Check if page exists by slug
 * 2. Create or update the page
 * 3. Push Elementor data via bridge plugin
 * 4. Track published pages in publish-map.json
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';

/**
 * @typedef {object} PublishResult
 * @property {string}  page       - Page filename
 * @property {string}  title      - Page title
 * @property {string}  slug       - Page slug
 * @property {string}  action     - 'created' | 'updated' | 'skipped'
 * @property {string}  status     - 'draft' | 'publish'
 * @property {number}  [pageId]   - WordPress page ID
 * @property {string}  [url]      - Page URL
 * @property {string}  [error]    - Error message if failed
 */

/**
 * Publish a single page to WordPress.
 *
 * @param {object} params
 * @param {import('../wordpress/api-client.js')} params.apiClient
 * @param {string} params.elementorDataJson  - Serialized Elementor JSON
 * @param {string} params.title
 * @param {string} params.slug
 * @param {string} params.status            - 'draft' | 'publish'
 * @param {string} params.template          - Page template
 * @param {string} params.filename          - Source HTML filename
 * @param {boolean} [params.forceNew=false] - Create new even if slug exists
 * @param {boolean} [params.dryRun=false]   - Don't actually create/update
 * @param {object} params.publishMap        - Existing publish map
 * @returns {Promise<PublishResult>}
 */
export async function publishPage({
  apiClient,
  elementorDataJson,
  title,
  slug,
  status,
  template,
  filename,
  forceNew = false,
  dryRun = false,
  publishMap = {}
}) {
  try {
    let pageId = null;
    let action = 'created';

    // Step 1: Check if page exists
    if (!forceNew) {
      // First check publish map for tracked ID
      if (publishMap[filename]?.pageId) {
        pageId = publishMap[filename].pageId;
        action = 'updated';
      } else {
        // Fall back to slug-based detection
        const existing = await apiClient.getPageBySlug(slug);
        if (existing) {
          pageId = existing.id;
          action = 'updated';
        }
      }
    }

    if (dryRun) {
      return {
        page: filename,
        title,
        slug,
        action: pageId ? 'would update' : 'would create',
        status,
        pageId
      };
    }

    // Step 2: Create or update the page
    if (pageId) {
      await apiClient.updatePage(pageId, {
        title,
        status,
        template
      });
    } else {
      const created = await apiClient.createPage({
        title,
        slug,
        status,
        template
      });
      pageId = created.id;
      action = 'created';
    }

    // Step 3: Push Elementor data via bridge
    await apiClient.updateElementorData(pageId, elementorDataJson);

    return {
      page: filename,
      title,
      slug,
      action,
      status,
      pageId,
      url: `${slug}`
    };
  } catch (err) {
    return {
      page: filename,
      title,
      slug,
      action: 'failed',
      status,
      error: err.message
    };
  }
}

/**
 * Load the publish map from disk.
 * @param {string} publishMapPath
 * @returns {object}
 */
export function loadPublishMap(publishMapPath) {
  if (!existsSync(publishMapPath)) {
    return {};
  }
  try {
    return JSON.parse(readFileSync(publishMapPath, 'utf-8'));
  } catch {
    return {};
  }
}

/**
 * Save the publish map to disk.
 * @param {string} publishMapPath
 * @param {object} publishMap
 */
export function savePublishMap(publishMapPath, publishMap) {
  writeFileSync(publishMapPath, JSON.stringify(publishMap, null, 2));
}
