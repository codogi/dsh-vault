#!/usr/bin/env bash
# Check the vault against the live profile: file drift, plugin version drift,
# DSH compatibility of installed plugins, and accidental credentials.
#
#   bash scripts/verify.sh                 # full check
#   bash scripts/verify.sh --profile-dir X
#
# Exit codes: 0 = healthy (warnings allowed), 1 = problems found, 3 = drift.

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

PROFILE_ARG=""
while (($#)); do
  case "$1" in
    --profile-dir) PROFILE_ARG="${2:?}"; shift 2 ;;
    -h|--help) show_usage "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $1" ;;
  esac
done

PROFILE_DIR="$(resolve_profile_dir "$PROFILE_ARG")"
NODE="$(node_bin)"
[[ -n "$NODE" ]] || die "no node executable found"

FAIL=0
DRIFT=0

section() { printf '\n\033[1m%s\033[0m\n' "$*"; }

# ---------------------------------------------------------------------------
section "1. Profile files"

for f in "${PROFILE_FILES[@]}"; do
  src="$PROFILE_DIR/$f"
  dst="$PROFILE_SNAPSHOT/$f"
  if [[ ! -f "$src" && ! -f "$dst" ]]; then continue; fi
  if [[ ! -f "$dst" ]]; then
    warn "$f is live but not snapshotted"; DRIFT=1; continue
  fi
  if [[ ! -f "$src" ]]; then
    warn "$f is snapshotted but missing from the live profile"; DRIFT=1; continue
  fi
  if cmp -s "$src" "$dst"; then
    ok "$f"
  elif files_match_ignoring_links "$src" "$dst"; then
    ok "$f (only local plugin link paths differ)"
  else
    warn "$f differs from the live profile"
    diff -u "$dst" "$src" | head -30 | sed 's/^/    /' || true
    DRIFT=1
  fi
done

# ---------------------------------------------------------------------------
section "2. DSH version"

RECORDED="$("$NODE" -e 'try{process.stdout.write(require(process.argv[1]).dshVersion||"")}catch{}' "$VAULT_ROOT/meta.json" 2>/dev/null || true)"
DETECTED="$(dsh_version)"

if [[ -z "$RECORDED" ]]; then
  warn "meta.json has no recorded DSH version"; FAIL=1
elif [[ -z "$DETECTED" ]]; then
  warn "could not detect the running DSH version (recorded: $RECORDED)"
elif [[ "$RECORDED" == "$DETECTED" ]]; then
  ok "DSH $DETECTED (as recorded)"
else
  warn "DSH changed: vault recorded $RECORDED, current installation is $DETECTED"
  info "after upgrading, re-check plugin compatibility below and re-run export.sh"
fi

# ---------------------------------------------------------------------------
section "3. Installed plugins vs vault"

"$NODE" "$VAULT_ROOT/scripts/engines-check.mjs" \
  --profile-dir "$PROFILE_DIR" \
  --meta "$VAULT_ROOT/meta.json" \
  --dsh-version "$DETECTED" || FAIL=1

# ---------------------------------------------------------------------------
section "4. Secret scan"

SECRETS_HIT=0
if command -v grep >/dev/null 2>&1; then
  while IFS= read -r -d '' file; do
    if ! scan_for_secrets "$file"; then
      warn "credential-like string in ${file#"$VAULT_ROOT/"}"
      SECRETS_HIT=1
    fi
  done < <(find "$VAULT_ROOT" -type f \( -name '*.json' -o -name '*.yml' -o -name '*.yaml' -o -name '*.md' \) \
             -not -path '*/node_modules/*' -not -path '*/.git/*' -print0)
fi
if [[ "$SECRETS_HIT" -eq 0 ]]; then ok "no credentials found"; else FAIL=1; fi

# ---------------------------------------------------------------------------
section "Summary"

if [[ "$FAIL" -ne 0 ]]; then
  printf '\033[31m✗ problems found\033[0m — inspect the warnings above.\n'
  exit 1
fi
if [[ "$DRIFT" -ne 0 ]]; then
  printf '\033[33m! drift\033[0m — run: bash scripts/export.sh, review the diff, commit.\n'
  exit 3
fi
printf '\033[32m✓ vault matches the live profile\033[0m\n'
