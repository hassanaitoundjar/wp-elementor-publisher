/**
 * Credentials Manager — Securely store and retrieve WordPress credentials.
 *
 * Credentials are stored in ~/.config/wpep/credentials.json
 * with file permissions 0600 (owner read/write only).
 * NEVER stored in the project directory.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const CONFIG_DIR = join(homedir(), '.config', 'wpep');
const CREDENTIALS_FILE = join(CONFIG_DIR, 'credentials.json');

/**
 * @typedef {object} WpepProfile
 * @property {string} url         - WordPress site URL
 * @property {string} username    - WordPress username
 * @property {string} appPassword - Application password
 * @property {string} addedAt     - ISO timestamp
 */

/**
 * @typedef {object} CredentialsStore
 * @property {Object<string, WpepProfile>} profiles
 * @property {string} activeProfile
 */

/**
 * Ensure the config directory exists with proper permissions.
 */
function ensureConfigDir() {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

/**
 * Read the credentials store.
 * @returns {CredentialsStore}
 */
export function readCredentials() {
  if (!existsSync(CREDENTIALS_FILE)) {
    return { profiles: {}, activeProfile: '' };
  }

  try {
    const raw = readFileSync(CREDENTIALS_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return { profiles: {}, activeProfile: '' };
  }
}

/**
 * Write the credentials store with secure permissions.
 * @param {CredentialsStore} store
 */
export function writeCredentials(store) {
  ensureConfigDir();
  writeFileSync(CREDENTIALS_FILE, JSON.stringify(store, null, 2), { mode: 0o600 });
  // Ensure permissions even if file existed
  try {
    chmodSync(CREDENTIALS_FILE, 0o600);
  } catch {
    // May fail on some systems; not critical
  }
}

/**
 * Save a new profile.
 * @param {string} name      - Profile name
 * @param {WpepProfile} profile
 */
export function saveProfile(name, profile) {
  const store = readCredentials();
  store.profiles[name] = profile;
  store.activeProfile = name;
  writeCredentials(store);
}

/**
 * Remove a profile.
 * @param {string} name
 */
export function removeProfile(name) {
  const store = readCredentials();
  delete store.profiles[name];
  if (store.activeProfile === name) {
    const remaining = Object.keys(store.profiles);
    store.activeProfile = remaining.length > 0 ? remaining[0] : '';
  }
  writeCredentials(store);
}

/**
 * Get a profile by name, or the active profile.
 * @param {string} [name] - Profile name; uses active if omitted
 * @returns {WpepProfile|null}
 */
export function getProfile(name) {
  const store = readCredentials();
  const profileName = name || store.activeProfile;
  return store.profiles[profileName] || null;
}

/**
 * Get the profile referenced by a project's site.config.json.
 * @param {object} config - Parsed site.config.json
 * @returns {WpepProfile|null}
 */
export function getProjectProfile(config) {
  const profileName = config?.wordpress?.profile;
  if (!profileName) {
    return getProfile(); // Fall back to active profile
  }
  return getProfile(profileName);
}

/**
 * List all profile names.
 * @returns {string[]}
 */
export function listProfiles() {
  const store = readCredentials();
  return Object.keys(store.profiles);
}

/**
 * Get the active profile name.
 * @returns {string}
 */
export function getActiveProfileName() {
  const store = readCredentials();
  return store.activeProfile;
}

/**
 * Derive a profile name from a URL.
 * @param {string} url
 * @returns {string}
 */
export function profileNameFromUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/\./g, '-');
  } catch {
    return 'default';
  }
}
