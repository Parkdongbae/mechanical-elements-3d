// 검증에서 나온 고칠 글을 대본에 반영 — node scripts/tech-narr/fix.mjs <고칠 목록.json>
// 목록 = [[key, 파일(관), 지금 글(일부), 바꿀 글], …]. 그 관의 모든 say 에서 찾아 바꾼다(정확히 한 곳이어야 한다).
import fs from 'node:fs';
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let bad = 0;
for (const [key, hall, from, to] of list) {
  const p = `scripts/tech-narr/${key}/${hall}.json`;
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  const segs = [...(d.intro ?? []), ...(d.stations ?? []).flatMap((s) => s.segs), ...(d.outro ?? [])];
  const hit = segs.filter((s) => s.say.includes(from));
  if (hit.length !== 1) {
    bad++;
    console.log(`✗ ${key}/${hall}: ${hit.length}곳 — ${from}`);
    continue;
  }
  hit[0].say = hit[0].say.replace(from, to);
  if (hit[0].tts?.includes(from)) hit[0].tts = hit[0].tts.replace(from, to);
  fs.writeFileSync(p, JSON.stringify(d, null, 2) + '\n');
  console.log(`✓ ${key}/${hall}: ${to.slice(0, 40)}`);
}
process.exit(bad ? 1 : 0);
