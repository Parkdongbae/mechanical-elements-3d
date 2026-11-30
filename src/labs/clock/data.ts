// 탐구 실험 — 탈진기 시계(진자 벽시계·회중시계) 화면 문구. 계획서 docs/clock-lab-plan.md 5·6절.
// 화면에 보이는 글자는 모두 여기에 모은다(EscapementClock.ts 는 이 값을 가져다 쓴다).

import { MOTION_WORK } from './common';
import type { ClockKind, ClockSide, HandSel, PartKey, RestMode, WheelRow } from './types';

export interface StageDef {
  /** 단계 버튼 글자(6자 이내) */
  short: string;
  /** 안내 제목 — '① 추 감기' 식 */
  title: string;
  /** 설명 2~3문장 */
  body: string;
  /** '볼 것' 한 줄 */
  look: string;
  /** 강조 부품(null = 전부 원래대로) */
  focus: PartKey[] | null;
  /** 이 단계에서 보여 줄 면 */
  side: ClockSide;
  /** 이 단계의 조작 */
  action?: 'wind' | 'escape' | 'hands';
}

export const CLOCK_NAME: Record<ClockKind, string> = { wall: '진자 벽시계', pocket: '회중시계' };

export const STAGES: Record<ClockKind, StageDef[]> = {
  wall: [
    {
      short: '추 감기',
      title: '① 추 감기',
      body: '손잡이를 돌리면 줄이 통에 감기면서 추가 올라가요. 걸쇠가 래칫 이를 하나씩 넘으며 딸깍거리고, 거꾸로 풀리지 않게 붙잡아 줘요. 올라간 추가 시계를 움직일 힘이에요.',
      look: '손잡이를 돌리면 걸쇠가 래칫 이를 딸깍딸깍 넘고 추가 올라가요.',
      focus: ['weight', 'barrel', 'ratchet', 'click', 'crank', 'great'],
      side: 'movement',
      action: 'wind'
    },
    {
      short: '대륜 돌림',
      title: '② 추가 대륜을 돌려요',
      body: '추가 줄을 아래로 당기면 통이 돌아요. 걸쇠에 걸린 대륜도 함께 돌면서 2번 바퀴 축의 작은 톱니바퀴(피니언)를 밀어요. 감을 때는 걸쇠가 미끄러지지만, 시계가 갈 때는 통과 대륜을 하나로 묶어 줘요.',
      look: '추가 줄을 당겨 통을 돌리고, 걸쇠에 걸린 대륜이 2번 바퀴의 피니언을 밀어요.',
      focus: ['weight', 'barrel', 'ratchet', 'click', 'great', 'centre'],
      side: 'dial'
    },
    {
      short: '바퀴열',
      title: '③ 바퀴열',
      body: '큰 바퀴가 작은 피니언을 돌릴 때마다 점점 빨라져요. 대륜은 12시간에 한 바퀴, 2번 바퀴는 1시간, 3번 바퀴는 7.5분, 탈진 바퀴는 1분에 한 바퀴 돌아요.',
      look: '큰 바퀴에서 작은 피니언으로 갈수록 빨라져요: 12시간, 1시간, 7.5분, 1분. 아래 ‘바늘 보기’로 시침·분침·초침을 따라가 보세요.',
      focus: ['great', 'centre', 'third', 'escWheel'],
      side: 'dial'
    },
    {
      short: '닻과 바퀴',
      title: '④ 탈진 바퀴와 닻',
      body: '탈진 바퀴의 이는 닻의 두 팔레트에 번갈아 잡혀요. 잠금면이 닻 축을 중심으로 한 원호라서, 잡힌 동안 바퀴는 완전히 멈춰요. 이가 팔레트 끝의 비스듬한 면을 미끄러져 나갈 때 진자를 밀어 줘요.',
      look: '두 팔레트가 번갈아 이를 잡았다 놓아, 진자가 한 번 오갈 때 이 하나만 지나가요.',
      focus: ['escWheel', 'anchor'],
      side: 'movement',
      action: 'escape'
    },
    {
      short: '진자 박자',
      title: '⑤ 진자의 박자',
      body: '흔들림이 작으면 진자가 한 번 오가는 시간은 거의 같아요. 그래서 바퀴가 이를 하나씩 내보내는 박자도 고르게 돼요. 진자가 가운데를 지날 때 이가 팔레트의 비스듬한 면을 밀어 힘을 보태요. 바깥쪽에서는 이가 원호 면에 멈춰 진자를 방해하지 않아요.',
      look: '진자가 가운데를 지날 때만 이가 팔레트를 밀고, 바깥쪽에서는 바퀴가 멈춰 있어요.',
      focus: ['pendulum', 'anchor', 'escWheel'],
      side: 'movement'
    },
    {
      short: '분침·시침',
      title: '⑥ 분침과 시침',
      body: '2번 바퀴 축에 분침이 달려 1시간에 한 바퀴 돌아요. 분침 통과 두 바퀴가 속도를 12분의 1로 줄여 시침을 돌려요. 분침 돌리기를 누르고 있으면 시각을 맞출 수 있어요.',
      look: '분침이 한 바퀴 돌 때 시침은 12분의 1 바퀴만 돌아요. ‘바늘 보기’로 바늘마다 도는 바퀴를 가려 보세요.',
      focus: ['canon', 'minWheel', 'hourWheel', 'handHour', 'handMin', 'dial', 'centre'],
      side: 'dial',
      action: 'hands'
    },
    {
      short: '전체 보기',
      title: '⑦ 전체 보기',
      body: '추에서 바늘까지 힘이 흐르는 길을 한눈에 볼 수 있어요. 추가 통과 대륜을 돌리고, 바퀴열을 지나 탈진 바퀴와 닻, 진자로 이어져요. 앞면·뒷면 버튼으로 시계를 돌려 보세요.',
      look: '추에서 바늘까지 힘이 이어지는 길을 한눈에 봐요. ‘바늘 보기’로 바늘 하나의 길만 따라가 볼 수도 있어요.',
      focus: null,
      side: 'movement'
    }
  ],
  pocket: [
    {
      short: '태엽 감기',
      title: '① 태엽 감기',
      body: '열쇠를 돌려 태엽을 감으면 태엽이 축 쪽으로 조여져요. 걸쇠가 래칫을 붙잡아 줘서 감아 둔 태엽이 되풀리지 않아요. 조여진 태엽이 시계를 움직일 힘이에요.',
      look: '열쇠를 돌리면 태엽이 축 쪽으로 조여지고, 걸쇠가 래칫을 잡아 되풀리지 않아요.',
      focus: ['spring', 'barrel', 'ratchet', 'click', 'key'],
      side: 'movement',
      action: 'wind'
    },
    {
      short: '통이 돌림',
      title: '② 태엽통이 2번 바퀴를 돌려요',
      body: '풀리려는 태엽이 통을 돌려요. 통 둘레의 이가 2번 바퀴 축의 작은 톱니바퀴(피니언)를 밀어요. 태엽통은 8시간에 한 바퀴만 천천히 돌아요.',
      look: '풀리려는 태엽이 통을 돌리고, 통 둘레의 이가 2번 바퀴의 피니언을 밀어요.',
      focus: ['spring', 'barrel', 'centre'],
      side: 'movement'
    },
    {
      short: '바퀴열',
      title: '③ 바퀴열',
      body: '통에서 탈진 바퀴로 갈수록 바퀴가 점점 빨라져요. 태엽통은 8시간, 2번 바퀴는 1시간, 3번 바퀴는 7.5분에 한 바퀴 돌아요. 4번 바퀴는 1분, 탈진 바퀴는 8초에 한 바퀴예요.',
      look: '8시간, 1시간, 7.5분, 1분, 8초로 점점 빨라져요. 아래 ‘바늘 보기’로 시침·분침·초침을 따라가 보세요.',
      focus: ['barrel', 'centre', 'third', 'fourth', 'escWheel'],
      side: 'movement'
    },
    {
      short: '바퀴와 레버',
      title: '④ 탈진 바퀴와 레버',
      body: '탈진 바퀴의 이는 레버의 두 팔레트에 번갈아 잡혀요. 레버는 두 멈춤 핀 사이에서만 움직여요. 잡혀 있는 동안 바퀴는 멈추고, 레버가 넘어갈 때 이가 하나씩 풀려요.',
      look: '레버의 두 팔레트가 번갈아 이를 잡고, 레버는 멈춤 핀 사이에서만 움직여요.',
      focus: ['escWheel', 'lever', 'bankPins'],
      side: 'movement',
      action: 'escape'
    },
    {
      short: '밸런스',
      title: '⑤ 밸런스와 헤어스프링',
      body: '밸런스는 가는 나선 스프링(헤어스프링)에 되돌려지며 앞뒤로 돌아요. 충격 핀이 레버의 홈에 들어올 때만 레버가 넘어가요. 그때 풀려난 이가 팔레트를 밀고, 그 힘이 밸런스에 전해져요. 그 밖에는 밸런스가 자유롭게 돌아요.',
      look: '헤어스프링이 밸런스를 되돌리고, 충격 핀이 지나갈 때만 레버가 넘어가며 밸런스를 밀어 줘요.',
      focus: ['balance', 'hairspring', 'lever'],
      side: 'movement'
    },
    {
      short: '바늘',
      title: '⑥ 바늘',
      body: '4번 바퀴 축에 작은 초침이 달려 1분에 한 바퀴 돌아요. 2번 바퀴 축의 분침은 1시간에 한 바퀴 돌고, 시침은 그 12분의 1 빠르기로 돌아요. 분침 돌리기를 누르고 있으면 시각을 맞출 수 있어요.',
      look: '4번 바퀴가 초침, 2번 바퀴가 분침이고, 12분의 1로 줄여 시침을 돌려요. ‘바늘 보기’로 바늘마다 도는 바퀴를 가려 보세요.',
      focus: ['canon', 'minWheel', 'hourWheel', 'handHour', 'handMin', 'handSec', 'dial', 'centre', 'fourth'],
      side: 'dial',
      action: 'hands'
    },
    {
      short: '전체 보기',
      title: '⑦ 전체 보기',
      body: '태엽에서 바늘까지 힘이 흐르는 길을 한눈에 볼 수 있어요. 태엽통이 바퀴열을 돌려 탈진 바퀴에 힘을 보내고, 레버와 밸런스가 그 힘을 이 하나씩 끊어서 내보내요. 앞면·뒷면 버튼으로 시계를 돌려 보세요.',
      look: '태엽에서 바늘까지 힘이 이어지는 길을 한눈에 봐요. ‘바늘 보기’로 바늘 하나의 길만 따라가 볼 수도 있어요.',
      focus: null,
      side: 'movement'
    }
  ]
};

export const KEY_LINE: Record<ClockKind, { strong: string; rest: string }> = {
  wall: {
    strong: '진자가 박자를 정하고, 닻이 이를 하나씩 내보내요',
    rest: '추의 힘으로 바퀴는 늘 돌아가려고 하지만, 닻이 이를 하나씩만 보내 줘서 시계가 일정한 빠르기로 가요.'
  },
  pocket: {
    strong: '밸런스가 박자를 정하고, 레버가 이를 하나씩 내보내요',
    rest: '태엽의 힘으로 바퀴는 늘 돌아가려고 하지만, 레버가 이를 하나씩만 보내 줘서 시계가 일정한 빠르기로 가요.'
  }
};

export const SIDE_NOTES: Record<ClockKind, string[]> = {
  wall: [
    '잇수와 비는 실제 시계와 같고, 잘 보이게 크기만 키웠어요.',
    '추와 초 진자를 쓰는 벽시계는 18세기에 널리 퍼졌어요. 바퀴가 뒤로 밀리지 않는 정지(데드비트) 탈진기는 1715년쯤 조지 그레이엄이 만들었어요.',
    '진자가 한 번 오가는 데 2초가 걸려서, 탈진 바퀴는 1분에 한 바퀴 돌아요.',
    '보기 쉽게 바꾼 곳: 감는 손잡이를 뒤쪽에 달았고(실제는 문자판 구멍에 열쇠를 꽂아요), 진자를 닻에 바로 붙였어요(실제는 얇은 강철 띠에 매달아요).'
  ],
  pocket: [
    '잇수와 비는 실제 시계와 같고, 잘 보이게 크기만 키웠어요.',
    '태엽과 레버 탈진기를 쓰는 회중시계는 18세기 중반에 나왔어요. 레버 탈진기는 1750년대에 토머스 머지가 만들었어요.',
    '실제 회중시계는 1초에 다섯 번 똑딱여서 눈으로 따라가기 어려워요. 그래서 처음에는 느리게 보여 줘요.'
  ]
};

export const ESCAPE_LABEL: Record<ClockKind, { off: string; on: string }> = {
  wall: { off: '닻 빼 보기', on: '닻 다시 끼우기' },
  pocket: { off: '레버 빼 보기', on: '레버 다시 끼우기' }
};

const HOLDER_NAME: Record<ClockKind, Record<string, string>> = {
  wall: { K: '오른쪽 팔레트', H: '왼쪽 팔레트' },
  pocket: { entry: '입구 팔레트', exit: '출구 팔레트' }
};

/** 지금 이를 잡고 있는 팔레트 이름(빼 두었으면 '없음(헛도는 중)') */
export function holderName(kind: ClockKind, holder: string): string {
  return HOLDER_NAME[kind][holder] ?? '없음(헛도는 중)';
}

/** 속도 선택지 — 1× 가 실제 속도 */
export const SPEEDS: Record<ClockKind, { values: number[]; def: number }> = {
  wall: { values: [0.5, 1, 2, 4], def: 1 },
  pocket: { values: [0.1, 0.2, 0.5, 1], def: 0.2 }
};

export const TXT = {
  kindGroup: '시계 종류',
  stageGroup: '단계 선택',
  ctrlLabel: '단계 선택과 시계 조작',
  eyebrow: (name: string, n: number, total: number): string => `${name} · 단계 ${n} / ${total}`,
  look: '볼 것',
  realSpeed: '실제 속도',
  speedGroup: '재생 속도',
  speedLabel: '속도',
  play: '재생',
  pause: '정지',
  restLabel: '나머지 부품',
  restGroup: '나머지 부품 보이는 방식',
  rest: { solid: '그대로', ghost: '반투명', hide: '숨김' } as Record<RestMode, string>,
  flipToDial: '앞면(문자판) 보기',
  flipToMove: '뒷면(기계) 보기',
  prev: '이전 단계',
  next: '다음 단계',
  wind: '감기',
  winding: '감는 중…',
  windDone: '다 감았어요',
  unwind: '다시 풀기',
  handsFwd: '분침 돌리기 ▶',
  handsBack: '◀ 거꾸로',
  handsHint: '누르고 있는 동안 분침이 돌아가요.',
  handLabel: '바늘 보기',
  handGroup: '바늘 보기: 어느 바늘을 돌리는 바퀴를 밝힐지 고르기',
  hand: { all: '전체', hour: '시침', min: '분침', sec: '초침' } as Record<HandSel, string>,
  lapse: '시간 빨리 보기',
  lapseHint: '분침을 손으로 돌리듯 시각을 빨리 보내요. 바퀴열은 그대로 가요.',
  handColor: { hour: '파랑', min: '초록', sec: '주황' } as Record<string, string>,
  stWind: '감긴 양',
  stState: '상태',
  stHolder: '잡은 팔레트',
  stBeats: '넘어간 이 수',
  stSwingWall: '진자 각',
  stSwingPocket: '밸런스 각',
  stTime: '문자판 시각',
  stateStopped: '멈춤(감아 주세요)',
  stateTicking: '똑딱이는 중',
  statePaused: '일시 정지',
  stateIdle: '헛도는 중',
  wheelsTitle: '바퀴열',
  wheelsLabel: '바퀴열 표',
  colName: '바퀴',
  colTeeth: '잇수',
  colPinion: '피니언',
  colTurn: '한 바퀴',
  wheelsNote: '피니언은 같은 축에 붙은 작은 톱니바퀴예요.'
};

/** 한 바퀴 시간(초)을 '12시간'·'7.5분'·'8초' 처럼 보기 좋게 */
export function fmtTurn(sec: number): string {
  const num = (v: number): string => {
    const r = Math.round(v * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  };
  if (sec >= 3600) return `${num(sec / 3600)}시간`;
  if (sec >= 60) return `${num(sec / 60)}분`;
  return `${num(sec)}초`;
}

// ───────────────────────── 바늘 보기 ─────────────────────────

/** 바늘 보기가 켜지는 단계(0부터) — 바퀴열이 보이는 ③ 바퀴열·⑥ 바늘·⑦ 전체 보기 */
export const HAND_STAGES: readonly number[] = [2, 5, 6];
export const HAND_SELS: HandSel[] = ['all', 'hour', 'min', 'sec'];
/** 시간 빨리 보기에서 분침을 돌리는 빠르기(setHandsTurn rate) — 시침이 한 바퀴 15초 안팎으로 돈다 */
export const LAPSE_RATE: Record<ClockKind, number> = { wall: 4, pocket: 1 };

const nf = (v: number): string => {
  return String(Math.round(v * 100) / 100);
};

/** 탈진 바퀴에서 rows[target] 바퀴까지 맞물림 잇수 비 — 맞물림마다 (큰 바퀴 잇수 ÷ 그 앞 피니언 잇수) */
function gearPath(rows: WheelRow[], target: number): { text: string; total: number; names: string[] } {
  const names: string[] = [];
  const parts: string[] = [];
  let total = 1;
  for (let j = rows.length - 1; j > target; j--) {
    const big = rows[j - 1]!;
    const pin = rows[j]!.pinion;
    if (pin <= 0) break;
    parts.push(`${big.teeth}÷${pin}`);
    total *= big.teeth / pin;
    names.push(big.name);
  }
  return { text: parts.join(' × '), total, names };
}

export interface HandInfo {
  /** 한 줄 설명 */
  line: string;
  /** 실제 잇수 비(경로와 계산) */
  ratio: string;
}

/** 고른 바늘의 설명 — 잇수는 모형의 바퀴열 표(wheels)와 분침 → 시침 기어(MOTION_WORK)에서 계산 */
export function handInfo(kind: ClockKind, sel: HandSel, rows: WheelRow[]): HandInfo | null {
  if (sel === 'all') return null;
  const esc = rows.length - 1;
  const name = (i: number): string => rows[i]!.name;
  const find = (n: string): number => rows.findIndex((r) => r.name === n);
  const c2 = find('2번 바퀴');
  const mw = MOTION_WORK;
  if (sel === 'sec') {
    if (kind === 'wall') {
      const e = rows[esc]!;
      const per = e.secPerTurn / e.teeth;
      return {
        line: `초침: 이 시계에는 초침이 없어서 탈진 바퀴(이 ${e.teeth})가 초 바퀴예요. ${fmtTurn(e.secPerTurn)}에 한 바퀴 돌아요.`,
        ratio: `닻이 이를 ${nf(per)}초에 하나씩 보내서 ${e.teeth} × ${nf(per)}초 = ${fmtTurn(e.secPerTurn)}`
      };
    }
    const f = find('4번 바퀴');
    const g = gearPath(rows, f);
    return {
      line: `초침: 4번 바퀴(이 ${rows[f]!.teeth})가 ${fmtTurn(rows[f]!.secPerTurn)}에 한 바퀴 — 초침이 같은 축에서 함께 돌아요.`,
      ratio: `${name(esc)} ${fmtTurn(rows[esc]!.secPerTurn)} → ${g.text} = ${nf(g.total)} : 1 → 4번 바퀴 ${fmtTurn(rows[f]!.secPerTurn)}`
    };
  }
  const g = gearPath(rows, c2);
  const base = rows.slice(c2).reverse().map((r) => r.name).join(' → ');
  if (sel === 'min') {
    return {
      line: `분침: 2번 바퀴(이 ${rows[c2]!.teeth})가 ${fmtTurn(rows[c2]!.secPerTurn)}에 한 바퀴 — 분침 통에 꽂힌 분침이 함께 돌아요.`,
      ratio: `${base}, ${g.text} = ${nf(g.total)} : 1`
    };
  }
  const a = mw.minWheel / mw.canon;
  const b = mw.hourWheel / mw.minPinion;
  return {
    line: `시침: 분침 바퀴(미뉴트 휠) → 시침 바퀴(아워 휠) ${nf(a * b)} : 1 로 줄여 12시간에 한 바퀴 돌아요.`,
    ratio: `${base}에 이어서 분침 통 ${mw.canon} → 분침 바퀴 ${mw.minWheel}(${nf(a)} : 1), 같은 축 피니언 ${mw.minPinion} → 시침 바퀴 ${mw.hourWheel}(${nf(b)} : 1) = ${nf(a * b)} : 1`
  };
}
