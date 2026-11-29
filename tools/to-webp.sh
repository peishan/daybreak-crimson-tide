#!/bin/sh
# Convert PNG/JPG images to WebP next to the original (quality 85, keeps transparency). Usage: tools/to-webp.sh file.png [more files...]
# Then point the code at the .webp name and delete the original. Typical savings: 85-95%.
for f in "$@"; do
  out="${f%.*}.webp"
  ffmpeg -loglevel error -y -i "$f" -c:v libwebp -quality 85 -compression_level 5 "$out" && echo "$f -> $out ($(du -h "$f" | cut -f1) -> $(du -h "$out" | cut -f1))"
done
