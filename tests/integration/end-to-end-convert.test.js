/**
 * Integration tests — Full pipeline: HTML/CSS → AST → Elementor JSON.
 * Tests end-to-end conversion with real fixture files.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseHtmlString } from '../../src/parser/html-parser.js';
import { buildAst } from '../../src/ast/ast-builder.js';
import { WarningCollector } from '../../src/ast/warning-collector.js';
import { renderToElementor, validateElementorData, serializeElementorData } from '../../src/renderer/elementor-renderer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(__dirname, '..', 'fixtures', 'input');

/**
 * Run the full pipeline on an HTML string.
 */
function fullPipeline(html, projectDir = '/test') {
  const warnings = new WarningCollector();
  const parsed = parseHtmlString(html, '/test/page.html', projectDir, warnings);
  const ast = buildAst(parsed, warnings, { title: 'Test', slug: 'test' });
  const { elementorData, widgetCount } = renderToElementor(ast);
  const validation = validateElementorData(elementorData);
  return { ast, elementorData, widgetCount, warnings, validation };
}

// ─── End-to-End Conversion ─────────────────────────────────────────────

describe('End-to-end: heading fixture', () => {
  it('should convert heading-basic.html to valid Elementor JSON', () => {
    const html = readFileSync(join(FIXTURES, 'heading-basic.html'), 'utf-8');
    const { elementorData, validation, widgetCount } = fullPipeline(html);

    expect(validation.valid).toBe(true);
    expect(widgetCount).toBeGreaterThanOrEqual(6);

    // All should be heading widgets
    const headings = elementorData.filter(el => el.widgetType === 'heading');
    expect(headings).toHaveLength(6);
  });
});

describe('End-to-end: text with inline formatting', () => {
  it('should preserve inline HTML in text-editor widgets', () => {
    const html = readFileSync(join(FIXTURES, 'text-with-inline.html'), 'utf-8');
    const { elementorData, validation } = fullPipeline(html);

    expect(validation.valid).toBe(true);

    const textWidgets = elementorData.filter(el => el.widgetType === 'text-editor');
    expect(textWidgets.length).toBeGreaterThanOrEqual(3);

    // Check that bold/italic is preserved
    const boldWidget = textWidgets.find(w => w.settings.editor.includes('<strong>'));
    expect(boldWidget).toBeDefined();
  });
});

describe('End-to-end: button variants', () => {
  it('should detect all button variants', () => {
    const html = readFileSync(join(FIXTURES, 'button-variants.html'), 'utf-8');
    const { elementorData, validation } = fullPipeline(html);

    expect(validation.valid).toBe(true);

    const buttons = elementorData.filter(el => el.widgetType === 'button');
    expect(buttons).toHaveLength(4);
  });
});

describe('End-to-end: images', () => {
  it('should convert images with correct src and alt', () => {
    const html = readFileSync(join(FIXTURES, 'image-simple.html'), 'utf-8');
    const { elementorData, validation } = fullPipeline(html);

    expect(validation.valid).toBe(true);

    // Flatten all elements to find image widgets
    const images = flattenElements(elementorData).filter(el => el.widgetType === 'image');
    expect(images.length).toBeGreaterThanOrEqual(2);
    expect(images[0].settings.image.alt).toBe('Hero image');
  });
});

describe('End-to-end: container nesting', () => {
  it('should create nested container structure', () => {
    const html = readFileSync(join(FIXTURES, 'container-nested.html'), 'utf-8');
    const { elementorData, validation } = fullPipeline(html);

    expect(validation.valid).toBe(true);

    // Top-level should be containers
    const topContainers = elementorData.filter(el => el.elType === 'container');
    expect(topContainers.length).toBeGreaterThanOrEqual(2);

    // First container (hero) should have nested elements
    const heroContainer = topContainers[0];
    expect(heroContainer.elements.length).toBeGreaterThan(0);
  });
});

describe('End-to-end: CSS styling applied', () => {
  it('should apply CSS styles to Elementor settings', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <style>
          .hero { background-color: #1a1a2e; padding: 60px 20px; }
          .hero h1 { color: #ffffff; font-size: 48px; text-align: center; }
        </style>
      </head><body>
        <section class="hero">
          <h1>Styled Heading</h1>
        </section>
      </body></html>
    `;

    const { elementorData, validation } = fullPipeline(html);
    expect(validation.valid).toBe(true);

    // Find the container (section.hero)
    const container = elementorData.find(el => el.elType === 'container');
    expect(container).toBeDefined();
    expect(container.settings.background_color).toBe('#1a1a2e');

    // Find the heading inside
    const heading = container.elements.find(el => el.widgetType === 'heading');
    expect(heading).toBeDefined();
    expect(heading.settings.title_color).toBe('#ffffff');
    expect(heading.settings.typography_font_size).toMatchObject({ size: '48', unit: 'px' });
    expect(heading.settings.align).toBe('center');
  });
});

describe('End-to-end: unsupported CSS warnings', () => {
  it('should produce warnings for unsupported CSS', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <style>
          .grid { display: grid; grid-template-columns: 1fr 1fr; }
          .animated { animation: fadeIn 0.3s; }
        </style>
      </head><body>
        <div class="grid"><p>Cell</p></div>
      </body></html>
    `;

    const { warnings, validation } = fullPipeline(html);
    expect(validation.valid).toBe(true);
    expect(warnings.hasWarnings).toBe(true);
    expect(warnings.warnings.some(w => w.message.includes('Grid'))).toBe(true);
  });
});

describe('End-to-end: mixed content page', () => {
  it('should handle a page with multiple element types', () => {
    const html = `
      <!DOCTYPE html>
      <html><head><title>Mixed Page</title></head><body>
        <section>
          <h1>Title</h1>
          <p>Paragraph with <strong>bold</strong>.</p>
          <img src="hero.jpg" alt="Hero">
          <a href="/go" class="btn">Go</a>
          <hr>
          <ul><li>Item 1</li><li>Item 2</li></ul>
          <video src="video.mp4"></video>
          <form><input type="text"></form>
        </section>
      </body></html>
    `;

    const { elementorData, validation, widgetCount } = fullPipeline(html);
    expect(validation.valid).toBe(true);
    expect(widgetCount).toBeGreaterThanOrEqual(7);

    // Flatten and check widget types present
    const all = flattenElements(elementorData);
    const types = new Set(all.map(el => el.widgetType).filter(Boolean));

    expect(types.has('heading')).toBe(true);
    expect(types.has('text-editor')).toBe(true);
    expect(types.has('image')).toBe(true);
    expect(types.has('button')).toBe(true);
    expect(types.has('divider')).toBe(true);
    expect(types.has('video')).toBe(true);
    expect(types.has('html')).toBe(true); // form fallback
  });
});

describe('End-to-end: Elementor JSON serialization', () => {
  it('should produce valid JSON string', () => {
    const html = '<h1>Test</h1><p>Content</p>';
    const { elementorData } = fullPipeline(`<body>${html}</body>`);
    const json = serializeElementorData(elementorData);

    expect(() => JSON.parse(json)).not.toThrow();
    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed)).toBe(true);
  });
});

describe('End-to-end: AST document metadata', () => {
  it('should populate document metadata', () => {
    const html = '<html><head><title>My Page</title></head><body><h1>Test</h1></body></html>';
    const { ast } = fullPipeline(html);

    expect(ast.version).toBe('1.0');
    expect(ast.title).toBe('Test'); // Config title overrides
    expect(ast.slug).toBe('test');
    expect(ast.meta.parserVersion).toBe('1.0.0');
    expect(ast.meta.generatedAt).toBeDefined();
  });

  it('should collect asset references', () => {
    const html = '<body><img src="assets/hero.jpg" alt="Hero"></body>';
    const { ast } = fullPipeline(html);
    expect(ast.assets.length).toBeGreaterThanOrEqual(1);
    expect(ast.assets[0].localPath).toBe('assets/hero.jpg');
    expect(ast.assets[0].type).toBe('image');
  });
});

// ─── Helper ────────────────────────────────────────────────────────────

function flattenElements(elements) {
  const result = [];
  for (const el of elements) {
    result.push(el);
    if (el.elements && el.elements.length > 0) {
      result.push(...flattenElements(el.elements));
    }
  }
  return result;
}
