/**
 * Config Test — Validate WordPress connection and site configuration.
 */

import { resolve, join } from 'path';
import { existsSync } from 'fs';
import { log } from '../utils/logger.js';
import { loadSiteConfig } from '../utils/file-scanner.js';
import { getProjectProfile } from '../wordpress/credentials.js';
import { createApiClient } from '../wordpress/api-client.js';

/**
 * Handle the `wpep config --test` command.
 * @param {object} options
 * @param {boolean} [options.test]
 */
export async function runConfigTest(options = {}) {
  if (!options.test) {
    log.blank();
    log.info('Use --test to validate your WordPress connection.');
    log.blank();
    return;
  }

  const projectDir = resolve(process.cwd());

  log.blank();
  log.header('Connection Test');
  log.blank();

  // Check site.config.json
  if (!existsSync(join(projectDir, 'site.config.json'))) {
    log.error('No site.config.json found.');
    log.blank();
    process.exit(1);
  }
  log.success('site.config.json found');

  const config = loadSiteConfig(projectDir);

  // Check credentials
  const profile = getProjectProfile(config);
  if (!profile) {
    log.error('No WordPress profile configured. Run "wpep login" first.');
    log.blank();
    process.exit(1);
  }
  log.success(`Profile: ${config.wordpress?.profile || 'active'}`);
  log.success(`Site URL: ${profile.url}`);

  // Test connection
  const apiClient = createApiClient(profile.url, profile.username, profile.appPassword);

  try {
    const userInfo = await apiClient.testConnection();
    log.success(`Authenticated as: ${userInfo.name} (${userInfo.roles.join(', ')})`);
  } catch (err) {
    log.error(`Authentication failed: ${err.message}`);
    log.blank();
    process.exit(1);
  }

  // Check Elementor
  const elementor = await apiClient.checkElementor();
  if (elementor.active) {
    log.success(`Elementor: Active (v${elementor.version})`);
  } else {
    log.warn('Elementor: Not detected');
    log.detail('Install and activate Elementor on your WordPress site');
  }

  // Check bridge
  const bridge = await apiClient.checkBridge();
  if (bridge.active) {
    log.success(`Bridge Plugin: Active (v${bridge.version})`);
  } else {
    log.warn('Bridge Plugin: Not detected');
    log.detail('Install the wp-elementor-bridge plugin from the wp-plugin/ directory');
  }

  // Check permalinks
  const permalinks = await apiClient.checkPermalinks();
  if (permalinks.pretty) {
    log.success('Permalinks: Pretty URLs enabled');
  } else {
    log.warn('Permalinks: Plain permalinks detected');
    log.detail('Enable pretty permalinks at Settings → Permalinks for best results');
  }

  log.blank();
  log.success('All checks passed!');
  log.blank();
}
