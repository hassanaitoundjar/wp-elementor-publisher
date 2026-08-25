#!/usr/bin/env node

import { Command } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));

const program = new Command();

program
  .name('wpep')
  .description('Build websites locally with HTML/CSS, publish to WordPress as Elementor pages')
  .version(pkg.version);

// wpep init <project-name>
program
  .command('init <project-name>')
  .description('Scaffold a new WPEP site project')
  .action(async (projectName) => {
    const { initProject } = await import('../src/cli/init.js');
    await initProject(projectName);
  });

// wpep dev
program
  .command('dev')
  .description('Start local development server with hot reload')
  .option('-p, --port <port>', 'Port number', '3456')
  .action(async (options) => {
    const { startDev } = await import('../src/cli/dev.js');
    await startDev(options);
  });

// wpep build
program
  .command('build')
  .description('Parse HTML/CSS and generate Elementor JSON')
  .option('--ast', 'Output raw WPEP AST for debugging')
  .option('--verbose', 'Show detailed conversion info')
  .action(async (options) => {
    const { runBuild } = await import('../src/cli/build.js');
    await runBuild(options);
  });

// wpep login
program
  .command('login')
  .description('Authenticate with a WordPress site')
  .action(async () => {
    const { runLogin } = await import('../src/cli/login.js');
    await runLogin();
  });

// wpep logout
program
  .command('logout')
  .description('Remove stored WordPress credentials')
  .option('--profile <name>', 'Profile to remove')
  .action(async (options) => {
    const { runLogout } = await import('../src/cli/login.js');
    await runLogout(options);
  });

// wpep publish
program
  .command('publish')
  .description('Publish pages to WordPress')
  .option('--page <name>', 'Publish a single page by name (without .html)')
  .option('--dry-run', 'Show what would happen without making changes')
  .option('--force-new', 'Create new pages even if slug already exists')
  .option('--status <status>', 'Override publish status (draft|publish)', '')
  .action(async (options) => {
    const { runPublish } = await import('../src/cli/publish.js');
    await runPublish(options);
  });

// wpep config --test
program
  .command('config')
  .description('Test WordPress connection and configuration')
  .option('--test', 'Test the WordPress connection')
  .action(async (options) => {
    const { runConfigTest } = await import('../src/cli/config-test.js');
    await runConfigTest(options);
  });

program.parse();
