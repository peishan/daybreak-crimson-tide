#!/usr/bin/env node
// Deploy-time minifier. Run on the checked-out site just before it is uploaded to Pages;
// the source files in the repository stay readable and are never changed by this.
// Each script is minified on its own (never bundled), so load order, globals and the
// "one script failing does not stop the next" behaviour are exactly as before.
// Top-level names are NOT mangled (classic scripts share them) and function names are kept.
// If a file cannot be minified, or the result is not smaller, the original is left in place.
// Usage: node tools/minify-site.js [rootDir]   (needs: npm i terser)
const fs = require('fs'), path = require('path');
const { minify } = require('terser');
const root = path.resolve(process.argv[2] || '.');
const dirs = ['scripts', 'series'];
(async () => {
  let before = 0, after = 0, n = 0, kept = 0;
  for (const d of dirs) {
    const dir = path.join(root, d); if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
      const p = path.join(dir, f), src = fs.readFileSync(p, 'utf8'); before += Buffer.byteLength(src);
      try {
        const r = await minify(src, { compress: { passes: 1, keep_fargs: true }, mangle: { keep_fnames: true }, keep_fnames: true, format: { comments: false } });
        if (r.code && r.code.length < src.length * 0.95) { fs.writeFileSync(p, r.code); after += Buffer.byteLength(r.code); n++; continue; }
      } catch (e) { console.warn('kept original (' + e.message.slice(0, 80) + '): ' + d + '/' + f); }
      after += Buffer.byteLength(src); kept++;
    }
  }
  console.log('minified ' + n + ' files, kept ' + kept + ' unchanged: ' + (before / 1e6).toFixed(2) + ' MB -> ' + (after / 1e6).toFixed(2) + ' MB');
})();
