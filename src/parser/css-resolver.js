/**
 * CSS Resolver — Parses CSS files and resolves computed styles per selector.
 * Uses css-tree for robust CSS parsing.
 */

import * as csstree from 'css-tree';
import { readFileSync } from 'fs';
import { applyProperty } from './css-property-map.js';
import { detectUnsupported, detectUnsupportedSelector } from './unsupported-detector.js';

/**
 * Parsed CSS rule with selector and resolved styles.
 * @typedef {object} ResolvedRule
 * @property {string} selector
 * @property {import('../ast/types.js').WpepStyles} styles
 * @property {number} specificity - Rough specificity for cascade ordering
 */

/**
 * Parse a CSS file and return resolved rules + warnings.
 * @param {string} cssFilePath - Absolute path to CSS file
 * @param {import('../ast/warning-collector.js').WarningCollector} warnings
 * @returns {ResolvedRule[]}
 */
export function parseCssFile(cssFilePath, warnings) {
  const cssContent = readFileSync(cssFilePath, 'utf-8');
  return parseCssString(cssContent, warnings, cssFilePath);
}

/**
 * Parse a CSS string and return resolved rules + warnings.
 * @param {string} cssContent
 * @param {import('../ast/warning-collector.js').WarningCollector} warnings
 * @param {string} [sourceFile]
 * @returns {ResolvedRule[]}
 */
export function parseCssString(cssContent, warnings, sourceFile) {
  const rules = [];

  let ast;
  try {
    ast = csstree.parse(cssContent, {
      positions: true,
      parseCustomProperty: false
    });
  } catch (err) {
    warnings.error(`Failed to parse CSS${sourceFile ? ` (${sourceFile})` : ''}: ${err.message}`);
    return rules;
  }

  csstree.walk(ast, {
    visit: 'Rule',
    enter(node) {
      // Get the selector text
      const selectorText = csstree.generate(node.prelude);

      // Check for unsupported selectors
      const selectorWarning = detectUnsupportedSelector(selectorText);
      if (selectorWarning) {
        warnings.add(selectorWarning.level, selectorWarning.message, {
          source: selectorWarning.source,
          suggestion: selectorWarning.suggestion
        });
      }

      // Parse declarations in this rule
      const styles = {};
      let hasUnsupported = false;

      if (node.block && node.block.children) {
        node.block.children.forEach((declaration) => {
          if (declaration.type !== 'Declaration') return;

          const property = declaration.property;
          const value = csstree.generate(declaration.value);
          const line = declaration.loc?.start?.line;

          // Try to apply as a supported property
          const handled = applyProperty(styles, property, value);

          // Check if it's a known-unsupported feature
          const unsupported = detectUnsupported(property, value, selectorText, line);
          if (unsupported) {
            warnings.add(unsupported.level, unsupported.message, {
              source: unsupported.source,
              line: unsupported.line,
              suggestion: unsupported.suggestion
            });
            hasUnsupported = true;
          }
        });
      }

      // Only add rules that have at least one resolved style
      if (Object.keys(styles).length > 0) {
        rules.push({
          selector: selectorText,
          styles,
          specificity: calculateSpecificity(selectorText)
        });
      }
    }
  });

  // Handle @media rules
  csstree.walk(ast, {
    visit: 'Atrule',
    enter(node) {
      if (node.name === 'media') {
        const mediaText = csstree.generate(node.prelude);
        warnings.info(`Media query detected: @media ${mediaText}`, {
          source: `@media ${mediaText}`,
          suggestion: 'Elementor handles responsive design through its own breakpoints'
        });
      }
      if (node.name === 'keyframes') {
        const name = csstree.generate(node.prelude);
        warnings.warn(`CSS keyframes "${name}" detected`, {
          source: `@keyframes ${name}`,
          suggestion: 'Keyframes are not converted; use Elementor motion effects'
        });
      }
    }
  });

  return rules;
}

/**
 * Calculate a rough specificity score for a selector.
 * Used for cascade ordering (higher = more specific).
 * This is simplified — not a full CSS specificity calculator.
 * @param {string} selector
 * @returns {number}
 */
function calculateSpecificity(selector) {
  let score = 0;
  // IDs
  score += (selector.match(/#/g) || []).length * 100;
  // Classes, attributes, pseudo-classes
  score += (selector.match(/\./g) || []).length * 10;
  score += (selector.match(/\[/g) || []).length * 10;
  score += (selector.match(/:/g) || []).length * 10;
  // Elements, pseudo-elements
  score += (selector.match(/[a-z]+/gi) || []).length * 1;
  return score;
}

/**
 * Match a cheerio element against a set of CSS rules.
 * Returns the merged styles that apply to this element.
 * @param {object} element - Cheerio element
 * @param {Function} $ - Cheerio instance
 * @param {ResolvedRule[]} rules - Parsed CSS rules
 * @returns {import('../ast/types.js').WpepStyles}
 */
export function resolveStylesForElement(element, $, rules) {
  const merged = {};

  // Get element's inline style if any
  const inlineStyle = $(element).attr('style');

  // Match against CSS rules (lower specificity first, so higher ones override)
  const sortedRules = [...rules].sort((a, b) => a.specificity - b.specificity);

  for (const rule of sortedRules) {
    try {
      if ($(element).is(rule.selector)) {
        Object.assign(merged, deepMergeStyles(merged, rule.styles));
      }
    } catch {
      // Some selectors may not be matchable via cheerio's .is()
      // (e.g., pseudo-elements) — skip silently
    }
  }

  // Inline styles override everything
  if (inlineStyle) {
    const inlineRules = parseInlineStyle(inlineStyle);
    Object.assign(merged, deepMergeStyles(merged, inlineRules));
  }

  return merged;
}

/**
 * Parse an inline style string into a WpepStyles object.
 * @param {string} styleStr
 * @returns {import('../ast/types.js').WpepStyles}
 */
function parseInlineStyle(styleStr) {
  const styles = {};
  const declarations = styleStr.split(';').map(s => s.trim()).filter(Boolean);

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const property = decl.substring(0, colonIdx).trim();
    const value = decl.substring(colonIdx + 1).trim();
    applyProperty(styles, property, value);
  }

  return styles;
}

/**
 * Deep-merge two style objects (spacing/border need nested merge).
 * @param {object} base
 * @param {object} override
 * @returns {object}
 */
function deepMergeStyles(base, override) {
  const result = { ...base };

  for (const [key, value] of Object.entries(override)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = { ...(result[key] || {}), ...value };
    } else {
      result[key] = value;
    }
  }

  return result;
}
