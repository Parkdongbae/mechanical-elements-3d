// 에어로켓 — 상수·글·예(미리 넣어 둔 설계)를 한곳에 모은다. 교실 장비에 맞게 여기만 고치면 된다.
// 값은 「그럴듯한 교실 값」이다. 화면에도 「계산으로 흉내 낸 값」이라고 밝힌다.

import type { Design, FinMat, FinShape, Fit, Launch, NoseShape, Pressure } from './types';

/** 발사관 바깥지름 = 몸통 안지름 cm(학교 실물 26 mm PVC 파이프) */
const DIA = 2.6;
/** 몸통 벽 면밀도 g/cm²(OHP 필름 한 겹 반 0.021 + 이면지 0.008 + 전기테이프 0.014) */
const BODY_SHEET = 0.0434;
/** 둘레 1 cm 를 한 바퀴 감은 테이프 띠 무게 g(꼬리 끝 띠·머리 붙임 띠) */
const TAIL_RING = 0.145;
const NOSE_RING = 0.072;

/** 계산 상수 */
export const K = {
  d: DIA,
  tubeLen: 30, // 발사관 길이 cm(미는 거리의 최대)
  bodyLin: Math.PI * DIA * BODY_SHEET, // 몸통 길이 1 cm 당 무게 g = 둘레 × 면밀도(26 mm 에서 약 0.35 g/cm)
  bodyFix: Math.PI * DIA * TAIL_RING, // 몸통 끝을 감은 테이프 g(꼬리 쪽, 약 1.2 g)
  film: 0.014, // OHP 필름 면밀도 g/cm²
  noseTape: Math.PI * DIA * NOSE_RING, // 머리 붙임 테이프 g(약 0.6 g)
  clayDensity: 1.6, // 클레이 밀도 g/cm³(머리 끝부터 안쪽을 채운다)
  finTape: 0.3, // 날개 한 장 붙임 테이프 g
  finDensity: { ohp: 0.014, paper: 0.03, foam: 0.012 } as Record<FinMat, number>,
  finThick: { ohp: 0.01, paper: 0.04, foam: 0.3 } as Record<FinMat, number>, // cm
  // 공력중심(배로우맨) — 머리 힘 계수
  cnNose: 2,
  // 항력계수(몸통 단면적 기준)
  cdFlat: 0.8,
  cdHemi: 0.4,
  skin: 0.004, // 몸통 겉면 마찰
  base: 0.12, // 꼬리 끝(밑면)
  finSkin: 0.008,
  finEdge: 0.9,
  cantK: 1.2,
  sideK: 1.1, // 받음각이 클 때 옆면 항력
  sideOnset: [8, 30] as [number, number], // 몸통 옆면 힘이 8° 부터 생기기 시작해 30° 에서 다 생긴다(작은 기울기는 배로우맨 값 그대로)
  finCapDeg: 20, // 날개 힘 계수가 더 커지지 않는 기울기
  finPlateK: 1.2, // 크게 기울었을 때 날개 평판 힘 계수
  // 발사
  pressure: { low: 100, mid: 160, high: 220 } as Record<Pressure, number>, // kPa(게이지)
  // 26 mm 몸통에 맞춘 값: 단면적이 22 mm 의 1.4 배라 미는 힘도 커져 효율을 낮추고, 꽉 감은 마찰도 같은 비율로 키웠다
  eff: { good: 0.68, tight: 0.8, loose: 0.31 } as Record<Fit, number>,
  fric0: { good: 2.4, tight: 17, loose: 0.6 } as Record<Fit, number>, // N
  fricPerCm: { good: 0, tight: 1.55, loose: 0 } as Record<Fit, number>, // N/cm
  // 비행
  rho: 1.2, // 공기 밀도 kg/m³
  g: 9.8,
  dt: 1 / 480,
  tMax: 20,
  padH: 0.35, // 발사관 끝 높이 m(대략)
  cantSide: 0.036, // 비뚤어진 날개가 옆으로 미는 힘 계수(날개 넓이·sin 비뚤어짐 당)
  cantPitch: 0.01, // 비뚤어진 날개가 머리를 숙이게 하는 돌림 편향 계수
  // 판정 띠(몸통 지름의 배수)
  bandLow: 0,
  bandGood: 1,
  bandOver: 3 // 26 mm 로 굵어져 같은 날개도 「지름의 배수」가 작아지므로 3.5 → 3 으로 낮췄다(22 mm 의 3.5 배와 거의 같은 길이)
};

export const NOSE_NAME: Record<NoseShape, string> = {
  flat: '없음(납작)',
  hemi: '반구',
  cone: '짧은 원뿔',
  longcone: '긴 원뿔',
  ogive: '둥근 뾰족'
};
/** 모양별 머리 길이 범위 cm(반구는 반지름으로 정해진다, 납작은 0) */
export const NOSE_RANGE: Record<NoseShape, [number, number]> = {
  flat: [0, 0],
  hemi: [DIA / 2, DIA / 2],
  cone: [2, 6],
  longcone: [6, 12],
  ogive: [3, 12]
};
export const FIN_SHAPE_NAME: Record<FinShape, string> = { tri: '세모', trap: '사다리꼴', rect: '네모' };
export const FIN_MAT_NAME: Record<FinMat, string> = { ohp: 'OHP 필름', paper: '두꺼운 종이', foam: '우드락' };
export const FIT_NAME: Record<Fit, string> = { tight: '꽉', good: '알맞게', loose: '느슨' };
/** 발로 펌프를 밟는 세기(계산에서는 압력 약·중·강 값을 그대로 쓴다) */
export const PRESSURE_NAME: Record<Pressure, string> = { low: '약하게', mid: '보통', high: '세게' };
export const FIN_COUNTS = [0, 2, 3, 4, 5, 6];

export const DEFAULT_DESIGN: Design = {
  bodyLen: 30,
  fit: 'good',
  nose: 'cone',
  noseLen: 6,
  clay: 0,
  finN: 3,
  finShape: 'trap',
  finSpan: 4,
  finRoot: 6,
  finPos: 0,
  finMat: 'ohp',
  finCant: 0
};
export const DEFAULT_LAUNCH: Launch = { angle: 45, pressure: 'mid', wind: 0 };

export interface Preset {
  key: 'nofin' | 'bigfin' | 'flat' | 'balanced';
  name: string;
  note: string;
  d: Partial<Design>;
}
export const PRESETS: Preset[] = [
  { key: 'nofin', name: '날개 없음', note: '날개가 없어 공력중심이 머리 쪽으로 가요.', d: { finN: 0, clay: 0, nose: 'cone', noseLen: 6 } },
  { key: 'bigfin', name: '날개가 너무 큼', note: '날개가 크면 곧게 날지만 무겁고 공기저항이 커요.', d: { finN: 3, finShape: 'trap', finSpan: 8, finRoot: 6, finMat: 'ohp', clay: 0, finPos: 0 } },
  { key: 'flat', name: '머리가 납작', note: '머리가 납작하면 공기저항이 커요.', d: { nose: 'flat', noseLen: 0, clay: 0 } },
  { key: 'balanced', name: '균형 잡힌 로켓', note: '무게중심이 공력중심보다 앞에 알맞게 있어요.', d: { bodyLen: 30, fit: 'good', nose: 'longcone', noseLen: 8, clay: 6, finN: 3, finShape: 'rect', finSpan: 2, finRoot: 10, finPos: 0, finMat: 'paper', finCant: 0 } }
];

export const VERDICT_TEXT = {
  unstable: '불안정(무게중심이 뒤)',
  marginal: '아슬아슬',
  good: '알맞음',
  over: '지나치게 안정(날개가 너무 큼)'
} as const;

/** 만들기 단계 */
export interface BuildStage {
  title: string;
  body: string[];
  mistake: string;
}
export const STAGES: BuildStage[] = [
  {
    title: '준비물',
    body: ['발사관(바깥지름 26 mm PVC 파이프), OHP 필름, 이면지, 전기테이프, 가위를 준비해요.', '머리와 날개는 OHP 필름이나 두꺼운 종이·우드락 같은 기술실 재료로 만들 수 있어요. 발사대는 삼발이 받침·발사관·호스·발 펌프로 되어 있어요.'],
    mistake: '자주 하는 실수: 발사관 굵기를 확인하지 않고 필름부터 잘라요.'
  },
  {
    title: '몸통 감기',
    body: ['발사관에 이면지를 먼저 감고, 그 위에 OHP 필름을 말아요.', '이면지가 틈을 만들어 주어 나중에 몸통이 발사관에서 잘 빠져요. 두 사람이 함께 잡고 해요.'],
    mistake: '자주 하는 실수: 이면지 없이 필름만 감아 발사관에 달라붙어요.'
  },
  {
    title: '테이프로 고정',
    body: ['전기테이프를 당기며 감아 필름을 고정해요.', '너무 꽉 감으면 발사관에서 안 빠지고, 느슨하면 공기가 새요. 제대로 됐는지는 머리를 붙인 뒤 발사대에서 확인해요.'],
    mistake: '자주 하는 실수: 너무 꽉 감아 마찰이 커서 발사가 안 돼요(반마다 1~2명).'
  },
  {
    title: '머리(노즈콘)',
    body: ['필름을 부채꼴로 잘라 말아서 원뿔을 만들고 몸통 앞에 붙여요.', '공기가 새지 않게 틈 없이 붙여요. 머리 모양이 공기저항(항력계수)을 바꿔요.'],
    mistake: '자주 하는 실수: 머리와 몸통 사이에 틈이 있어 공기가 새요.'
  },
  {
    title: '뽁 시험',
    body: ['머리까지 붙인 뒤, 발사대에 로켓을 끼우고 발로 펌프를 살짝 밟아 봐요. 뽁 소리가 나야 제대로 만든 거예요.', '머리에 틈이 있어도 공기가 새서 픽 소리가 나요. 아래에서 몸통 조임을 골라 밟아 보세요.'],
    mistake: '자주 하는 실수: 날개까지 다 붙인 뒤에 시험해서, 다시 감으려면 날개를 떼어야 해요.'
  },
  {
    title: '날개',
    body: ['날개 붙이는 쪽을 산·골로 접어 붙임면을 만들고, 몸통 뒤쪽에 같은 간격으로 붙여요.', '위에서 보면 날개 3 개는 120° 씩, 4 개는 90° 씩 벌어져 있어요.'],
    mistake: '자주 하는 실수: 날개를 비뚤게 붙여 로켓이 한쪽으로 휘어요.'
  },
  {
    title: '무게중심 찾기',
    body: ['로켓을 손가락(받침) 위에 올려 수평이 되는 자리를 찾아요. 그 자리가 무게중심이에요.', '무게중심은 공력중심보다 머리 쪽(앞)에 있어야 곧게 날아요.'],
    mistake: '자주 하는 실수: 무게중심이 너무 뒤에 있는데 그냥 발사해요.'
  },
  {
    title: '발사',
    body: ['발사관에 로켓을 끼우고 각도를 맞춰요.', '선생님 신호에 맞춰 한 사람씩, 발로 펌프를 힘껏 밟아 발사해요.'],
    mistake: '자주 하는 실수: 신호 전에 발사관 앞에 서 있어요.'
  }
];

/** 뽁 시험(발사대에 끼우고 펌프를 살짝 밟기) 결과 */
export const FIT_TEST: Record<Fit, { sound: string; text: string }> = {
  tight: { sound: '……', text: '소리가 거의 안 나고 로켓이 빠지지 않아요. 몸통이 발사관을 너무 꽉 물어 마찰이 커요 → 테이프를 조금 헐겁게 다시 감아 보세요.' },
  good: { sound: '뽁!', text: '뽁! 소리가 나며 쏙 빠지면 제대로 만든 거예요.' },
  loose: { sound: '픽…', text: '픽 소리만 나고 로켓이 힘없이 조금 올라와요. 몸통과 발사관 틈으로 공기가 새요 → 테이프를 다시 당겨 감아 보세요.' }
};

/** 진단 한마디 */
export const DIAG_TEXT: Record<string, string> = {
  stuck: '몸통이 너무 꽉 감겨 발사관에서 빠지지 않았어요. 테이프를 조금 느슨하게 다시 감거나 몸통을 짧게 해 보세요.',
  tumble: '무게중심이 공력중심보다 뒤에 있어 빙글빙글 돌았어요. 머리에 추를 달거나 날개를 키우거나 뒤로 옮겨 보세요.',
  wobble: '무게중심과 공력중심이 너무 가까워 흔들리며 날았어요. 추를 조금 달거나 날개를 조금 키워 보세요.',
  over: '날개가 커서 무겁고 공기저항이 커요. 조금 줄여도 곧게 날아요.',
  heavy: '머리 추가 무거워 출발 속도가 줄었어요. 이미 안정하니 추를 줄여 보세요.',
  leak: '몸통이 느슨해 공기가 샜어요. 테이프를 당기며 다시 감아 보세요.',
  tight: '몸통이 꽉 끼어 마찰 때문에 출발이 크게 느려졌어요.',
  flat: '머리가 납작해 공기저항이 커요. 원뿔 머리를 붙여 보세요.',
  steep: '각도가 너무 높아 위로만 갔어요. 각도를 낮춰 보세요.',
  shallow: '각도가 너무 낮아 금방 땅에 닿았어요. 각도를 높여 보세요.',
  cant: '날개가 비뚤어 한쪽으로 휘었어요. 날개를 곧게 다시 붙여 보세요.',
  twofin: '날개가 2 개라 한쪽 방향으로만 안정해요. 3 개 이상 붙여 보세요.',
  good: '곧게 잘 날았어요! 각도나 날개 크기를 조금씩 바꿔 더 멀리 보내 보세요.'
};

export const SIM_NOTE = '계산으로 흉내 낸 값이라 실제와 다를 수 있어요.';
export const SAFETY_NOTE = '안전: 선생님 신호에 맞춰 한 사람씩 발사해요.';

/** 도전 과제 문턱(26 mm 몸통 기준 — 기본 로켓 14.4 g·76.8 m 는 통과 못 함) */
export const TASK_M85 = 85; // m
export const TASK_LIGHT_G = 14; // g
export const TASK_LIGHT_M = 90; // m

/** 도전 과제 */
export interface Task {
  id: 'stable' | 'm85' | 'light90' | 'wind4';
  title: string;
  hint: string;
}
export const TASKS: Task[] = [
  { id: 'stable', title: '안정 여유를 「알맞음」으로 만들기', hint: '날개 없는 로켓은 추만으로 안정시키기 어려워요. 날개와 추를 함께 바꿔 보세요.' },
  { id: 'm85', title: `보통 세기·바람 없이 ${TASK_M85} m 넘기기`, hint: '기본 로켓은 80 m 가 안 돼요. 머리 모양과 날개 크기를 다듬어 공기저항을 줄여 보세요.' },
  { id: 'light90', title: `보통 세기·바람 없이 ${TASK_LIGHT_G} g 이하로 ${TASK_LIGHT_M} m 넘기기`, hint: '가볍고 공기저항이 작으면서도 곧게 나야 해요. 머리·날개 모양과 크기를 함께 다듬어 보세요.' },
  { id: 'wind4', title: '맞바람 4 m/s 에서 가장 멀리 가는 각도 찾기', hint: '바람을 맞바람 4 m/s 로 놓고 「각도 한꺼번에 시험」을 누른 뒤, 그 각도로 발사해 보세요. 바람이 없을 때와 각도가 달라요.' }
];

/** 3D 이름표·설명 */
export const PART_NAME = {
  nose: '머리(노즈콘)',
  body: '몸통',
  fins: '날개',
  cg: '무게중심',
  cp: '공력중심',
  tube: '발사관',
  clay: '머리 추'
} as const;
