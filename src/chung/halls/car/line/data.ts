// 자동차관 — 조립 라인 구역 글(화면에 나오는 모든 글). 근거: docs/chung-text/car.md assembly-line, _fixes.md, chung-values C12.
// 공정 순서는 자동차 공장의 일반적인 순서를 단순하게 나타낸 것이다(포니 공장의 실제 기록이 아니다).
// 체험 속 「한 시간에 만드는 대수」는 화면 속 계산값이다(실제 공장 숫자가 아니다).

export type StepId = 'weld' | 'paint' | 'engine' | 'axle' | 'seat' | 'glass' | 'door' | 'wheel' | 'check';

export interface StepText {
  id: StepId;
  /** 칸 이름 */
  name: string;
  /** 부품 상자(단추) 이름 */
  part: string;
  /** 한 줄 일 설명 */
  job: string;
  /** 이 칸이 뒤 칸보다 먼저인 까닭(일반 원리) */
  why: string;
}

export const STEPS: StepText[] = [
  { id: 'weld', name: '차체 용접', part: '용접', job: '프레스로 찍은 철판을 용접해 차체 뼈대를 만들어요', why: '뼈대가 있어야 다른 것을 붙일 수 있어요' },
  { id: 'paint', name: '도장', part: '도장', job: '빈 차체에 색을 칠하고 말려요', why: '칠은 아무것도 달지 않은 빈 차체에 해야 구석까지 고르게 칠해져요' },
  { id: 'engine', name: '엔진·변속기', part: '엔진·변속기', job: '엔진과 변속기를 차체 아래에서 올려 달아요', why: '바닥이 비어 있을 때 아래에서 올려야 엔진이 들어갈 자리가 넓어요' },
  { id: 'axle', name: '추진축·뒤차축', part: '추진축·뒤차축', job: '엔진의 힘을 뒷바퀴로 보내는 추진축과 뒤차축을 이어요', why: '변속기가 먼저 있어야 추진축을 이을 수 있어요' },
  { id: 'seat', name: '좌석·내장', part: '좌석', job: '좌석과 계기판, 바닥 깔개를 넣어요', why: '문이 없을 때 넓은 문틈으로 넣어야 쉬워요' },
  { id: 'glass', name: '유리', part: '유리', job: '앞뒤 유리를 끼워요', why: '칠이 끝난 뒤에 끼워야 유리에 칠이 묻지 않아요' },
  { id: 'door', name: '문', part: '문', job: '문을 달고 여닫아 맞춰 봐요', why: '좌석·내장을 다 넣은 뒤에 문을 달아요' },
  { id: 'wheel', name: '바퀴', part: '바퀴', job: '차축에 바퀴 네 개를 달아요', why: '차축이 있어야 바퀴를 달 수 있어요' },
  { id: 'check', name: '검사', part: '점검', job: '전조등과 브레이크가 제대로 되는지 살펴요', why: '모든 부품이 붙은 뒤에 점검해야 빠진 것을 찾을 수 있어요' }
];

/** 특히 알려 줄 「순서가 틀린」 짝: [고른 부품][차가 있는 칸] → 한 줄 */
export const PAIR_WHY: Partial<Record<StepId, Partial<Record<StepId, string>>>> = {
  glass: { weld: '도장 전에 유리를 끼우면 유리에 칠이 묻어요', paint: '도장 전에 유리를 끼우면 유리에 칠이 묻어요' },
  seat: { weld: '도장 전에 좌석을 넣으면 좌석에 칠이 묻어요', paint: '도장 전에 좌석을 넣으면 좌석에 칠이 묻어요' },
  door: { seat: '좌석을 넣기 전에 문을 달면 좌석을 넣기 어려워요', engine: '좌석을 넣기 전에 문을 달면 좌석을 넣기 어려워요', axle: '좌석을 넣기 전에 문을 달면 좌석을 넣기 어려워요' },
  wheel: { engine: '차축이 없으면 바퀴를 달 곳이 없어요', axle: '차축이 없으면 바퀴를 달 곳이 없어요' },
  axle: { engine: '변속기가 없으면 추진축을 이을 곳이 없어요' },
  paint: {},
  check: {}
};

export const LINE_TEXT = {
  /** 방 안 큰 라인 모형 */
  room: {
    title: '조립 라인',
    groups: ['① 차체 용접', '② 도장', '③ 의장', '④ 검사'],
    groupNotes: ['철판을 이어 뼈대로', '빈 차체에 색 칠하기', '엔진·변속기·내장·유리·문·바퀴', '전조등·브레이크 점검'],
    flow: '흐르는 방향',
    simple: '자동차 공장의 일반적인 순서를 단순하게 나타냈어요',
    people: '사람 키 약 1.7 m',
    real: '실제 크기에 가깝게 만든 라인 한 토막'
  },
  station: {
    title: '조립 라인 체험',
    verb: '라인 돌리기',
    sign: '조립 라인',
    desc: [
      '차는 컨베이어(짐을 실어 나르는 흐르는 띠)를 따라 단계별로 완성돼요.',
      '차체 용접 → 도장 → 엔진과 변속기 올리기 → 바퀴·문·유리 → 검사 순서예요.',
      '1976년 1월 26일부터 포니의 계약을 받기 시작했고, 2월 29일부터 고객에게 출고됐어요.'
    ]
  },
  /** 벽 패널: 분업 */
  panel: {
    kicker: '분업의 원리',
    title: '혼자 다 만들기 ↔ 나눠 만들기',
    body: '한 사람이 차 한 대를 처음부터 끝까지 만들면 모든 일을 혼자 해야 해요. 일을 칸으로 나누면 칸마다 한 가지 일만 하므로 여러 차를 한꺼번에 만들 수 있어요. 대신 가장 오래 걸리는 칸이 라인의 빠르기를 정해요.',
    one: '한 사람이 다 만들기',
    split: '아홉 칸으로 나눠 만들기',
    oneNote: '한 대를 다 만들어야 다음 차를 시작해요',
    splitNote: '첫 차가 나온 뒤에는 한 칸 시간마다 한 대씩 나와요',
    time: '시간 →',
    made: '나온 차',
    jobs: '일',
    slow: '가장 느린 칸',
    slowNote: '이 칸보다 빨리 흐르면 일을 다 못 끝내요',
    simple: '단순하게 나타낸 도해예요'
  },
  /** 체험 */
  play: {
    title: '조립 라인 체험',
    intro: [
      '컨베이어를 따라 차체가 흘러가요. 차가 어느 칸에 들어오면 그 칸에 알맞은 부품(또는 작업)을 골라 끼워요.',
      '작업에는 시간이 걸려요. 차가 칸을 빠져나가기 전에 작업이 끝나야 해요. 차 세 대를 만들어 검사까지 보내 보세요.'
    ],
    pickLevel: '난이도',
    levels: ['쉬움', '보통'],
    levelNotes: ['컨베이어가 느리고, 지금 끼울 부품에 불이 들어와요.', '컨베이어를 더 빠르게 할 수 있고, 불이 들어오지 않아요.'],
    start: '라인 돌리기',
    demo: '시범 보기',
    again: '처음부터',
    menu: '처음 화면',
    simple: '자동차 공장의 일반적인 순서를 단순하게 나타냈어요.',
    calcNote: '체험 속 시간은 실제보다 10배 빠르게 흘러요. 한 시간에 만드는 대수는 이 체험 속 계산값이고, 실제 공장의 숫자가 아니에요.',
    keys: '숫자 키 1~9 또는 아래 부품 상자를 눌러 끼워요 · 끌어서 둘러보기',
    demoNote: '컴퓨터가 알맞은 때에 알맞은 부품을 끼워요.',
    speed: '컨베이어 빠르기',
    speedEnds: ['느리게', '빠르게'] as [string, string],
    rate: '한 시간에 만드는 대수(체험 계산값)',
    rateUnit: '대',
    colorLabel: '도장 색',
    colors: ['주황', '하늘', '노랑', '흰색'],
    trayTitle: '부품 상자',
    work: '작업 중',
    carN: (n: number) => `${n}번 차`,
    zoneEmpty: '작업 칸에 차가 없어요',
    noCar: '그 칸에 차가 없어요',
    tooEarly: (now: string) => `아직 「${now}」 차례예요`,
    tooLate: (step: string) => `「${step}」 칸을 이미 지나갔어요`,
    lateNote: '놓친 공정은 검사에서 걸려요',
    already: '이미 끼웠어요',
    busy: '그 칸은 지금 작업 중이에요',
    lock: '부품을 다시 내려놓는 중…',
    done: (step: string) => `${step} 끝!`,
    missed: (car: number, step: string) => `${car}번 차: 「${step}」 놓침`,
    slowCut: '칸을 빠져나가 작업을 다 못 끝냈어요',
    hintNow: (n: number, step: string) => `${n}번 칸 「${step}」에 차가 왔어요`,
    pass: '합격',
    fail: '불합격',
    passNote: '전조등·브레이크 모두 정상',
    failNote: (list: string) => `빠진 것: ${list}`,
    noCheck: '검사를 받지 못했어요',
    lights: '전조등 켜기',
    brake: '브레이크 밟기',
    wrong: '순서가 틀렸어요',
    step: (i: number) => `${i}번 칸`,
    progress: (done: number, total: number) => `완성 ${done} / ${total}`,
    result: {
      title: '세 대를 다 만들었어요',
      demoSub: '시범 보기 결과',
      sub: '라인 결과',
      pass: '합격',
      fail: '불합격',
      missedTitle: '놓친 공정',
      none: '없음',
      wrong: '순서가 틀린 고르기',
      rate: '빠르기로 셈한 한 시간 대수(체험 계산값)',
      tipFast: '컨베이어가 빠를수록 한 시간에 더 많이 만들 수 있지만, 칸 안에서 일을 끝낼 시간이 줄어요.',
      tipBalance: '가장 오래 걸리는 칸이 라인 빠르기를 정해요. 그래서 공장은 칸마다 일의 양을 고르게 나눠요(분업과 작업 시간의 균형).',
      drive: '완성한 포니로 시험 주행',
      noDrive: '합격한 차가 있어야 시험 주행을 할 수 있어요'
    },
    hud: {
      line: '라인',
      cars: '완성한 차',
      about: '약',
      speed: '빠르기',
      rate: '한 시간에',
      unit: '대',
      calc: '체험 계산값',
      demo: '시범 보기',
      hint: '힌트'
    }
  },
  /** 시험 주행 */
  drive: {
    title: '시험 주행',
    intro: ['완성한 포니를 공장 밖 곧은 시험로에서 몰아 봐요.', '끝에 있는 노란 정지 상자 안에 멈추면 시험 주행 끝이에요.'],
    keys: 'W·↑ 가속 · S·↓ 브레이크 · A·D·←·→ 조향',
    gas: '가속',
    brake: '브레이크',
    left: '왼쪽',
    right: '오른쪽',
    speed: '속도',
    kmh: 'km/h',
    dist: '정지 상자까지',
    m: 'm',
    goal: '정지 상자 안에 멈추세요',
    goStart: '가속 단추(또는 W)를 눌러 출발해요',
    braking: '브레이크!',
    offRoad: '길 밖으로 나갔어요 — 조향으로 돌아와요',
    stopOk: '정지 상자 안에 멈췄어요',
    stopShort: '정지 상자 앞에서 멈췄어요 — 조금 더 가요',
    stopOver: '정지 상자를 지나쳤어요',
    finish: '시험 주행 끝',
    resTop: '가장 빨랐던 속도',
    resStop: '정지 자리',
    resIn: '상자 안',
    resOut: '상자 밖',
    again: '다시 달리기',
    back: '조립 라인으로',
    note: '엔진의 힘은 변속기를 거쳐 추진축으로 뒷바퀴까지 가요(뒷바퀴 굴림). 이 체험에서는 변속을 자동으로 해요.',
    simple: '단순하게 나타낸 주행이에요.'
  }
};
