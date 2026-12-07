#!/usr/bin/env bash
# Shared helpers for the dsh-vault scripts.
# Sourced by export.sh / verify.sh / restore.sh / apply-custom.sh — not executed directly.

set -euo pipefail

VAULT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROFILE_SNAPSHOT="$VAULT_ROOT/profile"

die()  { printf '\033[31merror:\033[0m %s\n' "$*" >&2; exit 1; }
info() { printf '\033[36m›\033[0m %s\n' "$*"; }
ok()   { printf '\033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[33m!\033[0m %s\n' "$*" >&2; }

# Print the leading comment block of a script as its usage text.
show_usage() {
  awk 'NR == 1 { next } /^#/ { sub(/^# ?/, ""); print; next } { exit }' "$1"
}

# ---------------------------------------------------------------------------
# Locations
# ---------------------------------------------------------------------------

dsh_home() {
  printf '%s' "${DSH_HOME:-$HOME/.dsh}"
}

# Resolve the live profile directory: explicit arg > $DSH_PROFILE_DIR > $DSH_HOME/profiles/$DSH_PROFILE
resolve_profile_dir() {
  if [[ -n "${1:-}" ]]; then printf '%s' "$1"; return; fi
  if [[ -n "${DSH_PROFILE_DIR:-}" ]]; then printf '%s' "$DSH_PROFILE_DIR"; return; fi
  printf '%s/profiles/%s' "$(dsh_home)" "${DSH_PROFILE:-desktop}"
}

runtime_root() {
  printf '%s/dsh-runtimes/dsh-primary-runtime' "$(dsh_home)"
}

node_bin() {
  local n
  n="$(runtime_root)/dependencies/node/bin/node"
  if [[ -x "$n" ]]; then printf '%s' "$n"; return; fi
  command -v node 2>/dev/null || true
}

pnpm_cli() {
  local p
  p="$(runtime_root)/dependencies/pnpm/bin/pnpm.cjs"
  if [[ -f "$p" ]]; then printf '%s' "$p"; return; fi
  # Linux/CLI installs may have no bundled runtime; fall back to PATH.
  command -v pnpm 2>/dev/null || true
}

# The running DSH release. DSH_VERSION wins (handy in CI); otherwise read the
# macOS bundle, then fall back to whatever the vault recorded last time.
dsh_version() {
  if [[ -n "${DSH_VERSION:-}" ]]; then printf '%s' "$DSH_VERSION"; return; fi

  # Works on macOS, Linux and Windows: the bundled runtime records the release
  # that owns ~/.dsh.
  local runtime
  runtime="$(runtime_root)/runtime.json"
  if [[ -f "$runtime" ]]; then
    local v
    v="$(sed -n 's/.*"desktopVersion"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$runtime" | head -1)"
    if [[ -n "$v" ]]; then printf '%s' "$v"; return; fi
  fi

  # macOS app bundle, when the runtime file is absent.
  local app="/Applications/DeepSeek Harness.app/Contents/Info.plist"
  if command -v plutil >/dev/null 2>&1 && [[ -f "$app" ]]; then
    local v
    v="$(plutil -extract CFBundleShortVersionString raw "$app" 2>/dev/null || true)"
    if [[ -n "$v" ]]; then printf '%s' "$v"; return; fi
  fi

  # Last resort: whatever the vault recorded at export time.
  if [[ -f "$VAULT_ROOT/meta.json" ]]; then
    "$(node_bin)" -e 'try{process.stdout.write(require(process.argv[1]).dshVersion||"")}catch{}' "$VAULT_ROOT/meta.json" 2>/dev/null || true
  fi
}

# ---------------------------------------------------------------------------
# Files that make up a profile
# ---------------------------------------------------------------------------

PROFILE_FILES=(package.json pnpm-workspace.yaml pnpm-lock.yaml cordis.yml cordis.patch.yml)

profile_file_list() {
  local f
  for f in "${PROFILE_FILES[@]}"; do
    if [[ -f "$1/$f" ]]; then printf '%s\n' "$f"; fi
  done
}

# Local plugin links are machine-specific (`link:/home/...`); compare profile
# files with those targets collapsed so a restore on another machine does not
# read as drift.
strip_local_links() {
  sed -E 's#link:[^"[:space:]]*#link:<local>#g' "$1"
}

files_match_ignoring_links() {
  [[ -f "$1" && -f "$2" ]] || return 1
  cmp -s <(strip_local_links "$1") <(strip_local_links "$2")
}

# ---------------------------------------------------------------------------
# Safety
# ---------------------------------------------------------------------------

# Refuse to snapshot anything that looks like a live credential. The vault is
# meant to be shareable (private repo, another machine), never a secret store.
SECRET_PATTERN='(sk-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'

scan_for_secrets() {
  local file="$1"
  [[ -f "$file" ]] || return 0
  if grep -nE "$SECRET_PATTERN" "$file" >/dev/null 2>&1; then
    return 1
  fi
  return 0
}
