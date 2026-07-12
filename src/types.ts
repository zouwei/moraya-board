// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Scene-graph data model v1 for Moraya Board (teaching whiteboard).
 *
 * Design principle (spec §3, moraya docs/specs/teaching-whiteboard.md):
 * structured elements ALWAYS keep their source of truth — `formula` stores
 * LaTeX source, `text` stores plain text. Rendering is a derived view, which
 * is what makes lossless board ↔ Markdown extraction possible. Strokes and
 * shapes live only in the board file; they have no Markdown representation
 * by design.
 */

export const SCENE_TYPE = 'moraya-board' as const
export const SCENE_VERSION = 1 as const

/** Properties shared by every element on the canvas. */
export interface BoardElementBase {
  /** Stable unique id (crypto.randomUUID() at creation time). */
  id: string
  /** Top-left of the element's bounding box, scene coordinates. */
  x: number
  y: number
  /** Rotation around the bounding-box center, radians. */
  rotation?: number
  /** Paint order; higher renders on top. Ties break by array order. */
  z?: number
  /** Stroke/text color, CSS color string. */
  color?: string
  /** 0..1; omitted = 1. */
  opacity?: number
  /**
   * Optional hyperlink target (http/https/mailto). Rendered as an `<a>` wrapper.
   * Hosts MUST sanitize before setting; the renderer also drops unsafe schemes.
   */
  link?: string
}

/** Freehand ink. Point runs are fed to perfect-freehand at render time. */
export interface StrokeElement extends BoardElementBase {
  type: 'stroke'
  /** [x, y, pressure] triples relative to (x, y). Pressure 0..1, 0.5 = unknown. */
  points: Array<[number, number, number]>
  /** Base stroke size in scene units. */
  size: number
}

/**
 * Natural rendered size of a text/formula element, in scene units.
 *
 * The core package has no DOM and cannot measure KaTeX HTML or wrapped text,
 * so a host supplies these via a MeasureFn (see MEASURE contract). Persisting
 * the result means re-opening a board — or exporting it from a pure-Node
 * toolchain with no host — needs no re-measurement.
 */
export interface Measured {
  width: number
  height: number
}

export type ShapeKind = 'line' | 'arrow' | 'rect' | 'ellipse'

export interface ShapeElement extends BoardElementBase {
  type: 'shape'
  kind: ShapeKind
  /** Bounding-box size; line/arrow use the box diagonal (x,y)→(x+w,y+h). */
  width: number
  height: number
  strokeWidth: number
  /** CSS color; omitted = transparent (no fill). */
  fill?: string
}

/** Horizontal text alignment (multi-line). Omitted = left. */
export type TextAlign = 'left' | 'center' | 'right'

export interface TextElement extends BoardElementBase {
  type: 'text'
  /** Plain-text source of truth (extractable to a Markdown paragraph). */
  text: string
  fontSize: number
  /** CSS font stack; omitted = the renderer's default sans stack. */
  fontFamily?: string
  /** Horizontal alignment for multi-line text; omitted = left. */
  textAlign?: TextAlign
  /** Host-measured natural size; absent until first measured. */
  measured?: Measured
}

export interface FormulaElement extends BoardElementBase {
  type: 'formula'
  /**
   * LaTeX source of truth, including mhchem chemistry (`\ce{...}`, `\pu{...}`).
   * Extractable to Markdown as `$$...$$` (display) or `$...$` (inline).
   */
  latex: string
  /** display = block math ($$…$$); inline = $…$. */
  display: boolean
  fontSize: number
  /** Host-measured natural size; absent until first measured. */
  measured?: Measured
}

export interface ImageElement extends BoardElementBase {
  type: 'image'
  /** data: URI (self-contained) or a path relative to the .mboard.svg file. */
  src: string
  width: number
  height: number
  alt?: string
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | TextElement
  | FormulaElement
  | ImageElement

export type BoardElementType = BoardElement['type']

/** Document-level state persisted alongside the elements. */
export interface BoardAppState {
  /** Canvas background, CSS color string. */
  background?: string
  /** Logical canvas size used for the exported SVG viewBox. */
  width: number
  height: number
}

/** The scene JSON embedded in `.mboard.svg` metadata (spec §4.2). */
export interface BoardScene {
  type: typeof SCENE_TYPE
  version: typeof SCENE_VERSION
  elements: BoardElement[]
  appState: BoardAppState
}
