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
  /**
   * Group membership, innermost first (nested groups append outward) — the
   * Excalidraw grouping model. Selecting any member selects the whole group.
   */
  groupIds?: string[]
  /**
   * Locked: still rendered, but excluded from marquee/erase and not
   * movable/resizable/deletable until unlocked. Omitted = unlocked.
   */
  locked?: boolean
  /** Mirror horizontally around the bbox center (visual only). Omitted = no. */
  flipX?: boolean
  /** Mirror vertically around the bbox center (visual only). Omitted = no. */
  flipY?: boolean
}

/**
 * An arrow endpoint's attachment to a shape. `focus` is reserved for
 * off-center attachment fidelity (0 = aim at the target's center); `gap` is
 * the visual distance kept between the arrowhead and the shape's edge.
 */
export interface ArrowBinding {
  elementId: string
  focus: number
  gap: number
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

export type ShapeKind = 'line' | 'arrow' | 'rect' | 'ellipse' | 'diamond'

/** Sketchy fill pattern (Excalidraw), used when `sloppiness` > 0. */
export type FillStyle = 'hachure' | 'crossHatch' | 'solid'
/** Stroke dash pattern. */
export type StrokeStyle = 'solid' | 'dashed' | 'dotted'
/** Hand-drawn roughness: 0 = clean (architect), 1 = artist, 2 = cartoonist. */
export type Sloppiness = 0 | 1 | 2
/** Corner treatment for rect/diamond. */
export type Edges = 'sharp' | 'round'
/** Arrow/line endpoint decoration. */
export type Arrowhead = 'none' | 'arrow' | 'triangle' | 'bar' | 'dot'

export interface ShapeElement extends BoardElementBase {
  type: 'shape'
  kind: ShapeKind
  /** Bounding-box size; line/arrow use the box diagonal (x,y)→(x+w,y+h). */
  width: number
  height: number
  strokeWidth: number
  /** CSS color; omitted = transparent (no fill). */
  fill?: string
  /** Arrow/line endpoint attachments (arrows follow the bound shapes). */
  startBinding?: ArrowBinding
  endBinding?: ArrowBinding
  // --- Style (all optional; absence = clean default, backward compatible) ---
  /** Sketchy fill pattern (applies when sloppiness > 0). */
  fillStyle?: FillStyle
  /** Stroke dash pattern. */
  strokeStyle?: StrokeStyle
  /** Hand-drawn roughness; undefined/0 = clean primitives. */
  sloppiness?: Sloppiness
  /** Corner treatment (rect/diamond). */
  edges?: Edges
  /** Endpoint decorations (line/arrow). Undefined arrow keeps the default marker. */
  startArrowhead?: Arrowhead
  endArrowhead?: Arrowhead
  /**
   * Multi-point polyline vertices (line/arrow only), relative to (x,y) with
   * `points[0] === [0,0]`. Absent = the straight segment (x,y)→(x+width,y+height).
   * By convention `points[last]` equals `[width, height]`, so the two endpoints
   * are always the first/last vertex.
   */
  points?: Array<[number, number]>
  /**
   * Elbow (orthogonal) arrow: `points` is an auto-generated right-angle route
   * between the two endpoints, recomputed on move/bind. Interior vertices are
   * not user-editable while this is set.
   */
  elbow?: boolean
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
  /**
   * Bound container: this text is a label centered inside the shape with this
   * id, following it on move/resize and deleted with it. Omitted = free text.
   */
  containerId?: string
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

/**
 * A video placed on the board.
 *
 * Unlike `image`, `src` is ALWAYS a URL to a hosted asset (a Picora playback
 * URL — HLS `.m3u8` or a direct file), never a `data:` URI: inlining video
 * bytes would bloat the scene JSON past document-size limits. Playback is a
 * live-host concern; in exported/rasterized/sanitized SVG the element degrades
 * to its `poster` (see renderVideo). HLS sources require the host to attach an
 * HLS loader (e.g. hls.js) to the <video>; the core stays format-agnostic.
 */
export interface VideoElement extends BoardElementBase {
  type: 'video'
  src: string
  width: number
  height: number
  /** Poster/thumbnail URL — the static fallback shown wherever <video> can't run. */
  poster?: string
  alt?: string
  loop?: boolean
  muted?: boolean
  autoplay?: boolean
}

/**
 * An audio clip placed on the board. `src` is a hosted-asset URL (Picora audio
 * serve URL), never a `data:` URI. width/height bound the control/cover card;
 * static fallback is a cover card (see renderAudio).
 */
export interface AudioElement extends BoardElementBase {
  type: 'audio'
  src: string
  width: number
  height: number
  /** Cover-art URL, shown in the static fallback card. */
  poster?: string
  /** Accessible title / label. */
  title?: string
  loop?: boolean
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | TextElement
  | FormulaElement
  | ImageElement
  | VideoElement
  | AudioElement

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
