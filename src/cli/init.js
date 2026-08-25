import { existsSync, mkdirSync, cpSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { log } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/** Root of the wpep package (two levels up from src/cli/) */
const PACKAGE_ROOT = resolve(__dirname, '..', '..');

/**
 * Scaffold a new WPEP project from the starter template.
 * @param {string} projectName - Directory name for the new project
 */
export async function initProject(projectName) {
  const targetDir = resolve(process.cwd(), projectName);

  // Check if directory already exists and is not empty
  if (existsSync(targetDir)) {
    const { readdirSync } = await import('fs');
    const contents = readdirSync(targetDir);
    if (contents.length > 0) {
      log.error(`Directory "${projectName}" already exists and is not empty.`);
      process.exit(1);
    }
  }

  log.blank();
  log.header(`Creating WPEP project: ${projectName}`);
  log.blank();

  // Create project directory
  mkdirSync(targetDir, { recursive: true });
  log.success(`Created project directory: ${projectName}/`);

  // Copy starter template
  const templateDir = join(PACKAGE_ROOT, 'templates', 'starter');
  cpSync(templateDir, targetDir, { recursive: true });
  log.success('Generated site.config.json');
  log.success('Created pages/ with 3 starter pages');
  log.success('Created styles/main.css');

  // Ensure assets/images directory exists
  mkdirSync(join(targetDir, 'assets', 'images'), { recursive: true });
  log.success('Created assets/images/');

  // Create .wpep/ directory for build outputs and tracking
  mkdirSync(join(targetDir, '.wpep'), { recursive: true });

  // Generate .gitignore
  const gitignoreContent = `# WPEP build outputs
.wpep/

# Dependencies
node_modules/

# OS files
.DS_Store
Thumbs.db

# Editor files
.vscode/
.idea/
*.swp
*.swo
`;
  writeFileSync(join(targetDir, '.gitignore'), gitignoreContent);
  log.success('Generated .gitignore');

  // Generate a README
  const readmeContent = `# ${projectName}

Built with [WPEP](https://github.com/wpep) — WordPress Elementor Publisher.

## Getting Started

\`\`\`bash
cd ${projectName}

# Start local preview with hot reload
wpep dev

# Connect to your WordPress site
wpep login

# Build and validate (shows warnings for unsupported CSS)
wpep build

# Publish to WordPress
wpep publish
\`\`\`

## Project Structure

\`\`\`
${projectName}/
├── pages/          # HTML page files
├── styles/         # CSS stylesheets
├── assets/
│   └── images/     # Image assets
├── site.config.json  # Project + WordPress configuration
└── .gitignore
\`\`\`

## Configuration

Edit \`site.config.json\` to configure page titles, slugs, and menu structure.

Credentials are stored securely in \`~/.config/wpep/\` — never in the project directory.
`;
  writeFileSync(join(targetDir, 'README.md'), readmeContent);

  log.nextSteps([
    { cmd: `cd ${projectName}`, desc: 'Enter project directory' },
    { cmd: 'wpep dev', desc: 'Start local preview' },
    { cmd: 'wpep login', desc: 'Connect to WordPress' }
  ]);
}
