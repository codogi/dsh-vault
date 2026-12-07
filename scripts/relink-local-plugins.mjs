#!/usr/bin/env node
// Point this profile's local (`link:` / `file:`) plugin dependencies at the
// copies inside this vault, so a restore on another machine does not keep the
// paths recorded on the machine that exported the snapshot.
//
//   node scripts/relink-local-plugins.mjs --profile-dir DIR --vault DIR
//
// Prints "changed" when package.json was rewritten. Exit code 0 either way.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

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
  console.log('no local plugins to relink')
  process.exit(0)
}

const localNames = new Set(
  readdirSync(pluginsDir).filter((entry) => {
    const pkgPath = join(pluginsDir, entry, 'package.json')
    return statSync(join(pluginsDir, entry)).isDirectory() && existsSync(pkgPath)
  }),
)

const manifestPath = join(profileDir, 'package.json')
if (!existsSync(manifestPath)) {
  console.error(`no package.json in ${profileDir}`)
  process.exit(2)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const deps = manifest.dependencies || {}
let changed = false

for (const [name, spec] of Object.entries(deps)) {
  if (!localNames.has(name)) continue
  if (typeof spec !== 'string') continue
  if (!/^(link|file):/.test(spec)) continue
  const target = resolve(pluginsDir, name)
  const next = `link:${target}`
  if (spec !== next) {
    deps[name] = next
    changed = true
    console.log(`  · ${name}: ${spec} -> ${next}`)
  }
}

if (changed) {
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  console.log('changed')
} else {
  console.log('local plugin paths already point into this vault')
}
