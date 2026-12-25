// 전시대를 짓는 도우미 — 기하 합치기, 색칠한 기하(pBox…), 꼬이는 띠(Strands), 자리 좌표 바꾸기, 되풀이 물체(신호 점·전등), 체험 창 뼈대(Lab).
// 그리기 호출을 줄이려고 되풀이되는 물체는 모두 InstancedMesh 하나로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl, type NoteKey } from '../../../shared/note';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { type Ctx, Board, Exp, TagBag, btn, clamp01, el, infoInto, levelRow, paint, plinthFor, resultLine, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';

export type Pt = [number, number, number];
type G = THREE.BufferGeometry;

/** 작은 이름표 묶음(모형 부품 이름) — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const SMALL = { bag: new TagBag(0.055) };

// ───────── 기하 ─────────

/** 기하 여러 개를 하나로(색인 여부·덧붙은 속성이 달라도 합친다) */
export function mergeGeos(list: G[]): G {
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position!.count * 2), 2));
    return n;
  });
  const m = mergeGeometries(out, false);
  for (const g of list) g.dispose();
  return m ?? new THREE.BufferGeometry();
}

export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): G {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 원기둥(축 방향 고르기). r0 = 아래(−축) 반지름을 다르게 줄 때 */
export function cylG(r: number, h: number, axis: 'x' | 'y' | 'z', x = 0, y = 0, z = 0, seg = 24, r0 = r): G {
  const g = new THREE.CylinderGeometry(r, r0, h, seg);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: Pt, b: Pt, r: number, seg = 6): G {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = Math.max(1e-4, va.distanceTo(vb));
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 점들을 부드럽게 잇는 관(전선) */
export function tubeG(pts: Pt[], r: number, seg = 40, tension = 0.5): G {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension), seg, r, 6, false);
}

/** 길을 통째로 옮긴 것 */
export const shift = (pts: Pt[], off: Pt, k = 1): Pt[] => pts.map(([x, y, z]) => [x + off[0] * k, y + off[1] * k, z + off[2] * k]);

/** 전선 두 가닥(나가는 줄과 되돌아오는 줄 — 닫힌 길). off = 가운데 길에서 한 가닥까지의 반 간격 */
export function pairG(pts: Pt[], r: number, off: Pt): G[] {
  return [-1, 1].flatMap((k) => {
    const q = shift(pts, off, k);
    return q.slice(1).map((p, i) => rodG(q[i]!, p, r));
  });
}

// ───────── 색칠한 기하(M.paint·M.metal·M.glowing 과 함께) ─────────

export const pBox = (hex: number, w: number, h: number, d: number, x = 0, y = 0, z = 0): G => paint(boxG(w, h, d, x, y, z), hex);
export const pCyl = (hex: number, r: number, h: number, axis: 'x' | 'y' | 'z', x = 0, y = 0, z = 0, seg = 20, r0 = r): G => paint(cylG(r, h, axis, x, y, z, seg, r0), hex);
export const pRod = (hex: number, a: Pt, b: Pt, r: number, seg = 8): G => paint(rodG(a, b, r, seg), hex);
export const pBall = (hex: number, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): G => {
  const g = new THREE.SphereGeometry(r, 20, 14);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, hex);
};
/** 모서리가 둥근 납작한 판(앞면 +z, 가운데 원점) */
export function pSlab(hex: number, w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0): G {
  const s = new THREE.Shape();
  const a = w / 2;
  const b = h / 2;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 });
  g.translate(x, y, z - d / 2);
  return paint(g, hex);
}

// ───────── 꼬이는 띠 ─────────

export interface StrandSpec {
  /** 가운데 길(부드럽게 잇는다) */
  axis: Pt[];
  colors: number[];
  /** 띠마다 처음 자리(없으면 처음부터 꼬인 자리) */
  starts?: Pt[];
  /** 꼬인 기둥의 반지름, 띠 폭, 처음 폭 */
  R: number;
  w: number;
  w0?: number;
  turns: number;
  /** 이 몫(0~1)까지는 따로 흐르다가 그 뒤 꼬인다 */
  join: number;
  /** 처음 자리에서 폭이 뻗는 쪽 */
  dir0?: Pt;
  seg?: number;
}

/**
 * 여러 색 띠가 따로 흐르다 만나 한 가닥으로 꼬인 꼴(M.ribbon 과 함께). twist 0 = 꼬이지 않고 나란히, 1 = 다 꼬임.
 * update(twist, len) 로 다시 놓는다(len = 앞에서부터 보이는 몫 0~1).
 */
export class Strands {
  readonly geo = new THREE.BufferGeometry();
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private seg: number;
  private P: THREE.Vector3[];
  private N: THREE.Vector3[];
  private B: THREE.Vector3[];
  private T: THREE.Vector3[];
  constructor(private s: StrandSpec) {
    const seg = (this.seg = s.seg ?? 80);
    const curve = new THREE.CatmullRomCurve3(s.axis.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    this.P = curve.getSpacedPoints(seg);
    // 틀어짐이 없는 틀: 앞 점의 옆쪽을 그대로 옮겨 온다
    this.T = this.P.map((_, i) => this.P[Math.min(seg, i + 1)]!.clone().sub(this.P[Math.max(0, i - 1)]!).normalize());
    this.N = [];
    this.B = [];
    let n = Math.abs(this.T[0]!.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    for (const t of this.T) {
      n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
      this.N.push(n);
      this.B.push(t.clone().cross(n));
    }
    const k = s.colors.length;
    const cnt = k * (seg + 1) * 2;
    const idx: number[] = [];
    const uvs: G[] = [];
    for (let i = 0; i < k; i++) {
      const o = i * (seg + 1) * 2;
      for (let j = 0; j < seg; j++) {
        const a = o + j * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const tmp = new THREE.BufferGeometry();
      tmp.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3));
      uvs.push(paint(tmp, s.colors[i]!));
    }
    this.pos = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3);
    const uv = new Float32Array(cnt * 2);
    uvs.forEach((g, i) => uv.set(g.attributes.uv!.array as Float32Array, i * (seg + 1) * 4));
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('normal', this.nor);
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
    this.update(1, 1);
  }
  update(twist: number, len = 1): void {
    const { s, seg } = this;
    const k = s.colors.length;
    const p = new THREE.Vector3();
    const w = new THREE.Vector3();
    const h = new THREE.Vector3();
    const st = new THREE.Vector3();
    const d0 = new THREE.Vector3(...(s.dir0 ?? [0, 1, 0]));
    const nn = new THREE.Vector3();
    for (let i = 0; i < k; i++) {
      for (let j = 0; j <= seg; j++) {
        const u = Math.min(j / seg, len);
        const q = Math.min(seg, Math.round(u * seg));
        const a = (i / k) * Math.PI * 2 + s.turns * twist * Math.PI * 2 * Math.max(0, (u - s.join) / Math.max(1e-3, 1 - s.join));
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const P = this.P[q]!;
        h.copy(this.N[q]!).multiplyScalar(ca * s.R).addScaledVector(this.B[q]!, sa * s.R);
        w.copy(this.N[q]!).multiplyScalar(-sa).addScaledVector(this.B[q]!, ca);
        let wd = s.w;
        if (s.starts) {
          const x = clamp01(u / Math.max(1e-3, s.join));
          const e = x * x * (3 - 2 * x);
          st.set(...s.starts[i]!).sub(this.P[0]!);
          h.lerp(st, 1 - e);
          if (w.dot(d0) < 0) w.negate();
          w.lerp(d0, 1 - e).normalize();
          wd = (s.w0 ?? s.w) + (s.w - (s.w0 ?? s.w)) * e;
        }
        p.copy(P).add(h);
        nn.copy(w).cross(this.T[q]!).normalize();
        const o = (i * (seg + 1) + j) * 2;
        for (const e of [0, 1]) {
          const z = (e - 0.5) * wd;
          this.pos.setXYZ(o + e, p.x + w.x * z, p.y + w.y * z, p.z + w.z * z);
          this.nor.setXYZ(o + e, nn.x, nn.y, nn.z);
        }
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

/** 움직이지 않는 꼬인 띠 하나의 기하 */
export const strandG = (s: StrandSpec): G => new Strands(s).geo;

/** 작은 집: 벽 기하와 지붕 기하(바닥 가운데가 원점, 앞면 +z) */
export function houseG(w: number, h: number, d: number, x = 0, y = 0, z = 0): { wall: G; roof: G } {
  const roof = new THREE.Shape();
  roof.moveTo(-w * 0.6, 0);
  roof.lineTo(w * 0.6, 0);
  roof.lineTo(0, h * 0.55);
  roof.closePath();
  const r = new THREE.ExtrudeGeometry(roof, { depth: d * 1.15, bevelEnabled: false });
  r.translate(x, y + h, z - (d * 1.15) / 2);
  return { wall: boxG(w, h, d, x, y + h / 2, z), roof: r };
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────── 자리 좌표 ─────────

/** 자리 좌표(전시물 가운데 기준, x 오른쪽·z 통로 쪽·y 받침 윗면 위)를 방 좌표로 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => Pt {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [s.pos[0] + lx * fz + lz * fx, top + y, s.pos[1] - lx * fx + lz * fz];
}

/** 자리 좌표로 지은 기하를 합쳐 정적 묶음에(움직이지 않는 것) */
export function addStat(c: Ctx, s: Slot, top: number, geos: G[], mat: THREE.Material): void {
  const g = mergeGeos(geos);
  g.rotateY(s.yaw);
  g.translate(s.pos[0], top, s.pos[1]);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  c.statics.add(m);
}

/** 자리 좌표 묶음(받침 윗면에 놓고 slot.yaw 로 돌림) */
export function localGroup(c: Ctx, s: Slot, top: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  return g;
}

// ───────── 전시대 차리기 ─────────

export interface Stage {
  top: number;
  paintMat: THREE.Material;
  /** 자리 좌표 → 방 좌표 */
  W(lx: number, y: number, lz: number): Pt;
  /** 받침 윗면 위 자리 좌표 묶음(움직이는 것) */
  g: THREE.Group;
  /** 움직이지 않는 것(자리 좌표 기하) */
  put(geos: G[], mat: THREE.Material): void;
  /** 작은 이름표(자리 좌표) */
  tg(text: string, x: number, y: number, z: number, color?: number): void;
  /** 움직이는 메시 하나 */
  mesh(geos: G[], mat: THREE.Material, x?: number, y?: number, z?: number): THREE.Mesh;
}

/** 받침·제목 이름표를 놓고 자리 도우미를 돌려준다 */
export function stage(c: Ctx, s: Slot, tags: TagBag, title: string): Stage {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  tags.add(title, W(0, -0.24, 0.815), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  return {
    top,
    paintMat: c.M.paint,
    W,
    g,
    put: (geos, mat) => addStat(c, s, top, geos, mat),
    tg: (text, x, y, z, color) => SMALL.bag.add(text, W(x, y, z), { yaw: s.yaw, color: color ?? ZONE_COLOR[s.zone] }),
    mesh: (geos, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(mergeGeos(geos), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    }
  };
}

/** 전시대 뒤에 세운 그림판(나무 테 + 다리 둘) */
export function backBoard(st: Stage, o: { pw: number; ph: number; w: number; y: number; z?: number; x?: number }, draw: (q: CanvasRenderingContext2D, w: number, h: number) => void): Board {
  const z = o.z ?? -0.66;
  const x = o.x ?? 0;
  const h = (o.w * o.ph) / o.pw;
  const b = new Board(o.pw, o.ph, o.w, h, draw);
  b.mesh.position.set(x, o.y, z);
  st.g.add(b.mesh);
  const wood = 0x7a553a;
  const lx = o.w * 0.42;
  st.put([pBox(wood, o.w + 0.08, h + 0.08, 0.03, x, o.y, z - 0.02), pBox(wood, 0.04, o.y, 0.03, x - lx, o.y / 2, z - 0.045), pBox(wood, 0.04, o.y, 0.03, x + lx, o.y / 2, z - 0.045)], st.paintMat);
  return b;
}

/** 그림판 바탕 */
export function boardBg(q: CanvasRenderingContext2D, w: number, h: number, color = '#2a2230'): void {
  q.fillStyle = color;
  q.fillRect(0, 0, w, h);
}
/** 그림판 글 한 줄(넘치면 줄인다). 세로 가운데 맞춤 */
export function boardText(q: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = '#ffffff', align: CanvasTextAlign = 'left', max = 1e9): void {
  let fs = size;
  q.textAlign = align;
  q.textBaseline = 'middle';
  q.fillStyle = color;
  q.font = `800 ${fs}px ${FONT}`;
  while (fs > 12 && q.measureText(text).width > max) q.font = `800 ${--fs}px ${FONT}`;
  q.fillText(text, x, y);
}
/** 그림판 둥근 네모 */
export function boardBox(q: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fillC: string, line = '', lw = 4): void {
  roundRect(q, x, y, w, h, r);
  if (fillC) {
    q.fillStyle = fillC;
    q.fill();
  }
  if (line) {
    q.strokeStyle = line;
    q.lineWidth = lw;
    q.stroke();
  }
}
/** 그림판 동그라미 */
export function boardDot(q: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  q.fillStyle = color;
  q.beginPath();
  q.arc(x, y, r, 0, Math.PI * 2);
  q.fill();
}

// ───────── 되풀이 물체(그리기 호출 하나씩) ─────────

const DUMMY = new THREE.Object3D();
const COL = new THREE.Color();

/** 길을 따라 흐르는 점(에너지·물·증기가 가는 쪽). 길은 꺾은선, 빠르기는 update 의 dv(길이/틀) */
export class FlowDots {
  readonly mesh: THREE.InstancedMesh;
  private path = new THREE.CurvePath<THREE.Vector3>();
  private len = 1;
  private off = 0;
  /** 흐르는 구간의 끝(0~1) — 중간에서 끊겼을 때 */
  upTo = 1;
  constructor(
    pts: Pt[],
    private n: number,
    private r: number,
    mat: THREE.Material
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, n);
    this.mesh.frustumCulled = false;
    this.setPath(pts);
  }
  setPath(pts: Pt[]): void {
    this.path = new THREE.CurvePath();
    for (let i = 1; i < pts.length; i++) this.path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]!), new THREE.Vector3(...pts[i]!)));
    this.path.updateArcLengths();
    this.len = Math.max(1e-3, this.path.getLength());
    this.place(1);
  }
  private place(k: number): void {
    for (let i = 0; i < this.n; i++) {
      const u = (i / this.n + this.off) % 1;
      const p = this.path.getPoint(u);
      DUMMY.position.copy(p ?? v3(0, 0, 0));
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.setScalar(u <= this.upTo ? this.r * k : 1e-5);
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** v = 1초에 가는 길이(m). 0 이면 숨는다 */
  update(dt: number, v: number, k = 1): void {
    const on = v > 1e-3;
    this.mesh.visible = on;
    if (!on) return;
    this.off = (this.off + (v * dt) / this.len) % 1;
    this.place(k);
  }
}

/** 전등 여럿(그리기 호출 1). set(i, k) 로 밝기 0~1. lits 를 주면 전등마다 켜진 색이 다르다 */
export class LampSet {
  readonly mesh: THREE.InstancedMesh;
  private k: number[];
  constructor(at: Pt[], geo: G, private dark = 0x55524c, private lit = 0xffe38a, private lits?: number[]) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), at.length);
    this.mesh.frustumCulled = false;
    this.k = at.map(() => -1);
    at.forEach((p, i) => {
      this.move(i, p);
      this.set(i, 0);
    });
  }
  move(i: number, p: Pt): void {
    DUMMY.position.set(...p);
    DUMMY.rotation.set(0, 0, 0);
    DUMMY.scale.setScalar(1);
    DUMMY.updateMatrix();
    this.mesh.setMatrixAt(i, DUMMY.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  set(i: number, k: number): void {
    if (this.k[i] === k) return;
    this.k[i] = k;
    this.mesh.setColorAt(i, COL.set(this.dark).lerp(new THREE.Color(this.lits?.[i] ?? this.lit), clamp01(k)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ───────── 체험 창 뼈대 ─────────

/** 단추 여러 개를 한 줄에 */
export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'bl-row');
  r.append(...items);
  p.body.appendChild(r);
  return r;
}

export interface Seg {
  el: HTMLElement;
  set(i: number): void;
}

/** 이름이 붙은 하나 고르기(ExpPanel.choices) — 단추에 data-k(<앞머리><번호>) */
export function pickSeg(p: ExpPanel, title: string, labels: string[], key: string, onPick: (i: number) => void, active = 0): Seg {
  if (title) p.body.appendChild(el('div', 'bl-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  return seg;
}

/** 켜고 끄는 단추 여러 개(켜진 것은 bl-on). data-k = <앞머리><번호> */
export function toggles(parent: HTMLElement, labels: string[], key: string, onToggle: (i: number) => void): { el: HTMLElement; btns: HTMLButtonElement[]; paint(on: boolean[]): void } {
  const row = el('div', 'bl-row');
  const btns = labels.map((t, i) => btn(t, `${key}${i}`, () => onToggle(i)));
  row.append(...btns);
  parent.appendChild(row);
  return {
    el: row,
    btns,
    paint(on) {
      btns.forEach((b, i) => {
        b.classList.toggle('bl-on', !!on[i]);
        b.setAttribute('aria-pressed', String(!!on[i]));
      });
    }
  };
}

export interface Bar {
  set(k: number, text?: string, color?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'bl-bar');
  const i = el('i');
  const b = el('b', '', label);
  i.style.background = color;
  d.append(i, b);
  parent.appendChild(d);
  let key = '';
  return {
    set(k, text = '', col = color) {
      const q = `${k.toFixed(3)}|${text}|${col}`;
      if (q === key) return;
      key = q;
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = col;
      b.textContent = text ? `${label} · ${text}` : label;
    }
  };
}

export interface LabOpts {
  text: StationText;
  exp: { how: string; easy: string; normal: string; demo: string };
  /** 조작 칸 짓기 */
  controls(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 꼴로(열 때·「처음부터」·쉬움/보통이 바뀔 때·나갈 때) */
  reset(): void;
  /** 시범: lab.after 로 차례를 넣는다 */
  demo(): void;
  /** 결과 줄 아래에 더 붙일 것(생각 고르기 등) */
  below?(p: ExpPanel): void;
  enter?(x: ExperienceCtx): void;
  exit?(): void;
  notes?: (NoteKey | string)[];
  view: { pos: Pt; target: Pt };
  bubbleY: number;
}

/**
 * 전시대 하나의 체험: 쉬움/보통(data-k lv0·lv1) → 하는 법 → 조작 칸 → 결과 줄 → 시범(demo)·처음부터(reset) → 생각 고르기 → 설명·꼬리표·여섯 물음·사진.
 * 사용자가 조작하면 user() 를 불러 돌던 시범을 멈춘다. 시간이 걸리는 일은 after(초, 할 일).
 */
export class Lab {
  easy = true;
  /** 창이 열려 있나 */
  on = false;
  demoing = false;
  /** 생각 고르기의 답글을 읽을 동안(초) 저절로 바뀌는 결과 줄을 멈춘다 */
  hold = 0;
  res: ReturnType<typeof resultLine> | null = null;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private ideas: HTMLButtonElement[] = [];
  readonly exp: Exp;

  constructor(c: Ctx, s: Slot, private o: LabOpts) {
    const T = o.text;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    this.exp = new Exp({
      title: T.title,
      line: T.line,
      mix: T.mix,
      desc: T.desc,
      view: o.view,
      orbit: [1.3, 7],
      build: (x, p) => {
        this.on = true;
        this.easy = true;
        levelRow(p, o.exp.easy, o.exp.normal, (e) => {
          // 앞 난이도에서 나온 글과 돌던 시범·고른 것을 남기지 않는다
          this.easy = e;
          this.reset();
        });
        p.body.querySelectorAll<HTMLButtonElement>('.mk-exp-seg button').forEach((b, i) => (b.dataset.k = `lv${i}`));
        p.text(o.exp.how);
        o.controls(p, x);
        this.res = resultLine(p.body);
        addRow(
          p,
          btn(UI.demo, 'demo', () => {
            this.reset();
            this.demoing = true;
            this.res?.set('info', o.exp.demo);
            o.demo();
          }),
          btn(UI.reset, 'reset', () => this.reset())
        );
        o.below?.(p);
        this.reset();
        o.enter?.(x);
      },
      after: (_x, p) => {
        const n = el('p', 'mk-exp-note');
        for (const k of [...(o.notes ?? ['simple']), UI.bandNote]) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        infoInto(p, T, ZONE_COLOR[s.zone]);
      },
      exit: () => {
        this.on = false;
        this.reset();
        this.res = null;
        this.ideas = [];
        o.exit?.();
      }
    });
    c.kit.station({
      id: s.id,
      title: T.title,
      pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0],
      object: new THREE.Group(),
      pedestal: 'none',
      collide: 0,
      spot: false,
      reach: 2.6,
      bubbleY: o.bubbleY,
      verb: T.verb ?? UI.try,
      experience: this.exp,
      desc: T.desc
    });
  }

  after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }
  clear(): void {
    this.timers = [];
  }
  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  user(): void {
    this.hold = 0;
    if (!this.demoing) return;
    this.demoing = false;
    this.timers = [];
    this.res?.set('', '');
  }
  reset(): void {
    this.demoing = false;
    this.hold = 0;
    this.timers = [];
    this.res?.set('', '');
    for (const b of this.ideas) b.classList.remove('good', 'bad');
    this.o.reset();
  }
  tick(dt: number): void {
    this.t += Math.min(dt, 0.1);
    this.hold = Math.max(0, this.hold - dt);
    if (!this.timers.length) return;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.timers = this.timers.filter((q) => q.at > this.t);
    for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
  }
  /** 생각 고르기: opts[0] 이 맞는 생각. order 로 보이는 차례를 바꾼다(data-k idea<번호>) */
  idea(p: ExpPanel, opts: string[], ok: string, bad: string, order = [1, 0]): void {
    p.body.appendChild(el('div', 'bl-sec', UI.think));
    const box = el('div', 'bl-why');
    this.ideas = [];
    for (const i of order) {
      const b = btn(
        opts[i]!,
        `idea${i}`,
        () => {
          for (const q of this.ideas) q.classList.remove('good', 'bad');
          b.classList.add(i === 0 ? 'good' : 'bad');
          this.hold = 7;
          this.res?.set(i === 0 ? 'ok' : 'bad', i === 0 ? ok : bad);
        },
        ''
      );
      this.ideas.push(b);
      box.appendChild(b);
    }
    p.body.appendChild(box);
  }
  dispose(): void {
    this.exp.exit();
  }
}
