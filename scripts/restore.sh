#!/usr/bin/env bash
# Replay this vault onto a DSH profile (new machine, new profile, or after a
# broken upgrade).
#
#   bash scripts/restore.sh                    # restore into $DSH_PROFILE_DIR / ~/.dsh/profiles/desktop
#   bash scripts/restore.sh --profile-dir X    # restore into another profile directory
#   bash scripts/restore.sh --create           # create the profile directory if it does not exist
#   bash scripts/restore.sh --dry-run          # show what would happen
#   bash scripts/restore.sh --no-install       # copy files only, skip pnpm install
#   bash scripts/restore.sh --relaxed          # ignore the lockfile (only if it is out of sync)
#
# Quit DSH before restoring; reopen it afterwards.

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

PROFILE_ARG=""
CREATE=0
DRY=0
INSTALL=1
RELAXED=0

while (($#)); do
  case "$1" in
    --profile-dir) PROFILE_ARG="${2:?}"; shift 2 ;;
    --create)      CREATE=1; shift ;;
    --dry-run|-n)  DRY=1; shift ;;
    --no-install)  INSTALL=0; shift ;;
    --relaxed)     RELAXED=1; shift ;;
    -h|--help) show_usage "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $1 (try --help)" ;;
  esac
done

[[ -f "$PROFILE_SNAPSHOT/package.json" ]] || die "vault/profile/package.json is missing — nothing to restore"

TARGET="$(resolve_profile_dir "$PROFILE_ARG")"

case "$TARGET" in
  /|"$HOME"|"$HOME/"*) die "refusing to use an unsafe target: $TARGET" ;;
esac

info "vault:  $VAULT_ROOT"
info "target: $TARGET"

NODE="$(node_bin)"

if [[ "$DRY" -eq 0 ]]; then
  if [[ ! -d "$TARGET" ]]; then
    if [[ "$CREATE" -eq 1 ]]; then
      mkdir -p "$TARGET"
      ok "created $TARGET"
    else
      die "target does not exist: $TARGET (pass --create to create it; it must be a DSH profile directory)"
    fi
  elif [[ ! -f "$TARGET/package.json" && -n "$(ls -A "$TARGET" 2>/dev/null)" ]]; then
    die "target exists but does not look like a DSH profile: $TARGET (refusing to overwrite)"
  fi
fi

# ---------------------------------------------------------------------------
# Backup the files we are about to replace
# ---------------------------------------------------------------------------

if [[ "$DRY" -eq 0 && -f "$TARGET/package.json" ]]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  BACKUP="$TARGET/.vault-backup/$STAMP"
  mkdir -p "$BACKUP"
  for f in "${PROFILE_FILES[@]}"; do
    [[ -f "$TARGET/$f" ]] && cp -p "$TARGET/$f" "$BACKUP/$f"
  done
  ok "backed up the previous profile files to ${BACKUP#"$TARGET"/}"
fi

# ---------------------------------------------------------------------------
# Copy the snapshot
# ---------------------------------------------------------------------------

for f in "${PROFILE_FILES[@]}"; do
  [[ -f "$PROFILE_SNAPSHOT/$f" ]] || continue
  if [[ "$DRY" -eq 1 ]]; then
    info "would copy profile/$f"
  else
    cp "$PROFILE_SNAPSHOT/$f" "$TARGET/$f"
    info "restored $f"
  fi
done

# ---------------------------------------------------------------------------
# Local bundles: custom/plugins/<name> is linked from THIS checkout
# ---------------------------------------------------------------------------

if [[ -d "$VAULT_ROOT/custom/plugins" && -n "$(ls -A "$VAULT_ROOT/custom/plugins" 2>/dev/null)" ]]; then
  if [[ "$DRY" -eq 1 ]]; then
    info "would relink local plugins from custom/plugins"
  elif [[ -n "$NODE" ]]; then
    RELINK_OUT="$("$NODE" "$VAULT_ROOT/scripts/relink-local-plugins.mjs" --profile-dir "$TARGET" --vault "$VAULT_ROOT")"
    printf '%s\n' "$RELINK_OUT" | sed 's/^/    /'
    # A link dependency's relative target lives in the lockfile; it is only
    # correct on the machine that exported it. Always let pnpm re-resolve it.
    RELAXED=1
  fi
fi

# ---------------------------------------------------------------------------
# Install the pinned plugin tree
# ---------------------------------------------------------------------------

if [[ "$INSTALL" -eq 1 ]]; then
  if [[ "$DRY" -eq 1 ]]; then
    info "would run pnpm install in $TARGET"
  else
    PNPM="$(pnpm_cli)"
    if [[ -z "$NODE" ]]; then
      warn "no node executable found — install plugins by starting DSH once and letting its replay settle"
    elif [[ -n "$PNPM" ]]; then
      info "installing plugin tree with pnpm…"
      # Bundled runtime is a pnpm.cjs run through node; a PATH install is a
      # launcher script and must run directly.
      if [[ "$PNPM" == *.cjs ]]; then
        pnpm_install() { ( cd "$TARGET" && "$NODE" "$PNPM" "$@" ); }
      else
        pnpm_install() { ( cd "$TARGET" && "$PNPM" "$@" ); }
      fi
      if [[ -f "$TARGET/pnpm-lock.yaml" && "$RELAXED" -eq 0 ]]; then
        pnpm_install install --frozen-lockfile \
          || die "frozen install failed. If package.json and pnpm-lock.yaml really diverge, re-run with --relaxed (and update the vault afterwards)."
      else
        pnpm_install install || die "pnpm install failed — inspect the output above"
      fi
      ok "plugins installed"
    else
      warn "bundled pnpm not found — run 'pnpm install' inside $TARGET, or let DSH repair the profile on first launch"
    fi
  fi
fi

# ---------------------------------------------------------------------------
# Next steps
# ---------------------------------------------------------------------------

cat <<EOF

Next steps
  1. Quit DSH completely, then reopen it so the new profile is loaded.
  2. Credentials are NOT in this vault. Sign in / configure API keys in
     Settings, or restore ~/.dsh/.credentials.yaml from a private backup.
  3. In another terminal:  bash "$VAULT_ROOT/scripts/verify.sh"
     to confirm files, plugin versions and DSH compatibility.
EOF
