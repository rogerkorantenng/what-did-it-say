#!/bin/sh
# Makes the test files for own.mjs from a real recording in media/clips. Output: test/browser/out/clips/, or $TEST_OUT/clips/
set -e
here=$(cd "$(dirname "$0")/../.." && pwd)
out="${TEST_OUT:-$here/test/browser/out}/clips"
mkdir -p "$out"
src="$here/media/clips/evacuate-stairs.wav"
f="ffmpeg -hide_banner -loglevel error -y"
$f -i "$src" -ar 44100 -ac 2 "$out/clip.wav"
$f -i "$src" "$out/clip.mp3"
$f -stream_loop 1 -i "$src" -t 10 "$out/ten.wav"
$f -ss 1 -i "$src" -t 1 "$out/one.wav"
$f -stream_loop 4 -i "$src" -t 32 "$out/long.wav"
$f -f lavfi -i anullsrc=r=16000:cl=mono -t 5 "$out/silent.wav"
$f -f lavfi -i "anoisesrc=r=16000:a=0.2:d=5" "$out/noise.wav"
cp "$here/README.md" "$out/notsound.mp3"
: > "$out/empty.wav"
ls -l "$out"
