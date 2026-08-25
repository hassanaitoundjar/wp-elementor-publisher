/**
 * Elementor Renderer — Converts a WPEP AST into Elementor JSON (_elementor_data).
 *
 * Pipeline: WPEP AST → Elementor Renderer → JSON array
 *
 * The renderer walks the AST tree, using widget mappers to convert each
 * node into the corresponding Elementor element structure.
 */

import { ElementorIdTracker } from './id-generator.js';
import {
  mapHeading,
  mapText,
  mapImage,
  mapButton,
  mapDivider,
  mapVideo,
  mapList,
  mapRawHtml,
  mapContainer
} from './widget-mappers.js';

/**
 * Render a WPEP AST document to Elementor JSON format.
 * @param {import('../ast/types.js').WpepDocument} doc - The WPEP document
 * @returns {{ elementorData: object[], widgetCount: number }}
 */
export function renderToElementor(doc) {
  const idTracker = new ElementorIdTracker();
  let widgetCount = 0;

  /**
   * Recursively render an AST node to an Elementor element.
   * @param {import('../ast/types.js').WpepNode} node
   * @returns {object|null} Elementor element
   */
  function renderNode(node) {
    if (!node) return null;

    const elId = idTracker.getId(node.id);

    switch (node.type) {
      case 'container': {
        // Render children first
        const childElements = [];
        for (const child of node.children) {
          const rendered = renderNode(child);
          if (rendered) {
            childElements.push(rendered);
          }
        }
        widgetCount += childElements.length;
        return mapContainer(node, elId, childElements);
      }

      case 'heading':
        widgetCount++;
        return mapHeading(node, elId);

      case 'text':
        widgetCount++;
        return mapText(node, elId);

      case 'image':
        widgetCount++;
        return mapImage(node, elId);

      case 'button':
        widgetCount++;
        return mapButton(node, elId);

      case 'divider':
        widgetCount++;
        return mapDivider(node, elId);

      case 'video':
        widgetCount++;
        return mapVideo(node, elId);

      case 'list':
        widgetCount++;
        return mapList(node, elId);

      case 'html':
        widgetCount++;
        return mapRawHtml(node, elId);

      case 'link':
        // Links are typically preserved within text nodes.
        // Standalone links get treated as text.
        widgetCount++;
        return mapText({
          ...node,
          html: `<a href="${node.url}"${node.target ? ` target="${node.target}"` : ''}>${node.text}</a>`
        }, elId);

      case 'component':
        // Components are not expanded in V1 — treat as container
        widgetCount++;
        const childElements = [];
        for (const child of (node.children || [])) {
          const rendered = renderNode(child);
          if (rendered) childElements.push(rendered);
        }
        return mapContainer(node, elId, childElements);

      default:
        return null;
    }
  }

  // The root container's children become the top-level Elementor elements
  const elementorData = [];

  if (doc.root && doc.root.children) {
    for (const child of doc.root.children) {
      const rendered = renderNode(child);
      if (rendered) {
        elementorData.push(rendered);
      }
    }
  }

  return { elementorData, widgetCount };
}

/**
 * Serialize Elementor data to the JSON string format stored in _elementor_data.
 * @param {object[]} elementorData
 * @returns {string}
 */
export function serializeElementorData(elementorData) {
  return JSON.stringify(elementorData);
}

/**
 * Validate the structure of Elementor JSON data.
 * Checks for required fields on each element.
 * @param {object[]} elementorData
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateElementorData(elementorData) {
  const errors = [];

  if (!Array.isArray(elementorData)) {
    return { valid: false, errors: ['Elementor data must be a JSON array'] };
  }

  function validateElement(el, path) {
    if (!el.id) {
      errors.push(`${path}: Missing required field "id"`);
    }
    if (!el.elType) {
      errors.push(`${path}: Missing required field "elType"`);
    }
    if (el.elType === 'widget' && !el.widgetType) {
      errors.push(`${path}: Widget element missing "widgetType"`);
    }
    if (!el.settings || typeof el.settings !== 'object') {
      errors.push(`${path}: Missing or invalid "settings"`);
    }

    // Validate children
    if (el.elements && Array.isArray(el.elements)) {
      el.elements.forEach((child, i) => {
        validateElement(child, `${path}.elements[${i}]`);
      });
    }
  }

  elementorData.forEach((el, i) => {
    validateElement(el, `[${i}]`);
  });

  return { valid: errors.length === 0, errors };
}
