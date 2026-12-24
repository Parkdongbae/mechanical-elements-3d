// 컴퓨터·인터넷관(net) 첫째·셋째 구역 계산 자기 점검 — bits/logic.ts · web/logic.ts 의 순수 계산만 불러 검사한다.
//   node scripts/tech-net-selfcheck.mjs
import * as B from '../src/tech/comm/halls/net/bits/logic.ts';
import * as W from '../src/tech/comm/halls/net/web/logic.ts';

let bad = 0;
const ok = (c, m) => {
  if (!c) {
    bad++;
    console.log('틀림:', m);
  }
};

// 아스키: 글자 번호는 RFC 20 표(열/행: A=4/1, H=4/8, I=4/9, l=6/12, o=6/15)와 같아야 한다
const rfc = { A: [4, 1], H: [4, 8], I: [4, 9], l: [6, 12], o: [6, 15] };
for (const [ch, [col, row]] of Object.entries(rfc)) ok(B.codeOf(ch) === col * 16 + row, `아스키 ${ch}`);
ok(B.codeOf('A') === 65 && B.codeOf('H') === 72 && B.codeOf('I') === 73 && B.codeOf('l') === 108 && B.codeOf('o') === 111, '글자 번호 다섯');
for (let n = 0; n < 128; n++) ok(B.sumOf(B.bitsOf(n)) === n, `비트 왕복 ${n}`);
ok(B.sumOf(B.bitsOf(65)) === 65 && B.bitsOf(65).join() === 'true,false,false,false,false,false,true', 'A = 64+1');
ok(B.charOf(65) === 'A' && B.charOf(10) === null && B.charOf(127) === null, '글자 보임 범위');
ok(B.codeOf('가') === null, '한글은 번호 없음');
ok(B.PLACES.length === 7 && 2 ** 7 === 128, '일곱 칸 = 128가지');
// 대문자·소문자는 연속 번호
for (let i = 0; i < 26; i++) ok(B.codeOf(String.fromCharCode(65 + i)) === 65 + i && B.codeOf(String.fromCharCode(97 + i)) === 97 + i, `연속 ${i}`);

// 표본
const rows = [];
for (const r of B.RATES) rows.push([r, ...B.BITS.map((b) => B.gap(r, b).toFixed(2))].join('\t'));
console.log('표본 수 \\ 비트 수', B.BITS.join('\t'));
console.log(rows.join('\n'));
ok(B.RATES.includes(8000) && B.RATES.includes(44100) && B.BITS.includes(8) && B.BITS.includes(16), '전화·시디 값이 손잡이에 있음');
ok(B.gap(8000, 8) < B.GAP_OK, '전화 값(8,000번·8비트)은 성공 기준 안');
ok(B.gap(44100, 16) < B.GAP_OK, '시디 값은 성공 기준 안');
ok(B.gap(400, 8) > B.GAP_OK && B.gapCause(400, 8) === 'rate', '표본이 적으면 표본 탓');
ok(B.gap(44100, 1) > B.GAP_OK && B.gapCause(44100, 1) === 'bits', '단계가 적으면 단계 탓');
let prev = 9;
for (const r of [3000, 4000, 8000, 16000, 44100]) {
  const g = B.gap(r, 16);
  ok(g <= prev + 1e-9, `표본을 늘리면 어긋남이 줄어듦 ${r}`);
  prev = g;
}
ok(B.RATES.every((r, i, a) => i === 0 || r > a[i - 1]), '표본 수 단계 오름차순');
ok(B.TONE_MAX === 600, '가장 높은 진동수');

// 짝수 맞춤
const A = B.bitsOf(65);
ok(B.ones(A) === 2 && B.parityOf(A) === false, 'A 는 1이 두 개 → 맞춤 0');
const I = B.bitsOf(73);
ok(B.ones(I) === 3 && B.parityOf(I) === true, 'I(1001001)는 1이 세 개 → 맞춤 1');
const sent = [...A, B.parityOf(A)];
ok(!B.rowAlarm(sent), '정상 줄은 경고 없음');
const one = sent.slice();
one[2] = !one[2];
ok(B.rowAlarm(one), '한 칸 뒤집으면 경고');
const two = one.slice();
two[5] = !two[5];
ok(!B.rowAlarm(two), '두 칸 뒤집으면 경고 없음');
const g = B.fillGrid([65, 72, 73, 111].map(B.bitsOf));
ok(g.length === 5 && g[0].length === 8, '줄·칸 판 크기');
ok(B.gridAlarms(g).rows.length === 0 && B.gridAlarms(g).cols.length === 0, '맞는 판은 경고 없음');
const g1 = g.map((r) => r.slice());
g1[2][4] = !g1[2][4];
const a1 = B.gridAlarms(g1);
ok(a1.rows.join() === '2' && a1.cols.join() === '4', '한 칸 틀리면 줄·칸이 틀린 자리를 가리킴');
const g2 = g1.map((r) => r.slice());
g2[0][1] = !g2[0][1];
const a2 = B.gridAlarms(g2);
ok(a2.rows.length === 2 && a2.cols.length === 2, '두 칸이 틀리면 후보가 네 자리');

// 웹
W.selfTest(ok);

console.log(bad ? `틀린 것 ${bad}개` : '모두 맞아요');
process.exit(bad ? 1 : 0);
