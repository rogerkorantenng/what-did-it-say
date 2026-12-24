#!/usr/bin/env bash
# Usage, from the project folder: evidence/real-lift/why.sh MODELS_DIR WORK_DIR
for i in 0 1 2 3 4 5; do
  SHARD=$i/6 ORT_THREADS=1 nice taskset -c "$i" node evidence/real-lift/why.mjs "$1" "$2/why-$i.jsonl" 2> "$2/why-$i.log" &
done
wait
cat "$2/why-"[0-5].jsonl > evidence/real-lift/raw-why.jsonl
wc -l evidence/real-lift/raw-why.jsonl
