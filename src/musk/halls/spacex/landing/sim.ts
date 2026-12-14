// 귀환·착륙 체험의 2차원 평면 물리(옆 x, 높이 y, 기울기 th) + 자동 조종(컴퓨터 시범).
// three·DOM 을 쓰지 않는다(노드 24 에서 이 파일을 바로 import 해 자동 조종·흉내 조종을 수천 번 돌려 조작감을 맞췄다).
// 단순화한 체험용 수치다 — 실제 로켓의 값이 아니다(화면에도 그렇게 밝힌다).
// 기울기 th: 0 = 똑바로 섬, + 면 꼭대기가 +x 쪽으로 기움(라디안). 우주선 벨리 플롭은 th ≈ +90°(배가 아래).

export type MissionId = 'falcon' | 'booster' | 'ship';
export type Level = 0 | 1 | 2; // 쉬움·보통·어려움
export type FailReason = 'fast' | 'tilt' | 'fuel' | 'miss';
export type Phase = 'belly' | 'flip' | 'powered' | 'done';

export interface Tol {
  /** 착지(포획) 때 허용 속도 m/s */
  v: number;
  /** 허용 기울기(도) */
  tilt: number;
  /** 포획 허용 옆 오차 m(착륙은 갑판 너비로 판정) */
  dx: number;
}

export interface MissionSpec {
  id: MissionId;
  /** 로켓 길이 m(그림 비례) */
  length: number;
  diameter: number;
  /** 시작 상태 */
  x0: number;
  y0: number;
  vx0: number;
  vy0: number;
  th0: number;
  /** 목표: 착륙이면 갑판 높이, 포획이면 「팔 높이 − 포획 핀 높이」(= 붙잡힐 때 로켓 바닥 높이) */
  targetY: number;
  /** 착륙 갑판 반너비(옆으로 이 안이면 갑판 위) */
  deckHalf: number;
  /** 포획: 탑 팔 높이와 로켓 바닥에서 핀까지 */
  armY: number;
  pinOffset: number;
  /** 땅·바다 높이(여기에 닿으면 끝) */
  groundY: number;
  /** 연료가 가득일 때 추력/무게 비 */
  twr: number;
  /** 연료 질량(빈 기체 = 1 에 대한 비) */
  fuelMass: number;
  /** 최대 추력으로 1초에 쓰는 연료(가득 = 1) */
  burn: number;
  /** 끝속도(공기저항): 똑바로 떨어질 때·배를 아래로 떨어질 때 m/s */
  vtAxial: number;
  vtBelly: number;
  /** 재진입 연소 구간(이 높이 사이에서는 엔진 여러 기 = 추력 배수) */
  entry?: { top: number; bottom: number; mult: number };
  /** 착륙 다리를 펴는 높이(목표 위) */
  legsAt: number;
  tol: [Tol, Tol, Tol];
}

export const G = 9.8;

export const MISSIONS: Record<MissionId, MissionSpec> = {
  falcon: {
    id: 'falcon', length: 47, diameter: 3.7,
    x0: -230, y0: 2300, vx0: 16, vy0: -150, th0: 0.05,
    targetY: 0, deckHalf: 44, armY: 0, pinOffset: 0, groundY: -5,
    twr: 2.2, fuelMass: 0.55, burn: 0.058,
    vtAxial: 92, vtBelly: 60,
    entry: { top: 1900, bottom: 1250, mult: 3 },
    legsAt: 260,
    tol: [
      { v: 9, tilt: 14, dx: 44 },
      { v: 6, tilt: 8, dx: 44 },
      { v: 4.5, tilt: 6, dx: 44 }
    ]
  },
  booster: {
    id: 'booster', length: 71, diameter: 9,
    x0: 210, y0: 1500, vx0: -10, vy0: -110, th0: -0.04,
    targetY: 39, deckHalf: 0, armY: 105, pinOffset: 66, groundY: 0,
    twr: 2.0, fuelMass: 0.5, burn: 0.07,
    vtAxial: 85, vtBelly: 55,
    legsAt: 0,
    tol: [
      { v: 8, tilt: 11, dx: 6 },
      { v: 6.5, tilt: 8, dx: 4.5 },
      { v: 4, tilt: 5, dx: 2.4 }
    ]
  },
  ship: {
    id: 'ship', length: 52, diameter: 9,
    x0: -300, y0: 1900, vx0: 22, vy0: -66, th0: Math.PI / 2,
    targetY: 66, deckHalf: 0, armY: 105, pinOffset: 39, groundY: 0,
    twr: 2.6, fuelMass: 0.45, burn: 0.075,
    vtAxial: 90, vtBelly: 62,
    legsAt: 0,
    tol: [
      { v: 8, tilt: 11, dx: 6 },
      { v: 6.5, tilt: 8, dx: 4.5 },
      { v: 4, tilt: 5, dx: 2.4 }
    ]
  }
};

export interface Input {
  /** 좌우 기울기 -1~1(+ 면 오른쪽) */
  tilt: number;
  /** 추력 0~1(우주선 벨리 플롭 중에는 0 보다 크면 플립 시작) */
  thrust: number;
}

export interface Result {
  ok: boolean;
  reason?: FailReason;
  /** 닿을 때 속도·기울기(도)·옆 오차 */
  v: number;
  tilt: number;
  dx: number;
  fuel: number;
  time: number;
  /** 바다에 빠짐 / 탑에 부딪힘 같은 그림용 */
  where: 'deck' | 'sea' | 'ground' | 'arms' | 'mount' | 'air';
}

export interface State {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  th: number;
  om: number;
  fuel: number;
  /** 실제 추력(0~1) — 명령을 천천히 따라간다 */
  throttle: number;
  /** 지금 켜진 엔진 배수(재진입 연소 = 여러 기) */
  mult: number;
  phase: Phase;
  flipT: number;
  legs: number;
  /** 바람(어려움) */
  wind: number;
  result: Result | null;
  /** 이번 프레임에 일어난 일(그림·소리용) */
  events: string[];
}

export function initState(m: MissionSpec, level: Level = 1): State {
  // 쉬움은 목표 가까이에서, 어려움은 멀리서 시작
  const k = [0.4, 0.75, 1][level] ?? 1;
  return {
    t: 0, x: m.x0 * k, y: m.y0, vx: m.vx0 * k, vy: m.vy0, th: m.th0, om: 0,
    fuel: 1, throttle: 0, mult: 1, phase: m.id === 'ship' ? 'belly' : 'powered', flipT: 0,
    legs: 0, wind: 0, result: null, events: []
  };
}

const deg = (r: number): number => (r * 180) / Math.PI;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** 기울기에 따른 옆 공기힘 모양: 0°·90° 근처에서 기울기에 비례(sin 4θ / 4) */
const latShape = (th: number): number => Math.sin(4 * th) / 4;
const LAT = 0.0026;
const FLIP_TIME = 2.8;
const WIND_PUSH = 0.25;
const SHIP_MIN_THROTTLE = 0.2;
const THR_UP = 3.2;
const THR_DOWN = 4.5;
/** 난이도별 연료 쓰는 배율 */
const BURN_K = [0.7, 0.75, 0.9] as const;

/** 쉬움: 단추를 끝까지 눌렀을 때 기우는 각(땅 가까이에서는 작게) */
export function easyLimit(m: MissionSpec, s: State): number {
  if (s.phase === 'belly') return 0.42;
  return 0.14 + 0.28 * clamp((heightToGo(m, s) - 40) / 300, 0, 1);
}

/** 「플립 준비」 신호가 뜨는 여유(플립 높이 위 m) */
export const FLIP_SOON = 260;

/** 우주선 벨리 플롭: 지금 속도로 뒤집고 멈추는 데 필요한 높이 + 여유(이보다 낮으면 「지금 플립!」) */
export function flipHeight(m: MissionSpec, s: State): number {
  const aT = thrustAcc(m, s);
  return (s.vy * s.vy) / (2 * (aT * 0.62 - G)) + 160;
}

/** 지금 높이에서 켤 수 있는 엔진 배수 */
export function engineMult(m: MissionSpec, s: State): number {
  if (m.entry && s.y < m.entry.top && s.y > m.entry.bottom) return m.entry.mult;
  return 1;
}

/** 기체 질량(빈 기체 = 1) */
export const mass = (m: MissionSpec, s: State): number => 1 + m.fuelMass * s.fuel;
/** 추력 1(한 기 최대)일 때 가속도 */
export const thrustAcc = (m: MissionSpec, s: State): number => (m.twr * G * (1 + m.fuelMass)) / mass(m, s);

/** 목표까지 높이(착륙 = 갑판 위, 포획 = 핀이 팔에 닿기까지) */
export function heightToGo(m: MissionSpec, s: State): number {
  return s.y - m.targetY;
}

/** 한 걸음(dt 초). level 에 따라 자세 안정·바람이 다르다 */
export function step(m: MissionSpec, s: State, inp: Input, level: Level, dt: number): void {
  s.events.length = 0;
  if (s.result) return;
  s.t += dt;
  const base = s.phase === 'belly' ? Math.PI / 2 : 0;
  const u = clamp(inp.tilt, -1, 1);

  // ── 추력 명령
  let cmd = clamp(inp.thrust, 0, 1);
  if (s.phase === 'belly') {
    // 쉬움·보통: 「플립 준비」 신호 전(너무 높은 곳)에 누른 추력은 무시한다(일찍 뒤집으면 연료가 모자라 반드시 실패하므로)
    const early = level <= 1 && heightToGo(m, s) > flipHeight(m, s) + FLIP_SOON;
    if (cmd > 0.05 && s.fuel > 0 && !early) {
      s.phase = 'flip';
      s.flipT = 0;
      s.events.push('flip');
    }
    cmd = 0;
  }
  if (s.phase === 'flip') cmd = 1;
  // 쉬움·보통: 땅 가까이에서 추력을 누르고 있으면 컴퓨터가 알맞게 줄여 준다(위로 튀거나 쿵 하지 않게)
  if (level <= 1 && s.phase === 'powered' && cmd > 0) cmd = Math.min(cmd, assistThrottle(m, s, level));
  // 우주선: 플립 뒤에는 엔진을 끄지 않는다(다시 켜기 어려움) → 너무 높이서 뒤집으면 연료가 모자란다
  if (m.id === 'ship' && s.phase === 'powered') cmd = Math.max(cmd, SHIP_MIN_THROTTLE);
  if (s.fuel <= 0) cmd = 0;
  // 추력은 단추를 누른 만큼 서서히 오르고 서서히 내려간다(누르고 떼기만으로도 세기를 고를 수 있게)
  const up = s.phase === 'flip' ? 6 : THR_UP;
  s.throttle += clamp(cmd - s.throttle, -THR_DOWN * dt, up * dt);
  if (s.fuel <= 0) s.throttle = 0;
  const mult = engineMult(m, s);
  if (mult !== s.mult) {
    s.events.push(mult > s.mult ? 'engines+' : 'engines-');
    s.mult = mult;
  }
  // 쉬움·보통은 연료를 덜 쓴다(처음 하는 사람이 머뭇거리며 공중에 떠 있어도 남게)
  const burnNow = s.throttle * mult * m.burn * BURN_K[level] * dt;
  if (burnNow > 0) {
    const before = s.fuel;
    s.fuel = Math.max(0, s.fuel - burnNow);
    if (before > 0 && s.fuel <= 0) s.events.push('empty');
  }

  // ── 자세
  if (s.phase === 'flip') {
    s.flipT += dt;
    const k = Math.min(1, s.flipT / FLIP_TIME);
    // 90° → 살짝 넘었다가(-6°) 0° 로: 부드러운 곡선
    const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
    const over = 0.25 * k * k * Math.sin(Math.PI * k);
    const thT = (Math.PI / 2) * (1 - e) - over;
    s.om = (thT - s.th) / Math.max(dt, 1e-3);
    s.th = thT;
    if (k >= 1) {
      s.phase = 'powered';
      s.th = 0;
      s.om = 0;
      s.events.push('flipped');
    }
  } else {
    let alpha: number;
    const off = s.th - base;
    if (level === 0) {
      // 쉬움: 누르는 만큼만 기울고 놓으면 저절로 똑바로(자동 안정)
      // 땅 가까이에서는 덜 기울고, 손을 떼면 옆으로 미끄러지는 것도 스스로 줄인다
      const lim = easyLimit(m, s);
      // 포획(팔 사이)은 목표가 좁다 → 손을 떼면 탑 쪽으로도 천천히 맞춰 준다
      const aim = m.pinOffset > 0 && heightToGo(m, s) < 400 ? -s.x * 0.004 : 0;
      const hold = Math.abs(u) < 0.1 && s.phase !== 'belly' ? clamp(-s.vx * 0.012 + aim, -0.1, 0.1) : 0;
      const want = u * lim + hold;
      alpha = 7 * (want - off) - 5 * s.om;
    } else if (level === 1) {
      // 보통: 누르는 동안 일정한 빠르기로 기울고, 떼면 그 자리에 멈춘다(조금씩 되돌아옴)
      // 땅(팔) 가까이에서는 손을 떼면 더 빨리 똑바로 돌아온다(보조)
      // 손을 떼고 있으면 옆으로 미끄러지는 것도 조금씩 줄여 준다(쉬움보다 약하게)
      const near = s.phase === 'powered' ? clamp((250 - heightToGo(m, s)) / 200, 0, 1) : 0;
      const back = 0.3 + 1.7 * near;
      const free = Math.abs(u) < 0.1;
      const hold = free ? clamp(-s.vx * 0.008 * near, -0.06, 0.06) : 0;
      // 기울기 제한(보조): 같은 쪽으로 계속 누르고 있어도 쉬움 한계보다 조금 더 기울면 멈춘다
      const lim = easyLimit(m, s) + 0.05;
      const room = u * off > 0 ? clamp(1 - Math.abs(off) / lim, 0, 1) : 1;
      alpha = 5 * (u * 0.4 * room - s.om) - back * (off - hold) * (free ? 1 : 0.3);
    } else {
      s.wind = 0.9 * Math.sin(s.t * 0.33 + 0.7) + 0.6 * Math.sin(s.t * 0.81 + 2.1);
      alpha = u * 1.4 - 1.0 * s.om - 0.25 * off + s.wind * 0.12;
    }
    s.om += alpha * dt;
    s.th += s.om * dt;
  }

  // ── 힘
  const vv = Math.hypot(s.vx, s.vy);
  const c = Math.cos(s.th);
  const sn = Math.sin(s.th);
  const vt2inv = (c * c) / (m.vtAxial * m.vtAxial) + (sn * sn) / (m.vtBelly * m.vtBelly);
  const mref = 1 + m.fuelMass; // 저항은 가득 찬 기체 기준 — 가벼워지면 더 잘 느려진다
  const dragK = (G * vt2inv * mref) / mass(m, s);
  let ax = -dragK * vv * s.vx;
  let ay = -G - dragK * vv * s.vy;
  // 기울면 옆으로 미끄러짐(그리드 핀·몸체·플랩이 받는 공기힘)
  ax += LAT * vv * vv * latShape(s.th) * (s.phase === 'belly' ? 1.5 : 1);
  const T = s.throttle * mult * thrustAcc(m, s);
  // 플립 중에는 엔진을 꺾어(짐벌) 옆으로 밀리는 힘을 줄인다
  ax += T * sn * (s.phase === 'flip' ? 0.2 : 1);
  ay += T * c;
  if (level === 2) ax += s.wind * WIND_PUSH;
  s.vx += ax * dt;
  s.vy += ay * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // ── 착륙 다리
  if (m.legsAt > 0 && s.y - m.targetY < m.legsAt) {
    if (s.legs === 0) s.events.push('legs');
    s.legs = Math.min(1, s.legs + dt / 1.6);
  }

  // ── 너무 기울어 부서짐(위아래가 뒤집힘)
  if (s.phase !== 'flip' && Math.abs(s.th - base) > 1.45) {
    finish(s, m, level, false, 'tilt', 'air');
    return;
  }

  // ── 닿음 판정
  const tol = m.tol[level];
  if (m.id === 'falcon') {
    if (s.y <= m.targetY && Math.abs(s.x) <= m.deckHalf) {
      s.y = m.targetY;
      const vImpact = Math.hypot(s.vx, s.vy);
      const tiltD = Math.abs(deg(s.th));
      if (Math.abs(s.vy) <= tol.v && Math.abs(s.vx) <= tol.v && tiltD <= tol.tilt && s.legs > 0.95) finish(s, m, level, true, undefined, 'deck', vImpact);
      else finish(s, m, level, false, s.fuel <= 0 ? 'fuel' : tiltD > tol.tilt && Math.abs(s.vy) <= tol.v ? 'tilt' : 'fast', 'deck', vImpact);
      return;
    }
    if (s.y <= m.groundY) {
      s.y = m.groundY;
      finish(s, m, level, false, Math.abs(s.x) > m.deckHalf ? 'miss' : s.fuel <= 0 ? 'fuel' : 'fast', 'sea');
      return;
    }
  } else {
    const pinY = s.y + m.pinOffset;
    const prevPin = pinY - s.vy * dt;
    const reach = 13; // 팔이 닿는 옆 범위(이보다 멀면 탑 옆을 지나 땅으로)
    if (prevPin > m.armY && pinY <= m.armY && Math.abs(s.x) < reach && s.phase === 'powered') {
      const vImpact = Math.hypot(s.vx, s.vy);
      const tiltD = Math.abs(deg(s.th));
      const dx = Math.abs(s.x);
      if (dx <= tol.dx && Math.abs(s.vy) <= tol.v && Math.abs(s.vx) <= tol.v && tiltD <= tol.tilt) {
        s.y = m.armY - m.pinOffset;
        finish(s, m, level, true, undefined, 'arms', vImpact);
      } else {
        const why: FailReason = dx > tol.dx ? 'miss' : s.fuel <= 0 ? 'fuel' : Math.abs(s.vy) > tol.v || Math.abs(s.vx) > tol.v ? 'fast' : 'tilt';
        finish(s, m, level, false, why, why === 'miss' ? 'arms' : 'mount', vImpact);
      }
      return;
    }
    if (Math.abs(s.x) < reach && s.y + m.pinOffset < m.armY - 2 && s.phase !== 'powered') {
      // 눕거나 뒤집는 중에 탑에 닿음
      finish(s, m, level, false, 'fast', 'arms');
      return;
    }
    if (s.y <= m.groundY) {
      s.y = m.groundY;
      finish(s, m, level, false, s.fuel <= 0 ? 'fuel' : s.phase === 'belly' || Math.abs(s.x) <= reach ? 'fast' : 'miss', 'ground');
      return;
    }
  }
}

function finish(s: State, m: MissionSpec, _level: Level, ok: boolean, reason: FailReason | undefined, where: Result['where'], v?: number): void {
  s.result = {
    ok,
    reason,
    v: v ?? Math.hypot(s.vx, s.vy),
    tilt: Math.abs(deg(s.th - (s.phase === 'belly' ? Math.PI / 2 : 0))),
    dx: Math.abs(s.x),
    fuel: s.fuel,
    time: s.t,
    where
  };
  s.phase = 'done';
  s.throttle = 0;
  s.events.push(ok ? 'success' : 'crash');
  void m;
}

// ───────── 자동 조종(컴퓨터 시범) ─────────

export interface Autopilot {
  latched: boolean;
}

export function newAutopilot(): Autopilot {
  return { latched: false };
}

/**
 * 컴퓨터가 정하는 조작(사람과 똑같은 Input 을 낸다).
 * 옆: 남은 시간에 맞춰 옆 속도를 정하고, 그 속도를 내는 기울기를 고른다.
 * 위아래: 「이 높이에서 이 정도 속도」 길(감속 곡선)을 따라 추력을 낸다.
 */
export function autopilot(m: MissionSpec, s: State, level: Level, ap: Autopilot): Input {
  const h = heightToGo(m, s);
  const vv = Math.hypot(s.vx, s.vy);
  const aT = thrustAcc(m, s);
  // 우주선 벨리 플롭: 플랩으로 미끄러져 탑 쪽으로, 알맞은 높이에서 플립
  if (s.phase === 'belly') {
    const tgo = Math.max(4, h / Math.max(20, -s.vy));
    const vxd = clamp(-s.x / tgo, -38, 38);
    const want = clamp((vxd - s.vx) * 0.045, -0.4, 0.4);
    const tilt = tiltCmd(level, want, s.th - Math.PI / 2, s.om, 0.42);
    // 플립 높이: 지금 속도로 뒤집고 멈추는 데 필요한 거리 + 여유
    return { tilt, thrust: h < flipHeight(m, s) ? 1 : 0 };
  }
  if (s.phase === 'flip') return { tilt: 0, thrust: 1 };

  // ── 옆
  const tgo = Math.max(3, h / Math.max(8, -s.vy));
  const vxd = clamp(-s.x / Math.max(h < 40 ? 4 : 2.5, tgo * 0.8), -30, 30);
  const latPerRad = LAT * vv * vv + s.throttle * s.mult * aT;
  let want = clamp(((vxd - s.vx) * 1.1) / Math.max(1.5, latPerRad), -0.3, 0.3);
  // 바람이 미는 만큼 미리 기울여 버틴다(컴퓨터는 바람을 잰다)
  if (level === 2) want -= (s.wind * WIND_PUSH) / Math.max(1.5, latPerRad);
  if (h < 40) want = clamp(want, -0.07, 0.07);
  const tilt = tiltCmd(level, want, s.th, s.om, easyLimit(m, s));

  // ── 위아래
  let thrust = 0;
  const mult = engineMult(m, s);
  if (mult > 1 && s.vy < -62) thrust = 1; // 재진입 연소
  else {
    const gd = guideSpeed(m, s, level);
    const err = s.vy - gd.vRef; // - 면 너무 빨리 떨어짐
    if (!ap.latched && err > -1.5) thrust = 0;
    else {
      ap.latched = true;
      const vt2inv = 1 / (m.vtAxial * m.vtAxial);
      const drag = (G * vt2inv * (1 + m.fuelMass)) / mass(m, s) * vv * -s.vy;
      // 곡선을 따라 내려가는 데 드는 감속(앞먹임) + 곡선에서 벗어난 만큼 고치기
      const ff = gd.hover ? 0 : gd.plan * clamp((h - 2) / 12, 0, 1);
      const a = G - drag + ff - err * 2.2;
      thrust = clamp(a / Math.max(0.1, aT * Math.cos(s.th)), 0, 1);
    }
  }
  return { tilt, thrust };
}

/** 쉬움 도우미: 목표 위 120 m 안에서는 추력을 누르고 있어도 감속 곡선에 맞는 만큼만 낸다 */
export function assistThrottle(m: MissionSpec, s: State, level: Level): number {
  const h = heightToGo(m, s);
  if (h > 120) return 1;
  const gd = guideSpeed(m, s, level);
  const vv = Math.hypot(s.vx, s.vy);
  const drag = ((G * (1 + m.fuelMass)) / (m.vtAxial * m.vtAxial) / mass(m, s)) * vv * -s.vy;
  const err = s.vy - gd.vRef;
  const a = G - drag + (gd.hover ? 0 : gd.plan * clamp((h - 2) / 12, 0, 1)) - err * 2.2;
  return clamp(a / Math.max(0.1, thrustAcc(m, s) * Math.cos(s.th)), 0.1, 1);
}

/**
 * 지금 높이에서 알맞은 내려가는 속도(음수, m/s). 이보다 빨리 떨어지면 「추력!」.
 * 화면의 속도 안내와 자동 조종이 함께 쓴다.
 */
export function guideSpeed(m: MissionSpec, s: State, level: Level): { vRef: number; plan: number; hover: boolean } {
  const h = heightToGo(m, s);
  const aMax = thrustAcc(m, s) * Math.cos(s.th) - G;
  const plan = Math.max(1.5, aMax * 0.72);
  const vf = 1.2;
  // 감속 곡선, 그리고 땅 가까이에서는 더 천천히(높이에 비례)
  let vRef = Math.max(-Math.sqrt(2 * plan * Math.max(0, h - 1.5) + vf * vf), -(vf + Math.max(0, h) * 0.6));
  let hover = false;
  // 포획: 팔 사이에 맞춰질 때까지 팔 조금 위에서 머문다
  if (m.pinOffset > 0 && h < 30 && (Math.abs(s.x) > m.tol[level].dx * 0.8 || Math.abs(s.vx) > 2)) {
    vRef = clamp((12 - h) * 0.4, -4, 2);
    hover = true;
  }
  return { vRef, plan, hover };
}

function tiltCmd(level: Level, want: number, off: number, om: number, lim: number): number {
  if (level === 0) return clamp(want / lim, -1, 1);
  const k = level === 1 ? 3.2 : 3.6;
  return clamp(k * (want - off) - (level === 1 ? 1.8 : 2.6) * om, -1, 1);
}

/**
 * 그대로 떨어지면 닿을 옆 자리(예상 착지점 표시용, 엔진 끈 채로 간단히 앞질러 계산).
 * 지금 기울기가 주는 옆 힘은 앞 2초만 넣는다(끝까지 넣으면 조금만 기울어도 표시가 크게 튀어 따라가기 어렵다).
 */
export function predictX(m: MissionSpec, s: State): number {
  let x = s.x;
  let y = s.y;
  let vx = s.vx;
  let vy = s.vy;
  const dt = 0.25;
  for (let i = 0; i < 160 && y > m.targetY; i++) {
    const vv = Math.hypot(vx, vy);
    const dragK = G / (m.vtAxial * m.vtAxial);
    vx += (-dragK * vv * vx + (i * dt < 2 ? LAT * vv * vv * latShape(s.th) : 0)) * dt;
    vy += (-G - dragK * vv * vy) * dt;
    if (vy > -3) vy = -3;
    x += vx * dt;
    y += vy * dt;
  }
  return x;
}
