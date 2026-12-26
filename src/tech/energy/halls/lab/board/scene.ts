// ★ 낮·밤 발전 장치 회로 잇기 — 부품 모형과 전용 장면(작업대 위 회로판). 방 안 마당의 회로판도 같은 모형을 쓴다.
// 부품마다 단자 기둥이 붙은 작은 받침(단자 자리는 TERM_AT — 부품 가운데 기준). 붉은 기둥 = +, 푸른 기둥 = −, 놋쇠 기둥 = 스위치.
// 전선은 단자에서 단자로 이은 그대로 활처럼 그린다(WireSet). 노란 점은 전류가 흐르는 전선에만, 흐르는 쪽으로 간다(+ 에서 나와 − 로).
// 바람 전동기와 선풍기 전동기는 같은 꼴(motorG)이고 날개를 비튼 쪽만 다르다: 바람을 맞는 날개는 바람이 앞에서 불 때, 선풍기 날개는 바람을 앞으로 보낼 때 모두 반시계로 돈다.

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, placeRod, ELEC, MINUS, PLUS, HALL_COLOR } from '../common';
import { BOARD } from '../data';
import { FlowDots, LampSet, type Pt, boxG, cylG, mergeGeos, rodG, tubeG } from '../kit';
import { type Piece, type SymKind, battG, diodeG, drawSym, ledHeadG, ledLegG, motorG, pieces, propG, solarG } from '../gear';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { EPS, FAN_MIN, MAX_WIRES, STAGE_PARTS, type Level, type PartId, type Sol, type Stage, type Term, type Wire, partOf, stageTerms } from './sim';

type G = THREE.BufferGeometry;

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 회로판 크기 */
export const BW = 6.6;
export const BD = 3.7;
const POST_H = 0.2;

/** 단계마다 부품 가운데 [x, z] */
export const PLACE: Partial<Record<PartId, [number, number]>>[] = [
  { solar: [-2.35, -0.95], wind: [-2.35, 0.95], sw: [0, -0.05], fan: [2.35, -0.95], led: [2.35, 0.95] },
  { solar: [-2.35, -0.6], sw: [0, -0.75], batt: [0, 1.0], led: [2.35, -0.6] },
  { solar: [-2.35, -0.6], diode: [-0.75, -0.95], sw: [0.75, -0.75], batt: [0, 1.0], led: [2.35, -0.6] }
];
/** 부품 가운데에서 단자까지 [x, z] */
const TERM_AT: Record<Term, [number, number]> = {
  'solar+': [0.95, -0.27],
  'solar-': [0.95, 0.27],
  'wind+': [0.95, -0.27],
  'wind-': [0.95, 0.27],
  'fan+': [-0.95, -0.27],
  'fan-': [-0.95, 0.27],
  'led+': [-0.95, -0.27],
  'led-': [-0.95, 0.27],
  'batt+': [-0.85, 0],
  'batt-': [0.85, 0],
  'diode+': [-0.42, 0],
  'diode-': [0.42, 0],
  swc: [-0.42, 0],
  swd: [0.4, -0.3],
  swn: [0.4, 0.3]
};
/** 켜고 끄는 스위치(셋째 단계)의 두 단자 */
const SW1: Partial<Record<Term, [number, number]>> = { swc: [-0.32, 0], swn: [0.32, 0] };
const local = (st: Stage, t: Term): [number, number] => (st === 2 && SW1[t]) || TERM_AT[t];
export function termPos(st: Stage, t: Term, y = POST_H): Pt {
  const p = PLACE[st]![partOf(t)] ?? [0, 0];
  const q = local(st, t);
  return [p[0] + q[0], y, p[1] + q[1]];
}

const isPlus = (t: Term): boolean => t.endsWith('+');
const isMinus = (t: Term): boolean => t.endsWith('-');

const FAN_H = 0.74;
const MOTOR_R = 0.15;
export const PROP_R = 0.5;
const PROP_Z = MOTOR_R * 2.25;
const LED_R = 0.15;
const LED_H = 0.6;
/** 발광 다이오드 머리 자리(부품 가운데 기준) */
const LED_AT: Pt = [0.18, LED_H, 0];

/** 부품 하나의 움직이지 않는 모형(부품 가운데가 원점). 받침·안쪽 전선·단자 기둥까지 */
export function partPieces(c: Ctx, p: PartId, st: Stage): Piece[] {
  const M = c.M;
  const y0 = 0.05;
  const up = (l: Piece[], x = 0, z = 0, ry = 0): Piece[] => {
    for (const q of l)
      for (const g of q.geos) {
        if (ry) g.rotateY(ry);
        g.translate(x, y0, z);
      }
    return l;
  };
  const post = (t: Term): Piece => {
    const [x, z] = local(st, t);
    return { geos: [cylG(0.055, POST_H, 'y', x, POST_H / 2, z, 20), cylG(0.085, 0.05, 'y', x, 0.075, z, 20)], mat: isPlus(t) ? M.plus : isMinus(t) ? M.minus : M.brass };
  };
  const lead = (...pts: Pt[]): G[] => pts.slice(1).map((q, i) => rodG(pts[i]!, q, 0.016, 8));
  const base = (w: number, d: number, x = 0, z = 0): Piece => ({ geos: [boxG(w, 0.05, d, x, 0.025, z)], mat: M.white });
  if (p === 'solar') {
    const y = 0.075;
    return [base(2.0, 1.12, 0.05), ...up(solarG(c, 1.15), -0.2), post('solar+'), post('solar-'), { geos: [...lead([0.95, y, -0.27], [0.3, y, -0.27], [0.18, 0.5, -0.12]), ...lead([0.95, y, 0.27], [0.4, y, 0.27], [0.24, 0.46, 0.0])], mat: M.copper }];
  }
  if (p === 'wind' || p === 'fan') {
    const s = p === 'wind' ? 1 : -1;
    const y = 0.075;
    return [
      base(2.0, 1.12, 0.05 * s),
      ...up(motorG(c, MOTOR_R, FAN_H), -0.15 * s, -0.12),
      post(`${p}+`),
      post(`${p}-`),
      { geos: [-1, 1].flatMap((k) => lead([0.95 * s, y, 0.27 * k], [0.15 * s, y, 0.27 * k], [-0.1 * s, FAN_H - 0.05, -0.34 + k * 0.03])), mat: M.copper }
    ];
  }
  if (p === 'led') {
    const y = 0.075;
    // 저항(띠 셋 있는 작은 통)은 + 쪽 줄에
    return [
      base(1.6, 1.0, -0.3),
      ...up(ledLegG(c, LED_R, LED_H - 0.05), LED_AT[0], 0, -Math.PI / 2),
      post('led+'),
      post('led-'),
      { geos: [...lead([-0.95, y, -0.27], [-0.72, y, -0.27]), ...lead([-0.32, y, -0.27], [0.18, y, -0.225]), ...lead([-0.95, y, 0.27], [0.0, y, 0.27], [0.18, y, 0.075])], mat: M.copper },
      { geos: [cylG(0.062, 0.4, 'x', -0.52, y + 0.03, -0.27, 22)], mat: M.paper },
      { geos: [-0.12, 0, 0.12].map((dx) => cylG(0.064, 0.035, 'x', -0.52 + dx, y + 0.03, -0.27, 22)), mat: M.woodDark }
    ];
  }
  if (p === 'batt') return [base(2.0, 0.62), ...up(battG(c, 1.05, 0.19)), post('batt+'), post('batt-'), { geos: [...lead([-0.85, 0.13, 0], [-0.59, 0.13, 0]), ...lead([0.85, 0.13, 0], [0.59, 0.13, 0])], mat: M.copper }];
  if (p === 'diode') return [base(1.1, 0.42), ...up(diodeG(c, 0.7, 0.085, 0.16)), post('diode+'), post('diode-'), { geos: [...lead([-0.42, 0.075, 0], [-0.35, 0.075, 0]), ...lead([0.42, 0.075, 0], [0.35, 0.075, 0])], mat: M.copper }];
  return st === 2 ? [base(0.95, 0.46), post('swc'), post('swn')] : [base(1.1, 0.95), post('swc'), post('swd'), post('swn')];
}

/** 전선 하나의 길: 단자 위에서 솟았다가 활처럼 넘어가 단자로 내려온다. k 는 겹치지 않게 높이를 조금씩 달리하는 번호 */
export function wirePath(a: Pt, b: Pt, k: number, n = 22): Pt[] {
  const d = Math.hypot(a[0] - b[0], a[2] - b[2]);
  const h = 0.1 + d * 0.14 + k * 0.035;
  const side = ((k % 3) - 1) * 0.05 * Math.min(1, d);
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    // 양 끝에서 먼저 위로 솟는다
    const v = u * u * (3 - 2 * u);
    const lift = 1 - Math.pow(Math.abs(2 * u - 1), 3);
    out.push([a[0] + (b[0] - a[0]) * v, a[1] + lift * h, a[2] + (b[2] - a[2]) * v + Math.sin(u * Math.PI) * side]);
  }
  return out;
}

const DUM = new THREE.Object3D();
const UPV = new THREE.Vector3(0, 1, 0);
const COPPER = new THREE.Color(0xd9853f);
const TAPE = new THREE.Color(0x2faa62);

/** 전선 묶음: 전선마다 관 하나와 흐르는 점, 두 끝의 드러난 구리(테이프를 감으면 초록) */
export class WireSet {
  readonly group = new THREE.Group();
  readonly dots: FlowDots[] = [];
  private tubes: THREE.Mesh[] = [];
  private ends: THREE.InstancedMesh;
  private key = '';
  private ek = '';
  private paths: Pt[][] = [];
  private dir: number[] = [];
  constructor(private c: Ctx, private n = MAX_WIRES, private r = 0.022) {
    const purple = c.P.get('lw:wireMid', () => new THREE.MeshStandardMaterial({ color: 0x8a58c0, roughness: 0.5 }));
    for (let i = 0; i < n; i++) {
      const t = new THREE.Mesh(new THREE.BufferGeometry(), purple);
      t.castShadow = true;
      t.visible = false;
      this.tubes.push(t);
      const d = new FlowDots([[0, 0, 0], [1, 0, 0]], 12, r * 2.1, c.M.elec);
      d.mesh.visible = false;
      this.dots.push(d);
      this.dir.push(1);
      this.group.add(t, d.mesh);
    }
    this.ends = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 }), n * 2);
    this.ends.frustumCulled = false;
    this.group.add(this.ends);
  }
  set(st: Stage, wires: Wire[], taped: boolean): void {
    const k = `${st}|${wires.map((w) => w.join('>')).join('|')}`;
    if (k !== this.key) {
      this.key = k;
      this.paths = wires.map(([a, b], i) => wirePath(termPos(st, a), termPos(st, b), i));
      this.tubes.forEach((t, i) => {
        const w = wires[i];
        t.visible = !!w;
        this.dots[i]!.mesh.visible = false;
        if (!w) return;
        t.geometry.dispose();
        t.geometry = tubeG(this.paths[i]!, this.r, 44, 0.5);
        t.material = w.some(isPlus) && !w.some(isMinus) ? this.c.M.plus : w.some(isMinus) && !w.some(isPlus) ? this.c.M.minus : this.c.P.get('lw:wireMid', () => new THREE.MeshStandardMaterial({ color: 0x8a58c0 }));
        this.dir[i] = 1;
        this.dots[i]!.setPath(this.paths[i]!);
      });
      this.ek = '';
    }
    const ek = `${k}|${taped}`;
    if (ek === this.ek) return;
    this.ek = ek;
    for (let i = 0; i < this.n; i++) {
      const p = this.paths[i];
      for (const e of [0, 1]) {
        if (!p) DUM.scale.setScalar(1e-5);
        else {
          const q = e ? [...p].reverse() : p;
          const a = new THREE.Vector3(...q[0]!);
          const b = new THREE.Vector3(...q[2]!);
          const d = b.clone().sub(a);
          DUM.position.copy(a).addScaledVector(d, 0.55);
          DUM.quaternion.setFromUnitVectors(UPV, d.clone().normalize());
          const rr = this.r * (taped ? 1.75 : 1.2);
          DUM.scale.set(rr, Math.max(0.09, d.length() * 1.05), rr);
        }
        DUM.updateMatrix();
        this.ends.setMatrixAt(i * 2 + e, DUM.matrix);
        this.ends.setColorAt(i * 2 + e, taped ? TAPE : COPPER);
      }
    }
    this.ends.instanceMatrix.needsUpdate = true;
    if (this.ends.instanceColor) this.ends.instanceColor.needsUpdate = true;
  }
  /** cur = 전선마다의 전류(앞 → 뒤가 +). 흐르지 않는 전선의 점은 그 틀에 바로 숨는다 */
  flow(dt: number, cur: number[]): void {
    this.dots.forEach((d, i) => {
      const v = this.paths[i] ? (cur[i] ?? 0) : 0;
      const on = Math.abs(v) > EPS;
      if (on && Math.sign(v) !== this.dir[i]) {
        this.dir[i] = Math.sign(v);
        d.setPath(v > 0 ? this.paths[i]! : [...this.paths[i]!].reverse());
      }
      d.update(dt, on ? 0.35 + Math.min(1, Math.abs(v) * 2.2) * 0.75 : 0);
    });
  }
  dispose(): void {
    for (const t of this.tubes) t.geometry.dispose();
  }
}

/** 바람 전동기가 전기를 받아 도나 — 바람이 있을 때는 + 로 밀려드는 전류만(내보내는 전류는 발전) */
export const motoring = (i: number, wind: Level): boolean => (wind ? i : Math.abs(i)) > FAN_MIN;

/** 움직이는 것 한 벌: 날개 둘·발광 다이오드·스위치 손잡이·충전지 눈금 */
export class Movers {
  readonly group = new THREE.Group();
  readonly led: LampSet;
  readonly gauge: LampSet;
  readonly windProp: THREE.Mesh;
  readonly fanProp: THREE.Mesh;
  private halo: THREE.Mesh;
  private lever: THREE.Mesh;
  private knob: THREE.Mesh;
  private wFan = 0;
  private wWind = 0;
  private lv = 0;
  private lp: Pt = [0, 0, 0];
  constructor(c: Ctx) {
    const wing = (hand: 1 | -1, n: number, wide: number, mat: THREE.Material): THREE.Mesh => {
      const m = new THREE.Mesh(propG(PROP_R, n, hand, wide), mat);
      m.castShadow = true;
      return m;
    };
    this.windProp = wing(-1, 3, 0.9, c.M.white);
    this.fanProp = wing(1, 4, 1.5, c.P.get('lw:fanBlade', () => new THREE.MeshStandardMaterial({ color: 0x3fa7d6, roughness: 0.45 })));
    this.led = new LampSet([[0, 0, 0]], ledHeadG(LED_R), c.bright ? 0x9b5a55 : 0x7a3a36, 0xff2f1c);
    const hm = new THREE.MeshBasicMaterial({ color: 0xff6a50, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false });
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(LED_R * 2.1, 22, 16), hm);
    this.halo.renderOrder = 4;
    this.gauge = new LampSet([0, 1, 2, 3, 4].map(() => [0, 0, 0] as Pt), boxG(0.15, 0.09, 0.014), 0x4a5057, 0x59e07f);
    this.lever = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 12), c.M.brass);
    this.knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), c.M.iron);
    this.lever.castShadow = this.knob.castShadow = true;
    this.group.add(this.windProp, this.fanProp, this.led.mesh, this.halo, this.gauge.mesh, this.lever, this.knob);
  }
  /** 단계에 맞게 자리를 옮긴다 */
  place(st: Stage): void {
    const P = PLACE[st]!;
    const at = (p: PartId): [number, number] | undefined => P[p];
    const w = at('wind');
    const f = at('fan');
    this.windProp.visible = !!w;
    this.fanProp.visible = !!f;
    if (w) this.windProp.position.set(w[0] - 0.15, 0.05 + FAN_H, w[1] - 0.12 + PROP_Z);
    if (f) this.fanProp.position.set(f[0] + 0.15, 0.05 + FAN_H, f[1] - 0.12 + PROP_Z);
    const l = at('led')!;
    this.led.move(0, [l[0] + LED_AT[0], LED_AT[1], l[1]]);
    this.halo.position.set(l[0] + LED_AT[0], LED_AT[1] + LED_R, l[1]);
    const b = at('batt');
    this.gauge.mesh.visible = !!b;
    if (b) for (let i = 0; i < 5; i++) this.gauge.move(i, [b[0] - 0.36 + i * 0.18, 0.2, b[1] + 0.317]);
    this.lp = [at('sw')![0], 0, at('sw')![1]];
  }
  update(dt: number, st: Stage, s: Sol, day: boolean, wind: Level, q: number): void {
    const fi = s.i.fan;
    this.wFan = ease(this.wFan, Math.abs(fi) > FAN_MIN ? Math.sign(fi) * (Math.abs(fi) > 0.2 ? 13 : 4) : 0, dt, 3);
    // 바람 전동기에 전기를 넣으면 이것도 돈다(전동기와 발전기는 짜임이 같다)
    const wi = motoring(s.i.wind, wind) ? Math.sign(s.i.wind) * (Math.abs(s.i.wind) > 0.2 ? 13 : 4) : 0;
    this.wWind = ease(this.wWind, wind ? Math.max([0, 1.6, 10][wind]!, wi) : wi, dt, 3);
    this.fanProp.rotation.z += this.wFan * dt;
    this.windProp.rotation.z += this.wWind * dt;
    const k = s.i.led > EPS ? clamp01(0.55 + s.i.led * 9) : 0;
    this.led.set(0, k);
    this.halo.visible = k > 0;
    const n = q <= 0 ? 0 : Math.max(1, Math.round(q * 5));
    for (let i = 0; i < 5; i++) this.gauge.set(i, i < n ? 1 : 0);
    // 스위치 손잡이: 가운데 단자에서 낮·밤 단자로 놋쇠 막대가 건너간다. 켜고 끄는 스위치는 꺼지면 들린다
    this.lv = ease(this.lv, day ? 1 : 0, dt, 14);
    const [cx, cz] = local(st, 'swc');
    const [nx, nz] = local(st, 'swn');
    const a = new THREE.Vector3(this.lp[0] + cx, 0.24, this.lp[2] + cz);
    const b = new THREE.Vector3();
    if (st === 2) {
      const len = nx - cx;
      const ang = this.lv * 0.75;
      b.set(a.x + Math.cos(ang) * len, 0.24 + Math.sin(ang) * len, a.z);
    } else {
      const [dx, dz] = local(st, 'swd');
      b.set(this.lp[0] + nx + (dx - nx) * this.lv, 0.24 + Math.sin(this.lv * Math.PI) * 0.12, this.lp[2] + nz + (dz - nz) * this.lv);
    }
    placeRod(this.lever, a, b);
    this.knob.position.copy(a).lerp(b, 0.62);
    this.knob.position.y += 0.07;
  }
}

/** 부품 이름표와 단자 표시를 모은다 */
export function boardTags(bag: TagBag, st: Stage, at: Pt = [0, 0, 0]): void {
  for (const p of STAGE_PARTS[st]!) {
    const [x, z] = PLACE[st]![p]!;
    const name = p === 'sw' && st === 2 ? BOARD.sw1 : BOARD.parts[p];
    const dz = p === 'batt' ? 0.52 : p === 'diode' ? -0.42 : p === 'sw' ? (st === 2 ? -0.95 : 0.72) : p === 'led' ? 0.7 : 0.76;
    bag.add(name, [at[0] + x, at[1] + 0.1, at[2] + z + dz], { pitch: 0.75, color: HALL_COLOR });
  }
}
/** 단자 곁 글자(+ − 낮 밤) */
export function termTags(bag: TagBag, st: Stage, at: Pt = [0, 0, 0]): void {
  for (const t of stageTerms(st)) {
    const sw = partOf(t) === 'sw';
    if (sw && st === 2) continue;
    if (t === 'swc') continue;
    const p = termPos(st, t, 0);
    const txt = isPlus(t) ? '+' : isMinus(t) ? '−' : BOARD.terms[t === 'swd' ? 'd' : 'n']!;
    const dz = t === 'swd' ? -0.24 : 0.02;
    const dx = sw ? 0.24 : ['batt+', 'diode+'].includes(t) ? -0.17 : ['batt-', 'diode-'].includes(t) ? 0.17 : t.startsWith('solar') || t.startsWith('wind') ? 0.17 : -0.17;
    bag.add(txt, [at[0] + p[0] + dx, at[1] + 0.1, at[2] + p[2] + dz], { pitch: 0.75, color: isPlus(t) ? PLUS : isMinus(t) ? MINUS : 0xc9a24a });
  }
}

export interface BoardView {
  stage: Stage;
  wires: Wire[];
  day: boolean;
  sun: Level;
  wind: Level;
  q: number;
  taped: boolean;
  sol: Sol;
  picked: Term | null;
  blink: Term[];
}

export interface BoardScene {
  group: THREE.Group;
  wires: WireSet;
  movers: Movers;
  /** 단자 누르기 판정(보이지 않는 공) — instanceId = stageTerms 의 번호 */
  hit: THREE.InstancedMesh;
  update(dt: number, t: number, v: BoardView): void;
}

const SYM: Record<PartId, SymKind> = { solar: 'solar', wind: 'motor', fan: 'motor', led: 'led', batt: 'batt', diode: 'diode', sw: 'switch2' };

export function buildBoardScene(c: Ctx): BoardScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'lab:boardScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  // ── 하늘·바닥·작업대 ──
  const skyT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#7db8ec');
    gr.addColorStop(0.5, '#d8ecfa');
    gr.addColorStop(1, '#eef4f8');
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  const skyM = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, toneMapped: false, fog: false });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(22, 32, 20), skyM));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(21.8, 48).rotateX(-Math.PI / 2).translate(0, -0.95, 0), c.P.get('lw:sceneFloor', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb9b3c6 : 0x8f8a9c, roughness: 0.95 })));
  g.add(floor);
  const top = new THREE.Mesh(boxG(BW + 0.5, 0.1, BD + 0.5, 0, -0.07, 0), M.wood);
  const mat = new THREE.Mesh(boxG(BW + 0.1, 0.02, BD + 0.1, 0, -0.01, 0), c.P.get('lw:mat', () => new THREE.MeshStandardMaterial({ map: matTex(), roughness: 0.85 })));
  top.receiveShadow = mat.receiveShadow = true;
  const legs = new THREE.Mesh(mergeGeos([-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.12, 0.85, 0.12, a * (BW / 2), -0.53, b * (BD / 2))))), M.woodDark);
  g.add(top, mat, legs);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xb9aecb, c.bright ? 1.7 : 1.25);
  const key = new THREE.DirectionalLight(0xfff0d0, 2.2);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -4.4;
    k.right = k.top = 4.4;
    k.near = 1;
    k.far = 22;
  }
  key.position.set(-4, 8, 4.5);
  g.add(hemi, key, key.target);

  // ── 부품(단계마다 한 벌: 같은 재질끼리 합쳐 그리기 호출을 줄인다) ──
  const sets = ([0, 1, 2] as Stage[]).map((st) => {
    const s = new THREE.Group();
    const all: Piece[] = [];
    for (const p of STAGE_PARTS[st]!) {
      const [x, z] = PLACE[st]![p]!;
      for (const q of partPieces(c, p, st)) {
        for (const geo of q.geos) geo.translate(x, 0, z);
        all.push(q);
      }
    }
    s.add(...pieces(all));
    const a = new TagBag(0.13);
    boardTags(a, st);
    a.flush(s, 'lab:partTags');
    const b = new TagBag(0.15);
    termTags(b, st);
    b.flush(s, 'lab:termTags');
    g.add(s);
    return s;
  });
  const wires = new WireSet(c);
  const movers = new Movers(c);
  g.add(wires.group, movers.group);

  // ── 뒤 판: 기호로 본 부품 ──
  let bst: Stage = 0;
  const board = new Board(1536, 432, 6.2, 1.744, (q, w, h) => {
    q.fillStyle = '#fdfbff';
    q.fillRect(0, 0, w, h);
    q.fillStyle = css(HALL_COLOR);
    q.fillRect(0, 0, w, 14);
    q.textBaseline = 'middle';
    // 가운데에 둔다(왼쪽 끝은 화면 단추에 가린다)
    q.textAlign = 'center';
    q.font = `900 46px ${FONT}`;
    q.fillText(BOARD.symT, w * 0.44, 60);
    q.textAlign = 'right';
    q.fillStyle = '#4c4659';
    q.font = `700 32px ${FONT}`;
    q.fillText(BOARD.symNote, w - 40, 60);
    const ps = STAGE_PARTS[bst]!;
    const cw = (w - 60) / ps.length;
    ps.forEach((p, i) => {
      const x = 30 + cw * (i + 0.5);
      q.fillStyle = i % 2 ? '#f1eaf8' : '#f7f2fc';
      roundRect(q, x - cw / 2 + 8, 104, cw - 16, h - 124, 18);
      q.fill();
      q.save();
      q.translate(x, 236);
      q.strokeStyle = '#2a2140';
      q.lineWidth = 6;
      drawSym(q, p === 'sw' && bst === 2 ? 'switch1' : SYM[p], Math.min(88, cw * 0.36));
      q.restore();
      if (p !== 'sw') {
        q.textAlign = 'center';
        q.font = `900 50px ${FONT}`;
        const a = Math.min(88, cw * 0.36);
        q.fillStyle = css(PLUS);
        q.fillText('+', x - a - 14, 282);
        q.fillStyle = css(MINUS);
        q.fillText('−', x + a + 14, 282);
      }
      q.fillStyle = '#241c36';
      q.textAlign = 'center';
      const nm = p === 'sw' && bst === 2 ? BOARD.sw1 : BOARD.parts[p];
      let fs = 38;
      q.font = `800 ${fs}px ${FONT}`;
      while (fs > 22 && q.measureText(nm).width > cw - 34) q.font = `800 ${--fs}px ${FONT}`;
      q.fillText(nm, x, h - 62);
    });
  });
  board.mesh.position.set(0, 1.75, -3.3);
  g.add(board.mesh, new THREE.Mesh(mergeGeos([boxG(6.32, 1.86, 0.05, 0, 1.75, -3.34), rodG([-2.6, -0.95, -3.36], [-2.6, 0.9, -3.36], 0.05, 10), rodG([2.6, -0.95, -3.36], [2.6, 0.9, -3.36], 0.05, 10)]), M.steelDark));

  // ── 해·달·별·바람 ──
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.62, 30, 20), new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false, fog: false }));
  sun.position.set(-5.2, 3.5, -5.4);
  const cloud = new THREE.Mesh(mergeGeos([[0, 0, 0.5], [0.55, -0.08, 0.38], [-0.55, -0.1, 0.36], [0.2, 0.2, 0.36]].map(([x, y, r]) => new THREE.SphereGeometry(r!, 18, 12).translate(x!, y!, 0))), new THREE.MeshBasicMaterial({ color: 0xe9eef3, toneMapped: false, fog: false }));
  cloud.position.set(-4.75, 3.2, -4.6);
  const moonS = new THREE.Shape();
  moonS.absarc(0, 0, 0.55, Math.PI * 0.32, Math.PI * 1.68, false);
  moonS.absarc(0.3, 0, 0.46, Math.PI * 1.6, Math.PI * 0.4, true);
  const moon = new THREE.Mesh(new THREE.ShapeGeometry(moonS, 24), new THREE.MeshBasicMaterial({ color: 0xffefb8, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  moon.position.set(5.0, 3.7, -5.4);
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.045), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), 46);
  for (let i = 0; i < 46; i++) {
    const a = Math.PI * (1.02 + 0.96 * ((i * 0.618) % 1));
    const y = 1.6 + ((i * 0.377) % 1) * 7;
    DUM.position.set(Math.cos(a) * 13, y, Math.sin(a) * 13);
    DUM.quaternion.identity();
    DUM.scale.setScalar(0.7 + (i % 4) * 0.35);
    DUM.updateMatrix();
    stars.setMatrixAt(i, DUM.matrix);
  }
  stars.frustumCulled = false;
  const gustM = c.P.get('lw:gust', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0x4aa8d6 : 0x9fdcf5, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }));
  const gust = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2), gustM, 9);
  const blow = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2), gustM, 9);
  gust.frustumCulled = blow.frustumCulled = false;
  g.add(sun, cloud, moon, stars, gust, blow);

  // ── 단자 고리(고른 단자·끊긴 단자)와 누르기 공 ──
  const N = 12;
  const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(0.13, 0.022, 10, 30).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  ring.frustumCulled = false;
  const hit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial(), N);
  hit.visible = false;
  g.add(ring, hit);
  const yellow = new THREE.Color(ELEC);
  const orange = new THREE.Color(0xff6a2a);

  let stage: Stage | -1 = -1;
  const night = new THREE.Color(0.075, 0.1, 0.24);
  const gray = new THREE.Color(0.72, 0.76, 0.82);
  const dayC = new THREE.Color(1, 1, 1);
  const setStage = (st: Stage): void => {
    if (st === stage) return;
    stage = st;
    sets.forEach((s, i) => (s.visible = i === st));
    movers.place(st);
    bst = st;
    board.redraw();
    const ts = stageTerms(st);
    for (let i = 0; i < N; i++) {
      DUM.quaternion.identity();
      DUM.position.set(...(ts[i] ? termPos(st, ts[i]!, 0.16) : ([0, -9, 0] as Pt)));
      DUM.scale.setScalar(1);
      DUM.updateMatrix();
      hit.setMatrixAt(i, DUM.matrix);
    }
    hit.instanceMatrix.needsUpdate = true;
    hit.boundingSphere = null;
  };
  let gx = 0;
  let fx = 0;
  const api: BoardScene = {
    group: g,
    wires,
    movers,
    hit,
    update(dt, t, v) {
      setStage(v.stage);
      wires.set(v.stage, v.wires, v.taped);
      wires.flow(dt, v.sol.w);
      movers.update(dt, v.stage, v.sol, v.day, v.wind, v.q);
      const ts = stageTerms(v.stage);
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);
      for (let i = 0; i < N; i++) {
        const u = ts[i];
        const pk = !!u && v.picked === u;
        const bl = !!u && v.blink.includes(u);
        DUM.quaternion.identity();
        DUM.position.set(...(u ? termPos(v.stage, u, 0.125) : ([0, -9, 0] as Pt)));
        DUM.scale.setScalar(pk ? 1.05 + pulse * 0.25 : bl ? 0.9 + pulse * 0.4 : 1e-4);
        DUM.updateMatrix();
        ring.setMatrixAt(i, DUM.matrix);
        ring.setColorAt(i, pk ? yellow : orange);
      }
      ring.instanceMatrix.needsUpdate = true;
      if (ring.instanceColor) ring.instanceColor.needsUpdate = true;
      // 바람: 바람 전동기 앞(+z)에서 날개로, 선풍기 바람은 날개에서 앞으로(거꾸로 돌면 뒤로)
      const w = PLACE[v.stage]!.wind;
      gust.visible = !!w && v.wind > 0;
      if (w && v.wind) {
        gx += dt * (v.wind === 2 ? 1.9 : 0.55);
        for (let i = 0; i < 9; i++) {
          const u = (gx + i * 0.37) % 1.5;
          const a = i * 2.4;
          const r = 0.12 + ((i * 0.29) % 0.36);
          DUM.position.set(w[0] - 0.15 + Math.cos(a) * r, 0.05 + FAN_H + Math.sin(a) * r, w[1] + PROP_Z + 0.1 + (1.5 - u));
          DUM.scale.set(1, 1, (v.wind === 2 ? 0.34 : 0.16) * clamp01(Math.min(u, 1.5 - u) * 5));
          DUM.updateMatrix();
          gust.setMatrixAt(i, DUM.matrix);
        }
        gust.instanceMatrix.needsUpdate = true;
      }
      const f = PLACE[v.stage]!.fan;
      const fi = v.sol.i.fan;
      blow.visible = !!f && Math.abs(fi) > FAN_MIN;
      if (f && blow.visible) {
        const fast = Math.abs(fi) > 0.2;
        fx += dt * (fast ? 2.1 : 0.7);
        for (let i = 0; i < 9; i++) {
          const u = (fx + i * 0.37) % 1.4;
          const a = i * 2.4;
          const r = 0.1 + ((i * 0.29) % 0.34);
          const z = fi > 0 ? PROP_Z + 0.05 + u : -0.3 - u * 0.8;
          DUM.position.set(f[0] + 0.15 + Math.cos(a) * r, 0.05 + FAN_H + Math.sin(a) * r, f[1] - 0.12 + z);
          DUM.scale.set(1, 1, (fast ? 0.34 : 0.18) * clamp01(Math.min(u, 1.4 - u) * 5));
          DUM.updateMatrix();
          blow.setMatrixAt(i, DUM.matrix);
        }
        blow.instanceMatrix.needsUpdate = true;
      }
      sun.visible = v.sun > 0;
      cloud.visible = v.sun === 1;
      moon.visible = stars.visible = v.sun === 0;
      skyM.color.lerp(v.sun === 0 ? night : v.sun === 1 ? gray : dayC, 1 - Math.exp(-4 * dt));
      key.intensity = ease(key.intensity, [0.35, 1.0, 2.2][v.sun]!, dt, 4);
      hemi.intensity = ease(hemi.intensity, (c.bright ? 1.7 : 1.25) * [0.62, 0.85, 1][v.sun]!, dt, 4);
    }
  };
  api.update(0, 0, idleView());
  return api;
}

export const idleView = (): BoardView => ({ stage: 0, wires: [], day: true, sun: 2, wind: 0, q: 0, taped: false, sol: { i: { solar: 0, wind: 0, fan: 0, led: 0, batt: 0, diode: 0, sw: 0 }, w: [] }, picked: null, blink: [] });

/** 회로판 바탕(모눈이 있는 고무 판) */
function matTex(): THREE.CanvasTexture {
  return canvasTex(1024, 576, (q) => {
    q.fillStyle = '#d9d2e6';
    q.fillRect(0, 0, 1024, 576);
    q.strokeStyle = 'rgba(110,90,150,.22)';
    q.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 32) {
      q.beginPath();
      q.moveTo(x, 0);
      q.lineTo(x, 576);
      q.stroke();
    }
    for (let y = 0; y <= 576; y += 32) {
      q.beginPath();
      q.moveTo(0, y);
      q.lineTo(1024, y);
      q.stroke();
    }
    q.strokeStyle = 'rgba(110,90,150,.6)';
    q.lineWidth = 6;
    q.strokeRect(8, 8, 1008, 560);
  });
}
