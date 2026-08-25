/**
 * Warning collector — aggregates, deduplicates, and categorizes
 * conversion warnings generated during HTML/CSS parsing and AST building.
 */

export class WarningCollector {
  constructor() {
    /** @type {import('./types.js').Warning[]} */
    this.warnings = [];
    /** @type {Set<string>} */
    this._seen = new Set();
  }

  /**
   * Add a warning. Duplicates (same message + source) are ignored.
   * @param {'info'|'warn'|'error'} level
   * @param {string} message
   * @param {object} [opts]
   * @param {string} [opts.source]
   * @param {number} [opts.line]
   * @param {string} [opts.suggestion]
   */
  add(level, message, opts = {}) {
    const key = `${level}:${message}:${opts.source || ''}`;
    if (this._seen.has(key)) return;
    this._seen.add(key);

    this.warnings.push({
      level,
      message,
      source: opts.source || undefined,
      line: opts.line || undefined,
      suggestion: opts.suggestion || undefined
    });
  }

  /** Shorthand for warn-level */
  warn(message, opts) {
    this.add('warn', message, opts);
  }

  /** Shorthand for info-level */
  info(message, opts) {
    this.add('info', message, opts);
  }

  /** Shorthand for error-level */
  error(message, opts) {
    this.add('error', message, opts);
  }

  /**
   * Get all warnings of a specific level.
   * @param {'info'|'warn'|'error'} level
   * @returns {import('./types.js').Warning[]}
   */
  byLevel(level) {
    return this.warnings.filter(w => w.level === level);
  }

  /**
   * Get counts by level.
   * @returns {{ info: number, warn: number, error: number, total: number }}
   */
  get counts() {
    const info = this.byLevel('info').length;
    const warn = this.byLevel('warn').length;
    const error = this.byLevel('error').length;
    return { info, warn, error, total: info + warn + error };
  }

  /**
   * Get all warnings as an array (for serialization).
   * @returns {import('./types.js').Warning[]}
   */
  toArray() {
    return [...this.warnings];
  }

  /** Check if there are any errors */
  get hasErrors() {
    return this.byLevel('error').length > 0;
  }

  /** Check if there are any warnings (warn or error) */
  get hasWarnings() {
    return this.warnings.some(w => w.level === 'warn' || w.level === 'error');
  }

  /** Reset all warnings */
  clear() {
    this.warnings = [];
    this._seen.clear();
  }
}
