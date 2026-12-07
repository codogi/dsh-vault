#!/usr/bin/env node
// Regenerate meta.json and inventory/plugins.json from a live DSH profile.
// Invoked by scripts/export.sh; not meant to be run by hand (but harmless).

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) {
  args.set(process.argv[i], process.argv[i + 1])
}

const profileDir = args.get('--profile-dir')
const vault = args.get('--vault')
const dshVersion = args.get('--dsh-version') || ''
const onlyIfChanged = args.get('--only-if-changed') === '1'

if (!profileDir || !vault) {
  console.error('usage: gen-meta.mjs --profile-dir DIR --vault DIR [--dsh-version V]')
  process.exit(2)
}

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'))

const pkgPath = join(profileDir, 'package.json')
if (!existsSync(pkgPath)) {
  console.error(`no package.json in ${profileDir}`)
  process.exit(2)
}

const pkg = readJSON(pkgPath)
const deps = pkg.dependencies || {}
const bundles = (pkg.dsh && pkg.dsh.profile && pkg.dsh.profile.bundles) || []

// Which bundles are explicitly disabled by the user patch layer?
const disabledNames = new Set()
const patchPath = join(profileDir, 'cordis.patch.yml')
if (existsSync(patchPath)) {
  const text = readFileSync(patchPath, 'utf8')
  for (const block of text.split(/\n(?=- (?:id|disabled|name):)/)) {
    if (!/^\s*disabled:\s*true\s*$/m.test(block)) continue
    const name = block.match(/^\s*name:\s*['"]?([^'"\n#]+?)['"]?\s*(?:#.*)?$/m)
    const id = block.match(/^\s*id:\s*['"]?([^'"\n#]+?)['"]?\s*(?:#.*)?$/m)
    if (name) disabledNames.add(name[1].trim())
    else if (id) disabledNames.add(id[1].trim())
  }
}

const packages = []
for (const name of Object.keys(deps).sort()) {
  const modPath = join(profileDir, 'node_modules', name, 'package.json')
  const rawSpec = deps[name]
  const entry = {
    name,
    // Local bundle links point at this checkout; keep the committed snapshot
    // portable and let restore.sh rewrite the target on each machine.
    spec: typeof rawSpec === 'string' && rawSpec.startsWith('link:')
      ? `link:../../../dsh-vault/custom/plugins/${name}`
      : rawSpec,
    bundle: bundles.includes(name),
    enabled: bundles.includes(name) && !disabledNames.has(name),
    installed: existsSync(modPath),
  }
  if (entry.installed) {
    const mod = readJSON(modPath)
    entry.version = mod.version
    entry.description = (mod.description || '').split('\n')[0]
    entry.dshEngine = (mod.engines && mod.engines.dsh) || null
    entry.nodeEngine = (mod.engines && mod.engines.node) || null
    entry.hasBundlePatch = Boolean(mod.dsh && mod.dsh.bundle)
  }
  packages.push(entry)
}

// Installation bundles ship with DSH itself; record them so the inventory is complete.
for (const base of ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app']) {
  if (bundles.includes(base)) {
    packages.push({
      name: base,
      spec: dshVersion ? `=${dshVersion}` : 'installation',
      bundle: true,
      enabled: true,
      installed: false,
      version: dshVersion || undefined,
      description: 'ships with the DSH installation (not a profile dependency)',
    })
  }
}
packages.sort((a, b) => a.name.localeCompare(b.name))

const meta = {
  schemaVersion: 1,
  dshVersion,
  profile: pkg.name || 'dsh-profile',
  sourceProfileDir: profileDir.startsWith(process.env.HOME || '\0')
    ? profileDir.replace(process.env.HOME, '~')
    : profileDir,
  exportedAt: new Date().toISOString(),
  bundles,
  packages,
}

const fingerprint = createHash('sha256')
  .update(JSON.stringify({ ...meta, exportedAt: undefined }))
  .digest('hex')

const metaPath = join(vault, 'meta.json')
const pluginsPath = join(vault, 'inventory', 'plugins.json')

let previous = null
if (existsSync(metaPath)) {
  try { previous = readJSON(metaPath) } catch { previous = null }
}
if (onlyIfChanged && previous && previous.fingerprint === fingerprint) {
  process.exit(0)
}

meta.fingerprint = fingerprint
writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n')

const inventory = {
  generatedAt: meta.exportedAt,
  dshVersion,
  plugins: packages,
}
writeFileSync(pluginsPath, JSON.stringify(inventory, null, 2) + '\n')

console.log(`  · meta.json + inventory/plugins.json refreshed (${packages.length} packages)`)
