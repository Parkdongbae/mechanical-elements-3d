// 기술 박물관 금지 낱말·한글만 검사(docs/tech-museum-prd.md 0-2·0-3, docs/tech-text/<박물관>/_rulings.md).
//  node scripts/tech-banned-words.mjs [폴더·파일 …]   (기본: src/tech, docs/tech-text)
// 1) 금지 낱말: 「세계 최초」 류, 종교·전쟁을 기리는 말, 무기 성능·살상, 구매 안내, 회사끼리 견주기 → 하나라도 있으면 종료 코드 1.
// 2) 영어 글자: 화면 글(.ts 는 한글이 든 문자열만, .md 는 본문 줄)에 로마자가 있으면 종료 코드 1.
//    예외 — 단위·기호(km, kW, kHz, dB …), 라이선스 이름(CC0·CC BY·CC BY-SA), 한글 이름 바로 뒤 괄호 속 약어(「티시피/아이피(TCP/IP)」),
//    모스 부호 글자(「S」), 프로그램 낱말(「login」「lo」), 웹 주소(info.cern.ch), 그리고 _rulings.md 가 허용한 한 문장
//    「What hath God wrought」(전신관 telegraph 파일에서만 — 다른 파일에 있으면 걸림).
// 3) 꾸밈말(위대·기적·혁명적 …)과 살펴볼 낱말(대통령·정부 …: 정치 평가인지 사람이 읽고 판단)은 「확인」으로 출력만 한다.
// 검사에서 빼는 것(.md 는 초안의 짜임 표시 — 전시대 id·구역 글자 A~F·표 머리 id 도 뺀다): 이름이 _ 로 시작하는 문서(_brief.md·_rulings.md — 화면 글이 아니라 규칙을 적은 문서라 금지 낱말을 이름으로 적는다),
//   .md 의 값 번호(V1-001)·문제 번호(H-16, J-03)·주소(http…)·코드(`…`), .ts 의 주석과 코드(문자열 밖).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative, basename } from 'node:path';

const BANNED = [
  // 「세계 최초/최대」(값 표에 범위가 적힌 「처음」만 쓴다 — PRD 0-2)
  '세계 최초', '세계 최대', '세계최초', '세계최대', '인류 최초', '사상 최초', '역사상 처음',
  // 종교·전쟁을 기리는 표현, 무기 성능·살상(PRD 0-3)
  '하느님', '하나님', '신의 뜻', '신앙', '성스러운', '살상', '무기 성능', '폭격', '전과를', '승전',
  // 회사·제품 홍보, 구매 안내, 회사끼리 우열(PRD 0-3)
  '구매', '구입하', '할인', '최저가', '사세요', '보다 앞선', '보다 뛰어', '보다 낫', '따라잡', '앞질렀', '제쳤', '꺾었',
  // 인물 초상(PRD 0-3) — 글에서 초상·동상을 보여 준다고 쓰지 않는다
  '초상화', '동상'
];

const FLOWERY = ['위대', '기적', '혁명적', '혁명', '신화', '천재', '영웅', '전설적', '놀라운', '엄청난', '눈부신', '찬란', '최고', '1위', '획기적', '불멸'];
/** 정치·정권 평가인지 사람이 읽고 판단할 낱말(사실로 쓴 것은 괜찮다) */
const REVIEW = ['대통령', '정권', '정부', '정치', '전쟁', '군사', '종교'];
/** 꾸밈말이 아닌 낱말 */
const TERMS = ['최고출력', '최고 속도', '최고속도'];

/** 영어 예외: 단위·기호 */
const UNITS = new Set(['km', 'kg', 'g', 'm', 'cm', 'mm', 's', 'W', 'kW', 'MW', 'Hz', 'kHz', 'MHz', 'GHz', 'dB', 'bps', 'kbps', 'Mbps', 'Gbps', 'V', 'A', 'mA', 'x', 'X']);
const LICENSE = /CC0|CC BY(?:-SA)?(?: \d\.\d)?|PD/g;
const PROGRAM = new Set(['login', 'lo', 'info.cern.ch', 'S']);
/** 키보드 글쇠·화면 기호(조작법 안내의 W·A·S·D, E 키, Esc, Shift, 「3D」) */
const KEYS = new Set(['W', 'A', 'S', 'D', 'E', 'Esc', 'Shift', '3D']);
/** 방송국 호출 부호(초안에 있는 그대로) — 「한글만」 예외 목록(PRD 0-3)에 없어 따로 모아 총지휘 판정을 받는다(종료 코드에는 넣지 않음) */
const CALLSIGN = new Set(['KDKA', 'JODK', 'HLKZ']);
const ALLOWED_SENTENCE = 'What hath God wrought';

const args = process.argv.slice(2);
const roots = args.length ? args : ['src/tech', 'docs/tech-text'];
const EXT = new Set(['.ts', '.md', '.css', '.html']);

function walk(p, out) {
  if (!existsSync(p)) return out;
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), out);
  else if (EXT.has(extname(p))) out.push(p);
  return out;
}

/** .ts 에서 한글이 든 문자열 조각(줄 번호와 함께). 주석·코드는 뺀다 */
function tsStrings(src) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') {
      line++;
      i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') line++;
        i++;
      }
      i += 2;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c;
      const start = line;
      let s = '';
      i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\\') {
          s += src[i + 1] ?? '';
          i += 2;
          continue;
        }
        if (q === '`' && src[i] === '$' && src[i + 1] === '{') {
          // ${…} 안은 코드 — 건너뛴다(중괄호 깊이만 센다)
          let d = 1;
          i += 2;
          while (i < n && d > 0) {
            if (src[i] === '{') d++;
            else if (src[i] === '}') d--;
            else if (src[i] === '\n') line++;
            i++;
          }
          s += ' ';
          continue;
        }
        if (src[i] === '\n') line++;
        s += src[i];
        i++;
      }
      i++;
      if (/[가-힣]/.test(s)) out.push({ n: start, text: s });
      continue;
    }
    i++;
  }
  return out;
}

/** 로마자 조각 중 예외가 아닌 것 */
function latinHits(text, file) {
  let t = text;
  // 허용한 한 문장: 전신관(telegraph) 파일에서만
  if (/telegraph/.test(file)) t = t.split(ALLOWED_SENTENCE).join(' ');
  t = t.replace(LICENSE, ' ');
  // 한글 이름 바로 뒤 괄호 속 약어: 「티시피/아이피(TCP/IP)」「지에스엠, GSM」 꼴
  const abbr = [];
  t = t.replace(/([가-힣][가-힣·/ -]*)[(,]\s*([A-Za-z][A-Za-z0-9/.\- ]*)\)?/g, (m, ko, en) => {
    if (/^[A-Z0-9/.\- ]+$/.test(en.trim())) {
      abbr.push(en.trim());
      return ko + ' ';
    }
    return m;
  });
  t = t.replace(/(^|[^A-Za-z0-9])3D(?![A-Za-z])/g, '$1 ');
  const hits = [];
  const calls = [];
  for (const m of t.matchAll(/[A-Za-z][A-Za-z0-9.\-]*/g)) {
    const w = m[0].replace(/[.\-]+$/, '');
    if (UNITS.has(w) || PROGRAM.has(w) || KEYS.has(w)) continue;
    if (CALLSIGN.has(w)) {
      calls.push(w);
      continue;
    }
    // 숫자 바로 뒤 단위(1kW, 690kHz, 100W, 20dB)
    const before = t.slice(Math.max(0, m.index - 1), m.index);
    if (/\d/.test(before) && UNITS.has(w)) continue;
    hits.push(w);
  }
  return { hits, abbr, calls };
}

const files = roots.flatMap((r) => walk(r, []));
const skipped = files.filter((f) => basename(f).startsWith('_'));
const scan = files.filter((f) => !basename(f).startsWith('_'));
const banned = [];
const english = [];
const abbrs = [];
const callsigns = [];
const flowery = [];
const review = [];

for (const f of scan) {
  const src = readFileSync(f, 'utf8');
  const ext = extname(f);
  let pieces;
  if (ext === '.ts') pieces = tsStrings(src);
  else if (ext === '.md')
    pieces = src.split(/\r?\n/).map((text, i) => ({ n: i + 1, text })).filter((p) => !/^\s*(```|<!--)/.test(p.text));
  else pieces = []; // .css·.html: 화면 글이 없음(있으면 .ts 문자열로 들어간다)
  for (const p of pieces) {
    let text = p.text;
    if (ext === '.md') {
      text = text
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/`[^`]*`/g, ' ')
        .replace(/\b[VHJ]\d?-\d+[a-z]?\b/g, ' ')
        .replace(/\b(?:V\d|H|J)-?\d+(?:~\d+)?\b/g, ' ')
        // 초안의 짜임 표시(화면 글 아님): 전시대 id(mobile-cell, sat-why), 구역 글자(A~F), 표 머리 「id」
        .replace(/\b[a-z][a-z0-9]*(?:-[a-z0-9]+)+\b/g, ' ')
        .replace(/(^|[^A-Za-z])[A-F](?![A-Za-z])/g, '$1 ')
        .replace(/\bid\b/g, ' ');
    }
    for (const w of BANNED) if (text.includes(w)) banned.push({ f, n: p.n, w, text: p.text.trim() });
    const plain = TERMS.reduce((l, t) => l.split(t).join(' '), text);
    for (const w of FLOWERY) if (plain.includes(w)) flowery.push({ f, n: p.n, w, text: p.text.trim() });
    for (const w of REVIEW) if (text.includes(w)) review.push({ f, n: p.n, w, text: p.text.trim() });
    const { hits, abbr, calls } = latinHits(text, f);
    if (calls.length) callsigns.push({ f, n: p.n, w: [...new Set(calls)].join(' '), text: p.text.trim() });
    if (hits.length) english.push({ f, n: p.n, w: [...new Set(hits)].join(' '), text: p.text.trim() });
    if (abbr.length) abbrs.push({ f, n: p.n, w: abbr.join(' '), text: p.text.trim() });
  }
}

const rel = (f) => relative(process.cwd(), f).replace(/\\/g, '/');
const show = (list) => list.forEach((b) => console.log(`  ${rel(b.f)}:${b.n}  「${b.w}」  ${b.text.slice(0, 110)}`));
console.log(`검사한 파일 ${scan.length}개 (${roots.join(', ')}) · 뺀 규칙 문서 ${skipped.length}개: ${skipped.map(rel).join(', ') || '없음'}`);
console.log(`\n[금지 낱말] ${banned.length}건`);
show(banned);
console.log(`\n[영어 글자 — 예외 밖] ${english.length}건`);
show(english);
console.log(`\n[방송국 호출 부호 — 한글만 예외 목록에 없음, 총지휘 판정] ${callsigns.length}건`);
show(callsigns);
console.log(`\n[한글 이름 뒤 괄호 약어 — 허용, 처음 한 번인지 사람이 확인] ${abbrs.length}건`);
show(abbrs);
console.log(`\n[꾸밈말 — 사람이 읽고 판단] ${flowery.length}건`);
show(flowery);
console.log(`\n[살펴볼 낱말(정치·전쟁·종교) — 사실인지 평가인지 사람이 판단] ${review.length}건`);
show(review);
process.exit(banned.length || english.length ? 1 : 0);
