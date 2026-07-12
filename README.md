# @moraya/board

Teaching whiteboard core for the Moraya ecosystem — scene-graph model, KaTeX + mhchem formula elements, freehand strokes, and self-contained `*.mboard.svg` serialization.

- **Spec**: `docs/specs/teaching-whiteboard.md` in the moraya repository.
- **License**: GPL-3.0-only (aligned with [@moraya/core](https://www.npmjs.com/package/@moraya/core)).
- **Status**: pre-release (`private: true` blocks accidental publish; consume via `pnpm pack` vendor tarball until first public release).

## What it is

`@moraya/board` is the framework-free core package. Hosts (standalone web app, Moraya editor plugin, Chrome extension) wrap their own UI on top:

| Module | Purpose |
|---|---|
| `./types` | Scene model v1: `stroke` / `shape` / `text` / `formula` / `image` elements. Structured elements keep their source of truth (`formula` stores LaTeX, incl. `\ce{}` chemistry). |
| `./scene` | `createEmptyScene`, structural validation, `extractMarkdown` (board → `$$…$$` / paragraphs; strokes stay in the board file by design). |
| `./formula` | KaTeX rendering with mhchem registered and @moraya/core-aligned strictness policy. Host must load `katex/dist/katex.css`. |
| `./payload` | `.mboard.svg` codec: scene JSON → deflate → base64 in an SVG `<metadata>` comment (Excalidraw embed-scene mechanism). A board file is simultaneously a viewable SVG and the editable source. |

In Markdown, a board is referenced as a plain image — no custom syntax:

```markdown
![Lesson 3 board](./assets/lesson-3.mboard.svg)
```

## Read-only rendering (viewers)

Editing and rendering are cleanly separated. Consumers that only display or
inspect a board — never edit it — should import from `@moraya/board/viewer`,
which exposes parsing + rendering + geometry + types and **none** of the
editing modules (`BoardStore`, history/ops, style mutations, element
authoring). This keeps those modules out of your bundle and blocks accidental
use of an editing API at the type level.

Leanest paths, cheapest first:

1. **Display only, zero JS** — a `.mboard.svg` is a self-contained SVG image
   (formulas are pre-rendered to SVG at export). Just reference it; you don't
   need this package at all:
   ```html
   <img src="lesson-3.mboard.svg" alt="Lesson 3" />
   ```
2. **Have a scene object, render it** — `renderElement` per element pulls no
   compression code, or render the whole scene:
   ```ts
   import { renderSceneToSvg } from '@moraya/board/viewer'
   const svg = renderSceneToSvg(scene, { embedScene: false }) // display-only
   ```
3. **Have a `.mboard.svg` file, parse then render** — recover the scene, then
   render or inspect it (this path pulls the deflate codec to decompress the
   embedded scene):
   ```ts
   import { extractSceneFromSvg, renderSceneToSvg } from '@moraya/board/viewer'
   const scene = extractSceneFromSvg(svgText)
   if (scene) render(renderSceneToSvg(scene, { embedScene: false }))
   ```

Rendering formulas requires `katex` (+ `katex/dist/katex.css` in the host);
strokes require `perfect-freehand`. These are rendering dependencies, not
editing ones. The full read-write surface stays on the main entry
(`@moraya/board`) and the `./store` / `./history` / `./markdown` subpaths.

## Development

```bash
pnpm install
pnpm test        # vitest
pnpm typecheck   # tsc --noEmit
pnpm build       # tsup → dist/ (pure ESM, ES2022)
```

## Peer dependencies

- `katex` `^0.16.28` — formula rendering (mhchem ships inside katex).
- `@moraya/core` `^0.8.1` — optional; required only by the upcoming markdown-conversion module.
