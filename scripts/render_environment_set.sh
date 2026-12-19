#!/usr/bin/env bash
# Reproducible Blender CPU render set for Phase 0 evidence.
set -u
cd "$(dirname "$0")/.."
export BLENDER_USER_RESOURCES="$(cd .. && pwd)/.tools/blender-user"
OUT=renders/environment
LOG=../.tools/cache/final_env_set
mkdir -p "$LOG" "$OUT" renders/bench
RESULTS=renders/bench/blender_cpu_renders.jsonl
# A full run rebuilds the timing table; a resumed run (SKIP_EXISTING=1) keeps earlier rows and dedupes at the end.
if [ "${SKIP_EXISTING:-0}" != "1" ]; then : > "$RESULTS"; fi
run() { # view outfile samples populated
  local view="$1" file="$2" samples="$3" pop="$4" t0 t1 secs
  if [ "${SKIP_EXISTING:-0}" = "1" ] && [ -s "$OUT/$file" ] && [ -f "$LOG/${file%.png}.done" ]; then echo "SKIP $file"; return 0; fi
  t0=$(date +%s)
  blender -b --python tools/blender/render_final_environment.py -- "$view" "$OUT/$file" "$samples" "$pop" > "$LOG/${file%.png}.log" 2>&1
  local rc=$?
  t1=$(date +%s); secs=$((t1 - t0))
  local cycles
  cycles=$(grep -E 'FINAL_RENDER' "$LOG/${file%.png}.log" | tail -1 | sed -E 's/.*secs ([0-9.]+).*/\1/')
  printf '{"view":"%s","file":"renders/environment/%s","samples":%s,"populated":%s,"wallSeconds":%s,"cyclesRenderSeconds":%s,"exit":%s}\n' "$view" "$file" "$samples" "$pop" "$secs" "${cycles:-null}" "$rc" >> "$RESULTS"
  [ "$rc" = "0" ] && touch "$LOG/${file%.png}.done"
  return 0
}
run entrance 01_entrance_hero_populated.png 52 1
run public_left 02_public_left_kiosks_consult.png 52 0
run staff 03_staff_floor_populated.png 48 1
run counters 04_counter_service_populated.png 48 1
run manager 05_manager_office.png 52 0
run archive 06_document_archive.png 52 0
run top 07_cutaway_floorplan_populated.png 44 1
run exterior 08_exterior_entrance.png 52 0
run consult 09_consultation_tables.png 44 0
run pantry 10_staff_pantry.png 44 0
python3 - "$RESULTS" <<'PY'
import json, pathlib, sys
p = pathlib.Path(sys.argv[1]); rows = {}
if p.exists():
    for line in p.read_text().splitlines():
        if line.strip():
            e = json.loads(line); rows[e["view"]] = e
order = ["entrance", "public_left", "staff", "counters", "manager", "archive", "top", "exterior", "consult", "pantry"]
p.write_text("".join(json.dumps(rows[v]) + "\n" for v in order if v in rows))
PY
echo DONE > "$LOG/done.txt"
