// 스타링크 관 지구 텍스처(코드로 그린 대륙) 확인: node scripts/musk-starlink-map.mjs → shots/musk/starlink-map-day.png, -night.png
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const out = 'shots/musk/starlink-map';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage();
p.on('pageerror', e => console.log('ERR', e));
await p.goto('http://localhost:5274/', { waitUntil: 'load' });
const res = await p.evaluate(async () => {
  const m = await import('/src/musk/halls/starlink/earthtex.ts');
  const t0 = performance.now();
  const px = m.earthPixels();
  const dt = performance.now() - t0;
  const out = {};
  for (const key of ['day', 'night']) {
    const c = document.createElement('canvas'); c.width = px.W; c.height = px.H;
    const g = c.getContext('2d'); const im = g.createImageData(px.W, px.H);
    for (let y = 0; y < px.H; y++) for (let x = 0; x < px.W; x++) {
      const s = ((px.H - 1 - y) * px.W + x) * 4, d = (y * px.W + x) * 4;
      im.data[d] = px[key][s]; im.data[d+1] = px[key][s+1]; im.data[d+2] = px[key][s+2]; im.data[d+3] = 255;
    }
    g.putImageData(im, 0, 0);
    out[key] = c.toDataURL('image/png');
  }
  out.dt = dt;
  return out;
});
console.log('gen ms', res.dt);
writeFileSync(out + '-day.png', Buffer.from(res.day.split(',')[1], 'base64'));
writeFileSync(out + '-night.png', Buffer.from(res.night.split(',')[1], 'base64'));
await b.close();
