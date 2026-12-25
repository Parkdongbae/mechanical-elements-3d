// ★ 아치 쌓기 모형(단순하게 그린 모형): 받침(교대) 둘 · 나무 홍예틀 · 쐐기 꼴 돌 아홉(네모난 돌 아홉도 따로) · 버팀벽 둘 · 옆 아치 둘 · 짐 ·
// 힘의 길(붉은 화살표: 짐 → 이맛돌 → 쐐기 꼴 돌 → 받침 → 땅) · 옆으로 미는 힘과 받침이 버티는 힘(마주 보는 붉은 화살표) · 벌어진 자리 표시 고리 ·
// 같은 폭의 돌 보(위 붉은 마주 보는 화살표 = 눌려요, 아래 푸른 벌어지는 화살표 = 당겨져요, 금).
// 모든 반응은 조용히 — 돌이 미끄러지거나 내려앉아 돌 사이가 벌어지는 데까지만 그린다(무너지는 장면은 없다).
// 좌표: group 원점 = 아치 가운데 아래(받침 윗면 높이 Y0 가 아치 원의 가운데). 앞면 = +z.

import * as THREE from 'three';
import { type Ctx, Arrow3, wedgeGeo, tag, ease, clamp01, smooth, lerp, PUSH, PULL, OK_GREEN, B_COLOR, ARCH_COLOR } from '../common';
import { STACK, FORCE } from '../data';
import { N_STONES, KEY, R_IN, THICK, DEPTH, STEP, midAngle, threeHinge, slotOf, type AbutKind, type Shape, type Brace, type Outcome } from './sim';

/** 받침 윗면 높이(= 아치 원의 가운데 높이) */
export const Y0 = 0.9;
/** 받침 꼴별 폭(바깥쪽으로) */
const ABUT_W: Record<AbutKind, number> = { 0: 1.05, 1: 0.6, 2: 0.42 };
const ABUT_IN = R_IN - 0.06;
/** 돌 더미 자리(받침 바깥 앞) */
const PILE_X = 2.5;
const PILE_Z = 1.0;
/** 보 자리(5단계) */
export const BEAM_X = 4.4;
const BEAM_SPAN = 2.0;

export type Reaction = 'none' | 'noFrame' | 'top' | 'oneSide' | 'noKey' | Outcome;

type Pose = { p: THREE.Vector2; r: number };

/** 2D 강체 변환(축 P 를 중심으로 θ 돌리고 d 옮김)을 돌 메시에 */
function rigid(m: THREE.Object3D, px: number, py: number, th: number, dx: number, dy: number): void {
  const c = Math.cos(th);
  const s = Math.sin(th);
  m.rotation.z = th;
  m.position.x = px - (c * px - s * py) + dx;
  m.position.y = py - (s * px + c * py) + dy;
}

/** 점 (x, y) 를 같은 변환으로 */
function apply(x: number, y: number, px: number, py: number, th: number, dx: number, dy: number): [number, number] {
  const c = Math.cos(th);
  const s = Math.sin(th);
  const ux = x - px;
  const uy = y - py;
  return [px + c * ux - s * uy + dx, py + s * ux + c * uy + dy];
}

export class ArchRig {
  readonly group = new THREE.Group();
  /** 아치(돌·틀·힘 화살표) — 원점이 아치 원의 가운데(받침 윗면 높이) */
  readonly arch = new THREE.Group();
  readonly wedge: THREE.Mesh[] = [];
  readonly square: THREE.Mesh[] = [];
  readonly frame = new THREE.Group();
  private abut: THREE.Mesh[] = [];
  private abutGeo: Record<AbutKind, THREE.BufferGeometry>;
  private walls: THREE.Group[] = [];
  private arches2: THREE.Group[] = [];
  private load: THREE.Mesh;
  private hinges: THREE.Mesh[] = [];
  private force = new THREE.Group();
  private forceArrows: Arrow3[] = [];
  private thrust: Arrow3[] = [];
  private resist: Arrow3[] = [];
  private thrustTags: THREE.Mesh[] = [];
  private beam = new THREE.Group();
  private beamHalves: THREE.Mesh[] = [];
  private beamLoad: THREE.Mesh[] = [];
  private archLoad: THREE.Mesh[] = [];
  private beamPush: Arrow3[] = [];
  private beamPull: Arrow3[] = [];
  private beamTags: THREE.Mesh[] = [];
  private crack: THREE.Mesh;
  private frameTag: THREE.Mesh;
  private keyTag: THREE.Mesh;
  private wallTag: THREE.Mesh;
  private arch2Tag: THREE.Mesh;
  private loadTag: THREE.Mesh;
  private blinkMat: THREE.MeshStandardMaterial;
  private blink: THREE.Mesh;

  // ── 상태(체험이 바꾼다) ──
  kind: AbutKind = 0;
  shape: Shape = 'wedge';
  brace: Brace = 0;
  /** 받침이 서 있는 정도(0 땅속 ~ 1 섬) */
  abutK = 0;
  abutTo = 0;
  /** 틀(0 빠짐 ~ 1 섬) */
  frameK = 0;
  frameTo = 0;
  /** 돌마다 놓인 정도(0 더미 ~ 1 제자리) */
  stoneK: number[] = new Array(N_STONES).fill(0);
  stoneTo: number[] = new Array(N_STONES).fill(0);
  /** 반응과 그 진행(0 ~ 1) */
  react: Reaction = 'none';
  reactK = 0;
  /** 반응의 대상 돌(noFrame·top·oneSide) */
  reactStone = -1;
  /** top 반응: 미끄러져 갈 자리의 돌 번호 */
  slideTo = -1;
  /** 힘의 길 보이기(0 ~ 1 차례로 나타남) */
  forceOn = false;
  private forceK = 0;
  /** 보 견주기(5단계) */
  beamOn = false;
  loadLevel = 0;
  private loadK = 0;
  /** 반짝일 돌 자리(쉬움) */
  blinkStone = -1;

  constructor(c: Ctx) {
    const M = c.M;
    const stoneMat = M.stone;
    const keyMat = M.stoneLight;
    const mark = new THREE.MeshStandardMaterial({ color: 0xffb030, emissive: 0xff9a20, emissiveIntensity: c.bright ? 0.7 : 1.4, roughness: 0.4 });
    this.group.add(this.arch);
    this.arch.position.y = Y0;
    // ── 받침(교대): 아치 발이 앉는 돌 덩이. 꼴별 기하를 바꿔 끼운다 ──
    const mk = (w: number): THREE.BufferGeometry => {
      const g = new THREE.BoxGeometry(w, Y0, DEPTH + 0.3);
      g.translate(w / 2, Y0 / 2, 0);
      return g;
    };
    this.abutGeo = { 0: mk(ABUT_W[0]), 1: mk(ABUT_W[1]), 2: mk(ABUT_W[2]) };
    const abMat = c.P.get('arch:abut', () => new THREE.MeshStandardMaterial({ color: 0xbfa07a, map: (M.stoneDark as THREE.MeshStandardMaterial).map, roughness: 0.9 }));
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(this.abutGeo[0], abMat);
      m.scale.x = s;
      m.position.x = s * ABUT_IN;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      this.abut.push(m);
    }
    // ── 버팀벽(받침 바깥에 붙여 쌓은 비스듬한 돌벽) ──
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.85, 0);
      sh.lineTo(0.22, Y0 + 0.25);
      sh.lineTo(0, Y0 + 0.25);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: DEPTH + 0.2, bevelEnabled: false });
      geo.translate(0, 0, -(DEPTH + 0.2) / 2);
      const m = new THREE.Mesh(geo, M.stoneDark);
      g.add(m);
      g.scale.x = s;
      g.visible = false;
      this.group.add(g);
      this.walls.push(g);
    }
    // ── 옆 아치(받침 바깥으로 이어진 아치 — 가운데 기둥이 된 받침 위에 앉는다) ──
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const ring: THREE.BufferGeometry[] = [];
      for (let i = 0; i < N_STONES; i++) ring.push(wedgeGeo(R_IN, R_IN + THICK, i * STEP, (i + 1) * STEP, DEPTH, 0.01, 4).toNonIndexed());
      const arc = new THREE.Mesh(mergeList(ring), M.stone);
      arc.position.set(R_IN + THICK, Y0, 0);
      g.add(arc);
      // 이어진 받침 머리(가운데 기둥이 넓어진 몫)와 먼 쪽 기둥
      const cap = new THREE.Mesh(new THREE.BoxGeometry(THICK + 0.04, Y0, DEPTH + 0.3), abMat);
      cap.position.set(THICK / 2, Y0 / 2, 0);
      const far = new THREE.Mesh(new THREE.BoxGeometry(0.5, Y0, DEPTH + 0.3), abMat);
      far.position.set(R_IN + THICK + R_IN + 0.25, Y0 / 2, 0);
      g.add(cap, far);
      g.scale.x = s;
      g.visible = false;
      this.group.add(g);
      this.arches2.push(g);
    }
    // ── 홍예틀(나무): 둥근 테 둘 + 살 + 가로 보 + 다리 ──
    {
      const W = c.M.wood;
      const parts: THREE.BufferGeometry[] = [];
      for (const z of [-0.17, 0.17]) {
        const g = wedgeGeo(R_IN - 0.1, R_IN - 0.005, 0, Math.PI, 0.07, 0, 24, false);
        g.translate(0, 0, z);
        parts.push(g.toNonIndexed());
      }
      for (let k = 1; k < 8; k++) {
        const a = (Math.PI * k) / 8;
        const s = new THREE.CylinderGeometry(0.025, 0.025, R_IN - 0.12, 5);
        s.rotateZ(a - Math.PI / 2);
        s.translate((Math.cos(a) * (R_IN - 0.12)) / 2, (Math.sin(a) * (R_IN - 0.12)) / 2, 0);
        parts.push(s.toNonIndexed());
      }
      const tie = new THREE.BoxGeometry(2 * R_IN - 0.06, 0.09, 0.44);
      tie.translate(0, -0.05, 0);
      parts.push(tie.toNonIndexed());
      for (const x of [-0.75, 0, 0.75]) {
        const leg = new THREE.BoxGeometry(0.09, Y0 - 0.1, 0.09);
        leg.translate(x, -0.1 - (Y0 - 0.1) / 2, 0);
        parts.push(leg.toNonIndexed());
      }
      const brace1 = new THREE.BoxGeometry(1.6, 0.05, 0.05);
      brace1.translate(0, -0.55, 0.06);
      parts.push(brace1.toNonIndexed());
      this.frame.add(new THREE.Mesh(mergeList(parts), W));
      this.arch.add(this.frame);
    }
    // ── 돌 아홉(쐐기 꼴) + 네모난 돌 아홉 ──
    const sqLen = 2 * R_IN * Math.sin(STEP / 2);
    for (let i = 0; i < N_STONES; i++) {
      const a0 = Math.PI - (i + 1) * STEP;
      const w = new THREE.Mesh(wedgeGeo(R_IN, R_IN + THICK, a0, a0 + STEP, DEPTH, 0.012, 6), i === KEY ? keyMat : stoneMat);
      w.castShadow = true;
      this.arch.add(w);
      this.wedge.push(w);
      const mid = midAngle(i);
      const bg = new THREE.BoxGeometry(sqLen, THICK, DEPTH);
      bg.rotateZ(mid - Math.PI / 2);
      bg.translate(Math.cos(mid) * (R_IN + THICK / 2), Math.sin(mid) * (R_IN + THICK / 2), 0);
      const q = new THREE.Mesh(bg, i === KEY ? keyMat : stoneMat);
      q.castShadow = true;
      q.visible = false;
      this.arch.add(q);
      this.square.push(q);
    }
    // ── 쉬움: 다음 자리 반짝임(돌 꼴의 빛나는 판) ──
    this.blinkMat = new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffb020, emissiveIntensity: 1.2, transparent: true, opacity: 0.5, depthWrite: false });
    this.blink = new THREE.Mesh(new THREE.BufferGeometry(), this.blinkMat);
    this.blink.visible = false;
    this.arch.add(this.blink);
    // ── 짐(이맛돌 위) ──
    this.load = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, DEPTH), M.stoneDark);
    this.load.position.set(0, R_IN + THICK + 0.13 + 0.01, 0);
    this.load.visible = false;
    this.arch.add(this.load);
    // ── 벌어진 자리 표시 고리 ──
    for (let k = 0; k < 4; k++) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 20), mark);
      h.visible = false;
      h.position.z = DEPTH / 2 + 0.05;
      this.arch.add(h);
      this.hinges.push(h);
    }
    // ── 힘의 길(붉은 화살표) — 돌 앞면보다 앞에 둔다 ──
    this.arch.add(this.force);
    this.force.visible = false;
    const push = c.M.push;
    const zf = DEPTH / 2 + 0.07;
    const rm = R_IN + THICK / 2;
    const P = (a: number): THREE.Vector3 => new THREE.Vector3(Math.cos(a) * rm, Math.sin(a) * rm, zf);
    // 짐 → 이맛돌
    const a0 = new Arrow3(push, 0.022);
    a0.set(new THREE.Vector3(0, R_IN + THICK + 0.55, zf), new THREE.Vector3(0, rm + 0.06, zf));
    this.force.add(a0.group);
    this.forceArrows.push(a0);
    for (const s of [-1, 1]) {
      // 이맛돌 → 돌 → 돌 … → 받침
      const ang = (j: number): number => Math.PI / 2 + (s < 0 ? 1 : -1) * j * STEP;
      for (let k = 0; k < 4; k++) {
        const a = new Arrow3(push, 0.02);
        const p0 = P(ang(k));
        const p1 = P(ang(k + 1));
        a.set(p0.clone().lerp(p1, 0.12), p0.clone().lerp(p1, 0.9));
        this.force.add(a.group);
        this.forceArrows.push(a);
      }
      // 맨 아래 돌 → 받침 윗면
      const pb = P(Math.PI / 2 + (s < 0 ? 1 : -1) * 4 * STEP);
      const a = new Arrow3(push, 0.02);
      a.set(pb, new THREE.Vector3(s * rm, -0.08, zf));
      this.force.add(a.group);
      this.forceArrows.push(a);
    }
    // 받침 → 땅(받침 안에서 아래로)
    for (const s of [-1, 1]) {
      const a = new Arrow3(push, 0.024);
      a.set(new THREE.Vector3(s * rm, -0.12, zf + 0.12), new THREE.Vector3(s * rm, -Y0 + 0.08, zf + 0.12));
      this.force.add(a.group);
      this.forceArrows.push(a);
    }
    // 옆으로 미는 힘(아치 발 → 바깥)과 받침이 버티는 힘(바깥 → 안): 받침 위에서 마주 보는 붉은 화살표 = 눌려요
    for (let j = 0; j < 2; j++) {
      const t = new Arrow3(push, 0.026);
      this.force.add(t.group);
      this.thrust.push(t);
      const r = new Arrow3(push, 0.026);
      this.force.add(r.group);
      this.resist.push(r);
    }
    // 이름표(움직이는 것과 함께)
    const L = STACK.labels;
    const T = FORCE;
    const th = tag(T.thrust, 0.13, PUSH);
    th.position.set(-1.62, -0.42, zf + 0.2);
    const rs = tag(T.resist, 0.13, PUSH);
    rs.position.set(-1.7, 0.1, zf + 0.2);
    const pr = tag(T.push, 0.13, PUSH);
    pr.position.set(0.95, 1.2, zf + 0.15);
    this.force.add(th, rs, pr);
    this.thrustTags.push(th, rs, pr);
    this.frameTag = tag(L.frame, 0.13, B_COLOR);
    this.frameTag.position.set(0.35, 0.32, 0.3);
    this.frame.add(this.frameTag);
    this.keyTag = tag(L.key, 0.13, ARCH_COLOR);
    this.keyTag.position.set(0.55, R_IN + THICK + 0.2, 0.3);
    this.arch.add(this.keyTag);
    this.loadTag = tag(L.load, 0.13, ARCH_COLOR);
    this.loadTag.position.set(-0.55, R_IN + THICK + 0.18, 0.3);
    this.loadTag.visible = false;
    this.arch.add(this.loadTag);
    this.wallTag = tag(L.wall, 0.13, ARCH_COLOR);
    this.wallTag.position.set(-1.95, Y0 + 0.45, 0.4);
    this.wallTag.visible = false;
    this.group.add(this.wallTag);
    this.arch2Tag = tag(L.arch2, 0.13, ARCH_COLOR);
    this.arch2Tag.position.set(-2.6, Y0 + 1.6, 0.4);
    this.arch2Tag.visible = false;
    this.group.add(this.arch2Tag);
    // ── 같은 폭의 돌 보(5단계) ──
    {
      const b = this.beam;
      b.position.x = BEAM_X;
      b.visible = false;
      this.group.add(b);
      const half = BEAM_SPAN / 2;
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, Y0, DEPTH + 0.2), abMat);
        post.position.set(s * (half + 0.225), Y0 / 2, 0);
        b.add(post);
      }
      // 보 = 반쪽 둘(가운데 아래에 금이 갈 때 조금 처진다)
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(half + 0.35, 0.3, DEPTH);
        g.translate((s * (half + 0.35)) / 2, Y0 + 0.15, 0);
        const m = new THREE.Mesh(g, M.stone);
        b.add(m);
        this.beamHalves.push(m);
      }
      this.crack = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.16), new THREE.MeshBasicMaterial({ color: 0x1a120c }));
      this.crack.position.set(0, Y0 + 0.08, DEPTH / 2 + 0.003);
      this.crack.visible = false;
      b.add(this.crack);
      for (let k = 0; k < 3; k++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, DEPTH - 0.06), M.stoneDark);
        l.position.set(0, Y0 + 0.3 + 0.1 + k * 0.21, 0);
        l.visible = false;
        b.add(l);
        this.beamLoad.push(l);
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, DEPTH - 0.06), M.stoneDark);
        a.position.set(0, R_IN + THICK + 0.1 + 0.01 + k * 0.21, 0);
        a.visible = false;
        this.arch.add(a);
        this.archLoad.push(a);
      }
      const zb = DEPTH / 2 + 0.07;
      for (const s of [-1, 1]) {
        // 위: 마주 보는 붉은 화살표(눌려요) · 아래: 벌어지는 푸른 화살표(당겨져요)
        const p = new Arrow3(push, 0.022);
        p.set(new THREE.Vector3(s * 0.75, Y0 + 0.24, zb), new THREE.Vector3(s * 0.12, Y0 + 0.24, zb));
        b.add(p.group);
        this.beamPush.push(p);
        const q = new Arrow3(c.M.pull, 0.022);
        q.set(new THREE.Vector3(s * 0.12, Y0 + 0.06, zb), new THREE.Vector3(s * 0.75, Y0 + 0.06, zb));
        b.add(q.group);
        this.beamPull.push(q);
      }
      const t1 = tag(STACK.s5.beamTop, 0.12, PUSH);
      t1.position.set(0, Y0 + 0.72, zb + 0.05);
      const t2 = tag(STACK.s5.beamBottom, 0.12, PULL);
      t2.position.set(0, Y0 - 0.18, zb + 0.05);
      const t3 = tag(L.beam, 0.13, ARCH_COLOR);
      t3.position.set(0, Y0 - 0.5, zb + 0.05);
      b.add(t1, t2, t3);
      this.beamTags.push(t1, t2);
    }
    void OK_GREEN;
    void slotOf;
    this.setKind(0);
  }

  setKind(k: AbutKind): void {
    this.kind = k;
    for (const m of this.abut) m.geometry = this.abutGeo[k];
  }

  setShape(s: Shape): void {
    this.shape = s;
  }

  /** 모든 것을 처음 자리로(받침·틀·돌 없음) */
  resetAll(): void {
    this.abutK = this.abutTo = 0;
    this.frameK = this.frameTo = 0;
    this.stoneK.fill(0);
    this.stoneTo.fill(0);
    this.clearReact();
    this.forceOn = false;
    this.forceK = 0;
    this.beamOn = false;
    this.loadLevel = 0;
    this.loadK = 0;
    this.blinkStone = -1;
  }

  /** 단계 시작 상태로 곧바로(움직임 없이) */
  snap(abut: boolean, frame: boolean, stones: boolean[], key: boolean): void {
    this.abutK = this.abutTo = abut ? 1 : 0;
    this.frameK = this.frameTo = frame ? 1 : 0;
    for (let i = 0; i < N_STONES; i++) {
      const on = i === KEY ? key : !!stones[i];
      this.stoneK[i] = this.stoneTo[i] = on ? 1 : 0;
    }
    this.clearReact();
  }

  clearReact(): void {
    this.react = 'none';
    this.reactK = 0;
    this.reactStone = -1;
    this.slideTo = -1;
  }

  startReact(r: Reaction, stone = -1, slideTo = -1): void {
    this.react = r;
    this.reactK = 0;
    this.reactStone = stone;
    this.slideTo = slideTo;
  }

  /** 반응이 다 끝났는지 */
  get reactDone(): boolean {
    return this.react !== 'none' && this.reactK >= 0.999;
  }

  /** 돌 i 가 더미에 있을 때의 자리(가운데)와 기울기 */
  private pilePose(i: number): Pose {
    if (i === KEY) return { p: new THREE.Vector2(0, R_IN + THICK + 1.0), r: 0 };
    const { side, k } = slotOf(i);
    const s = side === 'L' ? -1 : 1;
    // 더미: 받침 바깥 앞쪽에 눕혀 쌓는다(아래 둘, 위 둘)
    const row = Math.floor(k / 2);
    const col = k % 2;
    return { p: new THREE.Vector2(s * (PILE_X + col * 0.5), -Y0 + 0.2 + row * 0.38), r: s * 0.0 - (midAngle(i) - Math.PI / 2) };
  }

  update(dt: number, t: number): void {
    // 받침·틀·돌 움직임
    this.abutK = ease(this.abutK, this.abutTo, dt, 5);
    this.frameK += Math.sign(this.frameTo - this.frameK) * Math.min(Math.abs(this.frameTo - this.frameK), dt * 0.9);
    for (let i = 0; i < N_STONES; i++) {
      const d = this.stoneTo[i]! - this.stoneK[i]!;
      this.stoneK[i]! += Math.sign(d) * Math.min(Math.abs(d), dt * 2.4);
    }
    if (this.react !== 'none') this.reactK = Math.min(1, this.reactK + dt / (this.react === 'top' || this.react === 'oneSide' ? 1.1 : 1.7));
    const rk = smooth(0, 1, this.reactK);
    // 받침
    const spread = this.react === 'thin' ? 0.07 * rk : this.react === 'very' ? 0.17 * rk : 0;
    const tilt = this.react === 'very' ? 0.05 * rk : 0;
    this.abut.forEach((m, j) => {
      const s = j === 0 ? -1 : 1;
      const k = this.abutK;
      m.position.y = -(1 - k) * Y0;
      m.visible = k > 0.02;
      m.position.x = s * (ABUT_IN + spread);
      m.rotation.z = s * tilt;
    });
    const abutOuter = ABUT_IN + ABUT_W[this.kind];
    this.walls.forEach((g, j) => {
      const s = j === 0 ? -1 : 1;
      g.visible = this.brace === 1 && this.abutK > 0.5 && !this.beamOn;
      g.position.x = s * abutOuter;
    });
    this.arches2.forEach((g, j) => {
      const s = j === 0 ? -1 : 1;
      g.visible = this.brace === 2 && this.abutK > 0.5 && !this.beamOn;
      g.position.x = s * abutOuter;
    });
    this.wallTag.visible = this.walls[0]!.visible;
    this.wallTag.position.x = -abutOuter - 0.35;
    this.arch2Tag.visible = this.arches2[0]!.visible;
    this.arch2Tag.position.x = -abutOuter - R_IN - THICK;
    // 틀: 0.7 ~ 1 은 내려앉기, 0 ~ 0.7 은 앞으로 빼내기
    const fk = this.frameK;
    this.frame.visible = fk > 0.01;
    this.frame.position.y = fk > 0.7 ? -((1 - fk) / 0.3) * 0.1 : -0.1;
    this.frame.position.z = fk > 0.7 ? 0 : ((0.7 - fk) / 0.7) * 1.8;
    let tiltF = 0;
    if (this.react === 'oneSide') {
      const side = slotOf(this.reactStone).side;
      tiltF = (side === 'L' ? 1 : -1) * 0.06 * Math.sin(Math.PI * this.reactK);
    }
    this.frame.rotation.z = tiltF;
    if (tiltF) {
      // 틀은 땅 가운데를 축으로 기운다
      const [x, y] = apply(0, 0, 0, -Y0, tiltF, 0, 0);
      this.frame.position.x = x;
      this.frame.position.y += y;
    } else this.frame.position.x = 0;
    // 돌
    const useSq = this.shape === 'square';
    const th = threeHinge(spread);
    for (let i = 0; i < N_STONES; i++) {
      const w = this.wedge[i]!;
      const q = this.square[i]!;
      w.visible = !useSq;
      q.visible = useSq;
      const m = useSq ? q : w;
      this.poseStone(m, i, rk, th, spread, tiltF);
    }
    // 반짝임
    if (this.blinkStone >= 0 && this.stoneK[this.blinkStone]! < 0.01) {
      if (this.blink.userData.i !== this.blinkStone) {
        const a0 = Math.PI - (this.blinkStone + 1) * STEP;
        this.blink.geometry.dispose();
        this.blink.geometry = wedgeGeo(R_IN + 0.01, R_IN + THICK - 0.01, a0, a0 + STEP, DEPTH + 0.02, 0.02, 6, false);
        this.blink.userData.i = this.blinkStone;
      }
      this.blink.visible = true;
      this.blinkMat.opacity = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6));
    } else this.blink.visible = false;
    // 벌어진 자리 고리
    const hp: [number, number][] = [];
    if (this.react === 'thin' && rk > 0.3) {
      hp.push([-R_IN - spread, 0], [R_IN + spread, 0], [0, R_IN + THICK + th.drop]);
    } else if (this.react === 'very' && rk > 0.3) {
      hp.push(...this.veryHinges(rk, spread));
    } else if ((this.react === 'square' || this.react === 'noKey') && rk > 0.3) {
      // 이맛돌 자리 양옆 이음매(돌 사이가 벌어지는 곳)
      for (const s of [-1, 1]) {
        const a = Math.PI / 2 - s * 0.5 * STEP;
        const rr = this.react === 'noKey' ? R_IN + THICK * 0.5 : R_IN + THICK;
        hp.push([Math.cos(a) * rr, Math.sin(a) * rr - (this.react === 'noKey' ? 0.12 : 0.2) * rk]);
      }
    }
    this.hinges.forEach((h, k) => {
      const p = hp[k];
      h.visible = !!p;
      if (p) {
        h.position.set(p[0], p[1], DEPTH / 2 + 0.05);
        h.scale.setScalar(1 + 0.18 * Math.sin(t * 5));
      }
    });
    // 짐
    const standing = this.frameK < 0.02 && this.stoneK.every((v) => v > 0.99) && (this.react === 'none' || this.react === 'stand' || this.react === 'wall' || this.react === 'arch2' || this.react === 'thin');
    this.load.visible = standing && this.forceOn && !this.beamOn;
    this.load.position.y = R_IN + THICK + 0.14 + (this.react === 'thin' ? th.drop : 0);
    this.loadTag.visible = this.load.visible || (this.beamOn && this.loadLevel > 0);
    // 힘의 길
    this.forceK = this.forceOn && standing ? Math.min(1, this.forceK + dt * 0.8) : 0;
    this.force.visible = this.forceK > 0;
    const n = this.forceArrows.length;
    const shown = Math.ceil(this.forceK * (n + 1));
    // 차례: 짐 → 이맛돌(0), 양쪽 돌(1~5 / 6~10) 을 같은 걸음으로, 받침 → 땅(11, 12)
    const order = (j: number): number => (j === 0 ? 0 : j <= 10 ? 1 + ((j - 1) % 5) : 6);
    this.forceArrows.forEach((a, j) => {
      const o = order(j);
      a.visible = o * ((n + 1) / 7) < shown || this.forceK >= 1;
      const pulse = 1 + 0.12 * Math.sin(t * 5 - o * 0.9);
      a.group.scale.setScalar(pulse);
      a.group.position.set(0, 0, 0);
    });
    // 아치를 조금 처지게 하면 화살표도 함께(세 곳 벌어짐) — 힘의 길은 아치 꼴에 붙인다
    this.force.position.y = this.react === 'thin' ? th.drop * 0.5 : 0;
    const showT = this.forceK > 0.85;
    const zf = DEPTH / 2 + 0.07;
    this.thrust.forEach((a, j) => {
      const s = j === 0 ? -1 : 1;
      a.visible = showT;
      const x0 = s * (R_IN + THICK * 0.5 + spread);
      a.set(new THREE.Vector3(x0, -0.22, zf + 0.1), new THREE.Vector3(x0 + s * 0.55, -0.22, zf + 0.1));
    });
    this.resist.forEach((a, j) => {
      const s = j === 0 ? -1 : 1;
      a.visible = showT;
      const out = this.brace === 2 ? abutOuter + THICK + 0.7 : this.brace === 1 ? abutOuter + 0.7 : abutOuter + 0.5;
      a.set(new THREE.Vector3(s * (out + 0.1 + spread), -0.22, zf + 0.1), new THREE.Vector3(s * (R_IN + THICK * 0.5 + 0.68 + spread), -0.22, zf + 0.1));
    });
    for (const tg of this.thrustTags) tg.visible = showT;
    this.thrustTags[0]!.position.x = -(R_IN + THICK * 0.5 + 0.6 + spread);
    this.thrustTags[1]!.position.x = -(abutOuter + (this.brace === 2 ? THICK + 0.9 : this.brace === 1 ? 0.95 : 0.75));
    // 보 견주기
    this.beam.visible = this.beamOn;
    this.loadK = ease(this.loadK, this.loadLevel, dt, 3);
    const lk = this.loadK;
    this.beamLoad.forEach((m, k) => (m.visible = this.beamOn && this.loadLevel > k));
    this.archLoad.forEach((m, k) => (m.visible = this.beamOn && this.loadLevel > k));
    const sag = clamp01((lk - 1.2) / 1.2) * 0.035;
    this.beamHalves.forEach((m, j) => {
      const s = j === 0 ? -1 : 1;
      // 가운데가 조금 처지게: 반쪽마다 바깥 받침 위 끝을 축으로 조금 돈다
      rigid(m, s * (BEAM_SPAN / 2 + 0.35), Y0 + 0.3, s * sag, 0, 0);
    });
    for (const m of this.beamLoad) m.position.y = Y0 + 0.4 + this.beamLoad.indexOf(m) * 0.21 - sag * 1.1;
    this.crack.visible = this.beamOn && this.loadLevel >= 2;
    this.crack.scale.y = 0.5 + clamp01((lk - 1.5) / 1.5);
    const bk = lerp(0.6, 1.4, clamp01(lk / 3));
    this.beamPush.forEach((a) => {
      a.visible = this.beamOn && this.loadLevel > 0;
      a.group.scale.setScalar(bk);
      a.group.position.set(0, (1 - bk) * (Y0 + 0.24), 0);
    });
    this.beamPull.forEach((a) => {
      a.visible = this.beamOn && this.loadLevel > 0;
      a.group.scale.setScalar(bk);
      a.group.position.set(0, (1 - bk) * (Y0 + 0.06), 0);
    });
    for (const tg of this.beamTags) tg.visible = this.beamOn && this.loadLevel > 0;
    if (this.beamOn) {
      // 아치에도 같은 짐: 힘의 길만 보인다
      this.force.visible = true;
      this.forceArrows.forEach((a) => (a.visible = this.loadLevel > 0));
      this.thrust.forEach((a) => (a.visible = this.loadLevel > 0));
      this.resist.forEach((a) => (a.visible = this.loadLevel > 0));
      for (const tg of this.thrustTags) tg.visible = this.loadLevel > 0;
    }
    // 이맛돌 이름표는 이맛돌이 놓였을 때만(빈 하늘에 떠 있지 않게)
    this.keyTag.visible = !this.beamOn && this.stoneK[KEY]! > 0.5;
  }

  /** 아주 얇은 받침: 반쪽마다 아래 토막(0·1)과 위 토막(2·3)으로 나뉘어 네 곳이 꺾인다 */
  private veryPose(rk: number, spread: number): { th1: number; th2: number; h: [number, number]; keyDrop: number } {
    const th1 = -0.05 * rk;
    const th2 = -0.2 * rk;
    const a12 = Math.PI - 2 * STEP;
    const hx = Math.cos(a12) * (R_IN + THICK);
    const hy = Math.sin(a12) * (R_IN + THICK);
    const h = apply(hx, hy, -R_IN, 0, th1, -spread, 0);
    // 위 토막의 꼭대기 안쪽 점(이맛돌과 닿는 곳)
    const a34 = Math.PI - 4 * STEP;
    const tx = Math.cos(a34) * R_IN;
    const ty = Math.sin(a34) * R_IN;
    const [, y1] = apply(...apply(tx, ty, -R_IN, 0, th1, -spread, 0), h[0], h[1], th2, 0, 0);
    return { th1, th2, h, keyDrop: y1 - ty };
  }

  private veryHinges(rk: number, spread: number): [number, number][] {
    const v = this.veryPose(rk, spread);
    return [
      [-R_IN - spread, 0],
      [R_IN + spread, 0],
      [v.h[0], v.h[1]],
      [-v.h[0], v.h[1]]
    ];
  }

  private poseStone(m: THREE.Mesh, i: number, rk: number, th: { theta: number; drop: number }, spread: number, tiltF: number): void {
    const k = this.stoneK[i]!;
    const { side } = slotOf(i);
    const s = side === 'L' ? -1 : side === 'R' ? 1 : 0;
    // 제자리 자세(반응 포함)
    let px = 0;
    let py = 0;
    let t = 0;
    let dx = 0;
    let dy = 0;
    const R = this.react;
    if (R === 'thin' && i !== KEY) {
      px = s * R_IN;
      t = -s * th.theta;
      dx = s * spread;
    } else if (R === 'thin') {
      dy = th.drop;
    } else if (R === 'very') {
      const v = this.veryPose(rk, spread);
      const k2 = slotOf(i).k;
      if (i === KEY) dy = v.keyDrop;
      else if (k2 < 2) {
        px = s * R_IN;
        t = -s * v.th1;
        dx = s * spread;
      } else {
        // 아래 토막 변환 뒤 위 토막이 꺾임점 H 를 축으로 더 돈다 — 두 변환을 겹쳐 한 번에
        const [ax, ay] = apply(0, 0, -R_IN, 0, v.th1, -spread, 0);
        const [bx, by] = apply(ax, ay, v.h[0], v.h[1], v.th2, 0, 0);
        const tt = v.th1 + v.th2;
        // 왼쪽 기준으로 구한 원점의 상(bx, by)과 각 tt — 오른쪽은 거울
        m.rotation.z = s < 0 ? tt : -tt;
        m.position.set(s < 0 ? bx : -bx, by, 0);
        this.fly(m, i, k);
        return;
      }
    } else if (R === 'square') {
      if (i === KEY) dy = -0.24 * rk;
      else {
        const k2 = slotOf(i).k;
        px = s * R_IN;
        t = s * 0.05 * (k2 + 1) * rk;
        dy = -0.05 * (k2 + 1) * rk;
        dx = -s * 0.01 * k2 * rk;
      }
    } else if (R === 'noKey') {
      const k2 = slotOf(i).k;
      if (i !== KEY && k2 >= 2) {
        // 돌의 아래쪽(받침 쪽) 안쪽 모서리를 축으로 안쪽으로 기운다
        const lowA = s < 0 ? Math.PI - k2 * STEP : k2 * STEP;
        px = Math.cos(lowA) * R_IN;
        py = Math.sin(lowA) * R_IN;
        const amt = k2 === 3 ? 0.42 : 0.06;
        t = (s < 0 ? -1 : 1) * amt * rk;
        dy = (k2 === 3 ? -0.1 : -0.01) * rk;
      }
    } else if (R === 'oneSide' && tiltF && k > 0.5) {
      px = 0;
      py = -Y0;
      t = tiltF;
    } else if (R === 'top' && i === this.reactStone && this.slideTo >= 0) {
      // 틀을 따라 아래 빈자리로 미끄러진다(아치 원의 가운데를 축으로 돈다)
      const d = midAngle(this.slideTo) - midAngle(i);
      t = d * rk;
    } else if (R === 'noFrame' && i === this.reactStone) {
      // 틀이 없어 받침 위에서 안쪽으로 넘어가 땅에 내려앉는다
      const r1 = clamp01(rk * 1.6);
      const r2 = clamp01((rk - 0.55) / 0.45);
      px = -R_IN;
      py = 0;
      t = -1.45 * r1;
      dx = 0.08 * r2;
      dy = -(Y0 - 0.02) * r2;
    }
    rigid(m, px, py, t, dx, dy);
    this.fly(m, i, k);
  }

  /** 놓인 정도 k 에 따라 더미 자리에서 제자리로 날아온다(위로 둥글게) */
  private fly(m: THREE.Mesh, i: number, k: number): void {
    if (k >= 0.999) {
      m.position.z = 0;
      return;
    }
    const e = smooth(0, 1, k);
    const pile = this.pilePose(i);
    const mid = midAngle(i);
    const cx = Math.cos(mid) * (R_IN + THICK / 2);
    const cy = Math.sin(mid) * (R_IN + THICK / 2);
    // 더미 자세: 돌 가운데를 pile.p 에, 기울기 pile.r
    const homeX = m.position.x;
    const homeY = m.position.y;
    const homeR = m.rotation.z;
    // 돌 가운데의 현재(제자리) 자리
    const [hx, hy] = [Math.cos(homeR) * cx - Math.sin(homeR) * cy + homeX, Math.sin(homeR) * cx + Math.cos(homeR) * cy + homeY];
    const r = lerp(pile.r, homeR, e);
    const gx = lerp(pile.p.x, hx, e);
    const gy = lerp(pile.p.y, hy, e) + Math.sin(Math.PI * e) * 0.5;
    m.rotation.z = r;
    m.position.x = gx - (Math.cos(r) * cx - Math.sin(r) * cy);
    m.position.y = gy - (Math.sin(r) * cx + Math.cos(r) * cy);
    m.position.z = i === KEY ? 0 : lerp(PILE_Z, 0, e);
    // 이맛돌은 더미가 없어 놓이기 전에는 숨긴다(위에서 내려온다)
    if (i === KEY && k < 0.01) m.visible = false;
  }
}

function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const g of list) n += g.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    if (!g.attributes.normal) g.computeVertexNormals();
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += c;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
