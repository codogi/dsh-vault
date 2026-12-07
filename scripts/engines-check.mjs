#!/usr/bin/env node
// Compare the live profile's installed plugins with meta.json, and check each
// plugin's `engines.dsh` requirement against the running DSH release.
//
// Invoked by scripts/verify.sh. Exit code 1 means a hard problem.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1])

const profileDir = args.get('--profile-dir')
const metaPath = args.get('--meta')
const dshVersion = args.get('--dsh-version') || ''

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'))
const pkg = readJSON(join(profileDir, 'package.json'))
const meta = readJSON(metaPath)
const deps = pkg.dependencies || {}
const bundles = (pkg.dsh && pkg.dsh.profile && pkg.dsh.profile.bundles) || []
const recorded = new Map((meta.packages || []).map((p) => [p.name, p]))

// --- tiny semver -----------------------------------------------------------

function parse(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(v).trim())
  if (!m) return null
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [] }
}

function cmp(a, b) {
  for (const k of ['major', 'minor', 'patch']) {
    if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1
  }
  const ap = a.pre, bp = b.pre
  if (ap.length === 0 && bp.length === 0) return 0
  if (ap.length === 0) return 1
  if (bp.length === 0) return -1
  for (let i = 0; i < Math.max(ap.length, bp.length); i++) {
    const x = ap[i], y = bp[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const xNum = /^\d+$/.test(x), yNum = /^\d+$/.test(y)
    if (xNum && yNum) { if (+x !== +y) return +x < +y ? -1 : 1 }
    else if (xNum !== yNum) return xNum ? -1 : 1
    else if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

function testComparator(version, comp) {
  const m = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(comp)
  if (!m) return null
  const op = m[1] || '='
  const target = parse(m[2])
  if (!target) return null
  const c = cmp(version, target)
  switch (op) {
    case '>=': return c >= 0
    case '<=': return c <= 0
    case '>': return c > 0
    case '<': return c < 0
    case '=': return c === 0
    case '^': {
      const upper = target.major > 0
        ? { major: target.major + 1, minor: 0, patch: 0, pre: [] }
        : target.minor > 0
          ? { major: 0, minor: target.minor + 1, patch: 0, pre: [] }
          : { major: 0, minor: 0, patch: target.patch + 1, pre: [] }
      return c >= 0 && cmp(version, upper) < 0
    }
    case '~': {
      const upper = { major: target.major, minor: target.minor + 1, patch: 0, pre: [] }
      return c >= 0 && cmp(version, upper) < 0
    }
    default: return null
  }
}

function satisfies(versionString, range) {
  const version = parse(versionString)
  if (!version) return null
  const alternatives = String(range).split('||').map((s) => s.trim()).filter(Boolean)
  for (const alt of alternatives) {
    const comps = alt.split(/\s+/)
    let all = true, known = true
    for (const comp of comps) {
      const r = testComparator(version, comp)
      if (r === null) { known = false; break }
      if (!r) { all = false; break }
    }
    if (!known) return null
    if (all) return true
  }
  return false
}

// --- report ----------------------------------------------------------------

let hardFail = 0
const rows = []

for (const name of Object.keys(deps).sort()) {
  const modPath = join(profileDir, 'node_modules', name, 'package.json')
  const actual = existsSync(modPath) ? readJSON(modPath).version : null
  const prev = recorded.get(name)
  const range = prev && prev.dshEngine
  const isBundle = bundles.includes(name)
  const result = range && dshVersion ? satisfies(dshVersion, range) : null

  let note = ''
  if (!actual) {
    note = isBundle ? 'MISSING from node_modules — run pnpm install in the profile' : 'not installed (optional)'
    if (isBundle) hardFail = 1
  } else if (prev && prev.version && prev.version !== actual) {
    note = `version drift: vault ${prev.version} -> live ${actual}`
  } else if (result === false) {
    note = `dsh ${dshVersion} does NOT satisfy ${range}`
    hardFail = 1
  } else if (result === null && range) {
    note = `unverified range: ${range}`
  }

  rows.push({ name, actual, bundle: isBundle, enabled: prev ? prev.enabled : isBundle, range, result, note })
}

const width = Math.max(...rows.map((r) => r.name.length), 8)
for (const r of rows) {
  let state = '\x1b[32m✓\x1b[0m'
  if (r.note) state = /MISSING|does NOT/.test(r.note) ? '\x1b[31m✗\x1b[0m' : '\x1b[33m!\x1b[0m'
  else if (r.result !== true) state = '\x1b[32m·\x1b[0m'
  const flags = [r.bundle ? 'bundle' : 'dep', r.enabled ? 'on' : 'off'].join(',')
  console.log(`  ${state} ${r.name.padEnd(width)}  ${String(r.actual || '-').padEnd(14)} ${flags.padEnd(12)} ${r.note}`)
}

process.exit(hardFail)
