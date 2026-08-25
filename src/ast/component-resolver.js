/**
 * Component resolver — handles data-wpep attributes for reusable components.
 *
 * V1 STUB: This module detects data-wpep attributes and logs them,
 * but does not expand components. Full component support is post-V1.
 */

/** Set of known component names for future implementation */
const KNOWN_COMPONENTS = new Set([
  'hero', 'navbar', 'features', 'pricing',
  'testimonials', 'faq', 'cta', 'footer'
]);

/**
 * Check if an element has a data-wpep attribute.
 * @param {object} attribs - Cheerio element attributes
 * @returns {{ isComponent: boolean, componentName: string|null }}
 */
export function detectComponent(attribs) {
  const wpepAttr = attribs?.['data-wpep'];
  if (!wpepAttr) {
    return { isComponent: false, componentName: null };
  }

  // Special non-component attributes (used for widget type hints)
  if (wpepAttr === 'button') {
    return { isComponent: false, componentName: null };
  }

  return {
    isComponent: KNOWN_COMPONENTS.has(wpepAttr),
    componentName: wpepAttr
  };
}

/**
 * Check if a data-wpep value indicates a button.
 * @param {object} attribs
 * @returns {boolean}
 */
export function isWpepButton(attribs) {
  return attribs?.['data-wpep'] === 'button';
}
