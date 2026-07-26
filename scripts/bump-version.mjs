#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Bump the @moraya/board package version and print the release checklist.
 *
 * Usage:
 *   pnpm version:bump patch         # 0.11.0 → 0.11.1
 *   pnpm version:bump minor         # 0.11.0 → 0.12.0
 *   pnpm version:bump major         # 0.11.0 → 1.0.0
 *   pnpm version:bump 0.12.0        # explicit x.y.z (also accepts x.y.z-beta.1)
 *
 * Only `package.json`'s `version` field is updated (the SPDX headers in
 * src/** don't carry the version). The `prepublishOnly` hook (build + test)
 * runs on `npm publish`, so this script does NOT build or test — that's
 * deferred to publish.
 *
 * IMPORTANT: the release tag name MUST equal `v<version>`. The publish
 * workflow refuses to publish when the tag and package.json diverge (a tag
 * only triggers the workflow; the published version comes from package.json).
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const pkgPath = resolve(root, 'package.json')

function readJSON(path) {
  return JSON.parse(readFileSync(path, 'utf-8'))
}

function writeJSON(path, data) {
  // Match npm / pnpm convention: 2-space indent + trailing newline.
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}

function bumpVersion(current, type) {
  const [major, minor, patch] = current.split('.').map(Number)
  switch (type) {
    case 'major':
      return `${major + 1}.0.0`
    case 'minor':
      return `${major}.${minor + 1}.0`
    case 'patch':
      return `${major}.${minor}.${patch + 1}`
    default:
      return type // explicit version string
  }
}

function validateVersion(version) {
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
    console.error(`Invalid version: "${version}". Expected x.y.z or x.y.z-beta.1`)
    process.exit(1)
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

const input = process.argv[2]
if (!input) {
  console.error('Usage: bump-version.mjs <patch|minor|major|x.y.z>')
  process.exit(1)
}

const pkg = readJSON(pkgPath)
const current = pkg.version
const next = bumpVersion(current, input)
validateVersion(next)

if (current === next) {
  console.error(`Version already at ${next} — nothing to do.`)
  process.exit(1)
}

console.log(`Bumping @moraya/board: ${current} → ${next}\n`)

pkg.version = next
writeJSON(pkgPath, pkg)
console.log(`  ✓ package.json\n`)

console.log(`Version updated to ${next}.\n`)
console.log(`To release (tag name MUST match — the workflow enforces it):`)
// Draft the release commit message from the actual diff (Claude-assisted).
// Separate script so bumping stays deterministic and offline-capable; skip
// with `--no-notes`.
if (!process.argv.includes('--no-notes')) {
  try {
    execSync(`node ${resolve(root, 'scripts/summarize-release.mjs')} ${next}`, {
      cwd: root,
      stdio: 'inherit',
    });
  } catch {
    console.log('\n⚠ Release-note drafting failed; continuing.');
  }
}

console.log(`  git add . && git commit -m "chore: release v${next}"`)
console.log(`  git tag v${next}`)
console.log(`  git push origin main --tags     # push tag → CI OIDC publish (normal path)`)
console.log(`  # —— if OIDC isn't set up, local fallback (prompts for OTP):`)
console.log(`  #   npm publish --access public`)
console.log(``)
console.log(`Then bump the consumers that use the published package:`)
console.log(`  set  "@moraya/board": "^${next}"  in their package.json, then pnpm install + commit`)
console.log(`  (moraya-boardraw currently uses a vendored tarball — refresh vendor/*.tgz instead)`)
