// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — frame membership concept
// adapted (and simplified) from packages/element/src/frame.ts.

/**
 * Frames: named rectangular partitions. Membership is by containment — an
 * element belongs to a frame when its bounding-box center sits inside the
 * frame. Hosts use `frameChildren` to move a frame's contents along with it.
 * v1 recomputes membership on demand (no persisted `frameId` back-reference).
 */

import { elementBBox, rectCenter } from './geometry'
import type { BoardElement, BoardScene, FrameElement } from './types'

export function isFrame(el: BoardElement): el is FrameElement {
  return el.type === 'frame'
}

/** Non-frame elements whose bbox center lies inside the given frame. */
export function frameChildren(scene: BoardScene, frameId: string): BoardElement[] {
  const frame = scene.elements.find((e) => e.id === frameId && e.type === 'frame')
  if (!frame) return []
  const fb = elementBBox(frame)
  const inside = (el: BoardElement) => {
    const c = rectCenter(elementBBox(el))
    return c.x >= fb.x && c.x <= fb.x + fb.width && c.y >= fb.y && c.y <= fb.y + fb.height
  }
  return scene.elements.filter((e) => e.type !== 'frame' && e.id !== frameId && inside(e))
}
