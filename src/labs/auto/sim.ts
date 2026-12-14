// 자율주행 실험 — 시뮬레이션(그림 없음, 숫자만).
// 내 차: 자전거 모델(뒤축 기준, 조향각대로 호를 그림) + 차로 유지(순수 추종)·간격 유지(IDM) 제어.
// 다른 차: 차로를 따라가는 IDM 차량(신호·고깔·보행자·앞차를 보고 선다).
// 단계별 권한 상태기계: 누가 조향/가감속/감시/비상 대응을 맡는지, 넘겨받기 요청·최소 위험 정지.

import {
  Track,
  LANES,
  LANE2_OUT,
  INTERSECTIONS,
  CROSS_X,
  CITY_Z,
  CROSS_HALF,
  STOP_OFF,
  CW_NEAR,
  CW_FAR,
  ODD3,
  WORK_FIXED,
  TAPER,
  S_HW_END,
  S_CURVE_END,
  S_CITY_END,
  sectionOf,
  limitKmh,
  outerEdge,
  shoulderW,
  pulloverD,
  isCity,
  inIntersection,
  WALK_OUT,
  type Pose
} from './track';
import { DESTS, KEYS, type Dest, type EventId } from './data';

export const WHEELBASE = 3.08;
export const CAR_LEN = 4.78;
export const CAR_WID = 1.86;
export const STEER_RATIO = 14;
const KMH = 3.6;

export type Ctrl = 'human' | 'system';
export type Tone = 'info' | 'warn' | 'danger' | 'ok' | 'tor';

export interface Veh {
  id: number;
  route: 'loop' | 'cross';
  cross: number;
  dir: 1 | -1;
  s: number;
  d: number;
  dT: number;
  home: number; // 원래 차로 d
  v: number;
  a: number;
  vf: number;
  x: number;
  z: number;
  h: number;
  len: number;
  wid: number;
  brake: boolean;
  blink: -1 | 0 | 1;
  hazard: boolean;
  role: 'normal' | 'lead' | 'cutin';
  script: { kind: 'brake' | 'cutin'; t: number; phase: number } | null;
  active: boolean;
  respawn: number;
  color: number;
  shape: 0 | 1;
  spin: number;
  dd: number;
}

export interface Ped {
  id: number;
  mode: 'walk' | 'cross' | 'scenario' | 'idle';
  s: number;
  d: number;
  dirS: number; // 보도 걷기 방향(±1)
  dirD: number; // 건너는 방향(±1)
  v: number;
  x: number;
  z: number;
  h: number;
  phase: number;
  walking: boolean;
  cw: number; // 건너는 횡단보도 번호
  shirt: number;
  pants: number;
  active: boolean;
}

export interface Work {
  s0: number;
  s1: number;
  dyn: boolean;
  id: number;
}

export interface Alert {
  text: string;
  sub?: string;
  tone: Tone;
  key: string;
}

export interface LogItem {
  text: string;
  tone: Tone;
  level: number;
}

export interface Ego {
  x: number;
  z: number;
  h: number;
  rx: number; // 뒤축
  rz: number;
  v: number;
  a: number;
  s: number;
  d: number;
  delta: number; // 앞바퀴 조향각(rad, +왼쪽)
  wheelDeg: number; // 운전대 각(도, +왼쪽)
  brake: boolean;
  hazard: boolean;
  blink: -1 | 0 | 1;
  spin: number;
}

export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 신호 주기(초): 큰길 초록 14 → 노랑 3 → 모두 빨강 1 → 교차로 초록 8 → 노랑 3 → 모두 빨강 1 */
const CYCLE = 30;
export type Lamp = 'G' | 'Y' | 'R';

export class Sim {
  readonly track = new Track();
  readonly ego: Ego;
  readonly vehs: Veh[] = [];
  readonly peds: Ped[] = [];
  works: Work[] = [{ s0: WORK_FIXED[0], s1: WORK_FIXED[1], dyn: false, id: 0 }];
  worksVersion = 1;
  private workId = 1;

  level = 0;
  l1: 'acc' | 'lka' | null = 'acc';
  engaged = false;
  engageReason: 'odd' | 'driver' | 'lock' | null = null;
  phone = false;
  attentionT = 0;
  attentionStage = 0;
  lockout = false;
  tor: { t: number; reason: string; cause: 'odd' | 'work' | 'rain' } | null = null;
  mrm: 'inlane' | 'pullover' | null = null;
  mrmStopS = 0;
  dest: Dest | null = null;
  arriveT = 0;
  weather = 0;
  weatherT = 0;
  lightT = 4;
  time = 0;
  egoLane = 1;
  input: Input = { left: false, right: false, up: false, down: false };
  steerBy: Ctrl = 'human';
  speedBy: Ctrl = 'human';
  hands: 'wheel' | 'lap' | 'phone' = 'wheel';
  aeb = false;
  private aebHold = 0;
  fcw = false;
  offroad = false;
  private offroadT = 0;
  private crashT = 0;
  private crashMsg = '';
  leadGap: number | null = null;
  private flashMsg: { a: Alert; t: number } | null = null;
  readonly log: LogItem[] = [];
  readonly tasks: string[] = [];
  private beepQ: ('soft' | 'warn' | 'alarm')[] = [];
  private brakeDone = new Set<number>();
  private rainDone = new Set<number>();
  private curveRun: { ok: boolean; maxErr: number } | null = null;
  private prevS = 0;
  private laneWarnT = 0;
  private hintT = 0;
  private egoHint = 0;
  private overrideT = 0;
  private lastEventLevel = -1;

  private P: Pose = { x: 0, z: 0, h: 0 };

  constructor() {
    this.ego = { x: 0, z: 0, h: 0, rx: 0, rz: 0, v: 0, a: 0, s: 40, d: LANES[1], delta: 0, wheelDeg: 0, brake: false, hazard: false, blink: 0, spin: 0 };
    this.placeEgo(40, LANES[1], 50 / KMH);
    this.spawnTraffic();
    this.spawnPeds();
  }

  // ───────────────────────── 배치 ─────────────────────────

  placeEgo(s: number, d: number, v: number): void {
    const P = this.track.pose(s, d, this.P);
    const e = this.ego;
    e.x = P.x;
    e.z = P.z;
    e.h = P.h;
    e.rx = P.x - Math.cos(P.h) * (WHEELBASE / 2);
    e.rz = P.z + Math.sin(P.h) * (WHEELBASE / 2);
    e.v = v;
    e.s = this.track.wrap(s);
    e.d = d;
    e.delta = 0;
    e.wheelDeg = 0;
    this.egoHint = e.s;
    this.prevS = e.s;
    this.egoLane = d < 3.65 ? 0 : 1;
  }

  /** 순간 이동 + 둘레 차 치우기(검사·시나리오용) */
  teleport(s: number, d: number, v: number): void {
    this.placeEgo(s, d, v);
    this.clearAround(this.ego.s, 22);
    this.aeb = false;
    this.crashT = 0;
  }

  private mkVeh(route: 'loop' | 'cross', dir: 1 | -1, s: number, d: number, color: number, shape: 0 | 1, cross = 0): Veh {
    const v: Veh = {
      id: this.vehs.length,
      route,
      cross,
      dir,
      s,
      d,
      dT: d,
      home: d,
      v: 0,
      a: 0,
      vf: 0.9 + ((this.vehs.length * 37) % 13) / 100,
      x: 0,
      z: 0,
      h: 0,
      len: CAR_LEN - (shape === 1 ? 0.25 : 0),
      wid: CAR_WID,
      brake: false,
      blink: 0,
      hazard: false,
      role: 'normal',
      script: null,
      active: true,
      respawn: 0,
      color,
      shape,
      spin: 0,
      dd: 0
    };
    v.v = route === 'loop' ? (limitKmh(this.track.wrap(s)) / KMH) * v.vf : 6;
    this.vehs.push(v);
    this.placeVeh(v);
    return v;
  }

  private spawnTraffic(): void {
    const C = [0xd9dde3, 0x1d2530, 0xb5202a, 0x2f5fa8, 0x7d8792, 0xf2f3f5, 0x2b6e57, 0x9a8f80, 0x3a3f47, 0xc78a1d, 0x5b3e8c, 0xe8e9ec];
    let c = 0;
    const col = (): number => C[c++ % C.length]!;
    const lead = this.mkVeh('loop', 1, 95, LANES[1], 0xe9eaec, 0);
    lead.role = 'lead';
    for (const s of [520, 905]) this.mkVeh('loop', 1, s, LANES[1], col(), (c % 2) as 0 | 1);
    for (const s of [70, 300, 660, 1010]) this.mkVeh('loop', 1, s, LANES[0], col(), (c % 2) as 0 | 1);
    for (const s of [150, 480, 840, 1150]) this.mkVeh('loop', -1, s, -LANES[0], col(), (c % 2) as 0 | 1);
    for (const s of [60, 400, 760, 1060]) this.mkVeh('loop', -1, s, -LANES[1], col(), (c % 2) as 0 | 1);
    for (let k = 0; k < 2; k++) {
      this.mkVeh('cross', 1, 120 + k * 90, LANES[0], col(), (c % 2) as 0 | 1, k);
      this.mkVeh('cross', -1, 200 + k * 40, -LANES[0], col(), (c % 2) as 0 | 1, k);
    }
  }

  private spawnPeds(): void {
    const shirts = [0xe0584f, 0x3f7fd8, 0xf2c14e, 0x47a57a, 0x8e5bd1, 0xf0f0f0, 0xe58a3a];
    const pants = [0x2b3340, 0x46505e, 0x1f2328, 0x5b4636, 0x30425f];
    const mk = (mode: Ped['mode'], s: number, d: number, dirS: number): Ped => {
      const p: Ped = {
        id: this.peds.length,
        mode,
        s,
        d,
        dirS,
        dirD: d > 0 ? -1 : 1,
        v: 1.25 + (this.peds.length % 3) * 0.12,
        x: 0,
        z: 0,
        h: 0,
        phase: this.peds.length * 1.7,
        walking: true,
        cw: 0,
        shirt: shirts[this.peds.length % shirts.length]!,
        pants: pants[this.peds.length % pants.length]!,
        active: true
      };
      this.peds.push(p);
      return p;
    };
    mk('walk', S_CURVE_END + 40, 9.6, 1);
    mk('walk', S_CURVE_END + 210, -9.4, -1);
    mk('walk', S_CURVE_END + 260, 9.3, -1);
    mk('walk', S_CURVE_END + 380, -9.7, 1);
    const c1 = mk('cross', INTERSECTIONS[0] - (CW_NEAR + CW_FAR) / 2 - 0.6, 9.8, 1);
    c1.cw = 0;
    const c2 = mk('cross', INTERSECTIONS[1] + (CW_NEAR + CW_FAR) / 2 + 0.6, -9.8, 1);
    c2.cw = 1;
    const sc = mk('scenario', 0, 0, 1);
    sc.active = false;
    sc.mode = 'idle';
    sc.shirt = 0xff6a3d;
    sc.pants = 0x2a3b5a;
    for (const p of this.peds) this.placePed(p);
  }

  // ───────────────────────── 신호 ─────────────────────────

  private phase(i: number): number {
    return (((this.lightT + i * 9) % CYCLE) + CYCLE) % CYCLE;
  }

  mainLamp(i: number): Lamp {
    const p = this.phase(i);
    return p < 14 ? 'G' : p < 17 ? 'Y' : 'R';
  }

  crossLamp(i: number): Lamp {
    const p = this.phase(i);
    return p >= 18 && p < 26 ? 'G' : p >= 26 && p < 29 ? 'Y' : 'R';
  }

  /** 보행자가 큰길을 건너도 되는 때(모두 빨강부터 교차로 초록 끝까지) */
  private walkMain(i: number): boolean {
    const p = this.phase(i);
    return p >= 17 && p < 26;
  }

  // ───────────────────────── 단계·조작 ─────────────────────────

  setLevel(n: number): void {
    const prev = this.level;
    this.level = n;
    this.tor = null;
    this.mrm = null;
    this.lockout = false;
    this.attentionT = 0;
    this.attentionStage = 0;
    this.dest = null;
    this.arriveT = 0;
    this.overrideT = 0;
    this.hintT = 0;
    this.engageReason = null;
    this.ego.hazard = false;
    if (n === 1 && prev !== 1) this.l1 = 'acc';
    this.engaged = false;
    if (n === 2) this.engaged = this.odd12Ok(true);
    if (n === 2 && !this.engaged) this.engageReason = 'odd';
    if (n === 3) this.engaged = this.odd3Ok(true);
    if (n >= 4) {
      this.phone = this.phone && true;
      this.egoLane = this.ego.d < 3.65 ? 0 : 1;
    }
    if (n === 5 || n === 4) this.ego.hazard = false;
    this.curveRun = null;
    const msg = ['0단계: 운전은 모두 내가 해요', '1단계: 조향 또는 속도 중 하나만 시스템이 도와요', '2단계: 시스템이 조향과 속도를 맡지만 운전자는 나', '3단계: 작동 구역 안에서는 시스템이 운전해요', '4단계: 허가 구역 안에서는 시스템이 모두 해요', '5단계: 어디서나 시스템이 모두 해요(아직 없는 차)'][n] ?? '';
    this.flash(msg, 'info', 3);
    if (n === 3 && !this.engaged) this.flash('3단계: 지금은 작동 구역(고속 직선 구간) 밖이에요 — 직접 운전하세요', 'info', 4);
  }

  setL1(f: 'acc' | 'lka'): void {
    if (this.level !== 1) return;
    this.l1 = this.l1 === f ? null : f;
    if (this.l1 === 'lka' && !this.odd12Ok(true)) {
      this.l1 = null;
      this.flash('차선이 잘 안 보여 차로 유지를 켤 수 없어요', 'warn', 3);
      return;
    }
    this.flash(this.l1 === 'acc' ? '간격 유지 켬 — 속도는 시스템, 운전대는 내가' : this.l1 === 'lka' ? '차로 유지 켬 — 운전대는 시스템, 속도는 내가' : '보조 기능 끔 — 모두 내가 운전', 'info', 3);
  }

  /** 「시스템 켜기」 단추 */
  engage(): void {
    if (this.level === 2) {
      if (!this.odd12Ok(true)) {
        this.flash('지금은 켤 수 없어요(공사 구간·나쁜 날씨)', 'warn', 3);
        return;
      }
      this.engaged = true;
      this.lockout = false;
      this.mrm = null;
      this.ego.hazard = false;
      this.engageReason = null;
      this.egoLane = this.ego.d < 3.65 ? 0 : 1;
      this.flash('주행 보조 켬 — 손은 놓아도 눈은 앞에!', 'ok', 3);
    } else if (this.level === 3) {
      if (!this.odd3Ok(true)) {
        this.flash('작동 구역(고속 직선 구간) 안에서만 켤 수 있어요', 'warn', 3);
        return;
      }
      this.engaged = true;
      this.mrm = null;
      this.ego.hazard = false;
      this.egoLane = this.ego.d < 3.65 ? 0 : 1;
      this.flash('자율주행 켬 — 이제 시스템이 운전하고 감시해요', 'ok', 3);
    }
  }

  canEngage(): boolean {
    if (this.level === 2) return !this.engaged && this.odd12Ok(true);
    if (this.level === 3) return !this.engaged && this.odd3Ok(true);
    return false;
  }

  setPhone(on: boolean): void {
    if (this.level === 5 && on) {
      this.phone = true;
      return;
    }
    this.phone = on;
    if (on) {
      this.attentionT = 0;
      this.attentionStage = 0;
      if (this.level <= 1 || (this.level === 2 && !this.engaged) || (this.level === 3 && !this.engaged)) this.flash('운전 중 휴대폰은 위험해요! 지금은 내가 운전자예요', 'danger', 3);
      else if (this.level === 3) this.flash('휴대폰을 봐도 돼요. 단, 넘겨받을 준비는 하고 있어야 해요', 'info', 4);
    }
  }

  /** 스페이스: 앞 보기 · 운전대 잡기 */
  space(): void {
    if (this.tor) {
      const left = this.tor.t;
      this.tor = null;
      this.engaged = false;
      this.phone = false;
      this.mrm = null;
      this.ego.hazard = false;
      this.say(`넘겨받기 성공(${(10 - left).toFixed(1)}초 만에) — 이제 내가 운전해요`, 'ok');
      this.task('l3tor');
      return;
    }
    if (this.level === 3 && this.mrm === 'inlane') {
      this.mrm = null;
      this.engaged = false;
      this.phone = false;
      this.ego.hazard = false;
      this.say('운전대를 잡았어요 — 이제 내가 운전해요', 'info');
      return;
    }
    if (this.level === 2 && this.lockout) {
      this.lockout = false;
      this.phone = false;
      this.mrm = null;
      this.ego.hazard = false;
      this.attentionT = 0;
      this.attentionStage = 0;
      this.engaged = this.odd12Ok(true);
      this.flash('다시 출발해요 — 이번엔 앞을 잘 보세요', 'ok', 3);
      return;
    }
    if (this.phone) {
      if (this.level === 2 && this.engaged && this.attentionStage >= 1) {
        this.say('경고를 보고 다시 앞을 봤어요 — 2단계에서는 늘 내가 지켜봐야 해요', 'ok');
        this.task('l2eyes');
      }
      this.phone = false;
      this.attentionT = 0;
      this.attentionStage = 0;
      return;
    }
    if (this.level === 3 && this.engaged) {
      this.engaged = false;
      this.flash('운전대를 잡았어요 — 자율주행 끔', 'info', 3);
      return;
    }
    this.flash('눈은 앞에, 손은 운전대에', 'info', 1.5);
  }

  setDest(id: string): void {
    const d = DESTS.find((x) => x.id === id);
    if (!d) return;
    if (this.level < 4) return;
    if (!d.inside && this.level === 4) {
      this.dest = null;
      this.say(`「${d.name}」은 허가 구역 밖이라 갈 수 없어요 — 4단계는 정해진 구역 안에서만 달려요`, 'warn');
      this.task('l4out');
      return;
    }
    if (!d.inside) {
      this.say(`5단계라면 「${d.name}」까지도 스스로 가요 — 하지만 아직 이런 차는 없어요`, 'info');
      return;
    }
    this.dest = d;
    this.arriveT = 0;
    this.say(`목적지 「${d.name}」로 가요`, 'info');
  }

  resetPos(): void {
    this.placeEgo(30, LANES[1], 0);
    this.tor = null;
    this.mrm = null;
    this.lockout = false;
    this.ego.hazard = false;
    this.crashT = 0;
    this.offroad = false;
    this.attentionT = 0;
    this.attentionStage = 0;
    this.curveRun = null;
    if (this.level === 3) this.engaged = this.odd3Ok(true);
    if (this.level === 2) this.engaged = this.odd12Ok(true);
    // 앞차를 다시 앞에
    const lead = this.vehs.find((v) => v.role === 'lead');
    if (lead) this.moveVeh(lead, 75, LANES[1], 50 / KMH);
    this.clearAround(30, 20);
  }

  /** 다른 차를 s 근처에서 치운다(순간 이동 뒤 겹침 방지) */
  private clearAround(s: number, r: number): void {
    for (const v of this.vehs) {
      if (v.route !== 'loop' || v.dir !== 1) continue;
      const g = this.track.diff(s, v.s);
      if (Math.abs(g) < r) this.moveVeh(v, s + r + 25 + (v.id % 5) * 9, v.home, Math.max(v.v, this.ego.v));
    }
  }

  private moveVeh(v: Veh, s: number, d: number, sp: number): void {
    v.s = this.track.wrap(s);
    v.d = d;
    v.dT = d;
    v.v = sp;
    v.script = null;
    v.blink = 0;
    this.placeVeh(v);
  }

  // ───────────────────────── 돌발 상황 ─────────────────────────

  trigger(id: EventId): void {
    this.lastEventLevel = this.level;
    switch (id) {
      case 'brake':
        this.evBrake();
        break;
      case 'ped':
        this.evPed();
        break;
      case 'cutin':
        this.evCutin();
        break;
      case 'work':
        this.evWork();
        break;
      case 'rain':
        this.evRain();
        break;
    }
  }

  private evBrake(): void {
    const e = this.ego;
    let best: Veh | null = null;
    let bestGap = 95;
    for (const v of this.vehs) {
      if (v.route !== 'loop' || v.dir !== 1) continue;
      if (Math.abs(v.d - e.d) > 2.2) continue;
      const g = this.track.diff(e.s, v.s) - CAR_LEN;
      if (g > 3 && g < bestGap) {
        bestGap = g;
        best = v;
      }
    }
    if (!best) {
      best = this.vehs.find((v) => v.role === 'lead') ?? null;
      if (!best) return;
      const gap = clamp(e.v * 2.0 + 10, 22, 55);
      this.moveVeh(best, e.s + gap + CAR_LEN, e.d < 3.65 ? LANES[0] : LANES[1], e.v);
    }
    best.script = { kind: 'brake', t: 0, phase: 0 };
    this.say('앞차가 급정거해요!', 'warn');
    if (this.speedBy === 'system') {
      const L = this.level;
      this.log.push({
        text: L <= 2 ? `${L === 1 ? '간격 유지' : '주행 보조'}가 속도를 줄여요 — 그래도 지켜보고 대응할 책임은 나에게 있어요` : L === 3 ? '작동 구역 안이라 시스템이 스스로 감속해요' : '시스템이 스스로 감속해요(사람은 승객)',
        tone: 'info',
        level: L
      });
    } else this.log.push({ text: `속도는 내가 맡고 있어요 — 브레이크 ${KEYS.brake}를 밟아야 해요`, tone: 'info', level: this.level });
    this.brakeDone.add(this.level);
    if (this.brakeDone.has(0) && this.brakeDone.has(2)) this.task('brake02');
  }

  private evPed(): void {
    const e = this.ego;
    if (!isCity(e.s) || e.s > S_CITY_END - 70) {
      this.teleport(S_CURVE_END + 12, LANES[1], 40 / KMH);
      this.say('보행자는 시내 구간에서 건너요 — 시내로 옮겼어요', 'info');
    }
    const p = this.peds.find((x) => x.mode === 'idle' || x.mode === 'scenario');
    if (!p) return;
    let s = this.ego.s + clamp(this.ego.v * 2.8 + 12, 26, 45);
    // 교차로 한가운데는 피한다
    const ii = inIntersection(s, 14);
    if (ii >= 0) s = INTERSECTIONS[ii]! - CROSS_HALF - 16;
    if (s - this.ego.s < 18) s = this.ego.s + 22;
    p.mode = 'scenario';
    p.active = true;
    p.s = this.track.wrap(s);
    p.d = 9.0;
    p.dirD = -1;
    p.v = 1.45;
    p.walking = true;
    this.placePed(p);
    this.say('보행자가 길을 건너요!', 'warn');
  }

  private evCutin(): void {
    const e = this.ego;
    const lane = e.d < 3.65 ? 1 : 0; // 내 차로 옆 차로
    const cand = this.vehs.filter((v) => v.route === 'loop' && v.dir === 1 && v.role === 'normal' && Math.abs(v.home - LANES[lane]!) < 0.5);
    let v = cand.find((c) => {
      const g = this.track.diff(e.s, c.s);
      return g < -12 && g > -70;
    });
    if (!v) v = cand[0];
    if (!v) return;
    let back = -20;
    for (let k = 0; k < 6; k++) {
      const s = e.s + back;
      const busy = this.vehs.some((o) => o !== v && o.route === 'loop' && o.dir === 1 && Math.abs(o.d - LANES[lane]!) < 2 && Math.abs(this.track.diff(s, o.s)) < 9);
      if (!busy) break;
      back -= 10;
    }
    this.moveVeh(v, e.s + back, LANES[lane]!, Math.max(e.v + 5, 12));
    v.role = 'cutin';
    v.script = { kind: 'cutin', t: 0, phase: 0 };
    this.say('옆 차로의 차가 끼어들려고 해요!', 'warn');
  }

  private evWork(): void {
    const e = this.ego;
    this.works = this.works.filter((w) => !w.dyn);
    let s0 = e.s + Math.max(130, e.v * 12 + 50);
    // 교차로·고정 공사 구간과 겹치지 않게
    for (let k = 0; k < 8; k++) {
      const s1 = s0 + 60;
      const hitI = INTERSECTIONS.some((si) => si > s0 - TAPER - 20 && si < s1 + 25);
      const hitW = this.track.diff(WORK_FIXED[0] - TAPER - 40, s0) > 0 && this.track.diff(s0, WORK_FIXED[1] + 40) > 0;
      if (!hitI && !hitW) break;
      s0 += 60;
    }
    this.works.push({ s0: this.track.wrap(s0), s1: this.track.wrap(s0 + 60), dyn: true, id: this.workId++ });
    this.worksVersion++;
    this.say('앞에 공사 구간이 생겼어요(2차로 막힘)', 'warn');
  }

  private evRain(): void {
    if (this.weatherT > 0) {
      this.weatherT = 0;
      this.say('비·안개가 걷혔어요', 'info');
      return;
    }
    this.weatherT = 32;
    this.say('비가 오고 안개가 껴요 — 카메라·라이다가 멀리 못 봐요', 'warn');
    if (this.level === 3 && this.engaged) this.rainDone.add(3);
    if (this.level === 4) this.rainDone.add(4);
    if (this.rainDone.has(3) && this.rainDone.has(4)) this.task('rain34');
  }

  // ───────────────────────── 작동 조건 ─────────────────────────

  /** 공사 구간이 앞 dist m 안에 있거나 지금 그 안인가 */
  private workAhead(s: number, dist: number): Work | null {
    for (const w of this.works) {
      const a = this.track.diff(s, w.s0 - TAPER);
      const b = this.track.diff(s, w.s1 + 12);
      if ((a >= 0 && a < dist) || (a < 0 && b > 0)) return w;
    }
    return null;
  }

  /** 1·2단계 작동 조건: 차선이 잘 보임(공사 구간·짙은 비 아님) */
  private odd12Ok(strict: boolean): boolean {
    if (this.weather > (strict ? 0.35 : 0.5)) return false;
    return !this.workAhead(this.ego.s, strict ? 110 : 70);
  }

  private inOdd3(s: number): boolean {
    return s >= ODD3[0] && s < ODD3[1];
  }

  private odd3Ok(strict: boolean): boolean {
    const e = this.ego;
    if (!this.inOdd3(e.s)) return false;
    if (this.weather > 0.3) return false;
    if (strict && ODD3[1] - e.s < Math.max(e.v, 15) * 12 + 40) return false;
    return !this.workAhead(e.s, strict ? 320 : 200);
  }

  // ───────────────────────── 한 걸음 ─────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.lightT += dt;
    if (this.flashMsg) {
      this.flashMsg.t -= dt;
      if (this.flashMsg.t <= 0) this.flashMsg = null;
    }
    // 날씨
    if (this.weatherT > 0) this.weatherT = Math.max(0, this.weatherT - dt);
    const wt = this.weatherT > 0 ? 1 : 0;
    this.weather += (wt - this.weather) * Math.min(1, dt * 0.8);
    if (Math.abs(this.weather - wt) < 0.002) this.weather = wt;

    this.authority(dt);
    this.updateEgo(dt);
    for (const v of this.vehs) this.updateVeh(v, dt);
    for (const p of this.peds) this.updatePed(p, dt);
    this.checkCrash();
    this.tasksTick();
    // 지나간 임시 공사 구간 치우기
    for (const w of this.works) {
      if (w.dyn && this.track.diff(w.s1 + 80, this.ego.s) > 0 && this.track.diff(w.s1 + 80, this.ego.s) < 300) {
        this.works = this.works.filter((x) => x !== w);
        this.worksVersion++;
        break;
      }
    }
  }

  /** 단계별 권한 상태기계 */
  private authority(dt: number): void {
    const e = this.ego;
    const L = this.level;
    const inp = this.input;
    // 1단계: 차로 유지는 차선이 보일 때만
    if (L === 1 && this.l1 === 'lka' && !this.odd12Ok(false)) {
      this.l1 = null;
      this.say('차선이 잘 안 보여 차로 유지가 꺼졌어요 — 운전대를 잡으세요', 'warn');
    }
    // 2단계
    if (L === 2) {
      if (this.engaged && !this.odd12Ok(false)) {
        this.engaged = false;
        this.engageReason = 'odd';
        const w = this.workAhead(e.s, 120);
        this.say(w ? '공사 구간 — 시스템이 못 가요. 직접 운전하세요!' : '차선이 잘 안 보여요 — 주행 보조가 꺼졌어요. 직접 운전하세요!', 'warn');
        this.beep('warn');
      } else if (!this.engaged && this.engageReason === 'odd' && !this.lockout && this.odd12Ok(true) && !this.workAhead(e.s, 160)) {
        this.engaged = true;
        this.engageReason = null;
        this.egoLane = e.d < 3.65 ? 0 : 1;
        this.say('주행 보조가 다시 켜졌어요 — 눈은 계속 앞에', 'info');
      }
      if (this.engaged && inp.down) {
        this.engaged = false;
        this.engageReason = 'driver';
        this.flash('브레이크를 밟아 주행 보조가 꺼졌어요', 'info', 2.5);
      }
      // 한눈팔기 감시
      if (this.engaged && this.phone) {
        this.attentionT += dt;
        const st = this.attentionT > 11 ? 3 : this.attentionT > 7 ? 2 : this.attentionT > 3 ? 1 : 0;
        if (st > this.attentionStage) {
          this.attentionStage = st;
          if (st === 1) this.beep('warn');
          if (st === 2) this.beep('alarm');
          if (st === 3) {
            this.engaged = false;
            this.lockout = true;
            this.engageReason = 'lock';
            this.mrm = 'inlane';
            e.hazard = true;
            this.say('경고를 계속 무시해 주행 보조가 꺼지고 차가 서서히 멈춰요', 'danger');
            this.beep('alarm');
          }
        }
      } else if (!this.phone) {
        this.attentionT = 0;
        this.attentionStage = 0;
      }
    }
    // 3단계
    if (L === 3) {
      if (this.engaged && !this.tor) {
        let cause: 'odd' | 'work' | 'rain' | null = null;
        let reason = '';
        if (this.weather > 0.3) {
          cause = 'rain';
          reason = '비·안개로 작동 조건을 벗어났어요';
        } else if (this.workAhead(e.s, Math.max(e.v, 12) * 12 + 70)) {
          cause = 'work';
          reason = '앞에 공사 구간이 있어요';
        } else if (!this.inOdd3(e.s) || ODD3[1] - e.s < Math.max(e.v, 12) * 12 + 20) {
          cause = 'odd';
          reason = '작동 구역이 곧 끝나요';
        }
        if (cause) {
          this.tor = { t: 10, reason, cause };
          this.beep('alarm');
          this.say(`넘겨받기 요청: ${reason}`, 'tor');
        }
        if (this.engaged && !this.tor && (inp.down || inp.left || inp.right)) {
          this.engaged = false;
          this.flash('운전대·브레이크를 조작해 내가 넘겨받았어요', 'info', 2.5);
        }
      }
      if (this.tor) {
        if (inp.left || inp.right || inp.down) {
          this.space();
        } else {
          this.tor.t -= dt;
          if (Math.floor(this.tor.t + dt) !== Math.floor(this.tor.t) && this.tor.t > 0) this.beep('warn');
          if (this.tor.t <= 0) {
            this.tor = null;
            this.engaged = false;
            this.mrm = 'inlane';
            e.hazard = true;
            this.say('10초 안에 넘겨받지 않아 비상등을 켜고 차로 안에 멈춰요', 'danger');
            this.beep('alarm');
          }
        }
      }
      if (!this.engaged && !this.tor && this.mrm === 'inlane' && e.v < 0.05) {
        // 서 있는 상태 유지(스페이스를 기다림)
      }
      if (!this.engaged && !this.tor && !this.mrm && this.phone) this.attentionT += dt;
    }
    // 4단계
    if (L === 4) {
      if (this.weather > 0.3 && this.mrm !== 'pullover') {
        this.mrm = 'pullover';
        this.mrmStopS = e.s + Math.max(45, (e.v * e.v) / (2 * 1.6));
        e.hazard = true;
        this.egoLane = 1;
        this.say('4단계: 날씨가 작동 조건을 벗어나 스스로 길가에 세워요(사람에게 넘기지 않아요)', 'ok');
      } else if (this.weather < 0.15 && this.mrm === 'pullover' && !this.dest) {
        this.mrm = null;
        e.hazard = false;
        this.say('날씨가 좋아져 다시 출발해요', 'info');
      }
      if ((inp.left || inp.right || inp.up || inp.down) && this.hintT <= 0) {
        this.hintT = 4;
        this.flash('4단계에서는 승객이에요 — 운전은 시스템이 해요', 'info', 2.5);
      }
    }
    if (L === 5 && (inp.left || inp.right || inp.up || inp.down) && this.hintT <= 0) {
      this.hintT = 4;
      this.flash('5단계 차에는 운전대와 페달이 없어요', 'info', 2.5);
    }
    // 시스템이 속도를 맡고 있는데 가속(W·↑)을 누르면 — 무시하지 않고 누가 운전하는지와 넘겨받는 법을 알려 준다
    if (L <= 3 && inp.up && !inp.down && this.speedBy === 'system' && !this.tor && this.hintT <= 0) {
      this.hintT = 4;
      const msg = this.mrm ? KEYS.upMrm : L === 1 ? KEYS.upL1acc : L === 2 ? KEYS.upL2 : KEYS.upL3;
      this.flash(msg, 'info', 3);
    }
    if (this.hintT > 0) this.hintT -= dt;
    // 1단계: 브레이크를 밟으면 간격 유지 해제
    if (L === 1 && this.l1 === 'acc' && inp.down) {
      this.l1 = null;
      this.flash('브레이크를 밟아 간격 유지가 꺼졌어요', 'info', 2.5);
    }
    // 2단계 조향 덮어쓰기(잠깐)
    if (inp.left || inp.right) this.overrideT = 0.6;
    else if (this.overrideT > 0) this.overrideT -= dt;

    // 누가 맡나
    let steer: Ctrl = 'human';
    let speed: Ctrl = 'human';
    if (L === 1) {
      if (this.l1 === 'lka' && this.overrideT <= 0) steer = 'system';
      if (this.l1 === 'acc') speed = 'system';
    } else if (L === 2) {
      if (this.engaged || this.mrm) {
        speed = 'system';
        steer = this.overrideT > 0 && !this.mrm ? 'human' : 'system';
      }
    } else if (L === 3) {
      if (this.engaged || this.tor || this.mrm) {
        steer = 'system';
        speed = 'system';
      }
    } else if (L >= 4) {
      steer = 'system';
      speed = 'system';
    }
    this.steerBy = steer;
    this.speedBy = speed;
    // 손
    if (L >= 4) this.hands = this.phone ? 'phone' : 'lap';
    else if (this.phone) this.hands = 'phone';
    else if (steer === 'human' || (L === 1 && this.l1 === 'lka')) this.hands = 'wheel';
    else this.hands = 'lap';
  }

  // ───────────────────────── 내 차 ─────────────────────────

  private updateEgo(dt: number): void {
    const e = this.ego;
    const T = this.track;
    const inp = this.input;
    const L = this.level;
    // 지금 차로
    if (this.steerBy === 'human') this.egoLane = e.d < 3.65 ? 0 : 1;

    // ── 조향 ──
    let wheelTarget = e.wheelDeg;
    if (this.crashT > 0) {
      // 충돌 직후 잠깐 그대로
    } else if (this.steerBy === 'human' && L < 4) {
      const rate = 150;
      if (inp.left && !inp.right) wheelTarget = e.wheelDeg + rate * dt;
      else if (inp.right && !inp.left) wheelTarget = e.wheelDeg - rate * dt;
      else wheelTarget = e.wheelDeg - Math.sign(e.wheelDeg) * Math.min(Math.abs(e.wheelDeg), (12 + e.v * 0.6) * dt);
      e.wheelDeg = clamp(wheelTarget, -450, 450);
    } else {
      // 시스템: 목표 차로를 순수 추종
      let dT: number = LANES[this.egoLane] ?? LANES[1];
      // 공사 구간 비켜 가기(4·5단계 시스템만 차로를 바꾼다)
      if (L >= 4) dT = this.systemLane();
      if (this.mrm === 'pullover' || (this.dest && this.destNear())) dT = pulloverD(e.s, T.L);
      const Ld = clamp(5 + e.v * 0.75, 6.5, 26);
      const P = T.pose(e.s + Ld, dT, this.P);
      const fx = Math.cos(e.h);
      const fz = -Math.sin(e.h);
      const dx = P.x - e.rx;
      const dz = P.z - e.rz;
      const fwd = dx * fx + dz * fz;
      // 왼쪽 단위벡터 = (−sin h, −cos h)
      const lft = dx * -Math.sin(e.h) + dz * -Math.cos(e.h);
      const ld = Math.hypot(fwd, lft);
      const alpha = Math.atan2(lft, fwd);
      const delta = Math.atan((2 * WHEELBASE * Math.sin(alpha)) / Math.max(1, ld));
      const want = clamp((delta * 180) / Math.PI * STEER_RATIO, -480, 480);
      const maxRate = 420 * dt;
      e.wheelDeg += clamp(want - e.wheelDeg, -maxRate, maxRate);
    }
    e.delta = ((e.wheelDeg / STEER_RATIO) * Math.PI) / 180;

    // ── 속도 ──
    let acc = 0;
    const lead = this.egoLeader();
    this.leadGap = lead.vehGap;
    if (this.crashT > 0) {
      this.crashT -= dt;
      acc = -12;
    } else if (this.speedBy === 'human' && L < 4) {
      if (inp.up && !inp.down) acc = 2.6 * (1 - e.v / 36);
      else if (inp.down) acc = -6.5;
      else acc = -0.25 - e.v * 0.006;
    } else {
      let v0 = this.vLimitAhead(e.s, 1);
      if (this.weather > 0.2) v0 *= L === 5 ? 0.65 : 0.75;
      if (this.tor) v0 = Math.min(v0, (limitKmh(e.s) / KMH) * 0.85);
      let gap = lead.gap;
      let vL = lead.v;
      if (this.mrm === 'inlane') {
        acc = e.v > 0.001 ? -3 : 0;
        v0 = 0;
      }
      if (this.mrm === 'pullover') {
        const g = T.diff(e.s, this.mrmStopS) - 0;
        if (g < gap) {
          gap = Math.max(0.1, g);
          vL = 0;
        }
      }
      if (this.dest && this.destNear()) {
        const g = T.diff(e.s, this.dest.s ?? e.s);
        if (g < gap) {
          gap = Math.max(0.1, g + 2);
          vL = 0;
        }
      }
      if (this.mrm !== 'inlane') {
        acc = idm(e.v, v0, gap, e.v - vL, L >= 3 ? 1.8 : 1.5, 2.2);
        const maxDec = L >= 3 ? 6 : 3.5;
        acc = clamp(acc, -maxDec, 1.8);
      }
    }
    // 길 밖
    const sec = sectionOf(e.s);
    const edgeR = outerEdge(e.s) + shoulderW(e.s, T.L) + (sec === 'city' ? 0 : 0.6);
    const edgeL = -(outerEdge(e.s) + shoulderW(e.s, T.L) + (sec === 'city' ? 0 : 0.6));
    this.offroad = e.d > edgeR + 0.4 || e.d < edgeL - 0.4;
    if (this.offroad) {
      acc = Math.min(acc, -5);
      this.offroadT += dt;
      if (e.v < 0.3 && this.offroadT > 1.2) {
        this.placeEgo(e.s, LANES[1], 0);
        this.offroadT = 0;
        this.offroad = false;
        this.say('차를 차로 안으로 다시 옮겼어요', 'info');
      }
    } else this.offroadT = 0;

    // ── 긴급 자동 제동(모든 단계) ──
    this.fcw = false;
    const vr = e.v - lead.vAlong;
    if (vr > 0.3 && lead.gap < 120) {
      const ttc = lead.gap / vr;
      const aReq = (vr * vr) / (2 * Math.max(0.25, lead.gap - 1.2));
      if (ttc < 2.6 && this.speedBy === 'human') this.fcw = true;
      if (!this.aeb && (aReq > 4.2 || (lead.gap < 1.6 && vr > 0.5))) {
        this.aeb = true;
        this.aebHold = 0.8;
        this.beep('alarm');
        const who = this.speedBy === 'human' ? '긴급 자동 제동! 시스템이 잠깐 끼어들어 차를 세웠어요' : '긴급 자동 제동! 보통 감속으로는 모자라 세게 제동했어요';
        this.say(who + (L <= 2 ? ` (${L}단계: 운전은 여전히 내가)` : ''), 'danger');
      }
      if (this.aeb) acc = Math.min(acc, -clamp(aReq * 1.3, 6, 10));
    }
    if (this.aeb) {
      if (vr <= 0.1 || e.v < 0.1) {
        this.aebHold -= dt;
        if (this.aebHold <= 0) this.aeb = false;
        acc = Math.min(acc, e.v > 0.05 ? -6 : 0);
      }
    }
    if (this.fcw && !this.aeb) {
      if (this.laneWarnT <= 0) {
        this.beep('warn');
        this.laneWarnT = 0.7;
      }
    }
    if (this.laneWarnT > 0) this.laneWarnT -= dt;

    e.v = Math.max(0, e.v + acc * dt);
    if (e.v === 0 && acc < 0) acc = 0;
    e.a = acc;
    e.brake = acc < -0.6 || (e.v < 0.05 && this.speedBy === 'system');

    // ── 움직이기(뒤축 자전거 모델) ──
    e.rx += Math.cos(e.h) * e.v * dt;
    e.rz -= Math.sin(e.h) * e.v * dt;
    e.h += (e.v / WHEELBASE) * Math.tan(e.delta) * dt;
    e.x = e.rx + Math.cos(e.h) * (WHEELBASE / 2);
    e.z = e.rz - Math.sin(e.h) * (WHEELBASE / 2);
    e.spin += (e.v / 0.39) * dt;
    const pr = T.project(e.x, e.z, this.egoHint);
    e.s = pr.s;
    e.d = pr.d;
    this.egoHint = pr.s;
    // 깜빡이(시스템이 차로를 바꿀 때)
    if (this.steerBy === 'system') {
      const want = this.mrm === 'pullover' || (this.dest && this.destNear()) ? pulloverD(e.s, T.L) : L >= 4 ? this.systemLane() : (LANES[this.egoLane] ?? LANES[1]);
      e.blink = Math.abs(e.d - want) > 0.5 ? (want > e.d ? 1 : -1) : 0;
    } else e.blink = 0;
    // 도착
    if (this.dest && this.destNear() && e.v < 0.1 && Math.abs(T.diff(e.s, this.dest.s ?? e.s)) < 8) {
      this.arriveT += dt;
      e.hazard = true;
      if (this.arriveT > 3.5) {
        this.say(`「${this.dest.name}」에 도착했어요 — 다음 목적지를 골라 보세요`, 'ok');
        this.dest = null;
        this.arriveT = 0;
        e.hazard = false;
      }
    }
    // 고속도로 중앙 분리대
    if (sec === 'hw' && e.d < 0.45 && e.d > -0.45 && e.v > 0.5 && this.crashT <= 0) this.crash('중앙 분리대에 부딪혔어요!');
    this.prevS = e.s;
  }

  private destNear(): boolean {
    if (!this.dest || this.dest.s === undefined) return false;
    const g = this.track.diff(this.ego.s, this.dest.s);
    return g > -10 && g < 110;
  }

  /** 4·5단계 시스템이 고르는 차로(공사 구간이면 1차로로) */
  private systemLane(): number {
    const e = this.ego;
    const w = this.workAhead(e.s, 110);
    let lane = this.egoLane;
    if (w) lane = 0;
    else if (lane === 0) {
      // 공사 구간을 지나면 2차로로 돌아간다(옆 차로가 비었을 때)
      if (this.laneFree(e.s, LANES[1])) lane = 1;
    }
    if (lane === 0 && this.egoLane === 1 && !this.laneFree(e.s, LANES[0])) lane = 1;
    this.egoLane = lane;
    return LANES[lane] ?? LANES[1];
  }

  private laneFree(s: number, d: number, self?: Veh): boolean {
    const T = this.track;
    for (const v of this.vehs) {
      if (v === self || v.route !== 'loop' || v.dir !== 1) continue;
      if (Math.abs(v.d - d) > 2.2 && Math.abs(v.dT - d) > 2.2) continue;
      const g = T.diff(s, v.s);
      if (g > -14 && g < 16) return false;
    }
    if (self) {
      const e = this.ego;
      if (Math.abs(e.d - d) < 2.2) {
        const g = T.diff(s, e.s);
        if (g > -14 && g < 16) return false;
      }
    }
    return true;
  }

  /** 앞쪽 제한 속도(감속 여유를 두고 미리 줄인다) */
  private vLimitAhead(s: number, dir: number): number {
    let v = Infinity;
    for (let k = 0; k <= 120; k += 6) {
      const lim = limitKmh(this.track.wrap(s + dir * k)) / KMH;
      v = Math.min(v, Math.sqrt(lim * lim + 2 * 1.3 * k));
    }
    return v;
  }

  /** 내 차 앞의 가장 가까운 장애물(차·보행자·고깔·정지선) */
  private egoLeader(): { gap: number; v: number; vAlong: number; vehGap: number | null } {
    const e = this.ego;
    const T = this.track;
    let gap = 250;
    let vL = 30;
    let vAlong = 30;
    let vehGap: number | null = null;
    // 앞으로 1초 뒤 옆 위치도 본다(차로를 바꾸는 중)
    const dNow = e.d;
    const dFut = e.d + Math.sin(-(e.h - T.heading(e.s))) * e.v * 0.8;
    const sys = this.speedBy === 'system';
    const dSys = sys && this.level >= 4 ? (LANES[this.egoLane] ?? dNow) : dNow;
    const overlap = (d: number, w: number): boolean => {
      const m = (CAR_WID + w) / 2 + 0.25;
      return Math.abs(d - dNow) < m || Math.abs(d - dFut) < m || (sys && Math.abs(d - dSys) < m);
    };
    for (const v of this.vehs) {
      if (v.route === 'loop') {
        if (!overlap(v.d, v.wid)) continue;
        const ds = T.diff(e.s, v.s);
        if (ds <= 0 || ds > 200) continue;
        const g = ds - (CAR_LEN + v.len) / 2;
        const va = v.dir * v.v;
        if (g < gap) {
          gap = g;
          vL = Math.max(0, va);
          vAlong = va;
        }
        if (v.dir === 1 && (vehGap === null || g < vehGap)) vehGap = Math.max(0, g);
      } else if (v.active) {
        // 교차 도로의 차가 교차로 안에 있으면
        const i = v.cross;
        const sI = INTERSECTIONS[i]!;
        const ds = T.diff(e.s, sI);
        if (ds < -10 || ds > 80) continue;
        if (Math.abs(v.z - CITY_Z) > CROSS_HALF + 2.5) continue;
        const pr = T.project(v.x, v.z, sI);
        if (Math.abs(pr.d - dNow) > CAR_WID / 2 + 2.6) continue;
        const g = T.diff(e.s, pr.s) - CAR_LEN / 2 - 1.2;
        if (g > -2 && g < gap) {
          gap = Math.max(0.1, g);
          vL = 0;
          vAlong = 0;
        }
      }
    }
    // 보행자
    for (const p of this.peds) {
      if (!p.active || p.mode === 'idle' || p.mode === 'walk') continue;
      if (!this.pedConflict(p, dNow, CAR_WID) && !this.pedConflict(p, dFut, CAR_WID)) continue;
      const g = T.diff(e.s, p.s) - CAR_LEN / 2 - 1.8;
      if (g > -1.5 && g < gap) {
        gap = Math.max(0.1, g);
        vL = 0;
        vAlong = 0;
      }
    }
    // 고깔
    for (const w of this.works) {
      for (const d of [dNow, dFut]) {
        const sh = this.coneHit(w, d + CAR_WID / 2 + 0.2);
        if (sh === null) continue;
        const g = T.diff(e.s, sh) - CAR_LEN / 2 - 0.5;
        if (g > -1 && g < gap) {
          gap = Math.max(0.1, g);
          vL = 0;
          vAlong = 0;
        }
      }
    }
    // 정지선(시스템이 속도를 맡을 때만 지킨다)
    if (sys) {
      for (let i = 0; i < INTERSECTIONS.length; i++) {
        const stopS = INTERSECTIONS[i]! - STOP_OFF;
        const g = T.diff(e.s, stopS) - CAR_LEN / 2;
        if (g < -0.5 || g > 120) continue;
        const lamp = this.mainLamp(i);
        if (lamp === 'R' || (lamp === 'Y' && g > (e.v * e.v) / (2 * 3.2))) {
          if (g < gap) {
            gap = Math.max(0.1, g);
            vL = 0;
          }
        }
      }
    }
    return { gap, v: vL, vAlong: gap < 250 ? vAlong : e.v, vehGap };
  }

  /** 보행자가 d 위치의 차로와 겹치거나 곧 겹칠까 */
  private pedConflict(p: Ped, d: number, w: number): boolean {
    if (!p.walking && p.mode !== 'scenario') return false;
    const m = w / 2 + 0.9;
    const fut = p.d + p.dirD * p.v * 1.6;
    if (Math.abs(p.d) > 9.5 && Math.abs(fut) > 9.5) return false;
    const lo = Math.min(p.d, fut);
    const hi = Math.max(p.d, fut);
    return hi > d - m && lo < d + m;
  }

  /** 고깔 줄이 d(바깥쪽 끝) 와 만나는 s(없으면 null) */
  coneHit(w: Work, d: number): number | null {
    if (d < 3.65) return null;
    const sA = w.s0 - TAPER;
    const out = outerEdge(this.track.wrap(sA));
    if (d >= out) return this.track.wrap(sA);
    return this.track.wrap(sA + ((out - d) / (out - 3.65)) * TAPER);
  }

  /** 고깔 줄의 d(s) — 그리기용 */
  coneLine(w: Work, s: number): number | null {
    const T = this.track;
    const a = T.diff(w.s0 - TAPER, s);
    const b = T.diff(w.s1, s);
    const out = outerEdge(T.wrap(s));
    if (a < 0) return null;
    if (T.diff(w.s0, s) < 0) return out - (out - 3.65) * (a / TAPER);
    if (b <= 0) return 3.65;
    if (b < 15) return 3.65 + (out - 3.65) * (b / 15);
    return null;
  }

  // ───────────────────────── 다른 차 ─────────────────────────

  private placeVeh(v: Veh): void {
    if (v.route === 'loop') {
      const P = this.track.pose(v.s, v.d, this.P);
      v.x = P.x;
      v.z = P.z;
      const lat = v.v > 0.5 ? Math.atan2(v.dd, v.v) : 0;
      v.h = v.dir === 1 ? P.h - lat : P.h + Math.PI + lat;
    } else {
      const xI = CROSS_X[v.cross]!;
      v.x = xI - v.d;
      v.z = -440 + v.s;
      v.h = v.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }
  }

  private updateVeh(v: Veh, dt: number): void {
    if (v.route === 'cross') {
      this.updateCross(v, dt);
      return;
    }
    const T = this.track;
    const e = this.ego;
    // 앞차(차·내 차)
    let gap = 250;
    let vL = 30;
    const overlapD = (d: number, w: number): boolean => {
      const m = (v.wid + w) / 2 + 0.35;
      return Math.abs(d - v.d) < m || Math.abs(d - v.dT) < m;
    };
    for (const o of this.vehs) {
      if (o === v || o.route !== 'loop') continue;
      if (o.dir !== v.dir || !overlapD(o.d, o.wid)) continue;
      const ds = v.dir * T.diff(v.s, o.s);
      if (ds <= 0 || ds > 200) continue;
      const g = ds - (v.len + o.len) / 2;
      if (g < gap) {
        gap = g;
        vL = o.v;
      }
    }
    // 내 차
    {
      const sameDir = Math.abs(((e.h - T.heading(e.s)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) < 1.2;
      if (overlapD(e.d, CAR_WID)) {
        const ds = v.dir * T.diff(v.s, e.s);
        if (ds > 0 && ds < 200) {
          const g = ds - (v.len + CAR_LEN) / 2;
          if (g < gap) {
            gap = g;
            vL = v.dir === 1 && sameDir ? e.v : 0;
          }
        }
      }
    }
    // 신호
    if (v.dir === 1 || v.dir === -1) {
      for (let i = 0; i < INTERSECTIONS.length; i++) {
        const stopS = INTERSECTIONS[i]! - v.dir * STOP_OFF;
        const g = v.dir * T.diff(v.s, stopS) - v.len / 2;
        if (g < -0.5 || g > 150) continue;
        const lamp = this.mainLamp(i);
        let stop = lamp === 'R' || (lamp === 'Y' && g > (v.v * v.v) / (2 * 3.2));
        // 교차로 안에 교차 도로 차가 있으면
        if (!stop) stop = this.vehs.some((c) => c.route === 'cross' && c.active && c.cross === i && Math.abs(c.z - CITY_Z) < CROSS_HALF + 1);
        if (stop && g < gap) {
          gap = Math.max(0.1, g);
          vL = 0;
        }
      }
    }
    // 고깔(우리 방향만)
    if (v.dir === 1) {
      for (const w of this.works) {
        const sh = this.coneHit(w, Math.max(v.d, v.dT) + v.wid / 2 + 0.25);
        if (sh === null) continue;
        const g = T.diff(v.s, sh) - v.len / 2 - 0.5;
        if (g > -1 && g < gap) {
          gap = Math.max(0.1, g);
          vL = 0;
        }
      }
    }
    // 보행자
    for (const p of this.peds) {
      if (!p.active || p.mode === 'walk' || p.mode === 'idle') continue;
      if (!this.pedConflict(p, v.d, v.wid)) continue;
      const g = v.dir * T.diff(v.s, p.s) - v.len / 2 - 2;
      if (g > -1.5 && g < gap) {
        gap = Math.max(0.1, g);
        vL = 0;
      }
    }

    let v0 = this.vLimitAhead(v.s, v.dir) * v.vf;
    if (this.weather > 0.2) v0 *= 0.75;
    // 앞차(lead)는 내 차 앞 30~55 m를 지키려 한다
    if (v.role === 'lead' && !v.script) {
      const g = T.diff(e.s, v.s) - CAR_LEN;
      if (g > 0 && g < 150) {
        if (g > 58) v0 *= 0.72;
        else if (g < 30) v0 *= 1.12;
      }
    }
    let acc = idm(v.v, v0, gap, v.v - vL, 1.6, 2.4);
    acc = clamp(acc, -7, 2);
    // 각본
    const sc = v.script;
    if (sc) {
      sc.t += dt;
      if (sc.kind === 'brake') {
        if (sc.phase === 0) {
          acc = -7.5;
          v.hazard = false;
          if (v.v <= 0.05) {
            sc.phase = 1;
            sc.t = 0;
          }
        } else {
          acc = Math.min(acc, 0);
          v.hazard = true;
          if (sc.t > 3) {
            v.script = null;
            v.hazard = false;
          }
        }
      } else if (sc.kind === 'cutin') {
        const g = T.diff(e.s, v.s) - CAR_LEN;
        if (sc.phase === 0) {
          v0 = Math.max(e.v + 5.5, 12);
          acc = clamp(idm(v.v, v0, gap, v.v - vL, 2.5, 2.4), -7, 3);
          if (sc.t > 25) {
            v.script = null;
            v.role = 'normal';
          } else if (g > 3.5) {
            sc.phase = 1;
            sc.t = 0;
            v.dT = e.d < 3.65 ? LANES[0] : LANES[1];
            v.blink = v.dT > v.d ? 1 : -1;
          }
        } else if (sc.phase === 1) {
          if (Math.abs(v.d - v.dT) < 0.3) {
            sc.phase = 2;
            sc.t = 0;
            v.blink = 0;
          }
        } else {
          acc = Math.min(acc, sc.t < 2.2 ? -3.2 : acc);
          if (sc.t > 3) {
            v.script = null;
            v.home = v.dT;
            v.role = 'normal';
          }
        }
      }
    }
    // 공사 구간 앞 차로 바꾸기(우리 방향 2차로 차)
    if (v.dir === 1 && !v.script) {
      const w = this.workAheadFor(v.s, 110);
      if (w && Math.abs(v.dT - LANES[1]) < 0.3 && this.laneFree(v.s, LANES[0], v)) {
        v.dT = LANES[0];
        v.blink = -1;
      } else if (!w && Math.abs(v.home - LANES[1]) < 0.3 && Math.abs(v.dT - LANES[0]) < 0.3 && this.laneFree(v.s, LANES[1], v)) {
        v.dT = LANES[1];
        v.blink = 1;
      }
      if (v.blink !== 0 && Math.abs(v.d - v.dT) < 0.15 && !(sc && sc.kind === 'cutin' && sc.phase === 1)) v.blink = 0;
    }
    v.v = Math.max(0, v.v + acc * dt);
    v.a = acc;
    v.brake = acc < -0.8 || v.v < 0.1;
    v.s = T.wrap(v.s + v.dir * v.v * dt);
    // 옆으로(차로 바꾸기)
    const rate = sc && sc.kind === 'cutin' ? 1.6 : 1.0;
    const dd = clamp(v.dT - v.d, -rate * dt, rate * dt);
    // 부드럽게(속도에 비례하게 꺾이도록)
    v.dd = v.dd + (dd / Math.max(dt, 1e-4) - v.dd) * Math.min(1, dt * 6);
    v.d += v.dd * dt;
    if (Math.abs(v.dT - v.d) < 0.02) {
      v.d = v.dT;
      v.dd = 0;
    }
    v.spin += (v.v / 0.36) * dt;
    this.placeVeh(v);
  }

  private workAheadFor(s: number, dist: number): Work | null {
    for (const w of this.works) {
      const a = this.track.diff(s, w.s0 - TAPER);
      const b = this.track.diff(s, w.s1 + 6);
      if ((a >= 0 && a < dist) || (a < 0 && b > 0)) return w;
    }
    return null;
  }

  private updateCross(v: Veh, dt: number): void {
    const uC = 440 + CITY_Z; // 교차로 중심 u = 290
    if (!v.active) {
      v.respawn -= dt;
      if (v.respawn <= 0) {
        const start = v.dir === 1 ? 2 : 330;
        const busy = this.vehs.some((o) => o !== v && o.route === 'cross' && o.active && o.cross === v.cross && o.dir === v.dir && Math.abs(o.s - start) < 12);
        if (!busy) {
          v.active = true;
          v.s = start;
          v.v = v.dir === 1 ? 9 : 3;
        } else v.respawn = 1;
      }
      this.placeVeh(v);
      return;
    }
    let gap = 250;
    let vL = 20;
    for (const o of this.vehs) {
      if (o === v || o.route !== 'cross' || !o.active || o.cross !== v.cross || o.dir !== v.dir) continue;
      const ds = v.dir * (o.s - v.s);
      if (ds <= 0) continue;
      const g = ds - (v.len + o.len) / 2;
      if (g < gap) {
        gap = g;
        vL = o.v;
      }
    }
    const stopU = uC - v.dir * STOP_OFF;
    const g = v.dir * (stopU - v.s) - v.len / 2;
    if (g > -0.5 && g < 150) {
      const lamp = this.crossLamp(v.cross);
      let stop = lamp === 'R' || (lamp === 'Y' && g > (v.v * v.v) / (2 * 3.2));
      // 큰길 교차로 안에 차가 있으면 기다린다
      if (!stop) {
        const sI = INTERSECTIONS[v.cross]!;
        const T = this.track;
        const busy = (s: number, d: number): boolean => Math.abs(T.diff(sI, s)) < CROSS_HALF + 2.6 && Math.abs(d) < 7.5;
        stop = busy(this.ego.s, this.ego.d) || this.vehs.some((o) => o.route === 'loop' && busy(o.s, o.d));
      }
      // 보도를 건너는 사람
      if (!stop) stop = this.peds.some((p) => p.active && p.mode === 'walk' && Math.abs(this.track.diff(INTERSECTIONS[v.cross]!, p.s)) < CROSS_HALF + 1.5 && Math.abs(p.d) > 7);
      if (stop && g < gap) {
        gap = Math.max(0.1, g);
        vL = 0;
      }
    }
    const acc = clamp(idm(v.v, 11 * v.vf, gap, v.v - vL, 1.6, 2.4), -7, 2);
    v.v = Math.max(0, v.v + acc * dt);
    v.a = acc;
    v.brake = acc < -0.8 || v.v < 0.1;
    v.s += v.dir * v.v * dt;
    v.spin += (v.v / 0.36) * dt;
    // 끝까지 가면 사라졌다가 다시 나온다(남쪽 끝 = 주차 건물 입구)
    if ((v.dir === 1 && v.s > 333) || (v.dir === -1 && v.s < 1)) {
      v.active = false;
      v.respawn = 3 + v.id * 0.7;
    }
    this.placeVeh(v);
  }

  // ───────────────────────── 보행자 ─────────────────────────

  private placePed(p: Ped): void {
    const P = this.track.pose(p.s, p.d, this.P);
    p.x = P.x;
    p.z = P.z;
    if (p.mode === 'walk') p.h = p.dirS > 0 ? P.h : P.h + Math.PI;
    else p.h = P.h + (p.dirD > 0 ? -Math.PI / 2 : Math.PI / 2);
  }

  private updatePed(p: Ped, dt: number): void {
    if (!p.active || p.mode === 'idle') return;
    const T = this.track;
    if (p.mode === 'walk') {
      // 교차 도로를 건너기 전에 교차 도로 신호가 초록이면 기다린다
      let wait = false;
      for (let i = 0; i < INTERSECTIONS.length; i++) {
        const ds = T.diff(p.s, INTERSECTIONS[i]!) * p.dirS;
        if (ds > CROSS_HALF && ds < CROSS_HALF + 1.2 && this.crossLamp(i) !== 'R') wait = true;
      }
      p.walking = !wait;
      if (!wait) p.s = T.wrap(p.s + p.dirS * p.v * dt);
      const lo = S_CURVE_END + 6;
      const hi = S_CITY_END - 6;
      if (p.s > hi && p.dirS > 0) p.dirS = -1;
      if (p.s < lo && p.dirS < 0) p.dirS = 1;
    } else if (p.mode === 'cross') {
      const i = p.cw;
      const can = this.walkMain(i);
      const onRoad = Math.abs(p.d) < 9.2;
      if (onRoad || can) {
        // 막 초록이 끝날 무렵에는 새로 건너지 않는다
        if (!onRoad && this.phase(i) > 21) p.walking = false;
        else {
          p.walking = true;
          p.d += p.dirD * p.v * 1.2 * dt;
          if (Math.abs(p.d) > 9.8 && Math.sign(p.d) === p.dirD) {
            p.d = 9.8 * p.dirD;
            p.dirD = -p.dirD as 1 | -1;
            p.walking = false;
          }
        }
      } else p.walking = false;
    } else if (p.mode === 'scenario') {
      p.walking = true;
      p.d += p.dirD * p.v * dt;
      if (p.d < -9.6) {
        // 건너편 보도에 닿으면 보도를 따라 걷는다
        p.mode = 'walk';
        p.d = -9.6;
        p.dirS = -1;
        if (!isCity(p.s)) {
          p.active = false;
          p.mode = 'idle';
        }
      }
    }
    if (p.walking) p.phase += dt * p.v * 3.4;
    this.placePed(p);
  }

  // ───────────────────────── 충돌 ─────────────────────────

  private crash(msg: string): void {
    const e = this.ego;
    this.crashT = 1.6;
    this.crashMsg = msg;
    e.v = 0;
    // 살짝 뒤로 물린다
    e.rx -= Math.cos(e.h) * 0.6;
    e.rz += Math.sin(e.h) * 0.6;
    e.x = e.rx + Math.cos(e.h) * (WHEELBASE / 2);
    e.z = e.rz - Math.sin(e.h) * (WHEELBASE / 2);
    this.say(msg, 'danger');
    this.beep('alarm');
  }

  private checkCrash(): void {
    if (this.crashT > 0) return;
    const e = this.ego;
    const fx = Math.cos(e.h);
    const fz = -Math.sin(e.h);
    for (const v of this.vehs) {
      if (!v.active) continue;
      const dx = v.x - e.x;
      const dz = v.z - e.z;
      if (dx * dx + dz * dz > 49) continue;
      const lx = dx * fx + dz * fz;
      const lz = dx * Math.sin(e.h) + dz * Math.cos(e.h);
      const rel = v.h - e.h;
      const c = Math.abs(Math.cos(rel));
      const s = Math.abs(Math.sin(rel));
      const ex = c * (v.len / 2) + s * (v.wid / 2);
      const ez = s * (v.len / 2) + c * (v.wid / 2);
      if (Math.abs(lx) < CAR_LEN / 2 + ex - 0.15 && Math.abs(lz) < CAR_WID / 2 + ez - 0.15) {
        this.crash('다른 차와 부딪혔어요!');
        v.v = 0;
        return;
      }
    }
    for (const p of this.peds) {
      if (!p.active || p.mode === 'idle') continue;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const lx = dx * fx + dz * fz;
      const lz = dx * Math.sin(e.h) + dz * Math.cos(e.h);
      if (Math.abs(lx) < CAR_LEN / 2 + 0.25 && Math.abs(lz) < CAR_WID / 2 + 0.25 && e.v > 0.3) {
        this.crash('보행자와 부딪혔어요!');
        return;
      }
    }
    for (const w of this.works) {
      const ln = this.coneLine(w, e.s);
      if (ln !== null && e.d + CAR_WID / 2 > ln + 0.1 && e.v > 0.3 && e.d < ln + 6) {
        this.crash('공사 구간 고깔에 부딪혔어요!');
        return;
      }
    }
  }

  // ───────────────────────── 과제·메시지 ─────────────────────────

  private tasksTick(): void {
    const e = this.ego;
    const T = this.track;
    // 1단계 간격 유지만 + 굽은 길
    const inCurve = e.s >= S_HW_END && e.s < S_CURVE_END;
    if (this.level === 1 && this.l1 === 'acc' && inCurve) {
      if (!this.curveRun && e.s < S_HW_END + 15) this.curveRun = { ok: true, maxErr: 0 };
      if (this.curveRun) {
        const err = Math.abs(e.d - LANES[1]);
        const err0 = Math.abs(e.d - LANES[0]);
        const m = Math.min(err, err0);
        this.curveRun.maxErr = Math.max(this.curveRun.maxErr, m);
        if (m > 1.75 || this.offroad || this.crashT > 0) this.curveRun.ok = false;
      }
    } else if (this.curveRun) {
      if (T.diff(S_CURVE_END, e.s) >= 0 && T.diff(S_CURVE_END, e.s) < 20 && this.level === 1 && this.l1 === 'acc' && this.curveRun.ok) {
        this.say('굽은 길 통과! 간격 유지는 속도만, 운전대는 내가 돌렸어요', 'ok');
        this.task('l1curve');
      }
      this.curveRun = null;
    }
    // 차로 이탈 경고(사람이 조향할 때)
    if (this.steerBy === 'human' && this.level <= 3 && e.v > 5 && !this.offroad) {
      const m = Math.min(...LANES.slice(0, sectionOf(e.s) === 'hw' ? 3 : 2).map((c) => Math.abs(e.d - c)));
      if (m > 1.25 && this.laneWarnT <= 0 && e.d > 0) {
        this.flash('차로를 벗어나고 있어요!', 'warn', 1.2);
        this.beep('soft');
        this.laneWarnT = 1.4;
      }
      if (e.d < 0 && sectionOf(e.s) !== 'hw' && this.laneWarnT <= 0) {
        this.flash('중앙선을 넘었어요! 맞은편 차로예요', 'danger', 1.5);
        this.beep('warn');
        this.laneWarnT = 1.6;
      }
    }
    // 빨간불 지나침(사람이 속도를 맡을 때)
    if (this.speedBy === 'human') {
      for (let i = 0; i < INTERSECTIONS.length; i++) {
        const stopS = INTERSECTIONS[i]! - STOP_OFF;
        const before = T.diff(this.prevS, stopS);
        const after = T.diff(e.s, stopS);
        if (before > -2 && after < 0 && before >= 0 && this.mainLamp(i) === 'R') {
          this.say('빨간불에 지나갔어요! 신호는 내가 지켜야 해요', 'danger');
        }
      }
    }
    void this.lastEventLevel;
  }

  private task(id: string): void {
    this.tasks.push(id);
  }

  private say(text: string, tone: Tone): void {
    this.log.push({ text, tone, level: this.level });
    this.flash(text, tone, tone === 'danger' ? 3.2 : 3.6);
  }

  flash(text: string, tone: Tone, dur: number): void {
    this.flashMsg = { a: { text, tone, key: text }, t: dur };
  }

  private beep(k: 'soft' | 'warn' | 'alarm'): void {
    this.beepQ.push(k);
  }

  takeBeeps(): ('soft' | 'warn' | 'alarm')[] {
    const q = this.beepQ.slice();
    this.beepQ.length = 0;
    return q;
  }

  /** 지금 가장 중요한 알림 */
  alert(): Alert | null {
    const e = this.ego;
    if (this.crashT > 0) return { text: this.crashMsg, tone: 'danger', key: 'crash' };
    if (this.tor) return { text: '넘겨받으세요!', sub: `${this.tor.reason} — ${Math.ceil(this.tor.t)}초 안에 스페이스(운전대 잡기)`, tone: 'tor', key: 'tor' };
    if (this.aeb) return { text: '긴급 자동 제동!', sub: this.speedBy === 'human' ? '부딪히기 직전에 시스템이 잠깐 끼어들었어요' : '시스템이 세게 제동했어요', tone: 'danger', key: 'aeb' };
    if (this.level === 2 && this.attentionStage >= 1 && this.engaged) {
      return this.attentionStage >= 2
        ? { text: '앞을 보세요!!', sub: '계속 무시하면 주행 보조가 꺼져요 — 스페이스(앞 보기)', tone: 'danger', key: 'att2' }
        : { text: '앞을 보세요!', sub: '2단계에서는 손은 놓아도 눈은 늘 앞에 — 스페이스(앞 보기)', tone: 'warn', key: 'att1' };
    }
    if (this.level === 2 && this.lockout) return { text: '주행 보조가 꺼졌어요', sub: e.v > 0.1 ? '차가 서서히 멈춰요(비상등)' : '스페이스(앞 보기)를 누르면 다시 출발해요', tone: 'danger', key: 'lock' };
    if (this.level === 3 && this.mrm === 'inlane') return { text: e.v > 0.1 ? '차로 안에 멈추는 중' : '차로 안에 멈췄어요', sub: '비상등을 켰어요 — 스페이스로 운전대를 잡으세요', tone: 'danger', key: 'mrm3' };
    if (this.fcw) return { text: '충돌 경고!', sub: `앞이 가까워요 — 브레이크 ${KEYS.brake}`, tone: 'warn', key: 'fcw' };
    if (this.offroad) return { text: '도로를 벗어났어요!', sub: '차를 세운 뒤 차로로 다시 옮겨요', tone: 'danger', key: 'off' };
    if (this.flashMsg) return this.flashMsg.a;
    if (this.level === 4 && this.mrm === 'pullover') return { text: e.v > 0.1 ? '스스로 길가에 세우는 중' : '길가에 안전하게 섰어요', sub: '4단계: 사람에게 넘기지 않고 시스템이 대응해요', tone: 'ok', key: 'pull' };
    if (this.level === 3 && !this.engaged && this.odd3Ok(true)) return { text: '작동 구역이에요', sub: '「자율주행 켜기」를 누르면 시스템이 운전해요', tone: 'info', key: 'odd3' };
    if (this.level === 3 && this.engaged && this.phone) return { text: '시스템이 운전 중', sub: '휴대폰을 봐도 되지만 넘겨받을 준비는 하고 있어야 해요', tone: 'info', key: 'l3phone' };
    if (this.level === 2 && !this.engaged && this.engageReason === 'odd' && this.workAhead(e.s, 140)) return { text: '공사 구간 — 직접 운전하세요', sub: `${KEYS.steer} 로 1차로로 비켜 가요`, tone: 'warn', key: 'l2work' };
    if (this.level <= 1 && e.v < 0.3 && !this.input.up) return { text: KEYS.goText, sub: KEYS.goSub, tone: 'info', key: 'go' };
    return null;
  }

  /** 차 위 표시: 지금 운전 주체 */
  who(): { kind: 'human' | 'system' | 'tor'; label: string; sub: string } {
    const L = this.level;
    if (this.tor) return { kind: 'tor', label: '넘겨받으세요!', sub: `${Math.ceil(this.tor.t)}초` };
    if (L === 0) return { kind: 'human', label: '사람', sub: '조향·속도 모두' };
    if (L === 1) return { kind: 'human', label: '사람', sub: this.l1 === 'acc' ? '속도만 시스템이 도움' : this.l1 === 'lka' ? '조향만 시스템이 도움' : '보조 꺼짐' };
    if (L === 2) return { kind: 'human', label: '사람', sub: this.engaged ? '조향·속도는 시스템이 도움' : this.mrm ? '보조 꺼짐 — 멈추는 중' : '보조 꺼짐' };
    if (L === 3) {
      if (this.mrm) return { kind: 'system', label: '시스템', sub: '차로 안에 멈춤' };
      return this.engaged ? { kind: 'system', label: '시스템', sub: '작동 구역 안' } : { kind: 'human', label: '사람', sub: '작동 구역 밖' };
    }
    if (L === 4) return { kind: 'system', label: '시스템', sub: this.mrm === 'pullover' ? '스스로 길가에 세움' : '허가 구역 안' };
    return { kind: 'system', label: '시스템', sub: '어디서나(가상의 차)' };
  }

  sectionName(): string {
    return ['고속 직선 구간', '굽은 길', '시내 구간', '서쪽 길'][['hw', 'curve', 'city', 'west'].indexOf(sectionOf(this.ego.s))] ?? '';
  }

  inLaneTo(): number {
    return LANE2_OUT;
  }

  /** 보행자 위치 확인용(그리기) */
  walkOut(): number {
    return WALK_OUT;
  }

  cwBand(): [number, number] {
    return [CW_NEAR, CW_FAR];
  }
}

/** 지능형 운전자 모델(IDM) 가속도 */
export function idm(v: number, v0: number, gap: number, dv: number, a: number, b: number): number {
  const s0 = 2.2;
  const T = 1.35;
  const sStar = s0 + Math.max(0, v * T + (v * dv) / (2 * Math.sqrt(a * b)));
  const g = Math.max(0.1, gap);
  const free = 1 - Math.pow(v / Math.max(0.5, v0), 4);
  return a * (free - (sStar / g) * (sStar / g));
}
