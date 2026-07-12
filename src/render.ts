// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Scene → SVG renderer. Editing and export are isomorphic: the same
 * per-element markup is used live in a host and in the exported
 * `.mboard.svg`, so what you draw is what you export (spec §4.2).
 *
 * Output is a string of SVG fragments grouped by element type
 * (`<g class="mboard-strokes|shapes|text|formulas|images">`). Hosts may
 * either inject this string or mirror the same attribute logic in their own
 * reactive DOM; keeping it as pure functions makes both paths share one
 * source of truth.
 */

import { getStroke } from 'perfect-freehand'
import { renderFormulaHtml } from './formula'
import { sceneMetadataBlock } from './payload'
import type {
  BoardElement,
  BoardScene,
  FormulaElement,
  ImageElement,
  ShapeElement,
  StrokeElement,
  TextElement,
} from './types'

/** Escape text content / attribute values for safe inclusion in SVG/XML. */
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function opacityAttr(el: BoardElement): string {
  return el.opacity !== undefined && el.opacity !== 1
    ? ` opacity="${el.opacity}"`
    : ''
}

function transformAttr(el: BoardElement, cx: number, cy: number): string {
  return el.rotation
    ? ` transform="rotate(${(el.rotation * 180) / Math.PI} ${cx} ${cy})"`
    : ''
}

const round = (n: number): number => Math.round(n * 100) / 100

/** perfect-freehand outline points → a closed SVG path `d`. */
export function strokeOutlineToPath(outline: number[][]): string {
  if (outline.length === 0) return ''
  const d = outline.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length]!
      acc.push(round(x0!), round(y0!), round((x0! + x1!) / 2), round((y0! + y1!) / 2))
      return acc
    },
    ['M', round(outline[0]![0]!), round(outline[0]![1]!), 'Q'] as (string | number)[],
  )
  d.push('Z')
  return d.join(' ')
}

function renderStroke(el: StrokeElement): string {
  const outline = getStroke(
    el.points.map((p) => [p[0], p[1], p[2]]),
    { size: el.size, thinning: 0.5, smoothing: 0.5, streamline: 0.5 },
  )
  const path = strokeOutlineToPath(outline)
  const color = el.color ?? '#1a1a1a'
  return `<path d="${path}" fill="${color}" transform="translate(${round(el.x)} ${round(el.y)})"${opacityAttr(el)}/>`
}

function renderShape(el: ShapeElement): string {
  const stroke = el.color ?? '#1a1a1a'
  const fill = el.fill ?? 'none'
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  const rot = transformAttr(el, cx, cy)
  const common = `stroke="${stroke}" stroke-width="${el.strokeWidth}" fill="${fill}"`
  switch (el.kind) {
    case 'line':
      return `<line x1="${el.x}" y1="${el.y}" x2="${el.x + el.width}" y2="${el.y + el.height}" stroke="${stroke}" stroke-width="${el.strokeWidth}"${rot}${opacityAttr(el)}/>`
    case 'arrow':
      return `<line x1="${el.x}" y1="${el.y}" x2="${el.x + el.width}" y2="${el.y + el.height}" stroke="${stroke}" stroke-width="${el.strokeWidth}" marker-end="url(#mboard-arrow)"${rot}${opacityAttr(el)}/>`
    case 'rect':
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="2" ${common}${rot}${opacityAttr(el)}/>`
    case 'ellipse':
      return `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" ${common}${rot}${opacityAttr(el)}/>`
  }
}

const DEFAULT_TEXT_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

function renderText(el: TextElement): string {
  const color = el.color ?? '#1a1a1a'
  const family = el.fontFamily ?? DEFAULT_TEXT_FONT
  const lines = el.text.split('\n')
  const lineHeight = el.fontSize * 1.3
  const w = el.measured?.width ?? 0
  const h = el.measured?.height ?? lines.length * lineHeight
  const rot = transformAttr(el, el.x + w / 2, el.y + h / 2)
  // Align each line within the measured width via text-anchor + anchor x.
  const align = el.textAlign ?? 'left'
  const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start'
  const anchorX = el.x + (align === 'center' ? w / 2 : align === 'right' ? w : 0)
  const tspans = lines
    .map(
      (line, i) =>
        `<tspan x="${anchorX}" dy="${i === 0 ? el.fontSize : lineHeight}">${escapeXml(line) || ' '}</tspan>`,
    )
    .join('')
  return `<text y="${el.y}" font-size="${el.fontSize}" fill="${color}" font-family="${escapeXml(family)}" text-anchor="${anchor}"${rot}${opacityAttr(el)}>${tspans}</text>`
}

function renderFormula(el: FormulaElement): string {
  const w = el.measured?.width ?? el.fontSize * Math.max(1, el.latex.length) * 0.6
  const h = el.measured?.height ?? el.fontSize * 1.6
  const rot = transformAttr(el, el.x + w / 2, el.y + h / 2)
  const html = renderFormulaHtml(el.latex, { display: el.display })
  // KaTeX glyphs inherit `color`; set it on the wrapper so a formula's color
  // is honored (parity with text/stroke/shape). Fallback <text> uses `fill`.
  const color = el.color ?? '#1a1a1a'
  // foreignObject carries KaTeX's compiled HTML (from LaTeX source we
  // control — not raw user HTML). A <switch> fallback shows the LaTeX source
  // if a viewer (e.g. GitHub's <img> sanitizer) drops foreignObject.
  return (
    `<g class="mboard-formula" transform="translate(${round(el.x)} ${round(el.y)})"${rot}${opacityAttr(el)}>` +
    `<switch>` +
    `<foreignObject width="${round(w)}" height="${round(h)}" requiredExtensions="http://www.w3.org/1999/xhtml">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="font-size:${el.fontSize}px;color:${color}">${html}</div>` +
    `</foreignObject>` +
    `<text y="${el.fontSize}" font-size="${el.fontSize}" fill="${color}" font-family="serif">${escapeXml(el.latex)}</text>` +
    `</switch></g>`
  )
}

function renderImage(el: ImageElement): string {
  const rot = transformAttr(el, el.x + el.width / 2, el.y + el.height / 2)
  const alt = el.alt ? ` aria-label="${escapeXml(el.alt)}"` : ''
  return `<image href="${escapeXml(el.src)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}"${alt}${rot}${opacityAttr(el)}/>`
}

/** Render a single element to an SVG fragment string. */
/**
 * Allow only safe hyperlink schemes. Rejects javascript:/vbscript:/data: and
 * anything else that could execute on click — defense-in-depth for untrusted
 * `.boardraw`/SVG files, independent of any host-side sanitization.
 */
export function safeUrl(url: string | undefined): string | null {
  if (!url) return null
  const trimmed = url.trim()
  // Relative URLs and fragments are safe.
  if (/^(#|\/|\.\/|\.\.\/)/.test(trimmed)) return trimmed
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)?.[1]
  if (!scheme) return trimmed // schemeless (e.g. "example.com/path")
  return /^(https?|mailto|tel)$/i.test(scheme) ? trimmed : null
}

function renderShapeOf(el: BoardElement): string {
  switch (el.type) {
    case 'stroke':
      return renderStroke(el)
    case 'shape':
      return renderShape(el)
    case 'text':
      return renderText(el)
    case 'formula':
      return renderFormula(el)
    case 'image':
      return renderImage(el)
  }
}

export function renderElement(el: BoardElement): string {
  const body = renderShapeOf(el)
  const href = safeUrl(el.link)
  return href
    ? `<a href="${escapeXml(href)}" target="_blank" rel="noopener noreferrer">${body}</a>`
    : body
}

const GROUP: Record<BoardElement['type'], string> = {
  stroke: 'mboard-strokes',
  shape: 'mboard-shapes',
  text: 'mboard-text',
  formula: 'mboard-formulas',
  image: 'mboard-images',
}

/** Paint order: images/strokes/shapes/text/formulas, then z, then array order. */
const LAYER_ORDER: BoardElement['type'][] = [
  'image',
  'stroke',
  'shape',
  'text',
  'formula',
]

const ARROW_MARKER =
  '<defs><marker id="mboard-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="context-stroke"/></marker></defs>'

export interface RenderSceneOptions {
  /** Embed the editable scene JSON in <metadata> (default true). */
  embedScene?: boolean
}

/** Render a full scene to `.mboard.svg` text. */
export function renderSceneToSvg(
  scene: BoardScene,
  options: RenderSceneOptions = {},
): string {
  const { width, height } = scene.appState
  const bg = scene.appState.background
    ? `<rect width="${width}" height="${height}" fill="${scene.appState.background}"/>`
    : ''

  const byType = new Map<BoardElement['type'], BoardElement[]>()
  for (const el of scene.elements) {
    const list = byType.get(el.type) ?? []
    list.push(el)
    byType.set(el.type, list)
  }

  const groups = LAYER_ORDER.map((type) => {
    const list = byType.get(type)
    if (!list || list.length === 0) return ''
    const sorted = [...list].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
    return `<g class="${GROUP[type]}">${sorted.map(renderElement).join('')}</g>`
  }).join('')

  const metadata = options.embedScene === false ? '' : sceneMetadataBlock(scene)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    metadata +
    ARROW_MARKER +
    bg +
    groups +
    `</svg>`
  )
}
