/**
 * Unit tests for the CSS resolver and unsupported CSS detection.
 */

import { describe, it, expect } from 'vitest';
import { parseCssString } from '../../src/parser/css-resolver.js';
import { applyProperty, parseSpacingShorthand, parseBorderShorthand } from '../../src/parser/css-property-map.js';
import { WarningCollector } from '../../src/ast/warning-collector.js';

// ─── CSS Property Mapping ──────────────────────────────────────────────

describe('CSS property mapping', () => {
  it('should map color', () => {
    const styles = {};
    const handled = applyProperty(styles, 'color', '#ff0000');
    expect(handled).toBe(true);
    expect(styles.color).toBe('#ff0000');
  });

  it('should map background-color', () => {
    const styles = {};
    applyProperty(styles, 'background-color', '#1a1a2e');
    expect(styles.backgroundColor).toBe('#1a1a2e');
  });

  it('should map font-size', () => {
    const styles = {};
    applyProperty(styles, 'font-size', '18px');
    expect(styles.fontSize).toBe('18px');
  });

  it('should map font-weight', () => {
    const styles = {};
    applyProperty(styles, 'font-weight', '700');
    expect(styles.fontWeight).toBe('700');
  });

  it('should map text-align', () => {
    const styles = {};
    applyProperty(styles, 'text-align', 'center');
    expect(styles.textAlign).toBe('center');
  });

  it('should map width', () => {
    const styles = {};
    applyProperty(styles, 'width', '100%');
    expect(styles.width).toBe('100%');
  });

  it('should map max-width', () => {
    const styles = {};
    applyProperty(styles, 'max-width', '1200px');
    expect(styles.maxWidth).toBe('1200px');
  });

  it('should map border-radius', () => {
    const styles = {};
    applyProperty(styles, 'border-radius', '8px');
    expect(styles.borderRadius).toBe('8px');
  });

  it('should return false for unsupported properties', () => {
    const styles = {};
    const handled = applyProperty(styles, 'cursor', 'pointer');
    expect(handled).toBe(false);
  });
});

// ─── Spacing Shorthand ─────────────────────────────────────────────────

describe('Spacing shorthand parsing', () => {
  it('should parse 1-value shorthand', () => {
    const result = parseSpacingShorthand('10px');
    expect(result).toEqual({ top: '10px', right: '10px', bottom: '10px', left: '10px' });
  });

  it('should parse 2-value shorthand', () => {
    const result = parseSpacingShorthand('10px 20px');
    expect(result).toEqual({ top: '10px', right: '20px', bottom: '10px', left: '20px' });
  });

  it('should parse 3-value shorthand', () => {
    const result = parseSpacingShorthand('10px 20px 30px');
    expect(result).toEqual({ top: '10px', right: '20px', bottom: '30px', left: '20px' });
  });

  it('should parse 4-value shorthand', () => {
    const result = parseSpacingShorthand('10px 20px 30px 40px');
    expect(result).toEqual({ top: '10px', right: '20px', bottom: '30px', left: '40px' });
  });

  it('should map padding shorthand to styles', () => {
    const styles = {};
    applyProperty(styles, 'padding', '20px 10px');
    expect(styles.padding).toEqual({ top: '20px', right: '10px', bottom: '20px', left: '10px' });
  });

  it('should map individual padding sides', () => {
    const styles = {};
    applyProperty(styles, 'padding-top', '15px');
    applyProperty(styles, 'padding-bottom', '25px');
    expect(styles.padding.top).toBe('15px');
    expect(styles.padding.bottom).toBe('25px');
  });
});

// ─── Border Shorthand ──────────────────────────────────────────────────

describe('Border shorthand parsing', () => {
  it('should parse border shorthand', () => {
    const result = parseBorderShorthand('1px solid #333');
    expect(result.width).toBe('1px');
    expect(result.type).toBe('solid');
    expect(result.color).toBe('#333');
  });

  it('should map border shorthand to styles', () => {
    const styles = {};
    applyProperty(styles, 'border', '2px dashed red');
    expect(styles.border.width).toBe('2px');
    expect(styles.border.type).toBe('dashed');
    expect(styles.border.color).toBe('red');
  });
});

// ─── CSS Resolver ──────────────────────────────────────────────────────

describe('CSS resolver', () => {
  it('should parse CSS rules with selectors and styles', () => {
    const css = '.hero { background-color: #1a1a2e; color: #fff; padding: 60px 20px; }';
    const warnings = new WarningCollector();
    const rules = parseCssString(css, warnings);

    expect(rules).toHaveLength(1);
    expect(rules[0].selector).toBe('.hero');
    expect(rules[0].styles.backgroundColor).toBe('#1a1a2e');
    expect(rules[0].styles.color).toBe('#fff');
    expect(rules[0].styles.padding).toBeDefined();
  });

  it('should parse multiple rules', () => {
    const css = `
      h1 { font-size: 48px; font-weight: 700; }
      p { color: #555; }
    `;
    const warnings = new WarningCollector();
    const rules = parseCssString(css, warnings);
    expect(rules).toHaveLength(2);
  });
});

// ─── Unsupported CSS Warnings ──────────────────────────────────────────

describe('Unsupported CSS warnings', () => {
  it('should warn about CSS Grid', () => {
    const css = '.grid { display: grid; grid-template-columns: 1fr 1fr; }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.hasWarnings).toBe(true);
    expect(warnings.warnings.some(w => w.message.includes('Grid'))).toBe(true);
  });

  it('should warn about animations', () => {
    const css = '.animated { animation: fadeIn 0.3s ease; }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('animation'))).toBe(true);
  });

  it('should warn about keyframes', () => {
    const css = '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('keyframes'))).toBe(true);
  });

  it('should warn about calc()', () => {
    const css = '.box { width: calc(100% - 40px); }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('calc'))).toBe(true);
  });

  it('should warn about CSS variables', () => {
    const css = '.themed { color: var(--primary); }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('var'))).toBe(true);
  });

  it('should warn about transforms', () => {
    const css = '.rotated { transform: rotate(45deg); }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('transform'))).toBe(true);
  });

  it('should warn about filters', () => {
    const css = '.blurred { filter: blur(5px); }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    expect(warnings.warnings.some(w => w.message.includes('filter'))).toBe(true);
  });

  it('should provide suggestions with warnings', () => {
    const css = '.grid { display: grid; }';
    const warnings = new WarningCollector();
    parseCssString(css, warnings);
    const gridWarning = warnings.warnings.find(w => w.message.includes('Grid'));
    expect(gridWarning?.suggestion).toBeDefined();
  });
});

// ─── Warning Collector ─────────────────────────────────────────────────

describe('Warning collector', () => {
  it('should deduplicate identical warnings', () => {
    const wc = new WarningCollector();
    wc.warn('Test warning', { source: '.hero' });
    wc.warn('Test warning', { source: '.hero' });
    expect(wc.warnings).toHaveLength(1);
  });

  it('should count by level', () => {
    const wc = new WarningCollector();
    wc.warn('Warn 1');
    wc.warn('Warn 2');
    wc.error('Error 1');
    wc.info('Info 1');

    const { warn, error, info, total } = wc.counts;
    expect(warn).toBe(2);
    expect(error).toBe(1);
    expect(info).toBe(1);
    expect(total).toBe(4);
  });
});
