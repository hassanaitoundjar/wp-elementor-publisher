import { resolve } from 'path';
import { existsSync } from 'fs';
import { createDevServer } from '../server/dev-server.js';
import { log } from '../utils/logger.js';

/**
 * Handle the `wpep dev` command.
 * Starts a local dev server with LiveReload for the current project.
 *
 * @param {object} options
 * @param {string} [options.port='3456'] - Port to run on
 */
export async function startDev(options) {
  const projectDir = resolve(process.cwd());
  const port = parseInt(options.port, 10) || 3456;

  // Verify we're in a WPEP project
  const configPath = resolve(projectDir, 'site.config.json');
  if (!existsSync(configPath)) {
    log.blank();
    log.error('No site.config.json found in the current directory.');
    log.detail('Make sure you are inside a WPEP project directory.');
    log.detail('Run "wpep init <project-name>" to create a new project.');
    log.blank();
    process.exit(1);
  }

  createDevServer(projectDir, port);
}
