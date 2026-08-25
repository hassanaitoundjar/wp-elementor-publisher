import chalk from 'chalk';

/**
 * Structured logger with colored output for the WPEP CLI.
 * All output goes through this module for consistent formatting.
 */

export const log = {
  /** Green checkmark + message */
  success(msg) {
    console.log(`  ${chalk.green('✓')} ${msg}`);
  },

  /** Yellow warning triangle + message */
  warn(msg) {
    console.log(`  ${chalk.yellow('⚠')} ${msg}`);
  },

  /** Red X + message */
  error(msg) {
    console.error(`  ${chalk.red('✗')} ${msg}`);
  },

  /** Blue info circle + message */
  info(msg) {
    console.log(`  ${chalk.blue('ℹ')} ${msg}`);
  },

  /** Indented sub-detail (for warnings, suggestions) */
  detail(msg) {
    console.log(`    ${chalk.dim('→')} ${msg}`);
  },

  /** Plain indented line */
  line(msg) {
    console.log(`  ${msg}`);
  },

  /** Blank line */
  blank() {
    console.log('');
  },

  /** Bold header */
  header(msg) {
    console.log('');
    console.log(`  ${chalk.bold(msg)}`);
  },

  /** Dim subheader */
  subheader(msg) {
    console.log(`  ${chalk.dim(msg)}`);
  },

  /** Table-style row with key and value */
  row(key, value) {
    const paddedKey = key.padEnd(14);
    console.log(`  ${chalk.dim(paddedKey)} ${value}`);
  },

  /** Deployment summary table row */
  tableRow(page, status, action) {
    const p = page.padEnd(12);
    const s = status === 'Published'
      ? chalk.green(status.padEnd(12))
      : chalk.yellow(status.padEnd(12));
    const a = action === 'Created'
      ? chalk.cyan(action)
      : action === 'Updated'
        ? chalk.blue(action)
        : chalk.dim(action);
    console.log(`  ${p}${s}${a}`);
  },

  /** Table header with separator */
  tableHeader(cols) {
    const header = cols.map(c => c.padEnd(12)).join('');
    console.log(`  ${chalk.bold(header)}`);
    console.log(`  ${cols.map(c => '─'.repeat(10) + '  ').join('')}`);
  },

  /** Separator line */
  separator() {
    console.log(chalk.dim('  ' + '─'.repeat(50)));
  },

  /** "Next steps" block */
  nextSteps(steps) {
    log.blank();
    log.line(chalk.bold('Next steps:'));
    steps.forEach(s => {
      log.line(`  ${chalk.cyan(s.cmd.padEnd(20))}${chalk.dim(`# ${s.desc}`)}`);
    });
    log.blank();
  }
};
