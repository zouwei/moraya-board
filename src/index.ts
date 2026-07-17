// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * @moraya/board — teaching whiteboard core.
 *
 * Public API surface. Breaking-change definition: removing or renaming any
 * exported symbol below, or changing the `.mboard.svg` payload format
 * incompatibly, is a breaking change (same contract style as @moraya/core).
 */

export {
  SCENE_TYPE,
  SCENE_VERSION,
  type BoardAppState,
  type BoardElement,
  type BoardElementBase,
  type BoardElementType,
  type BoardScene,
  type AudioElement,
  type CustomElement,
  type FormulaElement,
  type FrameElement,
  type ImageCrop,
  type ImageElement,
  type JsonValue,
  type Measured,
  type ShapeElement,
  type ShapeKind,
  type StrokeElement,
  type ArrowBinding,
  type Arrowhead,
  type Edges,
  type FillStyle,
  type Sloppiness,
  type StrokeStyle,
  type TextAlign,
  type VerticalAlign,
  type TextElement,
  type VideoElement,
} from './types'

export {
  DEFAULT_CANVAS,
  createEmptyScene,
  extractMarkdown,
  isBoardScene,
} from './scene'

export {
  type Point,
  type Rect,
  elementBBox,
  hitTest,
  linearPoints,
  rectCenter,
  rectHits,
  rectsIntersect,
  rotatePoint,
  unionBBox,
} from './geometry'

export {
  type CustomRenderer,
  type CustomRenderers,
  type RenderSceneOptions,
  escapeXml,
  renderElement,
  renderSceneToSvg,
  safeUrl,
  strokeOutlineToPath,
} from './render'

export {
  type BoardOp,
  applyOp,
  inverseOp,
  opChangedIds,
} from './history'

export { type ApplyOptions, BoardStore } from './store'

export { elementsFromMarkdown, formulasFromMarkdown } from './markdown'

export { boardrawToSvg, parseBoardraw, serializeBoardraw } from './boardraw'

export {
  expandSelectionToGroups,
  getElementsInGroup,
  groupElements,
  isElementInGroup,
  outermostGroupId,
  ungroupElements,
} from './groups'

export {
  type AlignMode,
  type DistributeAxis,
  alignElements,
  distributeElements,
} from './align'

export {
  BINDING_GAP,
  BINDING_THRESHOLD,
  bindArrow,
  boundEndpoint,
  isBindableTarget,
  pruneBindings,
  updateBoundArrows,
} from './binding'

export {
  centeredIn,
  isContainerTarget,
  labelOf,
  pruneContainerLabels,
  updateContainerLabels,
} from './container'

export { reroute, routeElbow } from './elbow'

export { frameChildren, frameClipDefs, frameClipMap, isFrame } from './frame'

export {
  alignmentSnap,
  distributionSnap,
  type AlignGuide,
  type AlignResult,
  type DistributionResult,
  type GapGuide,
} from './snap'

export {
  DEFAULT_TOOL_STYLE,
  FONT_FAMILIES,
  FONT_SIZES,
  NO_FILL,
  STROKE_WIDTHS,
  type FontFamilyKey,
  type FontSizeKey,
  type LayerMode,
  type StrokeWidth,
  type StyleProp,
  type ToolStyle,
  applyStyle,
  bringForward,
  bringToFront,
  elementStyleProps,
  readStyle,
  readStyleCommon,
  reorder,
  sendBackward,
  sendToBack,
  toolStyleProps,
} from './style'

export {
  katexStrict,
  renderFormulaHtml,
  type RenderFormulaOptions,
} from './formula'

export {
  PAYLOAD_MIME,
  decodeScenePayload,
  encodeScenePayload,
  extractSceneFromSvg,
  sceneMetadataBlock,
} from './payload'
