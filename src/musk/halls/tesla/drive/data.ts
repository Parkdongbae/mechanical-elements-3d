// 테슬라 관 「운전 체험」 구역의 모든 글. 숫자·날짜는 docs/musk-facts.md 에서만(250kW·123kWh 등).
// 바탕 글: docs/musk-text/tesla.md 「drive-test」. 가속 성능 같은 수치는 사실 문서에 없으므로 쓰지 않고 상대 비교만 한다.

export type DriveCarId = 'model3' | 'modelY' | 'cybertruck';

export const DRIVE = {
  station: {
    title: '운전 체험',
    verb: '운전석에 앉기'
  },
  wall: {
    title: '시험 주행장',
    kicker: '운전 체험',
    body: '직선 가속 구간, 굽은 길, 언덕, 충전소가 있는 주행장이에요. 차종 세 가지를 골라 직접 몰아 봐요.'
  },
  mapLabels: { start: '출발', hill: '언덕', charge: '충전소', stop: '정지선', accel: '가속 구간' },

  intro: ['시험 주행장에서 직접 운전해요. 가속 페달에서 발을 떼면 회생 제동이 걸려 배터리가 채워져요.'],
  carLabel: '차종',
  cars: {
    model3: { name: '모델 3', drive: '후륜 1모터', short: '모델 3 · 1모터', note: '모터 1개가 뒷바퀴를 굴려요.' },
    modelY: { name: '모델 Y', drive: '듀얼 2모터', short: '모델 Y · 2모터', note: '앞·뒤 모터가 하나씩, 네 바퀴를 모두 굴려요.' },
    cybertruck: { name: '사이버트럭', drive: '사이버비스트 3모터', short: '사이버트럭 · 3모터', note: '앞 1개 + 뒤 2개. 뒷바퀴 좌우를 따로 굴려요. 배터리는 약 123kWh예요.' }
  } as Record<DriveCarId, { name: string; drive: string; short: string; note: string }>,
  accelMeter: '가속감(세 차 비교)',
  drivenLabel: { rear: '뒷바퀴 굴림', awd: '네 바퀴 굴림', tri: '앞 1 + 뒤 2 모터' },
  viewLabel: '시점',
  views: ['3인칭', '운전석'],
  missionLabel: '과제',
  free: '자유 주행',
  missions: [
    {
      title: '회생 제동으로 정지선에 서기',
      short: '정지선에 서기',
      goal: '초록 문을 시속 50km 넘게 지나고, 브레이크 없이 정지선 앞에 서요.',
      hint: '발을 떼는 때가 중요해요. 초록 막대는 지금 발을 떼면 설 자리예요.'
    },
    {
      title: '언덕 내려오며 배터리 채우기',
      short: '언덕 내려오기',
      goal: '가속 페달을 밟지 말고 언덕 아래 표지까지 내려가요.',
      hint: '내리막에서는 바퀴가 모터를 돌려 전기를 만들어요. 배터리 숫자를 지켜봐요.'
    },
    {
      title: '자동 운전 켜고 한 바퀴',
      short: '자동 운전 한 바퀴',
      goal: '자동 운전(감독형)으로 한 바퀴를 돌아요. 「앞 보기」가 뜨면 바로 확인해요.',
      hint: '감독형이라 켜 둔 동안에도 운전자가 늘 앞을 지켜봐야 해요.'
    }
  ],
  done: '✓',
  autopilot: { on: '자동 운전 켜기', off: '자동 운전 끄기', badge: '자동 운전(감독형)', key: 'Q' },
  reset: '처음 자리로',
  retry: '다시 하기',
  keysTitle: '조작',
  keys: ['W·↑ 가속  /  S·↓ 브레이크(멈춘 뒤 누르면 후진)', 'A·D·←→ 조향  /  C 시점  /  Q 자동 운전  /  F 앞 보기'],
  why: [
    '모터는 0rpm부터 큰 힘(토크)을 내요. 그래서 출발하자마자 빠르게 가속해요.',
    '가속 페달에서 발을 떼면 모터가 발전기가 되어 바퀴의 운동 에너지를 전기로 바꿔요.'
  ],
  chargeNote: '슈퍼차저(V3·V4)는 최대 250kW 직류 급속 충전을 해요. 체험에서는 빨리 감아 보여 줘요.',

  // ── 계기판 ──
  hud: {
    kmh: 'km/h',
    battery: '배터리',
    regen: '회생',
    use: '소비',
    power: '순간 전력',
    gearD: 'D',
    gearR: 'R',
    gearP: 'P',
    toLine: '정지선까지',
    toGate: '초록 문까지',
    m: 'm',
    charging: '충전 중 · 빨리 감기',
    full: '배터리가 가득 찼어요',
    chargeHint: '충전기 앞에 차 뒤 왼쪽(충전구)을 대고 멈춰요',
    eyesTitle: '앞 보기',
    eyesBtn: '앞을 보고 있어요 (F)',
    eyesWarn: '도로를 보세요!',
    apOff: '자동 운전이 꺼졌어요',
    offTrack: '주행장 밖으로는 못 나가요',
    rail: '쾅! 부딪혔어요. 속도가 줄었어요',
    gained: '회생으로 되찾은 전기',
    lap: '한 바퀴',
    pedalGo: '가속',
    pedalBrake: '브레이크',
    menu: '메뉴',
    motorMark: 'M',
    flowUse: '배터리 → 모터 → 바퀴',
    flowRegen: '바퀴 → 모터 → 배터리',
    flowCharge: '충전기 → 배터리',
    apNeedRoad: '자동 운전은 도로 위에서 켤 수 있어요',
    apOn: '자동 운전을 켰어요. 앞을 계속 지켜봐요.'
  },

  // ── 과제 결과 ──
  m1: {
    slow: '초록 문을 시속 50km 넘게 지나야 해요.',
    req: '초록 문을 시속 50km 넘게 지나요',
    early2: (m: number): string => `정지선 ${m}m 앞에 멈췄어요.`,
    braked: '브레이크를 밟았어요. 회생 제동만으로 서 봐요.',
    passed: '정지선을 지나쳤어요. 조금 더 일찍 발을 떼 봐요.',
    early: '정지선보다 너무 앞에 멈췄어요. 조금 더 늦게 발을 떼 봐요.',
    ok: '성공! 브레이크 없이 회생 제동만으로 정지선에 섰어요.',
    okNote: '멈추는 동안 바퀴의 운동 에너지가 전기로 바뀌어 배터리로 돌아갔어요.'
  },
  m2: {
    pressed: '가속 페달을 밟았어요. 발을 뗀 채로 내려가 봐요.',
    stopped: '차가 멈췄어요. 다시 해 봐요.',
    ok: '성공! 언덕을 내려오는 동안 배터리가 늘었어요.',
    okNote: '내리막에서 중력이 차를 끌어내리면, 바퀴가 모터를 돌려 전기를 만들어요.',
    brakeNote: '브레이크를 밟은 만큼은 열로 사라졌어요.'
  },
  m3: {
    start: '자동 운전을 켰어요. 「앞 보기」가 뜨면 바로 확인해요.',
    steer: '운전대를 돌려 자동 운전이 꺼졌어요.',
    brake: '브레이크를 밟아 자동 운전이 꺼졌어요.',
    eyes: '앞 보기를 확인하지 않아 자동 운전이 꺼졌어요.',
    off: '자동 운전을 껐어요.',
    ok: '성공! 자동 운전으로 한 바퀴를 돌았어요.',
    okNote: '감독형 자동 운전은 흔히 2단계로 분류돼요. 운전자가 늘 앞을 지켜봐야 해요.',
    count: (n: number): string => `앞 보기 확인 ${n}번`
  },

  // ── 주행장 표지 ──
  signs: {
    start: '출발 · 도착',
    gate: '가속 구간 끝',
    stop: '정지선',
    hill: '언덕',
    hillEnd: '언덕 아래',
    charge: '충전소',
    stand: '테슬라 시험 주행장',
    center: '시험 센터'
  }
};
