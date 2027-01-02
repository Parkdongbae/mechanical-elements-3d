// 모터의 원리 — 단계 설명·핵심 한 줄·비교 표·확인 문제·색 (화면 문구는 모두 여기)

export type MotorKind = 'dc' | 'bl';

export const MOTOR_NAME: Record<MotorKind, string> = { dc: '직류 모터', bl: '브러시 없는 모터' };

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
  copper: 0xc87545
} as const;

export const LEGEND: Record<MotorKind, { color: number; text: string }[]> = {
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
  bl: [0, 60, 120, 360]
};

export const STAGE_SHORT: Record<MotorKind, string[]> = {
  dc: ['힘을 받는다', '죽은 점을 넘는다', '전류가 바뀐다', '다시 반 바퀴'],
  bl: ['첫 코일 켜기', '다음 코일로', '계속 넘기기']
};

/** 단계 단추 글자 — 정류자가 없거나 코일이 여러 개면 둘째 단계의 뜻이 달라진다 */
export function stageShort(kind: MotorKind, c: { coils: 1 | 2 | 3; commutator: boolean }): string[] {
  if (kind === 'bl') return STAGE_SHORT.bl;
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

export const KEY_LINE: Record<MotorKind, { strong: string; rest: string }> = {
  dc: { strong: '전류 + 자기장 → 힘', rest: '자석 사이의 도선에 전류가 흐르면 힘을 받아요. 정류자와 브러시가 전류 방향을 바꿔 주어 계속 돌아요.' },
  bl: { strong: '코일은 가만히, 자석이 돈다', rest: '문지르는 브러시가 없어 닳지 않고 조용하며 오래 가요. 대신 전자 회로가 필요해요.' }
};

export const NOTE: Record<MotorKind, string> = {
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
