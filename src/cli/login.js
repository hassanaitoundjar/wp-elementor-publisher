/**
 * Login Command — Interactive WordPress authentication.
 *
 * `wpep login` prompts for site URL, username, and application password.
 * Tests the connection, then stores credentials securely.
 */

import inquirer from 'inquirer';
import { log } from '../utils/logger.js';
import { saveProfile, removeProfile, profileNameFromUrl, listProfiles, getProfile } from '../wordpress/credentials.js';
import { createApiClient } from '../wordpress/api-client.js';

/**
 * Handle the `wpep login` command.
 */
export async function runLogin() {
  log.blank();
  log.header('WordPress Login');
  log.blank();

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'url',
      message: 'WordPress Site URL:',
      validate: (input) => {
        try {
          const url = new URL(input.startsWith('http') ? input : `https://${input}`);
          return true;
        } catch {
          return 'Please enter a valid URL (e.g., https://example.com)';
        }
      },
      filter: (input) => {
        let url = input.trim();
        if (!url.startsWith('http')) url = `https://${url}`;
        // Remove trailing slash
        return url.replace(/\/+$/, '');
      }
    },
    {
      type: 'input',
      name: 'username',
      message: 'Username:'
    },
    {
      type: 'password',
      name: 'appPassword',
      message: 'Application Password:',
      mask: '*'
    }
  ]);

  log.blank();
  log.line('Testing connection...');

  // Test the connection
  const client = createApiClient(answers.url, answers.username, answers.appPassword);

  try {
    const userInfo = await client.testConnection();
    log.success(`Connected as ${userInfo.name} (${userInfo.roles.join(', ')})`);

    // Check for Elementor
    const elementorInfo = await client.checkElementor();
    if (elementorInfo.active) {
      log.success(`Elementor detected (v${elementorInfo.version})`);
    } else {
      log.warn('Elementor does not appear to be active on this site');
      log.detail('Make sure Elementor is installed and activated');
    }

    // Check for bridge plugin
    const bridgeInfo = await client.checkBridge();
    if (bridgeInfo.active) {
      log.success(`Bridge plugin detected (v${bridgeInfo.version})`);
    } else {
      log.warn('WPEP Bridge plugin not detected');
      log.detail('Install the wp-elementor-bridge plugin to enable publishing');
    }

    // Save profile
    const profileName = profileNameFromUrl(answers.url);
    saveProfile(profileName, {
      url: answers.url,
      username: answers.username,
      appPassword: answers.appPassword,
      addedAt: new Date().toISOString()
    });
    log.success(`Profile saved as "${profileName}"`);

    log.blank();
  } catch (err) {
    log.error(`Connection failed: ${err.message}`);
    log.blank();
    log.detail('Check that:');
    log.detail('1. The URL is correct and the site is accessible');
    log.detail('2. The username is correct');
    log.detail('3. The Application Password is valid (generate at Users → Profile)');
    log.detail('4. The WordPress REST API is not blocked');
    log.blank();
    process.exit(1);
  }
}

/**
 * Handle the `wpep logout` command.
 * @param {object} options
 * @param {string} [options.profile]
 */
export async function runLogout(options = {}) {
  log.blank();

  const profiles = listProfiles();
  if (profiles.length === 0) {
    log.info('No profiles found.');
    log.blank();
    return;
  }

  let profileToRemove = options.profile;

  if (!profileToRemove) {
    const { profile } = await inquirer.prompt([
      {
        type: 'list',
        name: 'profile',
        message: 'Select profile to remove:',
        choices: profiles
      }
    ]);
    profileToRemove = profile;
  }

  if (getProfile(profileToRemove)) {
    removeProfile(profileToRemove);
    log.success(`Profile "${profileToRemove}" removed.`);
  } else {
    log.error(`Profile "${profileToRemove}" not found.`);
  }

  log.blank();
}
