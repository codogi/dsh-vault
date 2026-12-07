#!/usr/bin/env node
// Point this profile's local (`link:` / `file:`) plugin dependencies at the
// copies inside this vault, so a restore on another machine does not keep the
// paths recorded on the machine that exported the snapshot.
//
//   node scripts/relink-local-plugins.mjs --profile-dir DIR --vault DIR
//
// Rewrites the dependency spec in package.json and drops the stale importers
// entry from pnpm-lock.yaml. pnpm records a link target relative to the
// profile directory; that relative path is only correct on the machine that
// exported the snapshot, so it is removed here and re-resolved by a plain
// (non-frozen) install on this machine.
//
// Prints 'changed' or 'unchanged'.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, posix, relative, resolve } from 'node:path'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1])

const profileDir = args.get('--profile-dir')
const vault = args.get('--vault')
if (!profileDir || !vault) {
  console.error('usage: relink-local-plugins.mjs --profile-dir DIR --vault DIR')
  process.exit(2)
}

const pluginsDir = join(vault, 'custom', 'plugins')
if (!existsSync(pluginsDir)) {
  console.log('unchanged')
  process.exit(0)
}

/** package name -> absolute directory inside this checkout. */
const local = new Map()
for (const entry of readdirSync(pluginsDir)) {
  const dir = join(pluginsDir, entry)
  if (!statSync(dir).isDirectory()) continue
  const manifest = join(dir, 'package.json')
  if (!existsSync(manifest)) continue
  try {
    const name = JSON.parse(readFileSync(manifest, 'utf8')).name
    if (typeof name === 'string' && name.length > 0) local.set(name, dir)
  } catch {
    console.error(`warning: cannot read ${manifest}`)
  }
}

if (local.size === 0) {
  console.log('unchanged')
  process.exit(0)
}

const manifestPath = join(profileDir, 'package.json')
if (!existsSync(manifestPath)) {
  console.error(`no package.json in ${profileDir}`)
  process.exit(2)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const deps = manifest.dependencies || {}
let changed = false

for (const [name, spec] of Object.entries(deps)) {
  if (!local.has(name)) continue
  if (typeof spec !== 'string' || !/^(link|file):/.test(spec)) continue
  const target = `link:${resolve(local.get(name))}`
  if (spec !== target) {
    deps[name] = target
    changed = true
    console.log(`  · package.json ${name}: ${spec} -> ${target}`)
  }
}

if (changed) {
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
}

// --- pnpm-lock.yaml: drop the stale link entry ----------------------------
const lockPath = join(profileDir, 'pnpm-lock.yaml')
if (existsSync(lockPath)) {
  let lock = readFileSync(lockPath, 'utf8')
  let lockChanged = false

  for (const name of local.keys()) {
    if (typeof deps[name] !== 'string' || !/^link:/.test(deps[name])) continue
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(
      `\\n[ \\t]{6}${escaped}:\\n[ \\t]+specifier: link:[^\\n]*\\n[ \\t]+version: link:[^\\n]*`,
    )
    if (pattern.test(lock)) {
      lock = lock.replace(pattern, '')
      lockChanged = true
    }
  }

  if (lockChanged) {
    writeFileSync(lockPath, lock)
    changed = true
    console.log('  · pnpm-lock.yaml: stale link entry removed (pnpm will re-resolve it)')
  }
}

console.log(changed ? 'changed' : 'unchanged')
