#!/usr/bin/env bash
# One judge over all clips, split into six single-thread jobs on six cores.
# Usage, from the project folder: evidence/real-lift/run-all.sh JUDGE SETTINGS MODELS_DIR WORK_DIR
set -u
for i in 0 1 2 3 4 5; do
  SHARD=$i/6 ORT_THREADS=1 nice taskset -c "$i" node evidence/real-lift/run.mjs "$1" "$2" "$3" "$4/$1-$2-$i.jsonl" 2> "$4/$1-$2-$i.log" &
done
wait
cat "$4/$1-$2-"[0-5].jsonl > "evidence/real-lift/raw-$1-$2.jsonl"
wc -l "evidence/real-lift/raw-$1-$2.jsonl"
