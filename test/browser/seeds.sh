#!/bin/sh
# How much does a sample's result depend on the random noise? Runs the project's own precompute with other seeds, writing outside the project.
# sh seeds.sh "1 2 3 4 5 6 7 8"
here=$(cd "$(dirname "$0")/../.." && pwd)
: "${WP_MODELS:?Set WP_MODELS to the folder that holds the speech models (base/ inside it)}"
export WP_MODELS
out="${TEST_OUT:-$here/test/browser/out}/seeds"; mkdir -p "$out"
for id in evacuate-stairs ferry-lifejackets; do
  words=$(node -p "JSON.parse(require('fs').readFileSync('$here/public/samples/$id/result.json')).transcript")
  for s in ${1:-1 2 3 4 5 6 7 8}; do
    printf '%s seed %s ' "$id" "$s"
    nice node "$here/scripts/precompute.mjs" "$here/public/samples/$id/original.wav" "$id" "$words" --seed "$s" --out "$out/$s" --no-second > "$out-last.json" 2> "$out-last.err" || { echo FAILED; tail -n 3 "$out-last.err"; continue; }
    node -e "const r=JSON.parse(require('fs').readFileSync('$out-last.json'));console.log('lost before',r.lostBefore,'after',r.lostAfter,'of',r.words,'|',r.heard.before,'|',r.heard.after)"
  done
done
