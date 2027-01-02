// 자동 관람 해설 만들기 — 관별 대본(scripts/tech-narr/<박물관>/<관>.json) → public/tech/narr/<박물관>/tour.json + 토막별 mp3.
//   node scripts/tech-narr/build.mjs soc [--no-tts] [--force]
// 목소리는 507 쇼츠와 같은 edge-tts ko-KR-SunHiNeural. 글이 바뀐 토막만 다시 만든다(_hash.json).
// 대본 꼴: { hall, intro: Seg[], stations: [{ id, segs: Seg[] }], outro: Seg[] }, Seg = { say, tts?, act?, hold? }
// 관 차례는 scripts/tech-narr/<박물관>/_order.json (["lobby", "meaning", …]).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const key = process.argv[2];
if (!key) throw new Error('박물관 key 를 주세요(예: soc)');
const NO_TTS = process.argv.includes('--no-tts');
const FORCE = process.argv.includes('--force');
const VOICE = 'ko-KR-SunHiNeural';
const RATE = '+0%';

const src = path.join(ROOT, 'scripts', 'tech-narr', key);
const out = path.join(ROOT, 'public', 'tech', 'narr', key);
fs.mkdirSync(out, { recursive: true });
const order = JSON.parse(fs.readFileSync(path.join(src, '_order.json'), 'utf8'));
const hashFile = path.join(src, '_hash.json');
const hashes = fs.existsSync(hashFile) ? JSON.parse(fs.readFileSync(hashFile, 'utf8')) : {};

const BAD = /[「」『』()（）→·%~/<>]|[A-Za-z]{2,}/;
const tour = { halls: {} };
const jobs = [];
const used = new Set();
let chars = 0;
let warn = 0;

function seg(s, name) {
  if (!s.say || typeof s.say !== 'string') throw new Error(`${name}: say 가 없어요`);
  const text = (s.tts ?? s.say).trim();
  if (BAD.test(text)) {
    warn++;
    console.warn(`⚠ 읽기 어려운 글자(${name}): ${text.match(BAD)[0]} — ${text.slice(0, 40)}`);
  }
  if (s.say.length > 150) console.warn(`· 긴 토막(${name}, ${s.say.length}자)`);
  chars += text.length;
  used.add(name);
  const h = crypto.createHash('sha1').update(`${VOICE}|${RATE}|${text}`).digest('hex').slice(0, 12);
  const file = path.join(out, `${name}.mp3`);
  if (FORCE || hashes[name] !== h || !fs.existsSync(file)) jobs.push({ text, out: file, name, h });
  const r = { a: name, say: s.say.trim() };
  if (s.act?.length) r.act = s.act;
  if (s.hold) r.hold = s.hold;
  return r;
}

for (const id of order) {
  const f = path.join(src, `${id}.json`);
  if (!fs.existsSync(f)) {
    console.warn(`(대본 없음: ${id})`);
    continue;
  }
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  const hall = {};
  if (d.intro?.length) hall.intro = d.intro.map((s, i) => seg(s, `${id}-intro-${i + 1}`));
  hall.stations = (d.stations ?? []).map((st) => ({ id: st.id, segs: st.segs.map((s, i) => seg(s, `${st.id}-${i + 1}`)) }));
  if (d.outro?.length) hall.outro = d.outro.map((s, i) => seg(s, `${id}-outro-${i + 1}`));
  tour.halls[id] = hall;
  const n = hall.stations.reduce((a, s) => a + s.segs.length, 0) + (hall.intro?.length ?? 0) + (hall.outro?.length ?? 0);
  console.log(`${id}: 전시대 ${hall.stations.length}개, 토막 ${n}개`);
}
fs.writeFileSync(path.join(out, 'tour.json'), JSON.stringify(tour));
console.log(`tour.json — 모두 ${used.size}토막, ${chars}자(읽는 데 약 ${Math.round(chars / 5.6 / 60)}분), 경고 ${warn}`);

if (!NO_TTS && jobs.length) {
  console.log(`목소리 만들기 ${jobs.length}개…`);
  const jf = path.join(out, '_jobs.json');
  fs.writeFileSync(jf, JSON.stringify(jobs.map((j) => ({ text: j.text, out: j.out }))));
  const r = spawnSync('python', [path.join(ROOT, 'scripts', 'tech-narr', 'tts_batch.py'), jf, VOICE, RATE], { stdio: 'inherit' });
  fs.rmSync(jf);
  for (const j of jobs) if (fs.existsSync(j.out) && fs.statSync(j.out).size > 800) hashes[j.name] = j.h;
  if (r.status !== 0) console.warn('⚠ 못 만든 토막이 있어요 — 다시 돌리면 그것만 만든다');
}
// 대본에서 빠진 토막의 소리는 지운다
for (const f of fs.readdirSync(out)) {
  if (f.endsWith('.mp3') && !used.has(f.slice(0, -4))) {
    fs.rmSync(path.join(out, f));
    delete hashes[f.slice(0, -4)];
  }
}
fs.writeFileSync(hashFile, JSON.stringify(hashes, null, 0));
const bytes = fs.readdirSync(out).filter((f) => f.endsWith('.mp3')).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
console.log(`소리 파일 ${(bytes / 1048576).toFixed(1)} MB`);
