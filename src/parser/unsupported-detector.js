/**
 * Unsupported CSS Detector
 *
 * Scans CSS declarations and selectors for features that cannot be
 * converted to Elementor in V1. Produces clear warnings with suggestions.
 */

/**
 * CSS property patterns that are unsupported in V1.
 * Each entry has a pattern (regex or string), a message, and a suggestion.
 */
const UNSUPPORTED_PATTERNS = [
  {
    match: (prop) => prop === 'display' && ['grid', 'inline-grid'].includes,
    test: (prop, val) => prop === 'display' && (val === 'grid' || val === 'inline-grid'),
    message: 'CSS Grid detected',
    suggestion: 'Use nested <div> containers instead, or accept HTML widget fallback'
  },
  {
    test: (prop) => prop.startsWith('grid-'),
    message: 'CSS Grid property detected',
    suggestion: 'CSS Grid is not supported in V1; use flexbox or nested containers'
  },
  {
    test: (prop, val) => prop === 'display' && val === 'flex',
    message: 'Flexbox on non-section element',
    suggestion: 'Use <section> or structural <div> containers for flex layouts'
  },
  {
    test: (prop, val) => typeof val === 'string' && val.includes('calc('),
    message: 'calc() expression detected',
    suggestion: 'Use a fixed value; calc() is not converted to Elementor settings'
  },
  {
    test: (prop, val) => typeof val === 'string' && val.includes('var(--'),
    message: 'CSS custom property (var()) detected',
    suggestion: 'Use literal values; CSS variables are not resolved during conversion'
  },
  {
    test: (prop) => prop === 'animation' || prop === 'animation-name',
    message: 'CSS animation detected',
    suggestion: 'Use Elementor\'s built-in motion effects instead'
  },
  {
    test: (prop) => prop === 'transition',
    message: 'CSS transition detected',
    suggestion: 'Elementor handles transitions via its own hover settings'
  },
  {
    test: (prop) => prop === '@keyframes',
    message: 'CSS keyframes detected',
    suggestion: 'Keyframes are not converted; use Elementor motion effects'
  },
  {
    test: (prop) => prop === 'position',
    testValue: (val) => ['absolute', 'fixed', 'sticky'].includes(val),
    message: 'position: absolute/fixed/sticky detected',
    suggestion: 'Use Elementor\'s positioning settings or restructure layout'
  },
  {
    test: (prop) => prop === 'transform',
    message: 'CSS transform detected',
    suggestion: 'Use Elementor\'s transform controls in Advanced tab'
  },
  {
    test: (prop) => prop === 'filter' || prop === 'backdrop-filter',
    message: 'CSS filter/backdrop-filter detected',
    suggestion: 'Use Elementor\'s CSS filter controls instead'
  },
  {
    test: (prop) => prop === 'clip-path',
    message: 'CSS clip-path detected',
    suggestion: 'Not supported; consider using Elementor shape dividers'
  },
  {
    test: (prop) => prop === 'shape-outside',
    message: 'CSS shape-outside detected',
    suggestion: 'Not supported in Elementor conversion'
  }
];

/**
 * Check a CSS declaration for unsupported features.
 * @param {string} property - CSS property name
 * @param {string} value    - CSS property value
 * @param {string} selector - CSS selector context
 * @param {number} [line]   - Line number in CSS file
 * @returns {import('../ast/types.js').Warning|null} Warning or null if supported
 */
export function detectUnsupported(property, value, selector, line) {
  for (const pattern of UNSUPPORTED_PATTERNS) {
    // Run the primary test
    let testResult = false;
    try {
      testResult = pattern.test(property, value);
    } catch {
      continue;
    }

    if (!testResult) continue;

    // If pattern has a secondary value check, apply it
    if (pattern.testValue && !pattern.testValue(value)) {
      continue;
    }

    return {
      level: 'warn',
      message: `${pattern.message} in ${selector}`,
      source: selector,
      line,
      suggestion: pattern.suggestion
    };
  }

  return null;
}

/**
 * Check a full selector for unsupported pseudo-elements/selectors.
 * @param {string} selector
 * @param {number} [line]
 * @returns {import('../ast/types.js').Warning|null}
 */
export function detectUnsupportedSelector(selector, line) {
  const unsupportedPseudos = ['::before', '::after', ':nth-child', ':nth-of-type', ':not('];

  for (const pseudo of unsupportedPseudos) {
    if (selector.includes(pseudo)) {
      return {
        level: 'info',
        message: `Complex selector "${selector}" — pseudo-elements/selectors are not mapped to Elementor`,
        source: selector,
        line,
        suggestion: 'Styles from complex selectors may not transfer. Review in Elementor after publishing.'
      };
    }
  }

  // Media queries
  if (selector.startsWith('@media')) {
    return {
      level: 'info',
      message: 'Media query detected — Elementor handles responsive design through its own breakpoints',
      source: selector,
      line,
      suggestion: 'Adjust responsive settings in Elementor editor after publishing'
    };
  }

  return null;
}
