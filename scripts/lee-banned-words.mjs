// 이병철·이건희 박물관 금지 낱말 검사(docs/lee-museum-prd.md 0절 「넣지 않는 것」·「표현」).
//  node scripts/lee-banned-words.mjs [폴더·파일 …]   (기본: src/lee, docs/lee-text)
// 1) 금지 주제 낱말(정치·재판·승계·노사·사고·삼성자동차·올림픽·견주기·「세계 최초/최대」): 하나라도 있으면 줄 번호와 함께 출력하고 종료 코드 1.
// 2) 꾸밈말(위대·신화·기적·초일류·최고·1위 …): 줄 번호와 함께 「확인」으로 출력만 한다(사람이 읽고 고친다). 종료 코드에는 넣지 않는다.
// 예외: 인용한 어록·책 제목 안의 낱말 — ① 『…』(책 이름)과 “…”(인용) 안, ② .ts 의 `export const QUOTES` 배열(어록과 출처) 안,
//       ③ .md 의 「>」 인용 줄. 주석도 검사한다(화면에 안 나와도 다음 작업자가 옮겨 쓸 수 있으므로).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const BANNED = [
  // 정치·정권과의 관계, 정부 평가
  '정치', '정당', '정권', '선거', '대선', '총선', '국회', '의원', '대통령', '청와대', '쿠데타', '군사 정부', '군사정부',
  // 재판·수사·특검·비자금·밀수 사건·사면
  '재판', '판결', '수사', '특검', '검찰', '기소', '구속', '징역', '유죄', '비자금', '밀수', '사카린', '사면', '횡령', '배임', '뇌물', '떡값', '국정농단', 'X파일', '엑스파일',
  // 경영권 승계·상속·가족사·형제 사이의 일·건강 상태, 회사가 갈라진 사정
  '승계', '상속', '경영권', '유언', '유산 분쟁', '가족사', '형제', '장남', '차남', '삼남', '투병', '병상', '입원', '심근경색', '와병', '건강 악화', '계열 분리', '분리 독립',
  // 노조·노사 문제, 산업재해 논란, 리콜·발화 사고, 특허 소송
  '노조', '노사', '파업', '산업재해', '산재', '백혈병', '리콜', '발화', '폭발 사고', '단종 사태', '노트7', '특허 소송', '소송',
  // 삼성자동차 사업, 국제 올림픽 위원회 활동·올림픽 유치
  '삼성자동차', '자동차 사업', '올림픽', 'IOC', '국제 올림픽',
  // 다른 기업·기업인과 견주기
  '보다 앞선', '보다 뛰어', '보다 낫', '따라잡', '추월', '앞질렀', '제쳤', '꺾었', '이겼다',
  // 「세계 최초/최대」는 쓰지 않는다(PRD 0절 표현)
  '세계 최초', '세계 최대', '세계최초', '세계최대'
];

/** 꾸밈말이 아닌 기술 용어(꾸밈말 검사에서 뺀다) */
const TERMS = ['최고출력', '최고속도', '최고 속도', '최고 온도', '최고온도', '주기적'];

const FLOWERY = ['위대', '신화', '기적', '초일류', '불굴', '영웅', '전설', '천재', '거인', '최고', '세계 1위', '1위', '불가능을 가능', '눈부신', '찬란'];

const args = process.argv.slice(2);
const roots = args.length ? args : ['src/lee', 'docs/lee-text'];
const EXT = new Set(['.ts', '.md', '.css', '.json', '.html']);

function walk(p, out) {
  if (!existsSync(p)) return out;
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), out);
  else if (EXT.has(extname(p))) out.push(p);
  return out;
}

/** 예외 구간(책 이름·인용)을 같은 길이의 빈칸으로 가린다 — 칸 번호가 그대로 남게 */
function mask(line) {
  return line.replace(/『[^』]*』/g, (m) => ' '.repeat(m.length)).replace(/“[^”]*”/g, (m) => ' '.repeat(m.length));
}

const files = roots.flatMap((r) => walk(r, []));
const banned = [];
const flowery = [];
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split(/\r?\n/);
  const md = extname(f) === '.md';
  let inQuotes = false;
  lines.forEach((raw, i) => {
    if (!md && /export const QUOTES\b/.test(raw)) inQuotes = true;
    const exempt = inQuotes || (md && /^\s*>/.test(raw));
    if (inQuotes && /^\];\s*$/.test(raw)) inQuotes = false;
    if (exempt) return;
    const line = mask(raw);
    for (const w of BANNED) if (line.includes(w)) banned.push({ f, n: i + 1, w, text: raw.trim() });
    const plain = TERMS.reduce((l, t) => l.split(t).join(' '.repeat(t.length)), line);
    for (const w of FLOWERY) if (plain.includes(w)) flowery.push({ f, n: i + 1, w, text: raw.trim() });
  });
}

const rel = (f) => relative(process.cwd(), f).replace(/\\/g, '/');
console.log(`검사한 파일 ${files.length}개 (${roots.join(', ')})`);
console.log(`\n[금지 주제 낱말] ${banned.length}건`);
for (const b of banned) console.log(`  ${rel(b.f)}:${b.n}  「${b.w}」  ${b.text.slice(0, 120)}`);
console.log(`\n[꾸밈말 — 사람이 읽고 판단] ${flowery.length}건`);
for (const b of flowery) console.log(`  ${rel(b.f)}:${b.n}  「${b.w}」  ${b.text.slice(0, 120)}`);
process.exit(banned.length ? 1 : 0);
