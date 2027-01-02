// 모터의 원리 — 단계 설명·핵심 한 줄·비교 표·확인 문제·색 (화면 문구는 모두 여기)

export type MotorKind = 'dc' | 'bl' | 'tesla' | 'mobis';
/** 전기차 모터의 회전자: im = 유도 모터, pm = 자석 묻은 모터 */
export type EvRotor = 'im' | 'pm';
export const isEv = (k: MotorKind): k is 'tesla' | 'mobis' => k === 'tesla' || k === 'mobis';

export const MOTOR_NAME: Record<MotorKind, string> = { dc: '직류 모터', bl: '브러시 없는 모터', tesla: '테슬라 모터', mobis: '현대모비스 모터' };

/** 3D·범례·그래프 공통 색 */
export const COL = {
  north: 0xd8362f,
  south: 0x2468c9,
  field: 0x3fb56b,
  force: 0xf97316,
  current: 0xffd21f,
  idle: 0xb9c0c9,
  mark: 0x8b5cf6,
  spin: 0x8b5cf6,
  copper: 0xc87545,
  phaseU: 0xe0a100,
  phaseV: 0x1fa7c4,
  phaseW: 0x9fb51c,
  iron: 0xd6409f,
  oil: 0x9a5b13
} as const;

const EV_LEGEND = [
  { color: COL.phaseU, text: 'U 갈래 코일' },
  { color: COL.phaseV, text: 'V 갈래 코일' },
  { color: COL.phaseW, text: 'W 갈래 코일' },
  { color: COL.field, text: '도는 자기장' },
  { color: COL.north, text: 'N극' },
  { color: COL.south, text: 'S극' }
];

/** 전기차 모터 범례 — 회전자에 따라 힘의 까닭이 다르다 */
export function evLegend(rotor: EvRotor): { color: number; text: string }[] {
  return rotor === 'im'
    ? [...EV_LEGEND, { color: COL.current, text: '막대에 생긴 전류' }, { color: COL.force, text: '막대가 받는 힘' }, { color: COL.mark, text: '회전자 바늘' }, { color: COL.oil, text: '기름 방울' }]
    : [...EV_LEGEND, { color: COL.force, text: '자석이 받는 힘' }, { color: COL.iron, text: '쇠가 받는 힘' }, { color: COL.mark, text: '회전자 바늘' }, { color: COL.oil, text: '기름 방울' }];
}

export const LEGEND: Record<'dc' | 'bl', { color: number; text: string }[]> = {
  dc: [
    { color: COL.current, text: '전류(전지 + → −)' },
    { color: COL.field, text: '자기장(N극 → S극)' },
    { color: COL.force, text: '도선이 받는 힘' },
    { color: COL.mark, text: '보라 띠: 코일 한쪽 변 표시' }
  ],
  bl: [
    { color: COL.current, text: '전류(전지 + → −)' },
    { color: COL.field, text: '코일이 만든 자기장' },
    { color: COL.north, text: 'N극' },
    { color: COL.south, text: 'S극' }
  ]
};

// ───────────────────────── 단계 ─────────────────────────

/** 단계 경계(돌아간 각도). 마지막 값 = 한 바퀴 */
export const STAGE_EDGES: Record<MotorKind, number[]> = {
  dc: [0, 80, 100, 180, 360],
  bl: [0, 60, 120, 360],
  tesla: [0, 120, 240, 360],
  mobis: [0, 90, 180, 270, 360]
};

export const STAGE_SHORT: Record<MotorKind, string[]> = {
  dc: ['힘을 받는다', '죽은 점을 넘는다', '전류가 바뀐다', '다시 반 바퀴'],
  bl: ['첫 코일 켜기', '다음 코일로', '계속 넘기기'],
  tesla: ['도는 자기장', '자석이 끌려 돈다', '쇠도 힘을 보탠다'],
  mobis: ['도는 자기장', '자석이 끌려 돈다', '쇠도 힘을 보탠다', '기름으로 식힌다']
};

/** 단계 단추 글자 — 정류자가 없거나 코일이 여러 개면 둘째 단계의 뜻이 달라진다 */
export function stageShort(kind: MotorKind, c: { coils: 1 | 2 | 3; commutator: boolean }, rotor: EvRotor = 'pm'): string[] {
  if (kind === 'tesla' && rotor === 'im') return ['도는 자기장', '막대에 전류가 생긴다', '조금 늦게 따라 돈다'];
  if (kind !== 'dc') return STAGE_SHORT[kind];
  if (!c.commutator) return ['힘을 받는다', '수직으로 선다', '힘이 거꾸로', '더 돌려 보면'];
  if (c.coils > 1) return [STAGE_SHORT.dc[0]!, '죽은 점이 없다', STAGE_SHORT.dc[2]!, STAGE_SHORT.dc[3]!];
  return STAGE_SHORT.dc;
}

export interface StageText {
  title: string;
  body: string;
  key: string;
}

export interface DcTextCase {
  /** 도는 방향(+1 시계) */
  dir: 1 | -1;
  coils: 1 | 2 | 3;
  commutator: boolean;
}

export function dcStage(i: number, c: DcTextCase): StageText {
  const cw = c.dir > 0;
  const turn = cw ? '시계 방향' : '시계 반대 방향';
  const l = cw ? '위로' : '아래로';
  const r = cw ? '아래로' : '위로';
  if (!c.commutator) {
    switch (i) {
      case 0:
        return {
          title: '① 힘을 받는다',
          body: `정류자가 없어도 처음에는 똑같아요. 왼쪽 변은 ${l}, 오른쪽 변은 ${r} 힘을 받아 ${turn}으로 돌기 시작해요.`,
          key: '처음 반의 반 바퀴는 정류자가 없어도 돌아요.'
        };
      case 1:
        return {
          title: '② 코일이 수직으로 선다',
          body: '두 변이 위아래로 서면 힘이 코일을 위아래로 벌리기만 하고 돌리지는 못해요. 회전력이 0이에요.',
          key: '여기가 코일이 결국 멈추는 자리예요.'
        };
      case 2:
        return {
          title: '③ 힘이 거꾸로 걸린다',
          body: '고리가 늘 같은 브러시에 이어져 있어 코일 속 전류 방향이 그대로예요. 두 변의 자리는 바뀌었는데 힘의 방향은 그대로라서 코일을 되돌리는 쪽으로 밀어요.',
          key: '전류를 바꿔 주지 않으면 되돌아와요.'
        };
      default:
        return {
          title: '④ 손으로 더 돌려 보면',
          body: '270°까지는 계속 되돌리는 힘을 받고, 270°를 지나야 다시 앞으로 미는 힘을 받아요. 한 바퀴를 더하면 미는 힘과 되돌리는 힘이 똑같아요.',
          key: '그래서 정류자가 필요해요.'
        };
    }
  }
  const many = c.coils > 1;
  switch (i) {
    case 0:
      return {
        title: '① 힘을 받는다',
        body: `코일의 두 변은 전류 방향이 서로 반대예요. 그래서 왼쪽 변은 ${l}, 오른쪽 변은 ${r} 힘을 받아 코일이 ${turn}으로 돌아요. 코일 면이 자기장과 나란한 0°에서 회전력이 가장 커요.`,
        key: '양쪽 변의 힘이 서로 반대라서 코일이 돌아요.'
      };
    case 1:
      return many
        ? {
            title: '② 죽은 점이 없다',
            body: `보라 띠를 두른 코일이 수직으로 서도, 그전에 다른 코일이 브러시에 닿아 힘을 받고 있어요. 코일을 ${c.coils}개 쓰면 회전력이 0이 되는 자리가 없어요.`,
            key: '코일이 여러 개면 어느 자리에서나 스스로 돌기 시작해요.'
          }
        : {
            title: '② 죽은 점을 넘는다',
            body: '코일이 수직으로 서면 브러시가 정류자 틈에 놓여 전류가 잠깐 끊겨요. 회전력이 0인 이 자리를 죽은 점이라고 해요. 돌던 코일은 계속 돌려는 성질(관성)로 이 자리를 넘어가요.',
            key: '죽은 점에서는 회전력이 0, 관성으로 넘어가요.'
          };
    case 2:
      return {
        title: '③ 전류가 바뀐다',
        body: `정류자 조각이 반대쪽 브러시에 닿아 코일 속 전류 방향이 바뀌어요. 두 변은 자리를 바꿨지만 왼쪽에 온 변은 여전히 ${l}, 오른쪽에 온 변은 ${r} 힘을 받아요.`,
        key: '정류자와 브러시가 반 바퀴마다 코일의 전류 방향을 바꿔요.'
      };
    default:
      return {
        title: '④ 다시 반 바퀴',
        body: `180°부터 360°까지 같은 일이 되풀이돼요.${many ? '' : ' 270°에서 죽은 점을 한 번 더 넘고 전류가 또 바뀌어요.'} 그래서 코일이 같은 방향으로 계속 돌아요.`,
        key: '한 바퀴에 두 번 전류가 바뀌어 계속 같은 방향으로 돌아요.'
      };
  }
}

/** 계속 돌리는 동안의 설명(단계가 너무 빨리 바뀌므로 한 가지로 보여 준다) */
export function loopText(kind: MotorKind, c: { coils: 1 | 2 | 3; commutator: boolean }): StageText {
  if (kind === 'bl')
    return {
      title: '계속 도는 중',
      body: '감지기가 자석의 자리를 읽을 때마다 제어 회로가 다음 코일을 켜요. 자석은 늘 조금 앞에 있는 자기장을 따라가요. 켜진 코일의 N·S 표시가 차례로 옮겨 가는 것을 보세요.',
      key: '전압을 높이면 더 세게 끌어 더 빨리 돌아요.'
    };
  if (!c.commutator)
    return {
      title: '정류자가 없으면',
      body: '처음에는 돌지만 수직 자리를 지나면 힘이 거꾸로 걸려 되돌아와요. 몇 번 흔들리다가 코일이 수직으로 선 자리에서 멈춰요.',
      key: '전류 방향이 바뀌지 않으면 한 바퀴를 돌지 못해요.'
    };
  return {
    title: '계속 도는 중',
    body:
      c.coils > 1
        ? '코일이 여러 개라 늘 어느 한 코일이 힘을 받아요. 회전력이 고르고 죽은 점이 없어서 매끄럽게 돌아요.'
        : '반 바퀴마다 정류자가 전류 방향을 바꿔서, 왼쪽에 온 변과 오른쪽에 온 변이 받는 힘의 방향이 늘 같아요. 죽은 점은 관성으로 넘어가요.',
    key: '전압을 높이거나 자석을 세게 하면 더 빨리 돌아요.'
  };
}

const JOSA = ['', '1번', '2번', '3번'];

export interface BlTextCase {
  reverse: boolean;
  /** 지금 단계에서 S극·N극이 된 코일 번호(1~3) */
  s: number;
  n: number;
}

export function blStage(i: number, c: BlTextCase): StageText {
  const turn = c.reverse ? '시계 반대 방향' : '시계 방향';
  const on = `${JOSA[c.s]} 코일은 S극, ${JOSA[c.n]} 코일은 N극`;
  switch (i) {
    case 0:
      return {
        title: `① ${JOSA[c.reverse ? c.n : c.s]} 코일 켜기 → 자석이 끌려온다`,
        body: `제어 회로가 코일 둘에 전류를 보내면 ${on}이 돼요. 가운데 자석의 N극은 S극 코일 쪽으로 끌리고 N극 코일에서는 밀려나 ${turn}으로 돌아요.`,
        key: '전류가 흐르는 코일은 자석(전자석)이 돼요.'
      };
    case 1:
      return {
        title: '② 다음 코일로 넘긴다',
        body: `자석이 다 끌려오기 전에 감지기가 자석의 자리를 읽어요. 제어 회로가 코일을 바꿔 켜서 이제 ${on}이에요. 자석은 또 앞으로 끌려가요.`,
        key: '자석이 따라오면 자기장을 한 걸음 더 앞으로 옮겨요.'
      };
    default:
      return {
        title: '③ 계속 넘기면 계속 돈다',
        body: `켜는 코일을 여섯 번 넘기면 한 바퀴예요. 지금은 ${on}이에요. 정류자와 브러시가 하던 일을 전자 회로가 대신해요.`,
        key: '빨리 넘길수록 자석도 빨리 돌아요.'
      };
  }
}

export const KEY_LINE: Record<'dc' | 'bl', { strong: string; rest: string }> = {
  dc: { strong: '전류 + 자기장 → 힘', rest: '자석 사이의 도선에 전류가 흐르면 힘을 받아요. 정류자와 브러시가 전류 방향을 바꿔 주어 계속 돌아요.' },
  bl: { strong: '코일은 가만히, 자석이 돈다', rest: '문지르는 브러시가 없어 닳지 않고 조용하며 오래 가요. 대신 전자 회로가 필요해요.' }
};

export const NOTE: Record<'dc' | 'bl', string> = {
  dc: '원리를 보려고 크게 열어 보인 모형이에요. 진짜 장난감 모터는 1분에 수천 바퀴를 돌고, 코일 속에 쇠(철심)가 들어 있어요. 감은 수를 너무 늘리면 도선이 길어져 전류가 줄어들기도 해요.',
  bl: '원리를 보려고 극과 코일 수를 가장 적게 줄인 모형이에요. 진짜 드론·선풍기 모터는 코일과 자석 극이 더 많아요.'
};

export const NO_COMM_LINE = '그래서 정류자가 필요해요';

// ───────────────────────── 비교 표 ─────────────────────────

export const COMPARE_ROWS: { label: string; dc: string; bl: string }[] = [
  { label: '도는 것', dc: '코일', bl: '자석' },
  { label: '전류 바꾸는 것', dc: '정류자와 브러시', bl: '전자 회로' },
  { label: '좋은 점', dc: '간단하고 값이 쌈, 전지만 이으면 돎', bl: '조용하고 오래 감, 효율 높음' },
  { label: '아쉬운 점', dc: '브러시가 닳고 불꽃·소리', bl: '제어 회로가 있어야 함' },
  { label: '쓰이는 곳', dc: '장난감, 전동 칫솔, 자동차 창문', bl: '드론, 선풍기, 전기차, 컴퓨터 팬' }
];

// ───────────────────────── 확인 문제 ─────────────────────────

export interface QuizQ {
  q: string;
  choices: string[];
  answer: number;
  explain: string;
}

export const QUIZ: QuizQ[] = [
  {
    q: '직류 모터에서 정류자와 브러시가 하는 일은 무엇일까요?',
    choices: ['자석을 더 세게 만든다', '반 바퀴마다 코일의 전류 방향을 바꾼다', '코일이 너무 빨리 돌지 않게 막는다'],
    answer: 1,
    explain: '반 바퀴마다 코일 속 전류 방향을 바꿔 주어야 같은 방향으로 계속 돌아요.'
  },
  {
    q: '전지의 +와 −를 거꾸로 이으면 직류 모터는 어떻게 될까요?',
    choices: ['반대 방향으로 돈다', '더 빨리 돈다', '돌지 않는다'],
    answer: 0,
    explain: '전류 방향이 반대가 되면 힘의 방향도 반대가 되어 거꾸로 돌아요.'
  },
  {
    q: '코일이 1개인 모터에서 회전력이 0이 되는 자리는 어디일까요?',
    choices: ['코일 면이 자기장과 나란할 때(0°)', '코일이 비스듬할 때(45°)', '코일 면이 자기장과 수직일 때(90°)'],
    answer: 2,
    explain: '수직으로 선 자리가 죽은 점이에요. 실제 모터는 코일을 여러 개 써서 죽은 점을 없애요.'
  },
  {
    q: '전지와 자석을 둘 다 뒤집으면 모터는 어느 쪽으로 돌까요?',
    choices: ['반대 방향으로 돈다', '원래 방향 그대로 돈다', '멈춘다'],
    answer: 1,
    explain: '전류도 반대, 자기장도 반대가 되면 힘의 방향은 처음과 같아요.'
  },
  {
    q: '브러시 없는 모터에서 도는 것은 무엇일까요?',
    choices: ['코일', '브러시', '자석'],
    answer: 2,
    explain: '코일은 가만히 있고 가운데 자석이 돌아요. 전류는 전자 회로가 차례로 바꿔 줘요.'
  }
];

// ───────────────────────── 전기차 구동 모터(테슬라 · 현대모비스) ─────────────────────────
// 사실은 계획서 6.8 「사실 표」에 있는 것만 쓴다.

export const EV_ROTOR_NAME: Record<EvRotor, string> = { im: '유도 모터', pm: '자석 묻은 모터' };
/** 고르기 단추: 이름과 쓰인 차 */
export const EV_ROTOR_CAR: Record<EvRotor, string> = { im: '처음 모델 S·X', pm: '모델 3·Y의 뒤' };

export function evKey(kind: 'tesla' | 'mobis', rotor: EvRotor): { strong: string; rest: string } {
  if (kind === 'mobis') return { strong: '높은 전압, 잘 식는 한 몸 모터', rest: '현대차그룹 전기차의 뼈대 E-\u2060GMP에 들어가는 구동 모터예요. 모터·감속기·인버터를 한 덩어리로 만들고 800 V로 움직여요.' };
  return rotor === 'im'
    ? { strong: '자석 없이 도는 모터', rest: '회전자에는 구리 막대뿐이에요. 도는 자기장이 막대에 전류를 일으키고, 그 전류가 힘을 받아 따라 돌아요.' }
    : { strong: '자석 힘 + 쇠 힘', rest: '회전자 쇠 속에 센 자석을 V 자로 묻었어요. 자석이 끌리는 힘에 쇠가 끌리는 힘까지 더해 돌아요.' };
}

export function evStage(i: number, kind: 'tesla' | 'mobis', rotor: EvRotor): StageText {
  if (i === 0)
    return {
      title: '① 도는 자기장',
      body: '인버터가 전지의 직류를 세 갈래(U·V·W) 교류로 바꿔 둘레의 코일에 보내요. 세 전류가 차례로 세졌다 약해지면 N극과 S극 자리가 둘레를 따라 옮겨 가요. 코일은 가만히 있는데 자기장이 도는 거예요.',
      key: '세 갈래 전류를 차례로 흘리면 자기장이 돌아요.'
    };
  if (rotor === 'im')
    return i === 1
      ? {
          title: '② 막대에 전류가 생긴다',
          body: '회전자에는 자석이 없고 구리 막대와 양 끝 고리뿐이에요. 자기장이 막대를 앞질러 지나가면 막대에 전류가 생겨요(전자기 유도). 전류가 흐르는 막대는 자기장 속에서 힘을 받아요. 노랗게 밝은 막대가 전류가 센 막대예요.',
          key: '전선을 잇지 않아도 도는 자기장이 전류를 일으켜요.'
        }
      : {
          title: '③ 조금 늦게 따라 돈다',
          body: '초록 바늘(자기장)과 보라 바늘(회전자)을 견주어 보세요. 회전자가 조금씩 뒤처져요. 똑같이 돌면 자기장이 막대를 앞지르지 못해 전류도 힘도 사라져요. 그래서 늘 조금 늦게 돌아요.',
          key: '늦어야 전류가 생기고, 전류가 있어야 힘이 생겨요.'
        };
  if (i === 1)
    return {
      title: '② 자석이 끌려 돈다',
      body: '회전자 쇠 속에 센 자석을 V 자로 묻었어요. 고정자의 앞쪽 극은 자석을 끌어당기고(다른 극), 뒤쪽 극은 밀어요(같은 극). 자기장이 도는 만큼 자석도 따라가서 두 바늘이 늘 함께 돌아요.',
      key: '자석 묻은 회전자는 자기장과 똑같은 빠르기로 돌아요.'
    };
  if (i === 2)
    return {
      title: '③ 쇠도 힘을 보탠다',
      body: '힘이 하나 더 있어요. 자기장은 자석과 빈 틈보다 쇠로 지나가기를 좋아해요. 그래서 자석 사이의 쇠 길이 자기장 쪽으로 끌려가요(분홍 화살표). 자석 힘(주황)과 같은 쪽으로 밀어 줘요.',
      key: '자석 힘에 쇠 힘을 더하니 자석을 덜 써도 세요.'
    };
  return {
    title: '④ 기름으로 식힌다',
    body: '전류가 많이 흐르면 코일이 뜨거워져요. 전기로 도는 기름 펌프가 기름을 끌어 올려 코일에 바로 뿌려요. 기름은 열을 안고 코일을 타고 흘러내려 아래에 모였다가 다시 펌프로 가요.',
    key: kind === 'mobis' ? '뜨거운 코일에 기름이 바로 닿아 잘 식어요.' : '기름이 열을 가져가요.'
  };
}

export function evLoop(rotor: EvRotor): StageText {
  return rotor === 'im'
    ? {
        title: '계속 도는 중',
        body: '초록 바늘(자기장)이 앞서고 보라 바늘(회전자)이 조금씩 뒤처져요. 뒤처지는 만큼 막대에 전류가 생겨 회전자를 계속 끌고 가요.',
        key: '인버터가 전류를 빨리 바꿀수록 빨리 돌아요.'
      }
    : {
        title: '계속 도는 중',
        body: '초록 바늘(자기장)과 보라 바늘(회전자)이 늘 함께 돌아요. 앞쪽 극이 자석을 당기고, 쇠 길도 자기장 쪽으로 끌려가요.',
        key: '인버터가 전류를 빨리 바꿀수록 빨리 돌아요.'
      };
}

/** 보기를 바꿨을 때 3D 아래 안내 */
export const EV_VIEW_TEXT: Record<'wire' | 'oilTesla' | 'oilMobis' | 'body', StageText> = {
  wire: {
    title: '감은 선을 크게 보기',
    body: '고정자의 홈 하나를 크게 본 개념 그림이에요. 둥근 선은 선 사이에 빈틈이 남고, 네모난 머리핀 선은 빈틈이 거의 없어요. 구리가 많이 들어가면 전류가 편하게 흘러 열이 적어요. 선 하나가 머리핀처럼 U 자로 굽어 있어서 머리핀 선이라고 불러요.',
    key: '머리핀 선은 홈을 꽉 채워 작아도 힘이 세요.'
  },
  oilTesla: {
    title: '속 빈 축으로 기름 뿌리기',
    body: '기름이 속이 빈 축 안으로 들어가요. 축이 돌면 기름이 구멍으로 튀어 나가 회전자와 코일을 적셔요. 그러고는 아래로 흘러내려 다시 모여요. 계속 돌리기를 누르면 뿌려지는 모습이 보여요.',
    key: '도는 축이 스스로 기름을 뿌려요.'
  },
  oilMobis: {
    title: '전동 펌프로 기름 뿌리기',
    body: '전기로 도는 기름 펌프가 기름을 끌어 올려 뜨거운 코일에 바로 뿌려요. 모터가 천천히 돌 때도 펌프는 따로 움직일 수 있어요.',
    key: '뜨거운 코일에 기름이 바로 닿아 잘 식어요.'
  },
  body: {
    title: '셋이 한 몸',
    body: '모터, 감속기, 인버터를 한 덩어리로 묶었어요. 인버터는 직류를 세 갈래 교류로 바꾸고, 감속기는 모터의 빠른 회전을 느리지만 힘센 회전으로 바꿔 바퀴 축에 보내요.',
    key: '한 몸이라 자리를 덜 차지해요.'
  }
};

// ── 좋은 점 / 아쉬운 점 ──

export interface ProsCons {
  title: string;
  good: [icon: string, text: string][];
  bad: [icon: string, text: string][];
}

export function evPros(kind: 'tesla' | 'mobis', rotor: EvRotor): ProsCons {
  if (kind === 'mobis')
    return {
      title: '현대모비스 모터의 장단점',
      good: [
        ['⚡', '800 V라 충전이 빠르고 전선 열이 적다'],
        ['💪', '머리핀 선으로 홈을 꽉 채워 작고 힘이 세다'],
        ['💧', '기름을 코일에 바로 뿌려 잘 식는다'],
        ['📦', '모터·감속기·인버터가 한 몸이라 자리를 덜 차지한다'],
        ['🔋', '쉬는 앞 모터를 떼어 전기를 아낀다']
      ],
      bad: [
        ['💰', '높은 전압을 견디는 부품이 비싸다'],
        ['🏭', '머리핀 선은 만드는 설비가 복잡하다'],
        ['🧲', '희토류 자석이 필요하다'],
        ['🔩', '떼는 장치(디스커넥터)만큼 부품이 는다']
      ]
    };
  return rotor === 'im'
    ? {
        title: '유도 모터의 장단점',
        good: [
          ['🧲', '자석(희토류)이 필요 없다'],
          ['🛡️', '튼튼하고 빠른 회전에 강하다'],
          ['🍃', '쉴 때 끄는 힘이 없다']
        ],
        bad: [
          ['🔥', '회전자에도 전류가 흘러 열이 나고, 그만큼 효율이 낮다'],
          ['⚖️', '같은 힘이면 더 크고 무겁다']
        ]
      }
    : {
        title: '자석 묻은 모터의 장단점',
        good: [
          ['🔋', '효율이 높아 같은 전지로 더 멀리 간다'],
          ['💪', '작고 가벼운데 출발 힘이 세다'],
          ['🧲', '쇠 힘을 함께 써서 자석을 덜 쓴다']
        ],
        bad: [
          ['💰', '희토류 자석이 비싸고 구하기 어렵다'],
          ['🌀', '아주 빨리 돌 때 자석 때문에 손실이 생긴다'],
          ['🐌', '쉴 때도 자석이 끌어 저항이 있다']
        ]
      };
}

export const EV_WAY: Record<'tesla' | 'mobis', { title: string; text: string }> = {
  tesla: {
    title: '테슬라의 길',
    text: '만들기 쉽고 싸게, 많이 만들기. 400 V급을 쓰고 앞뒤에 다른 종류의 모터를 섞어 써요. 2023년 3월에는 다음 모터를 희토류 없는 자석으로 만들겠다고 발표했어요(자석 재료는 밝히지 않았어요).'
  },
  mobis: {
    title: '현대모비스의 길',
    text: '높은 전압으로 효율을 올리고 잘 식히기. E-\u2060GMP는 현대차그룹이 2020년 12월에 발표했고, 구동 모듈은 현대모비스가 만들어요.'
  }
};

export const EV_COMPARE: { label: string; tesla: string; mobis: string }[] = [
  { label: '회전자', tesla: '자석 묻은 모터(뒤), 유도 모터(네 바퀴 굴림의 앞)', mobis: '자석 묻은 모터(앞뒤 모두)' },
  { label: '감은 선', tesla: '둥근 선에서 머리핀 선으로 바꿔 감', mobis: '처음부터 머리핀 선' },
  { label: '식히기', tesla: '기름(속 빈 축으로 보내 뿌림)', mobis: '기름(전동 펌프로 코일에 바로 뿌림)' },
  { label: '전압', tesla: '400 V급', mobis: '800 V(400 V 충전기도 쓸 수 있음)' },
  { label: '쉬는 앞 모터', tesla: '자석 없는 유도 모터라 그냥 헛돎', mobis: '디스커넥터로 바퀴와 뗌' },
  { label: '힘쓴 곳', tesla: '단순하고 싸게, 많이 만들기', mobis: '높은 전압의 효율, 잘 식히기' }
];
export const EV_COMPARE_NOTE = '차종·연식에 따라 다릅니다. 회사 발표와 분해 보고를 간추린 것입니다.';

export function evNote(rotor: EvRotor): string {
  const base = '원리를 보려고 앞을 잘라 보인 개념 그림이에요. 극과 홈의 수, 늦는 정도, 기름 길은 진짜 제품과 달라요.';
  return rotor === 'pm' ? `${base} 선생님께: 자석 묻은 모터의 정식 이름은 「매입형 영구자석 동기 릴럭턴스 모터」입니다.` : base;
}

// ── 네 바퀴 굴림 · 800 V 카드 ──

export const AWD_TEXT: Record<'tesla' | 'mobis', { front: string; rear: string; btn: string; on: string; off: string }> = {
  tesla: {
    front: '유도 모터',
    rear: '자석 묻은 모터',
    btn: '앞 모터 쉬기',
    on: '힘이 많이 필요할 때는 앞뒤 모터가 함께 바퀴를 돌려요.',
    off: '앞 모터의 전류를 끊었어요. 자석이 없어서 바퀴를 따라 그냥 헛돌아요. 끄는 힘이 없어요.'
  },
  mobis: {
    front: '자석 묻은 모터',
    rear: '자석 묻은 모터',
    btn: '앞 모터 떼기',
    on: '디스커넥터가 붙어 있어 앞뒤 모터가 함께 바퀴를 돌려요.',
    off: '디스커넥터가 앞 모터를 바퀴에서 뗐어요. 모터는 멈추고 바퀴만 돌아요. 자석 모터는 끌려 돌면 저항이 생기므로 아예 떼는 거예요.'
  }
};

export const VOLT_TEXT: Record<400 | 800, string> = {
  400: '400 V로 이만큼의 전력을 보내려면 전류가 많이 흘러야 해요. 굵은 전선이 필요하고 열도 많이 나요.',
  800: '전압이 2배면 전류는 반이에요. 전선이 가늘어도 되고 열이 적어요. 충전도 빨리 할 수 있어요.'
};

// ── 확인 문제 ──

const EV_QUIZ: Record<'tesla' | 'mobis', QuizQ[]> = {
  tesla: [
    {
      q: '유도 모터의 회전자에 없는 것은 무엇일까요?',
      choices: ['구리 막대', '자석', '양 끝 고리'],
      answer: 1,
      explain: '유도 모터의 회전자에는 자석이 없어요. 도는 자기장이 구리 막대에 전류를 일으켜 돌아요.'
    },
    {
      q: '유도 모터의 회전자가 자기장보다 조금 늦게 도는 까닭은 무엇일까요?',
      choices: ['회전자가 너무 무거워서', '기름이 막아서', '늦어야 막대에 전류가 생겨서'],
      answer: 2,
      explain: '똑같이 돌면 자기장이 막대를 앞지르지 못해 전류가 생기지 않아요. 전류가 없으면 힘도 없어요.'
    },
    {
      q: '자석 묻은 모터를 돌리는 두 가지 힘은 무엇일까요?',
      choices: ['자석이 끌리는 힘과 쇠가 끌리는 힘', '기름이 미는 힘과 바람이 미는 힘', '브러시가 미는 힘과 용수철 힘'],
      answer: 0,
      explain: '자석이 도는 자기장에 끌리고, 쇠도 자기장이 지나가기 쉬운 쪽으로 끌려요.'
    },
    {
      q: '모터에 센 자석을 쓸 때 아쉬운 점은 무엇일까요?',
      choices: ['효율이 아주 낮아진다', '희토류가 비싸고 구하기 어렵다', '출발할 때 힘이 없다'],
      answer: 1,
      explain: '자석을 쓰면 효율이 높고 힘이 세지만, 희토류 자석은 비싸고 구하기 어려워요.'
    }
  ],
  mobis: [
    {
      q: '머리핀 선의 좋은 점은 무엇일까요?',
      choices: ['홈을 빈틈없이 채워 작아도 힘이 세다', '구리가 전혀 필요 없다', '만드는 설비가 가장 간단하다'],
      answer: 0,
      explain: '네모난 선을 차곡차곡 쌓아 빈틈이 적어요. 대신 만드는 설비는 복잡해요.'
    },
    {
      q: '같은 전력을 보낼 때 전압을 400 V에서 800 V로 올리면 전류는 어떻게 될까요?',
      choices: ['2배가 된다', '그대로다', '반이 된다'],
      answer: 2,
      explain: '전력 = 전압 × 전류예요. 전압이 2배면 전류는 반이면 돼요.'
    },
    {
      q: '디스커넥터가 하는 일은 무엇일까요?',
      choices: ['쉬는 앞 모터를 바퀴에서 뗀다', '전지를 충전한다', '코일에 기름을 뿌린다'],
      answer: 0,
      explain: '자석 모터는 끌려 돌면 저항이 생겨요. 쉴 때 아예 떼어 전기를 아껴요.'
    },
    {
      q: '인버터가 하는 일은 무엇일까요?',
      choices: ['모터의 회전을 느리게 바꾼다', '전지의 직류를 세 갈래 교류로 바꾼다', '회전자에 자석을 묻는다'],
      answer: 1,
      explain: '인버터가 만든 세 갈래 교류가 도는 자기장을 만들어요. 회전을 느리게 바꾸는 것은 감속기예요.'
    }
  ]
};

export function quizOf(kind: MotorKind): QuizQ[] {
  return isEv(kind) ? EV_QUIZ[kind] : QUIZ;
}
