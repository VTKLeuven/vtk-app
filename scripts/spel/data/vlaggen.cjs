// Zet elke vlag (flag-icons, MIT) om naar 60 op 45 pixels met een klein palet. node vlaggen.cjs <map met 4x3-svg's> <uitvoer>
const { chromium } = require('playwright'); const fs = require('fs');
const [dir, out] = process.argv.slice(2); const landen = JSON.parse(fs.readFileSync(out + '/landen.json')).map((l) => l.c);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const res = {};
  for (const c of landen) {
    const svg = fs.readFileSync(`${dir}/${c.toLowerCase()}.svg`, 'utf8');
    res[c] = await p.evaluate(async (svg) => {
      const W = 60, H = 45, S = 6; const im = new Image(); im.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); await im.decode();
      const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W * S, H * S); g.drawImage(im, 0, 0, W * S, H * S);
      const d = g.getImageData(0, 0, W * S, H * S).data; const px = [];
      // De meest voorkomende kleur in elk blokje: zo blijven randen hard, zoals bij pixelart.
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const m = new Map(); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = ((y * S + j) * W * S + x * S + i) * 4; const q = [d[k], d[k + 1], d[k + 2]].map((v) => Math.min(255, Math.round(v / 12) * 12)); const s = q.join(); m.set(s, (m.get(s) || 0) + 1); } px.push([...m].sort((a, b) => b[1] - a[1])[0][0]); }
      const cnt = new Map(); px.forEach((s) => cnt.set(s, (cnt.get(s) || 0) + 1));
      const all = [...cnt].sort((a, b) => b[1] - a[1]).map(([s]) => s.split(',').map(Number)); const pal = [];
      const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      for (const c of all) if (pal.length < 12 && pal.every((q) => dist(q, c) > 40)) pal.push(c);
      let s = '', prev = -1, run = 0; const put = () => { if (run) s += 'abcdefghijkl'[prev] + (run > 1 ? run : ''); };
      for (const q of px) { const c = q.split(',').map(Number); let best = 0; pal.forEach((r, i) => { if (dist(r, c) < dist(pal[best], c)) best = i; }); if (best === prev) run++; else { put(); prev = best; run = 1; } } put();
      return { k: pal.map((c) => c.map((v) => v.toString(16).padStart(2, '0')).join('')), p: s };
    }, svg);
  }
  fs.writeFileSync(out + '/vlaggen.json', JSON.stringify(res)); await b.close(); console.log(Object.keys(res).length, fs.statSync(out + '/vlaggen.json').size);
})();
