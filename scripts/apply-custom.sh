#!/usr/bin/env bash
# Apply hand-maintained overlay files from custom/profile/ into a live DSH profile.
#
#   bash scripts/apply-custom.sh --dry-run
#   bash scripts/apply-custom.sh [--profile-dir X]
#
# Layout: custom/profile/<path-relative-to-profile-dir>
# Example: custom/profile/cordis.patch.yml would overwrite the whole patch file —
# normally you do NOT want that; the snapshot in profile/ is the source of truth.
# Use this for extra files that the standard snapshot does not carry.
#
# WARNING: anything you place under custom/profile/node_modules/... is wiped by
# the next `pnpm install`; prefer a plugin instead of editing an installed package.

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

PROFILE_ARG=""
DRY=0

while (($#)); do
  case "$1" in
    --profile-dir) PROFILE_ARG="${2:?}"; shift 2 ;;
    --dry-run|-n)  DRY=1; shift ;;
    -h|--help) show_usage "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $1" ;;
  esac
done

CUSTOM_DIR="$VAULT_ROOT/custom/profile"
[[ -d "$CUSTOM_DIR" ]] || { ok "no custom/profile directory — nothing to apply"; exit 0; }

FILES=()
while IFS= read -r line; do
  FILES+=("$line")
done < <(cd "$CUSTOM_DIR" && find . -type f ! -name '.DS_Store' | sed 's|^\./||' | sort)
if [[ "${#FILES[@]}" -eq 0 ]]; then
  ok "custom/profile is empty — nothing to apply"
  exit 0
fi

TARGET="$(resolve_profile_dir "$PROFILE_ARG")"
[[ -d "$TARGET" ]] || die "target profile directory not found: $TARGET"
info "target: $TARGET"

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$TARGET/.vault-backup/$STAMP"

for rel in "${FILES[@]}"; do
  src="$CUSTOM_DIR/$rel"
  dst="$TARGET/$rel"

  if [[ "$rel" == node_modules/* ]]; then
    warn "custom/profile/$rel lives under node_modules and will be wiped by pnpm install"
  fi

  if [[ "$DRY" -eq 1 ]]; then
    info "would copy custom/profile/$rel -> $rel"
    continue
  fi

  if [[ -f "$dst" ]]; then
    mkdir -p "$BACKUP/$(dirname "$rel")"
    cp -p "$dst" "$BACKUP/$rel"
  fi
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  info "copied $rel"
done

if [[ "$DRY" -eq 0 ]]; then
  ok "overlay applied (previous versions in ${BACKUP#"$TARGET"/})"
  info "restart DSH to pick up the changes, then run: bash $VAULT_ROOT/scripts/verify.sh"
else
  info "dry run only — nothing written"
fi
