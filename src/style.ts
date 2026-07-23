// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Element styling & layering — the framework-free logic behind a host's
 * contextual "properties panel" (stroke color, background fill, stroke width,
 * pressure, opacity, z-order). Hosts (PC / web / mobile) render their own UI
 * over these pure functions so the model stays identical across platforms.
 *
 * `ToolStyle` is the logical style a host holds per active tool (defaults for
 * newly-drawn elements) and reads back from a selection. `strokeWidth` is a
 * logical bucket mapped to concrete units per element type (stroke uses
 * `size`, shapes use `strokeWidth`) so one 3-way control drives both.
 */

import { reroute } from './elbow'
import type {
  Arrowhead,
  BoardElement,
  BoardScene,
  Edges,
  FillStyle,
  ShapeElement,
  Sloppiness,
  StrokeStyle,
  TextAlign,
  VerticalAlign,
} from './types'

/** Logical stroke-width buckets (a 3-way control), mapped to units per type. */
export type StrokeWidth = 'thin' | 'medium' | 'bold'

export const STROKE_WIDTHS: Record<StrokeWidth, { stroke: number; shape: number }> = {
  thin: { stroke: 2, shape: 1 },
  medium: { stroke: 4, shape: 2 },
  bold: { stroke: 7, shape: 4 },
}

/** Font-size buckets (S/M/L/XL) in scene units, for a text-size control. */
export type FontSizeKey = 's' | 'm' | 'l' | 'xl'
export const FONT_SIZES: Record<FontSizeKey, number> = { s: 16, m: 22, l: 32, xl: 48 }

/** Font-family presets (CSS stacks) shared across hosts. */
export const FONT_FAMILIES = {
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  hand: "'Comic Sans MS', 'Segoe Print', 'Bradley Hand', cursive",
} as const
export type FontFamilyKey = keyof typeof FONT_FAMILIES

/** Sentinel meaning "no background fill" (shapes render `fill="none"`). */
export const NO_FILL = 'transparent'

/**
 * A host's per-tool style: defaults stamped onto new elements, and the shape
 * read back from a selection to populate the panel.
 */
export interface ToolStyle {
  /** Stroke/text color (CSS color). */
  color: string
  /** Shape background (CSS color), or NO_FILL for none. Ignored by non-shapes. */
  fill: string
  strokeWidth: StrokeWidth
  /** 0..1. */
  opacity: number
  /** Pen capture: true = pressure-varying width, false = uniform. */
  pressure: boolean
  /** Text: CSS font stack. */
  fontFamily: string
  /** Text/formula: font size in scene units. */
  fontSize: number
  /** Text: horizontal alignment. */
  textAlign: TextAlign
  /** Container-bound text: vertical placement within the shape. */
  verticalAlign: VerticalAlign
  /** Shape: sketchy fill pattern (applies when sloppiness > 0). */
  fillStyle: FillStyle
  /** Shape: stroke dash pattern. */
  strokeStyle: StrokeStyle
  /** Shape: hand-drawn roughness (0 = clean). */
  sloppiness: Sloppiness
  /** Shape: corner treatment. */
  edges: Edges
  /** Line/arrow: end decoration. */
  arrowhead: Arrowhead
  /** Line/arrow: start decoration. */
  startArrowhead: Arrowhead
  /** Line/arrow: orthogonal (right-angle) routing. */
  elbow: boolean
}

export const DEFAULT_TOOL_STYLE: ToolStyle = {
  color: '#1a1a1a',
  fill: NO_FILL,
  strokeWidth: 'medium',
  opacity: 1,
  pressure: true,
  fontFamily: FONT_FAMILIES.sans,
  fontSize: FONT_SIZES.m,
  textAlign: 'left',
  verticalAlign: 'middle',
  fillStyle: 'hachure',
  strokeStyle: 'solid',
  sloppiness: 0,
  edges: 'sharp',
  arrowhead: 'arrow',
  startArrowhead: 'none',
  elbow: false,
}

/** The style controls a given surface exposes. */
export type StyleProp =
  | 'color'
  | 'fill'
  | 'strokeWidth'
  | 'pressure'
  | 'opacity'
  | 'fontFamily'
  | 'fontSize'
  | 'textAlign'
  | 'verticalAlign'
  | 'fillStyle'
  | 'strokeStyle'
  | 'sloppiness'
  | 'edges'
  | 'arrowhead'
  | 'elbow'

/**
 * Which controls a tool's panel shows (defaults for the next element). This is
 * the "layered control" logic: the second toolbox is derived from the tool.
 * Unknown / non-drawing tools (select, eraser, lasso) return [].
 */
export function toolStyleProps(tool: string): StyleProp[] {
  switch (tool) {
    case 'pen':
      return ['color', 'strokeWidth', 'pressure', 'opacity']
    case 'rect':
    case 'ellipse':
    case 'diamond':
      return ['color', 'fill', 'fillStyle', 'strokeWidth', 'strokeStyle', 'sloppiness', 'edges', 'opacity']
    case 'line':
      // No arrowhead control — a line is an arrow without heads. `edges`
      // doubles as the polyline↔curve (sharp↔round) toggle for multi-point lines.
      return ['color', 'strokeWidth', 'strokeStyle', 'sloppiness', 'edges', 'elbow', 'opacity']
    case 'arrow':
      return ['color', 'strokeWidth', 'strokeStyle', 'sloppiness', 'arrowhead', 'edges', 'elbow', 'opacity']
    case 'text':
      return ['color', 'fontFamily', 'fontSize', 'textAlign', 'opacity']
    case 'formula':
      return ['color', 'opacity']
    default:
      return []
  }
}

/**
 * Which controls apply to an existing element (selection editing). Pressure is
 * a capture-time choice, so it is never editable after the fact.
 */
export function elementStyleProps(el: BoardElement): StyleProp[] {
  switch (el.type) {
    case 'stroke':
      return ['color', 'strokeWidth', 'opacity']
    case 'shape':
      if (el.kind === 'rect' || el.kind === 'ellipse' || el.kind === 'diamond') {
        return ['color', 'fill', 'fillStyle', 'strokeWidth', 'strokeStyle', 'sloppiness', 'edges', 'opacity']
      }
      // Line/arrow: `edges` = polyline↔curve; only arrows expose arrowheads.
      return el.kind === 'arrow'
        ? ['color', 'strokeWidth', 'strokeStyle', 'sloppiness', 'arrowhead', 'edges', 'elbow', 'opacity']
        : ['color', 'strokeWidth', 'strokeStyle', 'sloppiness', 'edges', 'elbow', 'opacity']
    case 'text':
      return el.containerId
        ? ['color', 'fontFamily', 'fontSize', 'textAlign', 'verticalAlign', 'opacity']
        : ['color', 'fontFamily', 'fontSize', 'textAlign', 'opacity']
    case 'formula':
      return ['color', 'opacity']
    case 'image':
    case 'video':
    case 'audio':
      return ['opacity']
    case 'frame':
      return ['color', 'opacity']
    case 'custom':
      // The host owns domain styling; the core only exposes generic opacity.
      return ['opacity']
  }
}

function nearestWidth(n: number, kind: 'stroke' | 'shape'): StrokeWidth {
  let best: StrokeWidth = 'medium'
  let bestDist = Infinity
  for (const key of ['thin', 'medium', 'bold'] as StrokeWidth[]) {
    const dist = Math.abs(STROKE_WIDTHS[key][kind] - n)
    if (dist < bestDist) {
      bestDist = dist
      best = key
    }
  }
  return best
}

/**
 * Stamp style fields onto an element, mapping the logical `strokeWidth` bucket
 * to the right unit per type and `fill` only onto shapes. Fields absent from
 * `style` are left untouched. Used both to style a freshly-built element and
 * to edit a selected one (produce the `after` of an `update` op). Pure.
 */
export function applyStyle(el: BoardElement, style: Partial<ToolStyle>): BoardElement {
  const out = { ...el } as BoardElement
  if (style.color !== undefined) out.color = style.color
  if (style.opacity !== undefined) out.opacity = style.opacity
  if (style.strokeWidth !== undefined) {
    const w = STROKE_WIDTHS[style.strokeWidth]
    if (out.type === 'stroke') out.size = w.stroke
    else if (out.type === 'shape') out.strokeWidth = w.shape
  }
  if (out.type === 'shape') {
    if (style.fill !== undefined) {
      if (style.fill === NO_FILL || style.fill === '') delete out.fill
      else out.fill = style.fill
    }
    if (style.fillStyle !== undefined) out.fillStyle = style.fillStyle
    if (style.strokeStyle !== undefined) out.strokeStyle = style.strokeStyle
    if (style.sloppiness !== undefined) out.sloppiness = style.sloppiness
    if (style.edges !== undefined) out.edges = style.edges
    // Arrowheads belong to arrows only — a `line` is a headless connector, so it
    // must never inherit the shared style's default `arrowhead: 'arrow'`.
    if (style.arrowhead !== undefined && out.kind === 'arrow') {
      out.endArrowhead = style.arrowhead
    }
    if (style.startArrowhead !== undefined && out.kind === 'arrow') {
      out.startArrowhead = style.startArrowhead
    }
    if (style.elbow !== undefined && (out.kind === 'line' || out.kind === 'arrow')) {
      // Setting elbow regenerates the orthogonal route so the element stays
      // self-consistent; clearing it keeps the current points (now editable).
      if (style.elbow) return reroute({ ...out, elbow: true })
      delete out.elbow
    }
  }
  if (style.fontSize !== undefined && (out.type === 'text' || out.type === 'formula')) {
    out.fontSize = style.fontSize
  }
  if (out.type === 'text') {
    if (style.fontFamily !== undefined) out.fontFamily = style.fontFamily
    if (style.textAlign !== undefined) out.textAlign = style.textAlign
    // Vertical align only means something for a container-bound label; the host
    // repositions it via centeredIn after this returns.
    if (style.verticalAlign !== undefined && out.containerId) out.verticalAlign = style.verticalAlign
  }
  return out
}

/** Read an element's current style into panel-shaped fields. Pure. */
export function readStyle(el: BoardElement): Partial<ToolStyle> {
  const s: Partial<ToolStyle> = { opacity: el.opacity ?? 1 }
  if (el.color !== undefined) s.color = el.color
  if (el.type === 'stroke') {
    s.strokeWidth = nearestWidth(el.size, 'stroke')
  } else if (el.type === 'shape') {
    s.strokeWidth = nearestWidth(el.strokeWidth, 'shape')
    s.fill = el.fill ?? NO_FILL
    s.fillStyle = el.fillStyle ?? 'hachure'
    s.strokeStyle = el.strokeStyle ?? 'solid'
    s.sloppiness = el.sloppiness ?? 0
    s.edges = el.edges ?? 'sharp'
    if (el.kind === 'line' || el.kind === 'arrow') {
      s.arrowhead = el.endArrowhead ?? (el.kind === 'arrow' ? 'arrow' : 'none')
      s.startArrowhead = el.startArrowhead ?? 'none'
      s.elbow = el.elbow ?? false
    }
  } else if (el.type === 'text') {
    s.fontSize = el.fontSize
    s.fontFamily = el.fontFamily ?? FONT_FAMILIES.sans
    s.textAlign = el.textAlign ?? 'left'
    if (el.containerId) s.verticalAlign = el.verticalAlign ?? 'middle'
  } else if (el.type === 'formula') {
    s.fontSize = el.fontSize
  }
  return s
}

/**
 * Style fields shared by every element in a selection (multi-select). A field
 * is present only when all elements agree; differing fields are omitted so a
 * host can render a "mixed" placeholder. Pure.
 */
export function readStyleCommon(els: BoardElement[]): Partial<ToolStyle> {
  const head = els[0]
  if (!head) return {}
  const common: Partial<ToolStyle> = { ...readStyle(head) }
  for (const el of els.slice(1)) {
    const s = readStyle(el)
    for (const key of Object.keys(common) as (keyof ToolStyle)[]) {
      if (s[key] !== common[key]) delete common[key]
    }
  }
  return common
}

const zOf = (e: BoardElement): number => e.z ?? 0

export type LayerMode = 'front' | 'back' | 'forward' | 'backward'

function stepMove(ordered: BoardElement[], idset: Set<string>, dir: 1 | -1): BoardElement[] {
  const arr = [...ordered]
  const swap = (i: number, j: number) => {
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  if (dir === 1) {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (idset.has(arr[i]!.id) && !idset.has(arr[i + 1]!.id)) swap(i, i + 1)
    }
  } else {
    for (let i = 1; i < arr.length; i++) {
      if (idset.has(arr[i]!.id) && !idset.has(arr[i - 1]!.id)) swap(i, i - 1)
    }
  }
  return arr
}

/**
 * Compute the `update` op (before/after) that reorders `ids` in paint order.
 * z is reassigned by final position; only elements whose z changes are
 * returned, so undo stays minimal. Pure.
 *
 * Note: `renderSceneToSvg` groups elements by type before z-sorting, so this
 * reorders WITHIN an element's own type group (a stroke cannot move behind a
 * shape). Global cross-type layering would require a render change.
 */
export function reorder(
  scene: BoardScene,
  ids: Iterable<string>,
  mode: LayerMode,
): { before: BoardElement[]; after: BoardElement[] } {
  const idset = new Set(ids)
  const ordered = scene.elements
    .map((e, i) => ({ e, i }))
    .sort((a, b) => zOf(a.e) - zOf(b.e) || a.i - b.i)
    .map((x) => x.e)

  let result: BoardElement[]
  if (mode === 'front') {
    result = [...ordered.filter((e) => !idset.has(e.id)), ...ordered.filter((e) => idset.has(e.id))]
  } else if (mode === 'back') {
    result = [...ordered.filter((e) => idset.has(e.id)), ...ordered.filter((e) => !idset.has(e.id))]
  } else {
    result = stepMove(ordered, idset, mode === 'forward' ? 1 : -1)
  }

  const before: BoardElement[] = []
  const after: BoardElement[] = []
  result.forEach((e, newZ) => {
    if (zOf(e) !== newZ) {
      before.push(e)
      after.push({ ...e, z: newZ })
    }
  })
  return { before, after }
}

export const bringToFront = (scene: BoardScene, ids: Iterable<string>) => reorder(scene, ids, 'front')
export const sendToBack = (scene: BoardScene, ids: Iterable<string>) => reorder(scene, ids, 'back')
export const bringForward = (scene: BoardScene, ids: Iterable<string>) => reorder(scene, ids, 'forward')
export const sendBackward = (scene: BoardScene, ids: Iterable<string>) => reorder(scene, ids, 'backward')
