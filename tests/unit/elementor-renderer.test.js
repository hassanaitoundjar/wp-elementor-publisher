/**
 * Unit tests for the Elementor renderer.
 * Tests AST → Elementor JSON conversion for each widget type.
 */

import { describe, it, expect } from 'vitest';
import { renderToElementor, validateElementorData } from '../../src/renderer/elementor-renderer.js';
import { createNode, createDocument } from '../../src/ast/types.js';

function makeDoc(children) {
  const root = createNode('container', 'body', {
    id: 'root-001',
    layout: 'column',
    isFullWidth: true,
    children
  });
  return createDocument({ source: 'test.html', title: 'Test', slug: 'test', root });
}

// ─── Heading Rendering ─────────────────────────────────────────────────

describe('Elementor heading rendering', () => {
  it('should render heading with correct widgetType', () => {
    const doc = makeDoc([
      createNode('heading', 'h1', { id: 'h-001', level: 1, text: 'Hello', children: [] })
    ]);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData).toHaveLength(1);
    const heading = elementorData[0];
    expect(heading.elType).toBe('widget');
    expect(heading.widgetType).toBe('heading');
    expect(heading.settings.title).toBe('Hello');
    expect(heading.settings.header_size).toBe('h1');
  });

  it('should map all heading levels correctly', () => {
    const children = [1, 2, 3, 4, 5, 6].map(level =>
      createNode('heading', `h${level}`, { id: `h-${level}`, level, text: `H${level}`, children: [] })
    );
    const doc = makeDoc(children);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData).toHaveLength(6);
    elementorData.forEach((el, i) => {
      expect(el.settings.header_size).toBe(`h${i + 1}`);
    });
  });
});

// ─── Text Rendering ────────────────────────────────────────────────────

describe('Elementor text rendering', () => {
  it('should render text-editor widget with HTML content', () => {
    const doc = makeDoc([
      createNode('text', 'p', { id: 't-001', html: 'Hello <strong>world</strong>', children: [] })
    ]);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData[0].widgetType).toBe('text-editor');
    expect(elementorData[0].settings.editor).toBe('Hello <strong>world</strong>');
  });
});

// ─── Image Rendering ───────────────────────────────────────────────────

describe('Elementor image rendering', () => {
  it('should render image widget with URL and alt', () => {
    const doc = makeDoc([
      createNode('image', 'img', {
        id: 'img-001', src: '/images/hero.jpg', alt: 'Hero', width: 800, children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData[0].widgetType).toBe('image');
    expect(elementorData[0].settings.image.url).toBe('/images/hero.jpg');
    expect(elementorData[0].settings.image.alt).toBe('Hero');
  });
});

// ─── Button Rendering ──────────────────────────────────────────────────

describe('Elementor button rendering', () => {
  it('should render button widget with text and link', () => {
    const doc = makeDoc([
      createNode('button', 'a', {
        id: 'btn-001', text: 'Sign Up', url: '/signup', target: '_self', children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData[0].widgetType).toBe('button');
    expect(elementorData[0].settings.text).toBe('Sign Up');
    expect(elementorData[0].settings.link.url).toBe('/signup');
  });

  it('should handle external links', () => {
    const doc = makeDoc([
      createNode('button', 'a', {
        id: 'btn-002', text: 'External', url: 'https://example.com', target: '_blank', children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.link.is_external).toBe(true);
  });
});

// ─── Divider Rendering ─────────────────────────────────────────────────

describe('Elementor divider rendering', () => {
  it('should render divider widget', () => {
    const doc = makeDoc([
      createNode('divider', 'hr', { id: 'div-001', children: [] })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].widgetType).toBe('divider');
    expect(elementorData[0].settings.style).toBe('solid');
  });
});

// ─── Video Rendering ───────────────────────────────────────────────────

describe('Elementor video rendering', () => {
  it('should render hosted video', () => {
    const doc = makeDoc([
      createNode('video', 'video', {
        id: 'vid-001', videoType: 'hosted', url: '/video.mp4', children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].widgetType).toBe('video');
    expect(elementorData[0].settings.video_type).toBe('hosted');
  });

  it('should render YouTube video', () => {
    const doc = makeDoc([
      createNode('video', 'iframe', {
        id: 'vid-002', videoType: 'youtube',
        url: 'https://youtube.com/embed/abc', children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.youtube_url).toBe('https://youtube.com/embed/abc');
  });
});

// ─── List Rendering ────────────────────────────────────────────────────

describe('Elementor list rendering', () => {
  it('should render unordered list as text-editor with HTML', () => {
    const doc = makeDoc([
      createNode('list', 'ul', {
        id: 'list-001', ordered: false, items: ['Item 1', 'Item 2'], children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].widgetType).toBe('text-editor');
    expect(elementorData[0].settings.editor).toContain('<ul>');
    expect(elementorData[0].settings.editor).toContain('<li>Item 1</li>');
  });
});

// ─── Container Rendering ───────────────────────────────────────────────

describe('Elementor container rendering', () => {
  it('should render container with children', () => {
    const doc = makeDoc([
      createNode('container', 'section', {
        id: 'sec-001',
        layout: 'column',
        isFullWidth: false,
        children: [
          createNode('heading', 'h1', { id: 'h-001', level: 1, text: 'Title', children: [] }),
          createNode('text', 'p', { id: 't-001', html: 'Content', children: [] })
        ]
      })
    ]);
    const { elementorData } = renderToElementor(doc);

    expect(elementorData).toHaveLength(1);
    expect(elementorData[0].elType).toBe('container');
    expect(elementorData[0].elements).toHaveLength(2);
    expect(elementorData[0].elements[0].widgetType).toBe('heading');
    expect(elementorData[0].elements[1].widgetType).toBe('text-editor');
  });
});

// ─── Raw HTML Rendering ────────────────────────────────────────────────

describe('Elementor raw HTML rendering', () => {
  it('should render HTML widget with preserved HTML', () => {
    const doc = makeDoc([
      createNode('html', 'form', {
        id: 'form-001', html: '<form><input></form>',
        reason: 'Form fallback', children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].widgetType).toBe('html');
    expect(elementorData[0].settings.html).toContain('<form>');
  });
});

// ─── Style Application ─────────────────────────────────────────────────

describe('Style-to-settings conversion', () => {
  it('should apply color to heading', () => {
    const doc = makeDoc([
      createNode('heading', 'h1', {
        id: 'h-s1', level: 1, text: 'Colored',
        styles: { color: '#ff0000' },
        children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.title_color).toBe('#ff0000');
  });

  it('should apply background to container', () => {
    const doc = makeDoc([
      createNode('container', 'section', {
        id: 'sec-s1', layout: 'column', isFullWidth: false,
        styles: { backgroundColor: '#1a1a2e' },
        children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.background_background).toBe('classic');
    expect(elementorData[0].settings.background_color).toBe('#1a1a2e');
  });

  it('should apply padding with correct Elementor format', () => {
    const doc = makeDoc([
      createNode('container', 'section', {
        id: 'sec-s2', layout: 'column', isFullWidth: false,
        styles: { padding: { top: '20px', right: '10px', bottom: '20px', left: '10px' } },
        children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.padding).toMatchObject({
      top: '20',
      right: '10',
      bottom: '20',
      left: '10',
      unit: 'px'
    });
  });

  it('should apply font-size to text', () => {
    const doc = makeDoc([
      createNode('text', 'p', {
        id: 't-s1', html: 'Sized text',
        styles: { fontSize: '18px' },
        children: []
      })
    ]);
    const { elementorData } = renderToElementor(doc);
    expect(elementorData[0].settings.typography_typography).toBe('custom');
    expect(elementorData[0].settings.typography_font_size).toMatchObject({
      size: '18',
      unit: 'px'
    });
  });
});

// ─── Elementor JSON Validation ─────────────────────────────────────────

describe('Elementor JSON validation', () => {
  it('should validate correct data as valid', () => {
    const data = [{
      id: 'abc1234',
      elType: 'container',
      settings: {},
      elements: [{
        id: 'def5678',
        elType: 'widget',
        widgetType: 'heading',
        settings: { title: 'Test' },
        elements: []
      }]
    }];
    const { valid, errors } = validateElementorData(data);
    expect(valid).toBe(true);
    expect(errors).toHaveLength(0);
  });

  it('should reject non-array data', () => {
    const { valid } = validateElementorData({ not: 'array' });
    expect(valid).toBe(false);
  });

  it('should reject elements without id', () => {
    const { valid, errors } = validateElementorData([{ elType: 'widget', widgetType: 'heading', settings: {} }]);
    expect(valid).toBe(false);
    expect(errors.some(e => e.includes('id'))).toBe(true);
  });

  it('should reject widgets without widgetType', () => {
    const { valid, errors } = validateElementorData([{ id: 'abc', elType: 'widget', settings: {} }]);
    expect(valid).toBe(false);
    expect(errors.some(e => e.includes('widgetType'))).toBe(true);
  });
});

// ─── Widget Count ──────────────────────────────────────────────────────

describe('Widget counting', () => {
  it('should count widgets correctly', () => {
    const doc = makeDoc([
      createNode('heading', 'h1', { id: 'h-c1', level: 1, text: 'A', children: [] }),
      createNode('text', 'p', { id: 't-c1', html: 'B', children: [] }),
      createNode('container', 'section', {
        id: 'sec-c1', layout: 'column', isFullWidth: false,
        children: [
          createNode('heading', 'h2', { id: 'h-c2', level: 2, text: 'C', children: [] })
        ]
      })
    ]);
    const { widgetCount } = renderToElementor(doc);
    expect(widgetCount).toBeGreaterThanOrEqual(3);
  });
});
