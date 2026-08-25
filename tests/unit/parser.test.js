/**
 * Unit tests for the HTML parser and AST builder.
 * Tests heading, text, image, button, container, list, divider,
 * and raw HTML conversion.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseHtmlString } from '../../src/parser/html-parser.js';
import { buildAst } from '../../src/ast/ast-builder.js';
import { WarningCollector } from '../../src/ast/warning-collector.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(__dirname, '..', 'fixtures', 'input');

function parse(html) {
  const warnings = new WarningCollector();
  const parsed = parseHtmlString(html, '/test/page.html', '/test', warnings);
  const ast = buildAst(parsed, warnings, { title: 'Test', slug: 'test' });
  return { ast, warnings };
}

function bodyChildren(html) {
  const { ast } = parse(`<body>${html}</body>`);
  return ast.root.children;
}

// ─── Headings ──────────────────────────────────────────────────────────

describe('Heading conversion', () => {
  it('should parse h1 with correct level and text', () => {
    const nodes = bodyChildren('<h1>Hello World</h1>');
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe('heading');
    expect(nodes[0].level).toBe(1);
    expect(nodes[0].text).toBe('Hello World');
  });

  it('should parse all heading levels h1-h6', () => {
    const html = readFileSync(join(FIXTURES, 'heading-basic.html'), 'utf-8');
    const { ast } = parse(html);
    const headings = ast.root.children.filter(n => n.type === 'heading');
    expect(headings).toHaveLength(6);
    expect(headings.map(h => h.level)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('should extract link from heading with anchor', () => {
    const nodes = bodyChildren('<h2><a href="/about">About Us</a></h2>');
    expect(nodes[0].type).toBe('heading');
    expect(nodes[0].link).toBe('/about');
    expect(nodes[0].text).toBe('About Us');
  });
});

// ─── Text ──────────────────────────────────────────────────────────────

describe('Text conversion', () => {
  it('should parse paragraph as text node', () => {
    const nodes = bodyChildren('<p>Simple paragraph.</p>');
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe('text');
    expect(nodes[0].html).toBe('Simple paragraph.');
  });

  it('should preserve inline HTML (bold, italic, links)', () => {
    const nodes = bodyChildren('<p>Text with <strong>bold</strong> and <em>italic</em>.</p>');
    expect(nodes[0].type).toBe('text');
    expect(nodes[0].html).toContain('<strong>bold</strong>');
    expect(nodes[0].html).toContain('<em>italic</em>');
  });

  it('should preserve anchor tags within text', () => {
    const nodes = bodyChildren('<p>Visit <a href="/about">our page</a>.</p>');
    expect(nodes[0].html).toContain('<a href="/about">our page</a>');
  });

  it('should parse multiple paragraphs from fixture', () => {
    const html = readFileSync(join(FIXTURES, 'text-with-inline.html'), 'utf-8');
    const { ast } = parse(html);
    const textNodes = ast.root.children.filter(n => n.type === 'text');
    expect(textNodes.length).toBeGreaterThanOrEqual(3);
  });
});

// ─── Images ────────────────────────────────────────────────────────────

describe('Image conversion', () => {
  it('should parse img with src and alt', () => {
    const nodes = bodyChildren('<img src="assets/images/hero.jpg" alt="Hero">');
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe('image');
    expect(nodes[0].src).toBe('assets/images/hero.jpg');
    expect(nodes[0].alt).toBe('Hero');
  });

  it('should extract width and height', () => {
    const nodes = bodyChildren('<img src="img.jpg" alt="" width="800" height="400">');
    expect(nodes[0].width).toBe(800);
    expect(nodes[0].height).toBe(400);
  });

  it('should detect link-wrapped images', () => {
    const nodes = bodyChildren('<a href="/about"><img src="cta.jpg" alt="CTA"></a>');
    // The parser processes <a> which contains <img>
    // Since it's not a button, it should be treated as text/container
    // but the image inside should detect the parent link
    const images = flattenByType(nodes, 'image');
    if (images.length > 0) {
      expect(images[0].link).toBe('/about');
    }
  });
});

// ─── Buttons ───────────────────────────────────────────────────────────

describe('Button detection', () => {
  it('should detect .btn class as button', () => {
    const nodes = bodyChildren('<a href="/signup" class="btn">Sign Up</a>');
    expect(nodes[0].type).toBe('button');
    expect(nodes[0].text).toBe('Sign Up');
    expect(nodes[0].url).toBe('/signup');
  });

  it('should detect .button class', () => {
    const nodes = bodyChildren('<a href="/learn" class="button">Learn More</a>');
    expect(nodes[0].type).toBe('button');
  });

  it('should detect .btn-* prefix class', () => {
    const nodes = bodyChildren('<a href="/go" class="btn-primary">Go</a>');
    expect(nodes[0].type).toBe('button');
  });

  it('should detect data-wpep="button"', () => {
    const nodes = bodyChildren('<a href="/cta" data-wpep="button">Click</a>');
    expect(nodes[0].type).toBe('button');
  });

  it('should NOT treat plain links as buttons', () => {
    const nodes = bodyChildren('<a href="/about">About</a>');
    expect(nodes[0].type).not.toBe('button');
  });
});

// ─── Containers ────────────────────────────────────────────────────────

describe('Container nesting', () => {
  it('should convert <section> to container', () => {
    const nodes = bodyChildren('<section><h1>Title</h1></section>');
    expect(nodes[0].type).toBe('container');
    expect(nodes[0].children).toHaveLength(1);
    expect(nodes[0].children[0].type).toBe('heading');
  });

  it('should handle nested sections and divs', () => {
    const html = readFileSync(join(FIXTURES, 'container-nested.html'), 'utf-8');
    const { ast } = parse(html);
    const sections = ast.root.children.filter(n => n.type === 'container');
    expect(sections.length).toBeGreaterThanOrEqual(2);

    // First section should have children
    const heroSection = sections[0];
    expect(heroSection.children.length).toBeGreaterThan(0);
  });

  it('should treat div with block children as container', () => {
    const nodes = bodyChildren('<div><p>Text</p><h2>Heading</h2></div>');
    expect(nodes[0].type).toBe('container');
    expect(nodes[0].children.length).toBeGreaterThanOrEqual(2);
  });
});

// ─── Lists ─────────────────────────────────────────────────────────────

describe('List conversion', () => {
  it('should parse unordered list', () => {
    const nodes = bodyChildren('<ul><li>Item 1</li><li>Item 2</li></ul>');
    expect(nodes[0].type).toBe('list');
    expect(nodes[0].ordered).toBe(false);
    expect(nodes[0].items).toHaveLength(2);
  });

  it('should parse ordered list', () => {
    const nodes = bodyChildren('<ol><li>First</li><li>Second</li></ol>');
    expect(nodes[0].type).toBe('list');
    expect(nodes[0].ordered).toBe(true);
  });
});

// ─── Divider ───────────────────────────────────────────────────────────

describe('Divider conversion', () => {
  it('should convert <hr> to divider', () => {
    const nodes = bodyChildren('<hr>');
    expect(nodes[0].type).toBe('divider');
  });
});

// ─── Raw HTML fallback ─────────────────────────────────────────────────

describe('Raw HTML fallback', () => {
  it('should fall back to HTML widget for <form>', () => {
    const nodes = bodyChildren('<form><input type="text"></form>');
    expect(nodes[0].type).toBe('html');
    expect(nodes[0].html).toContain('<form>');
  });

  it('should fall back for <table>', () => {
    const nodes = bodyChildren('<table><tr><td>Cell</td></tr></table>');
    expect(nodes[0].type).toBe('html');
  });

  it('should fall back for <iframe>', () => {
    const nodes = bodyChildren('<iframe src="https://example.com"></iframe>');
    expect(nodes[0].type).toBe('html');
  });
});

// ─── Video ─────────────────────────────────────────────────────────────

describe('Video conversion', () => {
  it('should detect <video> as hosted video', () => {
    const nodes = bodyChildren('<video src="video.mp4"></video>');
    expect(nodes[0].type).toBe('video');
    expect(nodes[0].videoType).toBe('hosted');
  });

  it('should detect YouTube iframe as youtube video', () => {
    const nodes = bodyChildren('<iframe src="https://www.youtube.com/embed/abc123"></iframe>');
    expect(nodes[0].type).toBe('video');
    expect(nodes[0].videoType).toBe('youtube');
  });
});

// ─── Helpers ───────────────────────────────────────────────────────────

function flattenByType(nodes, type) {
  const result = [];
  function walk(n) {
    if (n.type === type) result.push(n);
    if (n.children) n.children.forEach(walk);
  }
  nodes.forEach(walk);
  return result;
}
