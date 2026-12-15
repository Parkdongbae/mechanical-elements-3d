// 낡은 탭 재현: 빌드한 dist 를 정적 서버로 띄워 박물관 로비를 연 뒤, 「새 배포」처럼 옵티머스 관 청크 이름을 바꾸고
// (본 index 청크 안의 import 이름도 바꿈) 열려 있던 탭에서 옵티머스 문으로 들어간다.
// 기대: 404 → 「새 버전이 있어요」 알림 → 한 번 자동 새로고침 → 옵티머스 관이 지어짐.
//   npx vite build --outDir <폴더> && node scripts/musk-stale-reload.mjs <폴더>
// 주의: <폴더> 의 파일을 고친다(복사본 빌드에만 쓸 것).
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIR = process.argv[2];
if (!DIR || !existsSync(join(DIR, 'index.html'))) throw new Error('빌드 폴더를 주세요');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const srv = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = join(DIR, p === '/' ? 'index.html' : p);
  if (!existsSync(f)) {
    res.writeHead(404);
    res.end('404');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(readFileSync(f));
});
await new Promise((r) => srv.listen(0, r));
const BASE = `http://localhost:${srv.address().port}/`;

const html = readFileSync(join(DIR, 'index.html'), 'utf8');
const mainName = html.match(/assets\/(index-[\w-]+\.js)/)[1];
const mainPath = join(DIR, 'assets', mainName);
const optName = readdirSync(join(DIR, 'assets')).find((f) => f.endsWith('.js') && f !== mainName && readFileSync(join(DIR, 'assets', f), 'utf8').includes('옵티머스 관'));
console.log('main', mainName, 'optimus chunk', optName);

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const log = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && log.push(`${m.type()}: ${m.text().slice(0, 240)}`));
page.on('response', (r) => r.status() >= 400 && log.push(`HTTP ${r.status()} ${r.url()}`));
page.on('framenavigated', (f) => f === page.mainFrame() && log.push(`navigated ${f.url()}`));
await page.goto(BASE + '#/musk', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'lobby', null, { timeout: 120000 });

// 「새 배포」: 옵티머스 청크 이름 바꾸기 + 본 청크 안 import 이름 고치기(본 청크 이름은 그대로 — 열린 탭은 옛 내용을 들고 있다)
const newName = optName.replace(/\.js$/, '') + 'NEW.js';
renameSync(join(DIR, 'assets', optName), join(DIR, 'assets', newName));
writeFileSync(mainPath, readFileSync(mainPath, 'utf8').split(optName).join(newName));

await page.evaluate(() => window.__musk.goto('door:optimus'));
await page.waitForTimeout(300);
const toastSeen = page.waitForFunction(() => /새 버전이 있어요/.test(document.body.innerText), null, { timeout: 20000 }).then(() => true, () => false);
await page.keyboard.press('KeyE');
const toast = await toastSeen;
let ok = false;
try {
  await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'optimus', null, { timeout: 60000 });
  ok = true;
} catch {}
const failToast = await page.evaluate(() => /관을 불러오지 못했어요/.test(document.body.innerText));
console.log(log.join('\n'));
console.log(JSON.stringify({ toast, enteredAfterReload: ok, failToast, url: page.url() }));

// 되돌리기
writeFileSync(mainPath, readFileSync(mainPath, 'utf8').split(newName).join(optName));
renameSync(join(DIR, 'assets', newName), join(DIR, 'assets', optName));
await browser.close();
srv.close();
process.exit(ok && toast && !failToast ? 0 : 1);
