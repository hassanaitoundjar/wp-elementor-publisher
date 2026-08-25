/**
 * WordPress REST API Client
 *
 * Handles all communication with the WordPress REST API.
 * Uses Basic Auth with Application Passwords.
 * Never exposes credentials in error output.
 */

import axios from 'axios';
import { sanitizeError } from '../utils/sanitize.js';

/**
 * Create a configured WordPress API client.
 * @param {string} siteUrl    - WordPress site URL
 * @param {string} username   - WordPress username
 * @param {string} appPassword - Application password
 * @returns {WpApiClient}
 */
export function createApiClient(siteUrl, username, appPassword) {
  const baseURL = `${siteUrl}/wp-json`;

  const http = axios.create({
    baseURL,
    auth: { username, password: appPassword },
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json'
    }
  });

  // Strip auth from error responses
  http.interceptors.response.use(
    response => response,
    error => {
      const safe = sanitizeError(error);
      const safeError = new Error(safe.message);
      safeError.status = safe.status;
      safeError.statusText = safe.statusText;
      safeError.data = safe.data;
      safeError.url = safe.url;
      throw safeError;
    }
  );

  return {
    /**
     * Test the connection by fetching the current user.
     * @returns {Promise<{ name: string, roles: string[] }>}
     */
    async testConnection() {
      const { data } = await http.get('/wp/v2/users/me', {
        params: { context: 'edit' }
      });
      return {
        name: data.name || data.slug,
        roles: data.roles || []
      };
    },

    /**
     * Check if Elementor is active by looking for its REST namespace.
     * @returns {Promise<{ active: boolean, version: string }>}
     */
    async checkElementor() {
      try {
        const { data } = await http.get('/');
        const namespaces = data.namespaces || [];
        const isActive = namespaces.some(ns => ns.startsWith('elementor'));

        // Try to get version from Elementor's REST root
        let version = 'unknown';
        if (isActive) {
          try {
            const { data: elData } = await http.get('/elementor/v1/info');
            version = elData?.version || 'unknown';
          } catch {
            // Version detection failed — not critical
          }
        }

        return { active: isActive, version };
      } catch {
        return { active: false, version: 'unknown' };
      }
    },

    /**
     * Check if the WPEP bridge plugin is installed.
     * @returns {Promise<{ active: boolean, version: string }>}
     */
    async checkBridge() {
      try {
        const { data } = await http.get('/');
        const namespaces = data.namespaces || [];
        const isActive = namespaces.includes('elementor-bridge/v1');
        return { active: isActive, version: isActive ? '1.0.0' : 'not installed' };
      } catch {
        return { active: false, version: 'not installed' };
      }
    },

    /**
     * Get a page by slug.
     * @param {string} slug
     * @returns {Promise<object|null>}
     */
    async getPageBySlug(slug) {
      const { data } = await http.get('/wp/v2/pages', {
        params: { slug, status: 'any', per_page: 1 }
      });
      return data.length > 0 ? data[0] : null;
    },

    /**
     * Create a new page.
     * @param {object} params
     * @param {string} params.title
     * @param {string} params.slug
     * @param {string} [params.status='draft']
     * @param {string} [params.template]
     * @returns {Promise<object>} Created page
     */
    async createPage({ title, slug, status = 'draft', template }) {
      const body = {
        title,
        slug,
        status,
        content: '' // Elementor handles content via meta
      };
      if (template) {
        body.template = template;
      }
      const { data } = await http.post('/wp/v2/pages', body);
      return data;
    },

    /**
     * Update an existing page.
     * @param {number} pageId
     * @param {object} params
     * @returns {Promise<object>}
     */
    async updatePage(pageId, params) {
      const { data } = await http.post(`/wp/v2/pages/${pageId}`, params);
      return data;
    },

    /**
     * Push Elementor data via the bridge plugin.
     * @param {number} postId
     * @param {string} elementorData - JSON string
     * @returns {Promise<object>}
     */
    async updateElementorData(postId, elementorData) {
      const { data } = await http.post('/elementor-bridge/v1/update-page', {
        post_id: postId,
        elementor_data: elementorData
      });
      return data;
    },

    /**
     * Upload a media file.
     * @param {Buffer} fileBuffer  - File contents
     * @param {string} filename    - Original filename
     * @param {string} contentType - MIME type
     * @returns {Promise<{ id: number, url: string }>}
     */
    async uploadMedia(fileBuffer, filename, contentType) {
      const { data } = await http.post('/wp/v2/media', fileBuffer, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${filename}"`
        },
        maxContentLength: 50 * 1024 * 1024, // 50MB
        maxBodyLength: 50 * 1024 * 1024
      });
      return {
        id: data.id,
        url: data.source_url || data.guid?.rendered || ''
      };
    },

    /**
     * Create a navigation menu.
     * @param {string} name
     * @returns {Promise<object>}
     */
    async createMenu(name) {
      const { data } = await http.post('/wp/v2/menus', { name });
      return data;
    },

    /**
     * Create a menu item.
     * @param {object} params
     * @returns {Promise<object>}
     */
    async createMenuItem(params) {
      const { data } = await http.post('/wp/v2/menu-items', {
        ...params,
        status: 'publish'
      });
      return data;
    },

    /**
     * Check WordPress permalink structure.
     * @returns {Promise<{ pretty: boolean }>}
     */
    async checkPermalinks() {
      try {
        const { data } = await http.get('/wp/v2/settings');
        const structure = data.permalink_structure || '';
        return { pretty: structure !== '' && structure !== '/?p=%post_id%' };
      } catch {
        // Settings endpoint may be restricted
        return { pretty: true }; // Assume okay
      }
    }
  };
}
