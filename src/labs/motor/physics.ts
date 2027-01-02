// 모터의 원리 — 계산(순수 함수만. DOM·three 없음, node 에서 그대로 검증한다)
// 좌표: x 오른쪽, y 위, z 앞(보는 사람 쪽). 회전축 = z. 각도는 모두 "앞에서 볼 때 시계 방향이 +"인 도(°).
// 코일 변 가(보라 띠를 두른 변)는 0°에서 왼쪽(−x), 변 나는 오른쪽(+x)에 있다.
// 힘은 늘 벡터 곱(전류 × 자기장)으로 구한다 — 방향을 손으로 정해 둔 곳이 없다.

export type V3 = readonly [number, number, number];

export const D2R = Math.PI / 180;

export function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function dot(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function scale(a: V3, k: number): V3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}

/** 0 ≤ 결과 < 360 */
export function mod360(a: number): number {
  const m = ((a % 360) + 360) % 360;
  return m >= 360 ? 0 : m;
}

/** −180 < 결과 ≤ 180 */
export function wrap180(a: number): number {
  const m = mod360(a);
  return m > 180 ? m - 360 : m;
}

// ───────────────────────── 직류 모터 ─────────────────────────

export type CoilCount = 1 | 2 | 3;
export type Turns = 1 | 2 | 4;
export type MagnetLevel = 'weak' | 'mid' | 'strong';

export interface DcConfig {
  /** 전압 V (0~6) */
  volt: number;
  magnet: MagnetLevel;
  turns: Turns;
  coils: CoilCount;
  battFlip: boolean;
  magFlip: boolean;
  /** false = 정류자 대신 온전한 고리 두 개 */
  commutator: boolean;
}

export const DC_DEFAULT: DcConfig = { volt: 3, magnet: 'mid', turns: 1, coils: 1, battFlip: false, magFlip: false, commutator: true };

export const MAGNET_K: Record<MagnetLevel, number> = { weak: 0.6, mid: 1, strong: 1.5 };

/** 브러시 끝이 정류자에 닿는 각(절반) */
export const BRUSH_HALF = 8;

/** 정류자 틈(절반). 코일 1개는 틈이 브러시보다 넓어 잠깐 끊기고, 여러 개는 틈이 좁아 브러시가 두 조각에 걸친다 */
export function gapHalf(coils: CoilCount): number {
  return coils === 1 ? 14 : 3;
}

/** 정류자 한 조각의 각(절반) */
export function segHalf(coils: CoilCount): number {
  return 90 / coils - gapHalf(coils);
}

/** k 번째 코일이 첫 코일보다 앞선 각 */
export function coilOffset(coils: CoilCount, k: number): number {
  return (180 / coils) * k;
}

/** 자기장 방향(N → S) */
export function fieldDir(c: Pick<DcConfig, 'magFlip'>): V3 {
  return [c.magFlip ? -1 : 1, 0, 0];
}

/** 코일 각 t 에서 두 변의 자리(반지름 1) */
export function sidePos(t: number): { a: V3; b: V3 } {
  const c = Math.cos(t * D2R);
  const s = Math.sin(t * D2R);
  return { a: [-c, s, 0], b: [c, -s, 0] };
}

/** 회로 저항(한 바퀴 감은 코일 = 1). 전지·브러시·도선의 저항이 대부분이고, 감은 수가 늘면 조금씩 커진다 */
export function resistance(turns: Turns): number {
  return 1 + 0.12 * (turns - 1);
}

/** 3 V·한 바퀴일 때를 1 로 본 코일 전류(멈춰 있을 때) */
export function stallCurrent(c: DcConfig): number {
  return c.volt / 3 / resistance(c.turns);
}

/** 브러시와 정류자가 닿은 정도(0~1) — 코일마다 */
function contact(c: DcConfig, t: number): number {
  // 가까운 조각 가운데에서 브러시까지의 각(−90~90)
  let off = mod360(t + 90) % 180;
  off -= 90;
  const h = segHalf(c.coils);
  const lo = Math.max(-BRUSH_HALF, off - h);
  const hi = Math.min(BRUSH_HALF, off + h);
  return Math.max(0, hi - lo) / (2 * BRUSH_HALF);
}

export interface CoilState {
  /** 이 코일의 각(°) */
  t: number;
  /** 전체 전류 가운데 이 코일이 받는 몫(0~1) */
  share: number;
  /** 변 가의 전류 방향 부호: +1 = 뒤에서 앞으로(+z), −1 = 앞에서 뒤로, 0 = 끊김 */
  sign: -1 | 0 | 1;
  /** 변 가·나가 받는 힘(벡터) */
  fa: V3;
  fb: V3;
  /** 시계 방향 회전력 */
  torque: number;
}

export interface DcState {
  coils: CoilState[];
  /** 회전력 합(시계 방향 +). 3 V·보통 자석·한 바퀴·0° = 1 */
  torque: number;
  /** 자석 세기·감은 수·전압을 뺀 모양만(코일 1개 0° = 1) */
  shape: number;
  /** 브러시를 지나는 전체 전류(멈춘 상태, 3 V·한 바퀴 = 1) */
  current: number;
}

/** 시계 방향 회전력 = −(자리 × 힘)의 z */
function cwTorque(pos: V3, f: V3): number {
  return -cross(pos, f)[2];
}

/** 각도 th(첫 코일)에서의 상태. 멈춰 있다고 보고 계산한다 */
export function dcState(th: number, c: DcConfig): DcState {
  const B = fieldDir(c);
  const amp = stallCurrent(c);
  const force = MAGNET_K[c.magnet] * c.turns; // 전류 1 일 때 한 변이 받는 힘
  const batt = c.battFlip ? -1 : 1;
  const ts: number[] = [];
  const raw: number[] = [];
  let sum = 0;
  const n = c.commutator ? c.coils : 1;
  for (let k = 0; k < n; k++) {
    const t = mod360(th + coilOffset(c.coils, k));
    const q = c.commutator ? contact(c, t) : 1;
    ts.push(t);
    raw.push(q);
    sum += q;
  }
  // 코일 1개: 조금이라도 넉넉히 닿으면 전류가 다 흐르고, 떨어지기 직전에만 줄어든다
  const level = Math.min(1, sum * 2.5);
  const coils: CoilState[] = [];
  let shape = 0;
  ts.forEach((t, k) => {
    const share = sum > 0 ? (raw[k]! / sum) * level : 0;
    const p = sidePos(t);
    // 정류자 있음: 왼쪽 브러시(기본 −극)에 닿은 조각의 변에서 전류가 앞으로 나온다.
    // 변 가가 왼쪽이면 가의 전류 = +z. 정류자 없음: 고리로 늘 이어져 있어 부호가 그대로다.
    const left = p.a[0] < 0 ? 1 : -1;
    const sign = (share <= 1e-9 ? 0 : (c.commutator ? left : 1) * batt) as -1 | 0 | 1;
    const ia: V3 = [0, 0, sign * share];
    const ua = cross(ia, B);
    const ub = cross(scale(ia, -1), B);
    const s = (cwTorque(p.a, ua) + cwTorque(p.b, ub)) / 2;
    shape += s;
    coils.push({ t, share, sign, fa: scale(ua, force * amp), fb: scale(ub, force * amp), torque: s * force * amp });
  });
  return { coils, torque: shape * force * amp, shape, current: level * amp };
}

/** 전지·자석 방향으로 정해지는 도는 방향(+1 시계, −1 반시계) — 0° 에서의 회전력 부호로 구한다 */
export function dcDirection(c: DcConfig): 1 | -1 {
  return dcState(0, { ...c, volt: 3, commutator: true, coils: 1 }).torque >= 0 ? 1 : -1;
}

// ── 계속 돌리기: 회전 운동 적분 ──

export interface Spin {
  /** 각도(°, 계속 쌓인다) */
  th: number;
  /** 각속도(rad/s, 시계 방향 +) */
  om: number;
}

const INERTIA = 0.15;
const VISCOUS = 0.13;
const AIR = 0.012;
const COULOMB = 0.03;
const BACK_EMF = 0.03; // 도는 코일이 스스로 만드는 반대 전압(역기전력)
const SUB = 1 / 480;

function integrate(s: Spin, dt: number, torqueAt: (th: number, om: number) => number): Spin {
  let { th, om } = s;
  let left = Math.min(Math.max(dt, 0), 0.5);
  while (left > 1e-9) {
    const h = Math.min(SUB, left);
    left -= h;
    const drive = torqueAt(th, om);
    if (Math.abs(om) < 1e-3 && Math.abs(drive) <= COULOMB) {
      om = 0;
      continue;
    }
    const dir = om !== 0 ? Math.sign(om) : Math.sign(drive);
    const next = om + ((drive - VISCOUS * om - AIR * om * Math.abs(om) - COULOMB * dir) / INERTIA) * h;
    // 마찰만으로 방향이 뒤집히지는 않는다
    om = om !== 0 && Math.sign(next) !== Math.sign(om) && Math.abs(drive) <= COULOMB ? 0 : next;
    th += (om * h) / D2R;
  }
  return { th, om };
}

/** 도는 중의 회전력(역기전력으로 줄어든 전류) */
function dcTorqueMoving(th: number, om: number, c: DcConfig): number {
  const st = dcState(th, c);
  const force = MAGNET_K[c.magnet] * c.turns;
  const R = resistance(c.turns);
  let t = 0;
  for (const k of st.coils) {
    if (k.share <= 0) continue;
    // 전지가 만드는 회전력 − 역기전력이 줄이는 몫(늘 도는 것을 막는 쪽)
    const lever = Math.cos(k.t * D2R);
    t += k.torque - (k.share * (force * lever) ** 2 * BACK_EMF * om) / R;
  }
  return t;
}

export function dcStep(s: Spin, c: DcConfig, dt: number): Spin {
  return integrate(s, dt, (th, om) => dcTorqueMoving(th, om, c));
}

// ───────────────────────── 브러시 없는 모터 ─────────────────────────
// 가운데 자석(두 극)의 N극이 향한 각 psi: 위 = 0°, 시계 방향 +. 코일 1·2·3 은 0°·120°·240° 에 있다.

export const BL_COIL_ANGLE = [0, 120, 240] as const;
/** 감지기 셋의 자리 — 코일 사이 */
export const BL_SENSOR_ANGLE = [60, 180, 300] as const;

/** 한 단계에서 세 코일 안쪽 끝의 극: +1 = N, −1 = S, 0 = 꺼짐 */
export type Poles = readonly [number, number, number];

/** 시계 방향으로 도는 차례(0~5). 한 단계에 코일 둘이 켜진다: 하나는 S(당김), 하나는 N(밀기) */
export const BL_STEPS: readonly Poles[] = [
  [-1, 0, 1],
  [0, -1, 1],
  [1, -1, 0],
  [1, 0, -1],
  [0, 1, -1],
  [-1, 1, 0]
];

/** 각(위 0°, 시계 +) → 단위 벡터 */
export function dirOf(cw: number): V3 {
  return [Math.sin(cw * D2R), Math.cos(cw * D2R), 0];
}

/** 켜진 코일들이 가운데에 만드는 자기장. 안쪽 끝이 N 인 코일은 가운데 쪽으로(바깥 → 안) 자기장을 내보낸다 */
export function blField(poles: Poles): V3 {
  let x = 0;
  let y = 0;
  poles.forEach((p, k) => {
    const a = dirOf(BL_COIL_ANGLE[k]!);
    x -= p * a[0];
    y -= p * a[1];
  });
  return [x, y, 0];
}

/** 자기장 벡터의 각(위 0°, 시계 +) */
export function angleOf(v: V3): number {
  return mod360(Math.atan2(v[0], v[1]) / D2R);
}

/** 감지기 셋의 신호: 자석의 N극 쪽 절반이 앞에 있으면 1 */
export function hall(psi: number): [0 | 1, 0 | 1, 0 | 1] {
  const on = (a: number): 0 | 1 => {
    const d = wrap180(a - psi);
    return d > -90 && d <= 90 ? 1 : 0;
  };
  return [on(60), on(180), on(300)];
}

/** 감지기 신호 → 켤 단계(시계 방향). 제어 회로가 외우고 있는 표 */
const HALL_TABLE: Record<string, number> = { '001': 0, '101': 1, '100': 2, '110': 3, '010': 4, '011': 5 };

/** 자석 각 → 지금 켤 단계. 거꾸로 돌릴 때는 N·S 를 서로 바꾼다(세 단계 뒤와 같다) */
export function blStepFor(psi: number, reverse: boolean): number {
  const k = HALL_TABLE[hall(psi).join('')] ?? 0;
  return reverse ? (k + 3) % 6 : k;
}

export interface BlState {
  step: number;
  poles: Poles;
  field: V3;
  /** 시계 방향 회전력. 가장 클 때 = 1(3 V) */
  torque: number;
  shape: number;
  current: number;
}

const ROOT3 = Math.sqrt(3);

/** 단계를 정해 놓고 본 상태(자석 화살표 × 자기장 = 회전력, 사이 각의 사인에 비례) */
export function blStateAt(psi: number, step: number, volt: number): BlState {
  const poles = BL_STEPS[((step % 6) + 6) % 6]!;
  const field = blField(poles);
  const shape = -cross(dirOf(psi), field)[2] / ROOT3;
  return { step, poles, field, shape, torque: (shape * volt) / 3, current: volt / 3 };
}

export function blState(psi: number, volt: number, reverse: boolean): BlState {
  return blStateAt(psi, blStepFor(psi, reverse), volt);
}

/** 제어 회로가 자석 자리를 읽어 코일을 넘겨 주며 도는 움직임. s.th = 자석 각 psi */
export function blSpin(s: Spin, volt: number, reverse: boolean, dt: number): Spin {
  return integrate(s, dt, (psi, om) => blState(psi, volt, reverse).torque * 0.7 - BACK_EMF * om);
}

/** 한 단계만 켜 둔 채 자석이 끌려가는 움직임(검증용) */
export function blHold(s: Spin, step: number, volt: number, dt: number): Spin {
  return integrate(s, dt, (psi) => blStateAt(psi, step, volt).torque);
}

// ───────────────────────── 전기차 구동 모터 ─────────────────────────
// 세 갈래(U·V·W) 교류가 만드는 도는 자기장. 극이 여섯(극 쌍 셋)이라 전류가 한 번 되풀이되는 동안 자기장은 120° 돈다.
// th = 자기장이 돈 각(위 0°, 시계 +), 전기 각 = 극 쌍 수 × th.

export const EV_PAIRS = 3;
export const EV_SLOTS = 36;
export const EV_BARS = 28;
export type Three = readonly [number, number, number];
export type SpeedStep = 'slow' | 'mid' | 'fast';

/** 유도 모터가 자기장보다 늦는 비율(개념을 보이려고 고른 값) */
export const EV_SLIP: Record<SpeedStep, number> = { slow: 0.03, mid: 0.045, fast: 0.06 };

/** 자석 묻은 모터에서 자기장이 자석 축보다 앞선 전기 각. 90°를 넘겨야 쇠 힘도 앞으로 민다 */
export const EV_DELTA = 120;

/** 세 갈래 전류(가장 클 때 1). reverse = V 와 W 의 차례를 바꿈 */
export function evCurrents(el: number, reverse = false): Three {
  const i = (k: number): number => Math.cos((el - 120 * k) * D2R);
  return reverse ? [i(0), i(2), i(1)] : [i(0), i(1), i(2)];
}

/** 세 코일 축 방향 벡터에 전류를 곱해 더한 합성 자기장(전기 각 평면). 크기는 늘 1.5 */
export function evField(i: Three): V3 {
  let x = 0;
  let y = 0;
  i.forEach((c, k) => {
    const a = dirOf(120 * k);
    x += c * a[0];
    y += c * a[1];
  });
  return [x, y, 0];
}

/** 합성 자기장에서 읽은, 자기장이 돈 각(°). near 에 가장 가까운 값으로 펼친다 */
export function evFieldAngle(i: Three, near: number): number {
  return near + wrap180(angleOf(evField(i)) - EV_PAIRS * near) / EV_PAIRS;
}

/** 틈의 자리 phi 에서 자기장의 바깥 방향 성분. + 이면 회전자에서 고정자로 들어가므로 고정자 안쪽 면은 S극 */
export function evRadial(i: Three, phi: number): number {
  let b = 0;
  i.forEach((c, k) => (b += c * Math.cos((EV_PAIRS * phi - 120 * k) * D2R)));
  return b;
}

export interface EvSlot {
  /** 홈의 자리(위 0°, 시계 +) */
  phi: number;
  /** 0 = U, 1 = V, 2 = W */
  phase: 0 | 1 | 2;
  /** 그 갈래 전류가 + 일 때 앞으로 나오면 +1, 뒤로 들어가면 −1 */
  sign: 1 | -1;
}

/** 홈마다 어느 갈래가 어느 쪽으로 감겼는지 — 바라는 자기장 모양(코사인)에서 오른손 법칙으로 정해진다 */
export function evSlots(): EvSlot[] {
  return Array.from({ length: EV_SLOTS }, (_, j) => {
    const phi = ((j + 0.5) * 360) / EV_SLOTS;
    let phase: 0 | 1 | 2 = 0;
    let best = 0;
    for (const k of [0, 1, 2] as const) {
      const s = -Math.sin((EV_PAIRS * phi - 120 * k) * D2R);
      if (Math.abs(s) > Math.abs(best) + 1e-9) {
        best = s;
        phase = k;
      }
    }
    return { phi, phase, sign: best > 0 ? 1 : -1 };
  });
}

/** 시계 방향 접선 */
export function tangentOf(cw: number): V3 {
  return [Math.cos(cw * D2R), -Math.sin(cw * D2R), 0];
}

export interface BarState {
  /** 막대에 생긴 전류(+ 앞으로 나옴) */
  current: number;
  /** 막대가 받는 힘 */
  force: V3;
  /** 시계 방향 회전력 */
  torque: number;
}

/** 유도 모터 막대 하나: 자기장이 막대를 앞질러 지나가면(slip) 전류가 생기고, 그 전류가 힘을 받는다 */
export function evBar(i: Three, phi: number, slip: number): BarState {
  const r = dirOf(phi);
  const B = scale(r, evRadial(i, phi));
  const v = scale(tangentOf(phi), -slip); // 자기장에서 본 막대의 빠르기(뒤로 처진다)
  const current = cross(v, B)[2];
  const force = cross([0, 0, current], B);
  return { current, force, torque: -cross(r, force)[2] };
}

/** 모든 막대의 회전력 평균 — 늦는 비율에 비례하고, 늦지 않으면 0 */
export function evInductionTorque(el: number, slip: number, rotor = 0): number {
  const i = evCurrents(el);
  let t = 0;
  for (let k = 0; k < EV_BARS; k++) t += evBar(i, rotor + (360 * k) / EV_BARS, slip).torque;
  return t / EV_BARS;
}

/** 유도 모터: 자기장이 dth 만큼 도는 동안 회전자가 더 뒤처지는 각 */
export function evLagStep(lag: number, dth: number, slip: number): number {
  return lag + slip * dth;
}

/** 자석 묻은 모터의 회전자 각(자석 N극 축). 자기장과 늘 같은 간격을 지킨다 */
export function evSyncRotor(th: number): number {
  return th - EV_DELTA / EV_PAIRS;
}

/** 자석 힘과 쇠 힘(시계 방향 +, 모양만). 쇠는 자석 축과 90° 어긋난 길이 자기장이 지나가기 쉽다 */
export function evTorques(field: number, rotor: number): { magnet: number; iron: number } {
  const d = EV_PAIRS * (field - rotor);
  return { magnet: Math.sin(d * D2R), iron: 0.6 * Math.sin(2 * (d - 90) * D2R) };
}

/** 전류 = 전력 ÷ 전압 */
export function ampere(power: number, volt: number): number {
  return power / volt;
}

// ── 홈 하나에 선을 채운 모습(개념 그림 — 둘 다 같은 크기의 홈) ──

export const SLOT_W = 0.62;
export const SLOT_H = 1.36;
export const WIRE_R = 0.085;

/** 둥근 선의 자리(홈 가운데 기준) */
export function roundWires(): [number, number][] {
  const out: [number, number][] = [];
  for (let row = 0; row < 7; row++) {
    const n = row % 2 ? 2 : 3;
    for (let c = 0; c < n; c++) out.push([(c - (n - 1) / 2) * 0.195, (row - 3) * 0.185]);
  }
  return out;
}

/** 머리핀 선: 네모 단면 넷 [가운데 y, 너비, 높이] */
export function pinWires(): [number, number, number][] {
  return [0, 1, 2, 3].map((k) => [(k - 1.5) * 0.33, 0.56, 0.305]);
}

/** 홈 넓이 가운데 구리가 차지하는 몫 */
export function slotFill(kind: 'round' | 'pin'): number {
  const a = kind === 'round' ? roundWires().length * Math.PI * WIRE_R ** 2 : pinWires().reduce((s, [, w, h]) => s + w * h, 0);
  return a / (SLOT_W * SLOT_H);
}
