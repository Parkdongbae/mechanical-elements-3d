// 「요즘 기계 100」 목록 그림 만들기: node scripts/modern100/thumb.mjs <번호> [단계=1] [시각=2]
// 개발 서버(기본 5273)의 preview.html 을 이름표·지시선 없이 찍어 public/modern100/thumb/NNN.webp (480×360) 로 저장한다.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const n = Number(process.argv[2]);
const stage = Number(process.argv[3] ?? 1);
const t = Number(process.argv[4] ?? 2);
if (!Number.isInteger(n) || n < 1 || n > 100 || !Number.isInteger(stage) || !Number.isFinite(t)) {
  console.error('사용: node scripts/modern100/thumb.mjs <번호 1~100> [단계=1] [시각=2]');
  process.exit(2);
}
const base = process.env.BASE_URL ?? 'http://localhost:5273/';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 720 } });
  await p.goto(`${base}preview.html?md=${n}&stage=${stage}&t=${t}&ui=0&labels=0&leaders=0`);
  await p.waitForFunction(() => window.__mmReady === true, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const png = (await p.screenshot()).toString('base64');
  const webp = await p.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 360;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, 480, 360);
    return c.toDataURL('image/webp', 0.86).split(',')[1];
  }, png);
  const dir = join(root, 'public', 'modern100', 'thumb');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${String(n).padStart(3, '0')}.webp`);
  writeFileSync(file, Buffer.from(webp, 'base64'));
  console.log('저장', file);
} finally {
  await b.close();
}
