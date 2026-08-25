/**
 * CSS Property Map — maps CSS properties to WpepStyles fields.
 * Defines which properties are supported in V1 and how they map
 * to the intermediate AST style representation.
 */

/**
 * Map of supported CSS properties → WpepStyles field names.
 * @type {Object<string, string>}
 */
export const SUPPORTED_PROPERTIES = {
  'color':            'color',
  'background-color': 'backgroundColor',
  'font-size':        'fontSize',
  'font-weight':      'fontWeight',
  'text-align':       'textAlign',
  'width':            'width',
  'max-width':        'maxWidth',
  'border-radius':    'borderRadius',
  // Spacing and border are handled specially (see below)
};

/**
 * Spacing properties that map to SpacingValue objects.
 */
export const SPACING_PROPERTIES = {
  'padding':        'padding',
  'padding-top':    'padding.top',
  'padding-right':  'padding.right',
  'padding-bottom': 'padding.bottom',
  'padding-left':   'padding.left',
  'margin':         'margin',
  'margin-top':     'margin.top',
  'margin-right':   'margin.right',
  'margin-bottom':  'margin.bottom',
  'margin-left':    'margin.left',
};

/**
 * Parse a CSS shorthand spacing value (e.g., "10px 20px 30px 40px").
 * @param {string} value
 * @returns {import('../ast/types.js').SpacingValue}
 */
export function parseSpacingShorthand(value) {
  const parts = value.trim().split(/\s+/);
  switch (parts.length) {
    case 1:
      return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
    case 2:
      return { top: parts[0], right: parts[1], bottom: parts[0], left: parts[1] };
    case 3:
      return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[1] };
    case 4:
      return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
    default:
      return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
  }
}

/**
 * Parse a CSS border shorthand (e.g., "1px solid #333").
 * @param {string} value
 * @returns {import('../ast/types.js').BorderValue}
 */
export function parseBorderShorthand(value) {
  const parts = value.trim().split(/\s+/);
  const result = {};

  for (const part of parts) {
    if (/^\d/.test(part)) {
      result.width = part;
    } else if (['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none'].includes(part)) {
      result.type = part;
    } else {
      result.color = part;
    }
  }

  return result;
}

/**
 * Apply a single CSS declaration to a WpepStyles object.
 * @param {import('../ast/types.js').WpepStyles} styles - Styles object to mutate
 * @param {string} property - CSS property name
 * @param {string} value    - CSS property value
 * @returns {boolean} True if the property was handled
 */
export function applyProperty(styles, property, value) {
  // Direct mapping
  if (SUPPORTED_PROPERTIES[property]) {
    styles[SUPPORTED_PROPERTIES[property]] = value;
    return true;
  }

  // Spacing shorthand (padding, margin)
  if (property === 'padding' || property === 'margin') {
    styles[property] = parseSpacingShorthand(value);
    return true;
  }

  // Spacing individual sides
  if (SPACING_PROPERTIES[property]) {
    const [spacingType, side] = SPACING_PROPERTIES[property].split('.');
    if (!styles[spacingType]) {
      styles[spacingType] = {};
    }
    styles[spacingType][side] = value;
    return true;
  }

  // Border shorthand
  if (property === 'border') {
    styles.border = parseBorderShorthand(value);
    return true;
  }

  // Border individual properties
  if (property === 'border-width') {
    if (!styles.border) styles.border = {};
    styles.border.width = value;
    return true;
  }
  if (property === 'border-style') {
    if (!styles.border) styles.border = {};
    styles.border.type = value;
    return true;
  }
  if (property === 'border-color') {
    if (!styles.border) styles.border = {};
    styles.border.color = value;
    return true;
  }

  return false;
}
