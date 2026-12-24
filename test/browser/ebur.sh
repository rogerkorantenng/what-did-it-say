#!/bin/sh
# Loudness (EBU R128, by ffmpeg) of the sound captured by sound2.mjs, and of the sample files with and without everything above 7 kHz.
here=$(cd "$(dirname "$0")/../.." && pwd); cd "${TEST_OUT:-$here/test/browser/out}" || exit 1
lufs() { ffmpeg -hide_banner -nostats "$@" -f null - 2>&1 | awk '/Integrated/{f=1} f&&/I:/{printf "%s LUFS",$2} /Peak:/{printf ", true peak %s dBFS",$2} END{print ""}'; }
for f in captured/*.f32; do printf '%s: ' "$f"; lufs -f f32le -ar "$(cat captured/rate)" -ac 1 -i "$f" -af ebur128=peak=true; done
for id in ferry2-belongings evacuate-emergency; do for v in before normal; do
  printf '%s %s file: ' $id $v; lufs -i "$here/public/samples/$id/$v.wav" -af ebur128=peak=true
  printf '%s %s below 7 kHz: ' $id $v; lufs -i "$here/public/samples/$id/$v.wav" -af lowpass=7000,lowpass=7000,lowpass=7000,ebur128=peak=true
done; done
