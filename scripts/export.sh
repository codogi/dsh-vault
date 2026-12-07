#!/usr/bin/env bash
# Snapshot the live DSH profile into this vault.
#
#   bash scripts/export.sh                 # copy live profile -> vault, refresh meta + plugin inventory
#   bash scripts/export.sh --check         # do not write; exit 3 if the vault has drifted from the live profile
#   bash scripts/export.sh --profile-dir X # snapshot a non-default profile
#
# After running, review `git -C dsh-vault diff` and commit what changed.

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

MODE="export"
PROFILE_ARG=""
ALLOW_SECRETS=0
QUIET=0

while (($#)); do
  case "$1" in
    --check)        MODE="check"; shift ;;
    --profile-dir)  PROFILE_ARG="${2:?--profile-dir needs a value}"; shift 2 ;;
    --allow-secrets) ALLOW_SECRETS=1; shift ;;
    --quiet|-q)     QUIET=1; shift ;;
    -h|--help) show_usage "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $1 (try --help)" ;;
  esac
done

PROFILE_DIR="$(resolve_profile_dir "$PROFILE_ARG")"
[[ -d "$PROFILE_DIR" ]] || die "profile directory not found: $PROFILE_DIR"
[[ -f "$PROFILE_DIR/package.json" ]] || die "not a DSH profile (no package.json): $PROFILE_DIR"

if [[ "$MODE" == "export" && "$ALLOW_SECRETS" -eq 0 ]]; then
  for f in "${PROFILE_FILES[@]}"; do
    [[ -f "$PROFILE_DIR/$f" ]] || continue
    if ! scan_for_secrets "$PROFILE_DIR/$f"; then
      die "credential-like string found in $PROFILE_DIR/$f — refusing to snapshot. Remove it (keep secrets in ~/.dsh/.credentials.yaml), or pass --allow-secrets after double-checking."
    fi
  done
fi

# ---------------------------------------------------------------------------
# Compare / copy
# ---------------------------------------------------------------------------

DRIFT=0
CHANGED=()

for f in "${PROFILE_FILES[@]}"; do
  src="$PROFILE_DIR/$f"
  dst="$PROFILE_SNAPSHOT/$f"

  if [[ ! -f "$src" ]]; then
    if [[ -f "$dst" ]]; then
      warn "$f exists in the vault but not in $PROFILE_DIR (left untouched)"
    fi
    continue
  fi

  if [[ -f "$dst" ]] && cmp -s "$src" "$dst"; then
    continue
  fi

  # A different machine only rewrites `link:` targets; keep the committed
  # snapshot as-is instead of recording absolute paths from this checkout.
  if [[ -f "$dst" ]] && files_match_ignoring_links "$src" "$dst"; then
    [[ "$QUIET" -eq 1 ]] || info "$f: only local plugin links differ — left untouched"
    continue
  fi

  DRIFT=1
  CHANGED+=("$f")

  if [[ "$MODE" == "export" ]]; then
    cp "$src" "$dst"
    [[ "$QUIET" -eq 1 ]] || info "updated profile/$f"
  fi
done

if [[ "$MODE" == "check" ]]; then
  if [[ "$DRIFT" -eq 0 ]]; then
    ok "profile snapshot matches $PROFILE_DIR"
    exit 0
  fi
  warn "vault is out of date for: ${CHANGED[*]}"
  for f in "${CHANGED[@]}"; do
    printf '\n--- %s ---\n' "$f"
    diff -u "$PROFILE_SNAPSHOT/$f" "$PROFILE_DIR/$f" | head -40 || true
  done
  printf '\nRun: bash scripts/export.sh\n'
  exit 3
fi

# ---------------------------------------------------------------------------
# Regenerate machine-readable metadata
# ---------------------------------------------------------------------------

NODE="$(node_bin)"
[[ -n "$NODE" ]] || die "no node executable found (looked in $(runtime_root)/dependencies/node/bin/node)"

DSH_VERSION_DETECTED="$(dsh_version)"

"$NODE" "$VAULT_ROOT/scripts/gen-meta.mjs" \
  --profile-dir "$PROFILE_DIR" \
  --vault "$VAULT_ROOT" \
  --dsh-version "$DSH_VERSION_DETECTED" \
  --only-if-changed "$([[ "$DRIFT" -eq 0 ]] && echo 1 || echo 0)"

if [[ "$DRIFT" -eq 0 ]]; then
  ok "vault already matches $PROFILE_DIR"
else
  ok "snapshot refreshed (${CHANGED[*]})"
fi

if command -v git >/dev/null 2>&1 && [[ -d "$VAULT_ROOT/.git" ]]; then
  if [[ -n "$(git -C "$VAULT_ROOT" status --porcelain)" ]]; then
    info "changed files:"
    git -C "$VAULT_ROOT" status --short | sed 's/^/    /'
    info "review with 'git -C $VAULT_ROOT diff' and commit"
  fi
fi
