# Third-Party Notices

## Excalidraw

Portions of this package are derived from [Excalidraw](https://github.com/excalidraw/excalidraw),
adapted to @moraya/board's element model and update-op history. Derived modules
(each also carries a header attribution):

- `src/groups.ts` — grouping model (adapted from `packages/element/src/groups.ts`)
- `src/align.ts` — align/distribute (adapted from `packages/element/src/align.ts`, `distribute.ts`)
- `src/binding.ts` — arrow-to-shape binding (adapted from `packages/element/src/binding.ts`, simplified)
- `src/rough-shape.ts` — hand-drawn shape options / roughness+fillStyle mapping (informed by `packages/element/src/shape.ts`; rendering via the MIT `roughjs` runtime dependency)
- `src/container.ts` — container-bound text label model, centering + follow + cascade + vertical alignment (adapted and simplified from `packages/element/src/textElement.ts`)
- `src/render.ts` — per-end arrowheads + curved (Catmull-Rom) linear rendering concept (informed by `packages/element/src/renderElement.ts` roundness/arrowhead handling)
- `src/elbow.ts` — elbow (orthogonal) arrow routing concept (greatly simplified from `packages/element/src/elbowArrow.ts`; single-jog Z route, no obstacle avoidance)
- `src/frame.ts` — frame membership + content-clipping concept (adapted from `packages/element/src/frame.ts`; membership by containment, clip children to frame bounds)
- `src/snap.ts` — object-alignment + equal-gap distribution snapping concept (adapted and simplified from `packages/element/src/snapping.ts`; edge/center snap + centered-between-two distribution + guide lines)

```
MIT License

Copyright (c) 2020 Excalidraw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Other runtime dependencies (`perfect-freehand`, `fflate`, `katex`) are used as
npm dependencies under their own licenses, not vendored.
