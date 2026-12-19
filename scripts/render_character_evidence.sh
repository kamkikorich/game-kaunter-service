#!/usr/bin/env bash
# Rebuild character cards, both cast boards and the animation storyboard (Cycles CPU by default).
set -eu
cd "$(dirname "$0")/.."
export BLENDER_USER_RESOURCES="${BLENDER_USER_RESOURCES:-$(cd .. && pwd)/.tools/blender-user}"
mkdir -p renders/characters/cards
if [ "${SKIP_CARDS:-0}" != "1" ]; then
  blender -b --python tools/blender/render_character_cards.py -- renders/characters/cards "${CARD_SAMPLES:-18}" > ../.tools/cache/char_cards.log 2>&1
fi
python3 scripts/compose_cast_boards.py
blender -b --python tools/blender/render_animation_storyboard.py -- renders/characters/animation_storyboard.png > ../.tools/cache/storyboard.log 2>&1
echo CHARACTER_EVIDENCE_DONE
