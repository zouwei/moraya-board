// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Read-only entry point — the curated subset for consumers that only render
 * or inspect a board, never edit it.
 *
 * Importing from `@moraya/board/viewer` gives you parsing + rendering +
 * geometry + types, and NOTHING from the editing side (no `BoardStore`, no
 * history/ops, no style mutations, no element authoring). This is both a DX
 * convenience (one import) and a type-level guard against accidentally
 * reaching for an editing API in a read-only host — and it pulls none of the
 * editing modules into your bundle.
 *
 * Leanest paths, cheapest first:
 *  1. Display only, zero JS: a `.mboard.svg` is a self-contained SVG image —
 *     just `<img src>` or inline it. You don't need this package at all.
 *  2. Have a scene object, render it: `renderElement` per element (pulls no
 *     compression code), or `renderSceneToSvg(scene, { embedScene: false })`
 *     for the whole scene.
 *  3. Have a `.mboard.svg` file, parse then render: `extractSceneFromSvg`
 *     (this path needs the deflate codec to decompress the embedded scene).
 */

// Parsing (read a .mboard.svg / scene payload back into a scene object).
export { extractSceneFromSvg, decodeScenePayload, PAYLOAD_MIME } from './payload'

// Validation + read-only scene helpers.
export {
  DEFAULT_CANVAS,
  createEmptyScene,
  extractMarkdown,
  isBoardScene,
} from './scene'

// Rendering (scene → SVG; formula → KaTeX HTML). Pure functions — no mutation.
export {
  type RenderSceneOptions,
  escapeXml,
  renderElement,
  renderSceneToSvg,
  strokeOutlineToPath,
} from './render'
export {
  type RenderFormulaOptions,
  katexStrict,
  renderFormulaHtml,
} from './formula'

// Geometry (bounding boxes, hit testing, layout) — needed to position or
// hit-test rendered content in a read-only viewer.
export {
  type Point,
  type Rect,
  elementBBox,
  hitTest,
  rectCenter,
  rectHits,
  rectsIntersect,
  rotatePoint,
  unionBBox,
} from './geometry'

// The full scene model (types only — no runtime cost).
export type {
  BoardAppState,
  BoardElement,
  BoardElementBase,
  BoardElementType,
  BoardScene,
  FormulaElement,
  ImageElement,
  Measured,
  ShapeElement,
  ShapeKind,
  StrokeElement,
  TextElement,
} from './types'

export { SCENE_TYPE, SCENE_VERSION } from './types'
