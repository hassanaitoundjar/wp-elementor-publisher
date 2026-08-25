/**
 * Menu Manager — Creates and manages WordPress navigation menus.
 *
 * Phase 7 implementation: reads menu config from site.config.json,
 * creates menus and menu items via REST API.
 */

import { log } from '../utils/logger.js';

/**
 * Create or update a navigation menu from config.
 *
 * @param {object} apiClient       - WordPress API client
 * @param {object} menuConfig      - Menu config from site.config.json
 * @param {object} publishMap      - Map of filename → { pageId, slug }
 * @param {string} siteUrl         - WordPress site URL
 * @returns {Promise<{ menuId: number, itemCount: number }>}
 */
export async function syncMenu(apiClient, menuConfig, publishMap, siteUrl) {
  if (!menuConfig || !menuConfig.name || !menuConfig.items) {
    log.info('No menu configuration found. Skipping menu sync.');
    return { menuId: null, itemCount: 0 };
  }

  log.line('Creating navigation menu...');

  // Create the menu
  let menu;
  try {
    menu = await apiClient.createMenu(menuConfig.name);
    log.success(`Menu "${menuConfig.name}" created (ID: ${menu.id})`);
  } catch (err) {
    // Menu might already exist
    if (err.status === 400 || err.message?.includes('already exists')) {
      log.info(`Menu "${menuConfig.name}" already exists. Creating items...`);
      // For now, proceed without the menu ID — items can still be created
      menu = { id: null };
    } else {
      log.error(`Failed to create menu: ${err.message}`);
      return { menuId: null, itemCount: 0 };
    }
  }

  // Create menu items
  let itemCount = 0;

  for (const item of menuConfig.items) {
    try {
      // Resolve the page URL from the publish map
      const pageInfo = publishMap[item.page];
      let url;

      if (pageInfo) {
        url = `${siteUrl}/${pageInfo.slug || ''}`;
      } else {
        url = item.url || '#';
      }

      const menuItemParams = {
        title: item.title,
        url,
        menus: menu.id,
        type: pageInfo ? 'post_type' : 'custom',
        status: 'publish'
      };

      // If we have a page ID, use it for a proper post_type link
      if (pageInfo?.pageId) {
        menuItemParams.type = 'post_type';
        menuItemParams.object = 'page';
        menuItemParams.object_id = pageInfo.pageId;
      }

      await apiClient.createMenuItem(menuItemParams);
      itemCount++;
      log.success(`Menu item: ${item.title}`);
    } catch (err) {
      log.error(`Failed to create menu item "${item.title}": ${err.message}`);
    }
  }

  return { menuId: menu.id, itemCount };
}
