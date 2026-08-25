/**
 * Widget Mappers — Maps each WPEP AST node type to an Elementor element.
 *
 * Each mapper function takes an AST node and returns an Elementor element
 * object with the correct elType, widgetType, and settings.
 */

import {
  stylesToHeadingSettings,
  stylesToTextSettings,
  stylesToButtonSettings,
  stylesToImageSettings,
  stylesToContainerSettings
} from './style-to-settings.js';

/**
 * Map a HeadingNode to an Elementor heading widget.
 * @param {import('../ast/types.js').HeadingNode} node
 * @param {string} elId - Elementor element ID
 * @returns {object} Elementor element
 */
export function mapHeading(node, elId) {
  const settings = {
    title: node.text,
    header_size: `h${node.level}`,
    ...stylesToHeadingSettings(node.styles)
  };

  if (node.link) {
    settings.link = { url: node.link, is_external: false, nofollow: false };
  }

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'heading',
    settings,
    elements: []
  };
}

/**
 * Map a TextNode to an Elementor text-editor widget.
 * @param {import('../ast/types.js').TextNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapText(node, elId) {
  const settings = {
    editor: node.html,
    ...stylesToTextSettings(node.styles)
  };

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'text-editor',
    settings,
    elements: []
  };
}

/**
 * Map an ImageNode to an Elementor image widget.
 * @param {import('../ast/types.js').ImageNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapImage(node, elId) {
  const settings = {
    image: {
      url: node.src,
      id: '',  // Will be set after media upload
      alt: node.alt
    },
    image_size: 'full',
    ...stylesToImageSettings(node.styles)
  };

  if (node.width) {
    settings.width = { size: node.width, unit: 'px' };
  }

  if (node.link) {
    settings.link_to = 'custom';
    settings.link = { url: node.link, is_external: false, nofollow: false };
  }

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'image',
    settings,
    elements: []
  };
}

/**
 * Map a ButtonNode to an Elementor button widget.
 * @param {import('../ast/types.js').ButtonNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapButton(node, elId) {
  const settings = {
    text: node.text,
    link: {
      url: node.url,
      is_external: node.target === '_blank',
      nofollow: false
    },
    ...stylesToButtonSettings(node.styles)
  };

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'button',
    settings,
    elements: []
  };
}

/**
 * Map a DividerNode to an Elementor divider widget.
 * @param {import('../ast/types.js').DividerNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapDivider(node, elId) {
  const settings = {
    style: 'solid'
  };

  if (node.weight) {
    settings.weight = { size: node.weight, unit: 'px' };
  }

  if (node.color) {
    settings.color = node.color;
  }

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'divider',
    settings,
    elements: []
  };
}

/**
 * Map a VideoNode to an Elementor video widget.
 * @param {import('../ast/types.js').VideoNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapVideo(node, elId) {
  const settings = {
    video_type: node.videoType
  };

  if (node.videoType === 'youtube') {
    settings.youtube_url = node.url;
  } else if (node.videoType === 'vimeo') {
    settings.vimeo_url = node.url;
  } else {
    settings.hosted_url = { url: node.url };
  }

  if (node.autoplay) settings.autoplay = 'yes';
  if (node.loop) settings.loop = 'yes';
  if (node.muted) settings.mute = 'yes';

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'video',
    settings,
    elements: []
  };
}

/**
 * Map a ListNode to an Elementor text-editor widget.
 * Lists are preserved as HTML within the text-editor widget.
 * @param {import('../ast/types.js').ListNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapList(node, elId) {
  const tag = node.ordered ? 'ol' : 'ul';
  const itemsHtml = node.items.map(item => `<li>${item}</li>`).join('\n');
  const html = `<${tag}>\n${itemsHtml}\n</${tag}>`;

  const settings = {
    editor: html,
    ...stylesToTextSettings(node.styles)
  };

  return {
    id: elId,
    elType: 'widget',
    widgetType: 'text-editor',
    settings,
    elements: []
  };
}

/**
 * Map a RawHtmlNode to an Elementor HTML widget.
 * @param {import('../ast/types.js').RawHtmlNode} node
 * @param {string} elId
 * @returns {object}
 */
export function mapRawHtml(node, elId) {
  return {
    id: elId,
    elType: 'widget',
    widgetType: 'html',
    settings: {
      html: node.html
    },
    elements: []
  };
}

/**
 * Map a ContainerNode to an Elementor container element.
 * @param {import('../ast/types.js').ContainerNode} node
 * @param {string} elId
 * @param {object[]} childElements - Already-rendered child Elementor elements
 * @returns {object}
 */
export function mapContainer(node, elId, childElements) {
  const settings = {
    flex_direction: node.layout,
    content_width: node.isFullWidth ? 'full' : 'boxed',
    ...stylesToContainerSettings(node.styles)
  };

  return {
    id: elId,
    elType: 'container',
    isInner: false,
    settings,
    elements: childElements
  };
}
