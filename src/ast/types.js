/**
 * WPEP AST Type Definitions
 *
 * These JSDoc typedefs define the intermediate Abstract Syntax Tree
 * used between HTML parsing and Elementor JSON rendering.
 *
 * Pipeline: HTML/CSS → Parser → WPEP AST → Elementor Renderer → JSON
 */

/**
 * @typedef {'container'|'heading'|'text'|'image'|'button'|'divider'|'video'|'list'|'html'|'link'|'component'} WpepNodeType
 */

/**
 * Spacing value for padding/margin (all four sides).
 * @typedef {object} SpacingValue
 * @property {string} [top]
 * @property {string} [right]
 * @property {string} [bottom]
 * @property {string} [left]
 */

/**
 * Border value.
 * @typedef {object} BorderValue
 * @property {string} [type]   - solid, dashed, dotted
 * @property {string} [width]
 * @property {string} [color]
 */

/**
 * Resolved CSS styles mapped from the source CSS.
 * Only V1-supported properties are included.
 * @typedef {object} WpepStyles
 * @property {string}       [color]
 * @property {string}       [backgroundColor]
 * @property {string}       [fontSize]
 * @property {string}       [fontWeight]
 * @property {string}       [textAlign]
 * @property {SpacingValue} [padding]
 * @property {SpacingValue} [margin]
 * @property {string}       [width]
 * @property {string}       [maxWidth]
 * @property {string}       [borderRadius]
 * @property {BorderValue}  [border]
 */

/**
 * Base AST node — every node in the tree has these fields.
 * @typedef {object} WpepNode
 * @property {WpepNodeType}   type
 * @property {string}         id          - Unique node ID
 * @property {WpepStyles}     styles      - Resolved CSS styles
 * @property {Object<string,string>} attributes - Original HTML attributes
 * @property {WpepNode[]}     children    - Child nodes
 * @property {string[]}       warnings    - Conversion warnings for this node
 * @property {string}         sourceTag   - Original HTML tag name
 * @property {number}         [sourceLine] - Line number in source HTML
 */

/**
 * Container node — from <section>, structural <div>.
 * @typedef {WpepNode & {
 *   type: 'container',
 *   layout: 'column'|'row',
 *   isFullWidth: boolean
 * }} ContainerNode
 */

/**
 * Heading node — from <h1>–<h6>.
 * @typedef {WpepNode & {
 *   type: 'heading',
 *   level: 1|2|3|4|5|6,
 *   text: string,
 *   link?: string
 * }} HeadingNode
 */

/**
 * Text node — from <p>, text <div>, <span> blocks.
 * @typedef {WpepNode & {
 *   type: 'text',
 *   html: string
 * }} TextNode
 */

/**
 * Image node — from <img>.
 * @typedef {WpepNode & {
 *   type: 'image',
 *   src: string,
 *   alt: string,
 *   width?: number,
 *   height?: number,
 *   link?: string
 * }} ImageNode
 */

/**
 * Button node — from <a> with .btn, .button, or data-wpep="button".
 * @typedef {WpepNode & {
 *   type: 'button',
 *   text: string,
 *   url: string,
 *   target?: '_blank'|'_self'
 * }} ButtonNode
 */

/**
 * Divider node — from <hr>.
 * @typedef {WpepNode & {
 *   type: 'divider',
 *   weight?: number,
 *   color?: string
 * }} DividerNode
 */

/**
 * Video node — from <video> or embedded YouTube/Vimeo.
 * @typedef {WpepNode & {
 *   type: 'video',
 *   videoType: 'hosted'|'youtube'|'vimeo',
 *   url: string,
 *   autoplay?: boolean,
 *   loop?: boolean,
 *   muted?: boolean
 * }} VideoNode
 */

/**
 * List node — from <ul>, <ol>.
 * @typedef {WpepNode & {
 *   type: 'list',
 *   ordered: boolean,
 *   items: string[]
 * }} ListNode
 */

/**
 * Raw HTML node — fallback for unsupported elements.
 * @typedef {WpepNode & {
 *   type: 'html',
 *   html: string,
 *   reason: string
 * }} RawHtmlNode
 */

/**
 * Link node — for standalone link elements.
 * @typedef {WpepNode & {
 *   type: 'link',
 *   text: string,
 *   url: string,
 *   target?: string
 * }} LinkNode
 */

/**
 * Component node — placeholder for future reusable components.
 * @typedef {WpepNode & {
 *   type: 'component',
 *   componentName: string,
 *   props: Object<string, any>
 * }} ComponentNode
 */

/**
 * Asset reference tracked by the document.
 * @typedef {object} AssetRef
 * @property {string}   localPath
 * @property {'image'|'video'|'font'} type
 * @property {string[]} referencedBy  - Node IDs
 * @property {number}   [wpMediaId]   - Set after upload
 * @property {string}   [wpUrl]       - Set after upload
 */

/**
 * A conversion warning.
 * @typedef {object} Warning
 * @property {'info'|'warn'|'error'} level
 * @property {string}  message
 * @property {string}  [source]      - CSS selector or HTML element
 * @property {number}  [line]
 * @property {string}  [suggestion]
 */

/**
 * WPEP Document — the root of the AST for a single page.
 * @typedef {object} WpepDocument
 * @property {'1.0'}        version
 * @property {string}       source       - Source HTML filename
 * @property {string}       title        - Page title
 * @property {string}       slug         - URL slug
 * @property {ContainerNode} root        - Root container
 * @property {AssetRef[]}   assets       - Referenced media
 * @property {Warning[]}    warnings     - Page-level warnings
 * @property {{ generatedAt: string, parserVersion: string }} meta
 */

/**
 * Create a base node with defaults.
 * @param {WpepNodeType} type
 * @param {string} sourceTag
 * @param {object} [overrides]
 * @returns {WpepNode}
 */
export function createNode(type, sourceTag, overrides = {}) {
  return {
    type,
    id: '',           // Set by the AST builder
    styles: {},
    attributes: {},
    children: [],
    warnings: [],
    sourceTag,
    sourceLine: undefined,
    ...overrides
  };
}

/**
 * Create a WpepDocument root.
 * @param {object} opts
 * @param {string} opts.source
 * @param {string} opts.title
 * @param {string} opts.slug
 * @param {ContainerNode} opts.root
 * @returns {WpepDocument}
 */
export function createDocument({ source, title, slug, root }) {
  return {
    version: '1.0',
    source,
    title,
    slug,
    root,
    assets: [],
    warnings: [],
    meta: {
      generatedAt: new Date().toISOString(),
      parserVersion: '1.0.0'
    }
  };
}
