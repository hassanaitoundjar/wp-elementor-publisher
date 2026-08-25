/**
 * Deterministic ID Generator for Elementor elements.
 *
 * Elementor requires 7-8 character alphanumeric IDs.
 * We generate these deterministically from the AST node ID
 * so the same input always produces the same output.
 */

/**
 * Generate a deterministic Elementor-compatible ID from an AST node ID.
 * Uses a simple hash to produce a 7-char alphanumeric string.
 * @param {string} nodeId - The AST node's unique ID
 * @returns {string} 7-character alphanumeric Elementor ID
 */
export function toElementorId(nodeId) {
  let hash = 0;
  for (let i = 0; i < nodeId.length; i++) {
    const char = nodeId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }

  // Convert to base-36 (0-9, a-z) and take 7 characters
  const base36 = Math.abs(hash).toString(36);
  // Pad if necessary
  return base36.padStart(7, 'a').substring(0, 7);
}

/**
 * Track used IDs to prevent collisions within a page.
 */
export class ElementorIdTracker {
  constructor() {
    /** @type {Set<string>} */
    this._used = new Set();
    this._counter = 0;
  }

  /**
   * Get a unique Elementor ID for an AST node.
   * @param {string} nodeId
   * @returns {string}
   */
  getId(nodeId) {
    let id = toElementorId(nodeId);

    // If collision, append counter
    while (this._used.has(id)) {
      this._counter++;
      id = toElementorId(nodeId + this._counter);
    }

    this._used.add(id);
    return id;
  }

  /** Reset the tracker */
  reset() {
    this._used.clear();
    this._counter = 0;
  }
}
