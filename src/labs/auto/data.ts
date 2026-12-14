// 자율주행 0~5단계 — 화면에 싣는 글(사실·숫자는 docs/musk-facts.md A절만).

export type Who = 'human' | 'system';

export interface LevelDef {
  n: number;
  ko: string;
  en: string;
  /** A절 표 그대로(한눈에 비교) */
  drive: string;
  monitor: string;
  fallback: string;
  odd: string;
  example: string;
  /** 「누가 하나요?」 표 칠하기 */
  who: { steer: Who; speed: Who; monitor: Who; fallback: Who };
  whoNote: { steer?: string; speed?: string; monitor?: string; fallback?: string };
  oddShort: string;
  body: string;
  tryIt: string;
}

export const LEVELS: LevelDef[] = [
  {
    n: 0,
    ko: '자동화 없음',
    en: 'No Driving Automation',
    drive: '사람',
    monitor: '사람',
    fallback: '사람',
    odd: '—',
    example: '경고음, 긴급 자동 제동만 있는 차',
    who: { steer: 'human', speed: 'human', monitor: 'human', fallback: 'human' },
    whoNote: {},
    oddShort: '—',
    body: '운전대와 속도를 모두 내가 맡아요. 시스템은 위험할 때 경고음을 내고, 부딪히기 직전에만 잠깐 끼어들어 긴급 자동 제동을 해요.',
    tryIt: 'A/D(←→)로 운전대를 돌리고 W/S(↑↓)로 가속·브레이크를 해요. 굽은 길에서는 운전대를 직접 돌려야 해요.'
  },
  {
    n: 1,
    ko: '운전자 보조',
    en: 'Driver Assistance',
    drive: '조향 또는 속도 중 하나만 시스템',
    monitor: '사람',
    fallback: '사람',
    odd: '제한 있음',
    example: '앞차 간격 유지(어댑티브 크루즈) 또는 차로 유지 보조',
    who: { steer: 'human', speed: 'human', monitor: 'human', fallback: 'human' },
    whoNote: {},
    oddShort: '제한 있음',
    body: '시스템이 조향 또는 속도 중 하나만 도와요. 「간격 유지」를 켜면 속도는 알아서 맞추지만 운전대는 내가 돌려야 하고, 「차로 유지」를 켜면 그 반대예요.',
    tryIt: '「간격 유지」만 켜고 굽은 길에서 운전대를 그대로 두어 보세요. 차로를 벗어나요.'
  },
  {
    n: 2,
    ko: '부분 자동화',
    en: 'Partial Driving Automation',
    drive: '조향과 속도 둘 다 시스템',
    monitor: '사람',
    fallback: '사람',
    odd: '제한 있음',
    example: '고속도로 주행 보조',
    who: { steer: 'system', speed: 'system', monitor: 'human', fallback: 'human' },
    whoNote: {},
    oddShort: '제한 있음',
    body: '조향과 속도를 둘 다 시스템이 맡지만, 운전자는 여전히 나예요. 손은 잠깐 놓아도 눈은 늘 도로를 보고 있어야 하고, 시스템이 못 가는 곳(공사 구간 등)에서는 내가 운전해요.',
    tryIt: '「휴대폰 보기」로 한눈을 팔아 보세요. 경고가 뜨고, 계속 무시하면 기능이 꺼져요.'
  },
  {
    n: 3,
    ko: '조건부 자동화',
    en: 'Conditional Driving Automation',
    drive: '시스템',
    monitor: '시스템',
    fallback: '사람(시스템이 요청하면 넘겨받음)',
    odd: '제한 있음',
    example: '메르세데스 드라이브 파일럿(독일 고속도로, 최고 시속 95 km)',
    who: { steer: 'system', speed: 'system', monitor: 'system', fallback: 'human' },
    whoNote: { fallback: '요청하면 넘겨받음' },
    oddShort: '고속 직선 구간만',
    body: '작동 구역(이 실험에서는 고속 직선 구간) 안에서는 시스템이 운전과 주변 감시를 모두 해요. 휴대폰을 봐도 되지만 「넘겨받으세요」가 뜨면 곧 운전대를 잡아야 해요. 넘겨받을 준비는 늘 하고 있어야 해요(잠들면 안 돼요).',
    tryIt: '작동 구역에서 「공사 구간」을 일으키고, 「넘겨받으세요」가 뜨면 정해진 시간(이 실험에서는 10초) 안에 스페이스(운전대 잡기)를 눌러 보세요.'
  },
  {
    n: 4,
    ko: '고도 자동화',
    en: 'High Driving Automation',
    drive: '시스템',
    monitor: '시스템',
    fallback: '시스템(스스로 안전한 곳에 멈춤)',
    odd: '제한 있음',
    example: '웨이모 로보택시(허가 구역 안)',
    who: { steer: 'system', speed: 'system', monitor: 'system', fallback: 'system' },
    whoNote: { fallback: '스스로 안전한 곳에 멈춤' },
    oddShort: '허가 구역 안만',
    body: '허가 구역(지도의 초록 테두리) 안에서는 사람이 아무것도 하지 않아도 돼요. 문제가 생기면 사람에게 넘기지 않고 스스로 안전한 곳에 멈춰요. 구역 밖으로는 갈 수 없어요.',
    tryIt: '목적지로 「공항(구역 밖)」을 골라 보세요. 「비·안개」도 일으켜 보세요.'
  },
  {
    n: 5,
    ko: '완전 자동화',
    en: 'Full Driving Automation',
    drive: '시스템',
    monitor: '시스템',
    fallback: '시스템',
    odd: '제한 없음',
    example: '아직 실제로 쓰이는 예 없음',
    who: { steer: 'system', speed: 'system', monitor: 'system', fallback: 'system' },
    whoNote: {},
    oddShort: '제한 없음',
    body: '어떤 길, 어떤 조건에서든 시스템이 모두 운전해요. 그래서 운전대와 페달이 필요 없어요. 하지만 아직 실제로 쓰이는 예는 없어요 — 이 차는 상상 속의 차예요.',
    tryIt: '「공사 구간」이나 「비·안개」를 일으켜도 스스로 지나가요.'
  }
];

/** 운전 키(W·S·A·D 와 방향키가 같은 일을 한다) — 화면 안내·경고에 쓰는 글 */
export const KEYS = {
  /** 운전 단추 아래 한 줄 안내 */
  guide: 'W 가속 · S 브레이크 · A/D 조향',
  guideSub: '방향키 ↑↓←→ 도 돼요',
  /** 화면 단추 아래 작은 글자 */
  btn: { left: 'A ←', up: 'W ↑', down: 'S ↓', right: 'D →' },
  steer: 'A/D(←→)',
  up: 'W(↑)',
  brake: 'S(↓)',
  goText: 'W(↑) 를 눌러 출발해 보세요',
  goSub: 'A/D 조향 · W 가속 · S 브레이크 (방향키도 돼요)',
  /** 시스템이 속도를 맞추는데 W 를 눌렀을 때 */
  upL1acc: '간격 유지가 속도를 맞추고 있어요 — S(브레이크)를 밟으면 간격 유지가 꺼져요',
  upL2: '2단계: 속도는 시스템이 맞춰요 — S(브레이크)를 밟으면 주행 보조가 꺼지고 내가 운전해요',
  upL3: '3단계: 지금은 시스템이 운전해요 — A/D(운전대)·S(브레이크)나 스페이스로 넘겨받아요',
  upMrm: '시스템이 차를 멈추는 중이에요 — 스페이스(운전대 잡기)로 다시 운전해요'
};

export const NOTES: string[] = [
  '단계는 차 한 대가 아니라 기능 하나하나에 붙어요. 「2.5단계」 같은 것은 표준에 없어요.',
  '0~2단계는 내가 운전자예요. 시스템은 돕기만 하니 눈은 늘 도로에!',
  '테슬라 FSD(감독형)는 운전자가 계속 지켜봐야 해서 흔히 2단계로 분류돼요.',
  '센서 구성은 회사마다 달라요. 카메라만 쓰는 회사도, 라이다를 함께 쓰는 회사도 있어요.',
  '긴급 자동 제동은 잠깐 끼어드는 안전 기능이라 0단계 차에도 있을 수 있어요.'
];

export const COMPARE_FOOT = 'SAE J3016 기준 · 2026년 12월 기준';

export type EventId = 'brake' | 'ped' | 'cutin' | 'work' | 'rain';
export const EVENTS: { id: EventId; name: string }[] = [
  { id: 'brake', name: '앞차 급정거' },
  { id: 'ped', name: '보행자 건너기' },
  { id: 'cutin', name: '끼어들기' },
  { id: 'work', name: '공사 구간' },
  { id: 'rain', name: '비·안개' }
];

export interface Dest {
  id: string;
  name: string;
  inside: boolean;
  /** 순환 도로 위 위치(안쪽 목적지만) */
  s?: number;
  /** 지도 위치(월드 x, z) */
  x: number;
  z: number;
}

export const DESTS: Dest[] = [
  { id: 'park', name: '공원', inside: true, s: 575, x: 0, z: 0 },
  { id: 'lib', name: '도서관', inside: true, s: 905, x: 0, z: 0 },
  { id: 'market', name: '시장', inside: true, s: 1075, x: 0, z: 0 },
  { id: 'airport', name: '공항(구역 밖)', inside: false, x: -100, z: -330 },
  { id: 'hill', name: '전망대(구역 밖)', inside: false, x: 100, z: -330 }
];

export interface TaskDef {
  id: string;
  title: string;
  text: string;
}

export const TASKS: TaskDef[] = [
  { id: 'l1curve', title: '1단계 — 간격 유지만 켜고 굽은 길 지나기', text: '1단계에서 「간격 유지」만 켜고, 운전대는 직접 돌려(A/D 또는 ←→) 굽은 길을 차로 안에서 끝까지 지나 보세요.' },
  { id: 'brake02', title: '급정거를 0단계와 2단계로 비교하기', text: '「앞차 급정거」를 0단계에서 한 번, 2단계에서 한 번 일으켜 보세요. 누가 브레이크를 밟는지 비교해요.' },
  { id: 'l2eyes', title: '2단계 — 경고를 받고 다시 앞 보기', text: '2단계에서 「휴대폰 보기」를 누르고, 경고가 뜨면 스페이스(앞 보기)로 다시 앞을 보세요.' },
  { id: 'l3tor', title: '3단계 — 10초 안에 넘겨받기', text: '3단계 작동 구역에서 「공사 구간」을 일으키고, 「넘겨받으세요」가 뜨면 정해진 시간(이 실험에서는 10초) 안에 스페이스(운전대 잡기)를 누르세요.' },
  { id: 'l4out', title: '4단계 — 구역 밖 목적지 골라 보기', text: '4단계에서 목적지로 「공항(구역 밖)」을 골라 보세요. 차가 어떻게 답하나요?' },
  { id: 'rain34', title: '비·안개를 3단계와 4단계로 비교하기', text: '「비·안개」를 3단계(작동 구역 안)와 4단계에서 한 번씩 일으켜, 누가 대응하는지 비교해요.' }
];

export const SENSORS: { id: 'cam' | 'radar' | 'lidar' | 'sonar'; name: string; color: string; note: string }[] = [
  { id: 'cam', name: '카메라', color: '#3d9bff', note: '색·글자·차선을 봐요' },
  { id: 'radar', name: '레이더', color: '#b06bff', note: '멀리, 속도까지 — 비에 강해요' },
  { id: 'lidar', name: '라이다', color: '#20c7b5', note: '빛으로 거리 점을 찍어요' },
  { id: 'sonar', name: '초음파', color: '#f0a020', note: '아주 가까운 곳(주차)' }
];
