/**
 * Style-to-Settings Mapper
 *
 * Converts WPEP AST WpepStyles objects into Elementor widget/container
 * settings objects. Each Elementor widget type has slightly different
 * setting keys for the same visual property.
 */

/**
 * Convert WpepStyles to Elementor container settings.
 * @param {import('../ast/types.js').WpepStyles} styles
 * @returns {object} Elementor settings
 */
export function stylesToContainerSettings(styles) {
  const settings = {};

  if (styles.backgroundColor) {
    settings.background_background = 'classic';
    settings.background_color = styles.backgroundColor;
  }

  if (styles.padding) {
    settings.padding = spacingToElementor(styles.padding);
  }

  if (styles.margin) {
    settings.margin = spacingToElementor(styles.margin);
  }

  if (styles.width) {
    settings.width = sizeToElementor(styles.width);
  }

  if (styles.maxWidth) {
    settings.content_width = 'boxed';
    settings.boxed_width = sizeToElementor(styles.maxWidth);
  }

  if (styles.borderRadius) {
    settings.border_radius = radiusToElementor(styles.borderRadius);
  }

  if (styles.border) {
    Object.assign(settings, borderToElementor(styles.border));
  }

  if (styles.textAlign) {
    settings.flex_align_items = textAlignToFlex(styles.textAlign);
  }

  return settings;
}

/**
 * Convert WpepStyles to Elementor heading widget settings.
 * @param {import('../ast/types.js').WpepStyles} styles
 * @returns {object}
 */
export function stylesToHeadingSettings(styles) {
  const settings = {};

  if (styles.color) {
    settings.title_color = styles.color;
  }

  if (styles.fontSize) {
    settings.typography_typography = 'custom';
    settings.typography_font_size = sizeToElementor(styles.fontSize);
  }

  if (styles.fontWeight) {
    settings.typography_typography = 'custom';
    settings.typography_font_weight = styles.fontWeight;
  }

  if (styles.textAlign) {
    settings.align = styles.textAlign;
  }

  if (styles.margin) {
    settings._margin = spacingToElementor(styles.margin);
  }

  if (styles.padding) {
    settings._padding = spacingToElementor(styles.padding);
  }

  return settings;
}

/**
 * Convert WpepStyles to Elementor text-editor widget settings.
 * @param {import('../ast/types.js').WpepStyles} styles
 * @returns {object}
 */
export function stylesToTextSettings(styles) {
  const settings = {};

  if (styles.color) {
    settings.text_color = styles.color;
  }

  if (styles.fontSize) {
    settings.typography_typography = 'custom';
    settings.typography_font_size = sizeToElementor(styles.fontSize);
  }

  if (styles.fontWeight) {
    settings.typography_typography = 'custom';
    settings.typography_font_weight = styles.fontWeight;
  }

  if (styles.textAlign) {
    settings.align = styles.textAlign;
  }

  if (styles.margin) {
    settings._margin = spacingToElementor(styles.margin);
  }

  if (styles.padding) {
    settings._padding = spacingToElementor(styles.padding);
  }

  return settings;
}

/**
 * Convert WpepStyles to Elementor button widget settings.
 * @param {import('../ast/types.js').WpepStyles} styles
 * @returns {object}
 */
export function stylesToButtonSettings(styles) {
  const settings = {};

  if (styles.backgroundColor) {
    settings.button_background_background = 'classic';
    settings.button_background_color = styles.backgroundColor;
  }

  if (styles.color) {
    settings.button_text_color = styles.color;
  }

  if (styles.fontSize) {
    settings.typography_typography = 'custom';
    settings.typography_font_size = sizeToElementor(styles.fontSize);
  }

  if (styles.fontWeight) {
    settings.typography_typography = 'custom';
    settings.typography_font_weight = styles.fontWeight;
  }

  if (styles.borderRadius) {
    settings.border_radius = radiusToElementor(styles.borderRadius);
  }

  if (styles.padding) {
    settings.button_padding = spacingToElementor(styles.padding);
  }

  if (styles.textAlign) {
    settings.align = styles.textAlign;
  }

  return settings;
}

/**
 * Convert WpepStyles to Elementor image widget settings.
 * @param {import('../ast/types.js').WpepStyles} styles
 * @returns {object}
 */
export function stylesToImageSettings(styles) {
  const settings = {};

  if (styles.width) {
    settings.width = sizeToElementor(styles.width);
  }

  if (styles.maxWidth) {
    settings.width = sizeToElementor(styles.maxWidth);
  }

  if (styles.borderRadius) {
    settings.image_border_radius = radiusToElementor(styles.borderRadius);
  }

  if (styles.margin) {
    settings._margin = spacingToElementor(styles.margin);
  }

  if (styles.textAlign) {
    settings.align = styles.textAlign;
  }

  return settings;
}

// ─── Conversion Helpers ─────────────────────────────────────────────────

/**
 * Convert a CSS spacing value to Elementor's spacing format.
 * @param {import('../ast/types.js').SpacingValue} spacing
 * @returns {object}
 */
function spacingToElementor(spacing) {
  if (!spacing) return {};

  const result = {
    unit: 'px',
    isLinked: false
  };

  if (spacing.top) result.top = stripUnit(spacing.top);
  if (spacing.right) result.right = stripUnit(spacing.right);
  if (spacing.bottom) result.bottom = stripUnit(spacing.bottom);
  if (spacing.left) result.left = stripUnit(spacing.left);

  // Detect the unit from the first available value
  const firstValue = spacing.top || spacing.right || spacing.bottom || spacing.left;
  if (firstValue) {
    if (firstValue.includes('em')) result.unit = 'em';
    else if (firstValue.includes('rem')) result.unit = 'rem';
    else if (firstValue.includes('%')) result.unit = '%';
    else result.unit = 'px';
  }

  return result;
}

/**
 * Convert a CSS size value (e.g., "48px", "2rem") to Elementor format.
 * @param {string} value
 * @returns {object}
 */
function sizeToElementor(value) {
  return {
    size: stripUnit(value),
    unit: extractUnit(value)
  };
}

/**
 * Convert border-radius to Elementor format.
 * @param {string} value
 * @returns {object}
 */
function radiusToElementor(value) {
  const parts = value.trim().split(/\s+/);
  const val = stripUnit(parts[0]);
  const unit = extractUnit(parts[0]);

  if (parts.length === 1) {
    return { top: val, right: val, bottom: val, left: val, unit, isLinked: true };
  }

  return {
    top: stripUnit(parts[0]),
    right: stripUnit(parts[1] || parts[0]),
    bottom: stripUnit(parts[2] || parts[0]),
    left: stripUnit(parts[3] || parts[1] || parts[0]),
    unit,
    isLinked: false
  };
}

/**
 * Convert border to Elementor border settings.
 * @param {import('../ast/types.js').BorderValue} border
 * @returns {object}
 */
function borderToElementor(border) {
  const settings = {};

  if (border.type && border.type !== 'none') {
    settings.border_border = border.type;
  }

  if (border.width) {
    settings.border_width = {
      top: stripUnit(border.width),
      right: stripUnit(border.width),
      bottom: stripUnit(border.width),
      left: stripUnit(border.width),
      unit: 'px',
      isLinked: true
    };
  }

  if (border.color) {
    settings.border_color = border.color;
  }

  return settings;
}

/**
 * Map text-align to Elementor flex alignment.
 */
function textAlignToFlex(align) {
  const map = {
    'left': 'flex-start',
    'center': 'center',
    'right': 'flex-end'
  };
  return map[align] || 'flex-start';
}

/**
 * Strip the unit from a CSS value, returning just the number.
 * @param {string} value
 * @returns {string}
 */
function stripUnit(value) {
  if (!value) return '0';
  const num = parseFloat(value);
  return isNaN(num) ? '0' : String(num);
}

/**
 * Extract the unit from a CSS value.
 * @param {string} value
 * @returns {string}
 */
function extractUnit(value) {
  if (!value) return 'px';
  if (value.includes('rem')) return 'rem';
  if (value.includes('em')) return 'em';
  if (value.includes('%')) return '%';
  if (value.includes('vw')) return 'vw';
  if (value.includes('vh')) return 'vh';
  return 'px';
}
