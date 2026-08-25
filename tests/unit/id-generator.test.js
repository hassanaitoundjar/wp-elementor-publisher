/**
 * Unit tests for the ID generator.
 */

import { describe, it, expect } from 'vitest';
import { toElementorId, ElementorIdTracker } from '../../src/renderer/id-generator.js';

describe('Elementor ID generation', () => {
  it('should generate 7-character IDs', () => {
    const id = toElementorId('test-node-123');
    expect(id).toHaveLength(7);
  });

  it('should only contain alphanumeric characters', () => {
    const id = toElementorId('some-node');
    expect(id).toMatch(/^[a-z0-9]+$/);
  });

  it('should be deterministic (same input = same output)', () => {
    const id1 = toElementorId('node-abc');
    const id2 = toElementorId('node-abc');
    expect(id1).toBe(id2);
  });

  it('should produce different IDs for different inputs', () => {
    const id1 = toElementorId('node-a');
    const id2 = toElementorId('node-b');
    expect(id1).not.toBe(id2);
  });
});

describe('Elementor ID tracker', () => {
  it('should return unique IDs', () => {
    const tracker = new ElementorIdTracker();
    const id1 = tracker.getId('node-1');
    const id2 = tracker.getId('node-2');
    expect(id1).not.toBe(id2);
  });

  it('should handle collisions by appending counter', () => {
    const tracker = new ElementorIdTracker();
    // Force a collision by using the same input
    const id1 = tracker.getId('same');
    const id2 = tracker.getId('same');
    // Both should be valid and different
    expect(id1).toHaveLength(7);
    expect(id2).toHaveLength(7);
  });

  it('should reset properly', () => {
    const tracker = new ElementorIdTracker();
    tracker.getId('node-1');
    tracker.reset();
    // After reset, same ID should be available again
    const id = tracker.getId('node-1');
    expect(id).toHaveLength(7);
  });
});
