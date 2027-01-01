// 기계공방 507 — 게임 스크립트를 한 파일로 묶는다.
// dev.html(스크립트를 하나씩 불러오는 개발용 원본)의 목록을 읽어 js/bundle.js 를 만들고,
// 그 bundle.js 하나만 불러오는 index.html 을 다시 쓴다. config.js 는 따로 둔다(배포 설정).
// 사용: node scripts/game507/bundle.mjs      (npm run build 가 자동으로 실행한다)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const argDir = (process.argv.find((a) => a.startsWith('--dir=')) || '').split('=')[1];
const dir = path.resolve(argDir || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/game507'));
const dev = fs.readFileSync(path.join(dir, 'dev.html'), 'utf8');
const tags = [...dev.matchAll(/^[ \t]*<script src="([^"]+)"><\/script>[ \t]*\r?\n/gm)];
const files = tags.map((m) => m[1]).filter((f) => !/^https?:/.test(f) && f !== 'js/config.js');
if (!files.length) throw new Error('dev.html 에서 스크립트 목록을 찾지 못했습니다.');

const body = files.map((f) => `/* ── ${f} ── */\n${fs.readFileSync(path.join(dir, f), 'utf8').trimEnd()}\n;`).join('\n');
const out = `/* 자동 생성 파일 — 직접 고치지 마세요. 원본은 dev.html 의 스크립트들이고, scripts/game507/bundle.mjs 가 만듭니다. */\n${body}\n`;
fs.writeFileSync(path.join(dir, 'js/bundle.js'), out);
const v = crypto.createHash('sha1').update(out).digest('hex').slice(0, 10);

let first = true;
const html = dev.replace(/^[ \t]*<script src="([^"]+)"><\/script>[ \t]*\r?\n/gm, (m, f) => {
  if (/^https?:/.test(f)) return m;
  if (!first) return '';
  first = false;
  return `  <script src="js/config.js"></script>\n  <script src="js/bundle.js?v=${v}"></script>\n`;
}).replace('<head>', '<head>\n  <!-- 자동 생성: 원본은 dev.html. scripts/game507/bundle.mjs 가 만듭니다. -->');
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log(`game507 bundle: ${files.length}개 파일 → js/bundle.js (${(out.length / 1024).toFixed(0)} KB, v=${v})`);
