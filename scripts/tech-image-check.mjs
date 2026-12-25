// 기술 박물관 사진 출처 맞춤 검사(docs/tech-museum-prd.md 0-4).
//  node scripts/tech-image-check.mjs
// 세 곳을 맞춰 본다:
//  ① 파일   public/tech/photo/<박물관>/** 에 있는 그림 파일(.webp .jpg .jpeg .png)
//  ② 사진 표 src/tech/<박물관>/photos.ts 의 PhotoInfo 목록(file·license·author·source)
//  ③ 출처 문서 docs/tech-images.md 의 표(파일 이름이 든 줄)
// 실패(종료 코드 1): 파일이 사진 표에 없음 · 파일이 출처 문서에 없음 · 사진 표의 파일이 없음 · 라이선스가 PD/공유 저작물/CC0/CC BY/CC BY-SA 밖(NC·ND 포함)
//                    · 저작자나 원본 주소가 비어 있음 · 출처 문서에만 있고 파일이 없는 사진.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const PHOTO_ROOT = 'public/tech/photo';
const DOC = 'docs/tech-images.md';
const IMG = new Set(['.webp', '.jpg', '.jpeg', '.png']);
const LICENSE_OK = /^(PD|공유 저작물|공공누리 제1유형|CC0|CC BY \d\.\d|CC BY-SA \d\.\d)$/;

function walk(p, out) {
  if (!existsSync(p)) return out;
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), out);
  else out.push(p);
  return out;
}

const rel = (f) => relative(process.cwd(), f).replace(/\\/g, '/');
const fail = [];
const note = [];

// ① 파일: <박물관>/<파일 이름>
const files = walk(PHOTO_ROOT, [])
  .filter((f) => IMG.has(extname(f).toLowerCase()))
  .map((f) => rel(f).slice(PHOTO_ROOT.length + 1));
const others = walk(PHOTO_ROOT, []).filter((f) => !IMG.has(extname(f).toLowerCase()) && !/\.gitkeep$/.test(f));
for (const o of others) note.push(`그림이 아닌 파일: ${rel(o)}`);

// ② 사진 표: src/tech/<박물관>/photos.ts 에서 { … file: '…', … } 묶음을 읽는다
const table = [];
const techDir = 'src/tech';
for (const m of existsSync(techDir) ? readdirSync(techDir) : []) {
  const p = join(techDir, m, 'photos.ts');
  if (!existsSync(p)) continue;
  const src = readFileSync(p, 'utf8');
  const body = src.slice(src.indexOf('=') + 1); // 주석 안 보기 글은 건너뛴다
  for (const obj of body.matchAll(/\{([^{}]*)\}/g)) {
    const get = (k) => obj[1].match(new RegExp(`\\b${k}\\s*:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`))?.[2];
    const file = get('file');
    if (!file) continue;
    table.push({ museum: m, file, key: `${m}/${file}`, license: get('license') ?? '', author: get('author') ?? '', source: get('source') ?? '', where: rel(p) });
  }
}

// ③ 출처 문서: 파일 이름(…/이름.webp 등)이 든 표 줄
const docRows = new Set();
if (existsSync(DOC)) {
  for (const line of [DOC, 'docs/tech-images-trans.md', 'docs/tech-images-manu.md', 'docs/tech-images-build.md', 'docs/tech-images-inv.md', 'docs/tech-images-soc.md', 'docs/tech-images-elec.md', 'docs/tech-images-energy.md', 'docs/tech-images-robot.md', 'docs/tech-images-bio.md', 'docs/tech-images-fusion.md'].filter((d) => existsSync(d)).flatMap((d) => readFileSync(d, 'utf8').split(/\r?\n/))) {
    if (!line.trim().startsWith('|')) continue;
    for (const m of line.replace(/https?:\/\/\S+/g, ' ').matchAll(/([a-z0-9_-]+\/)?([A-Za-z0-9_.-]+\.(?:webp|jpe?g|png))/gi)) docRows.add((m[1] ?? '') + m[2]);
  }
} else note.push(`${DOC} 가 아직 없어요(사진이 생기면 함께 만들어요)`);
const inDoc = (key, file) => docRows.has(key) || docRows.has(file);

const tableKeys = new Set(table.map((t) => t.key));
for (const f of files) {
  const file = f.split('/').pop();
  if (!tableKeys.has(f)) fail.push(`사진 표에 없는 파일: public/tech/photo/${f}`);
  if (!inDoc(f, file)) fail.push(`${DOC} 에 없는 파일: public/tech/photo/${f}`);
}
for (const t of table) {
  if (!files.includes(t.key)) fail.push(`파일이 없는 사진 표 항목: ${t.where} → public/tech/photo/${t.key}`);
  if (!LICENSE_OK.test(t.license)) fail.push(`쓸 수 없는 라이선스 「${t.license}」: ${t.key}`);
  if (!t.author.trim()) fail.push(`저작자가 비어 있음: ${t.key}`);
  if (!/^https?:\/\//.test(t.source)) fail.push(`원본 주소가 비어 있거나 주소가 아님: ${t.key}`);
  if (!inDoc(t.key, t.file)) fail.push(`${DOC} 에 없는 사진 표 항목: ${t.key}`);
}
for (const d of docRows) {
  const hit = files.some((f) => f === d || f.endsWith('/' + d));
  if (!hit) fail.push(`${DOC} 에만 있고 파일이 없는 사진: ${d}`);
}

console.log(`파일 ${files.length}개 · 사진 표 ${table.length}개 · 출처 문서 줄 ${docRows.size}개`);
for (const n of note) console.log(`  참고: ${n}`);
console.log(fail.length ? `\n[맞지 않음] ${fail.length}건\n` + fail.map((x) => '  ' + x).join('\n') : '\n맞지 않는 것 없음');
process.exit(fail.length ? 1 : 0);
