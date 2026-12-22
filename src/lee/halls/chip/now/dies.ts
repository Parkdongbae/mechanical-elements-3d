// chip-wafer-dies 웨이퍼 한 장에서 칩이 나와요: 실제 지름(300 mm) 웨이퍼 + 실제의 10배로 키운 모형(지름 3 m)에 칩 격자.
// 칩 크기 손잡이를 키우면 한 장에서 나오는 칩 수가 줄고 가장자리 자투리가 늘어난다. 화면의 개수·먼지 자리는 모두 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Board, TagBag, focusFit, light, rng, addStatic, type Ctx } from '../common';
import { TEXT } from '../data';
import { mat, sbox, txt } from './util';

const T = TEXT.now.dies;
export const DIES_POS: [number, number] = [22.6, 9.0];
const OX = DIES_POS[0];
const OZ = DIES_POS[1];
const R = 150; // 웨이퍼 반지름(mm) — 지름 300 mm
const R_USE = 147; // 가장자리에서 3 mm 는 칩 자리로 쓰지 않는 모형
const TEX = 1024;
const PX = TEX / (2 * R);
const DUST = 14;

interface Result {
  count: number;
  hit: number;
  edge: number;
  good: number;
}

/** 칩 크기(한 변 mm)에 따른 격자를 그리고 개수를 돌려준다 */
export function drawWafer(g: CanvasRenderingContext2D, side: number, bright: boolean): Result {
  g.clearRect(0, 0, TEX, TEX);
  const cx = TEX / 2;
  const cy = TEX / 2;
  g.save();
  g.beginPath();
  g.arc(cx, cy, R * PX, 0, Math.PI * 2);
  g.clip();
  const grd = g.createRadialGradient(cx - 120, cy - 150, 40, cx, cy, R * PX);
  grd.addColorStop(0, bright ? '#c5d3e2' : '#b4c3d4');
  grd.addColorStop(1, bright ? '#8d9db3' : '#7a8ba2');
  g.fillStyle = grd;
  g.fillRect(0, 0, TEX, TEX);

  // 먼지(모형): 같은 자리가 매번 나오게 고정
  const rnd = rng(77);
  const dust: [number, number][] = [];
  for (let i = 0; i < DUST; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * (R_USE - 6);
    dust.push([Math.cos(a) * r, Math.sin(a) * r]);
  }

  // 가장 많이 들어가는 어긋남을 고른다(칩 가운데 / 모서리 맞춤)
  const inside = (x: number, y: number): boolean => x * x + y * y <= R_USE * R_USE;
  const full = (x0: number, y0: number): boolean => inside(x0, y0) && inside(x0 + side, y0) && inside(x0, y0 + side) && inside(x0 + side, y0 + side);
  let best = { n: -1, ox: 0, oy: 0 };
  for (const [fx, fy] of [
    [0, 0],
    [0.5, 0],
    [0, 0.5],
    [0.5, 0.5]
  ] as const) {
    const ox = fx * side;
    const oy = fy * side;
    let n = 0;
    const k = Math.ceil(R / side) + 1;
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (full(i * side + ox, j * side + oy)) n++;
    if (n > best.n) best = { n, ox, oy };
  }
  const k = Math.ceil(R / side) + 1;
  const dieAt = (px: number, py: number): { i: number; j: number } => ({ i: Math.floor((px - best.ox) / side), j: Math.floor((py - best.oy) / side) });
  const hitSet = new Set<string>();
  for (const [dx, dy] of dust) {
    const d = dieAt(dx, dy);
    const x0 = d.i * side + best.ox;
    const y0 = d.j * side + best.oy;
    if (full(x0, y0)) hitSet.add(`${d.i},${d.j}`);
  }
  const gap = Math.max(0.35, side * 0.05);
  let count = 0;
  let hit = 0;
  for (let i = -k; i <= k; i++)
    for (let j = -k; j <= k; j++) {
      const x0 = i * side + best.ox;
      const y0 = j * side + best.oy;
      const sx = cx + (x0 + gap / 2) * PX;
      const sy = cy + (y0 + gap / 2) * PX;
      const sw = (side - gap) * PX;
      if (full(x0, y0)) {
        count++;
        const bad = hitSet.has(`${i},${j}`);
        if (bad) hit++;
        g.fillStyle = bad ? '#e0503f' : bright ? '#2e8f6a' : '#34a577';
        g.fillRect(sx, sy, sw, sw);
        // 칩 안쪽 가는 무늬
        if (sw > 10) {
          g.fillStyle = bad ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.22)';
          g.fillRect(sx + sw * 0.14, sy + sw * 0.14, sw * 0.72, sw * 0.12);
          g.fillRect(sx + sw * 0.14, sy + sw * 0.42, sw * 0.72, sw * 0.12);
          g.fillRect(sx + sw * 0.14, sy + sw * 0.7, sw * 0.72, sw * 0.12);
        }
      } else {
        // 가장자리 자투리: 원 안에 걸친 칸만 회색으로
        const mx = x0 + side / 2;
        const my = y0 + side / 2;
        if (mx * mx + my * my < (R + side) * (R + side)) {
          g.fillStyle = 'rgba(70,78,92,0.55)';
          g.fillRect(sx, sy, sw, sw);
        }
      }
    }
  // 먼지 알갱이
  for (const [dx, dy] of dust) {
    g.fillStyle = 'rgba(40,10,10,0.9)';
    g.beginPath();
    g.arc(cx + dx * PX, cy + dy * PX, Math.max(3.5, 4), 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.stroke();
  }
  // 가장자리 3 mm 띠
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.arc(cx, cy, R_USE * PX, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.restore();
  // 바깥 테와 방향 홈(웨이퍼 아래쪽 작은 홈)
  g.strokeStyle = bright ? '#5d6e86' : '#4b5b73';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, R * PX - 3, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(cx, cy + R * PX, 9, 0, Math.PI * 2);
  g.fill();
  g.restore();

  const edge = Math.max(0, 1 - (count * side * side) / (Math.PI * R * R));
  return { count, hit, edge, good: count - hit };
}

class WaferFace {
  readonly cv = document.createElement('canvas');
  readonly tex: THREE.CanvasTexture;
  readonly g: CanvasRenderingContext2D;
  last: Result = { count: 0, hit: 0, edge: 0, good: 0 };
  constructor(private bright: boolean) {
    this.cv.width = TEX;
    this.cv.height = TEX;
    this.g = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
  }
  set(side: number): Result {
    this.last = drawWafer(this.g, side, this.bright);
    this.tex.needsUpdate = true;
    return this.last;
  }
  material(): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, color: this.bright ? 0xffffff : 0x2a2a2a, emissiveIntensity: this.bright ? 0.55 : 0.8, metalness: 0, roughness: this.bright ? 0.5 : 0.8, /* 어두운 모드는 웨이퍼를 비추는 센 등빛에 칩 칸이 하얗게 바래서, 빛 받는 몫을 줄이고 그림 제 색(자체 빛)으로 보이게 */ alphaTest: 0.5, side: THREE.DoubleSide });
  }
}

function basis(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

export interface DiesDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildDies(c: Ctx): DiesDisplay {
  const bright = c.bright;
  const lect = mat(c, 'now:lectern', () => new THREE.MeshStandardMaterial({ color: bright ? 0xe6edf4 : 0x2c3542, metalness: 0.2, roughness: 0.4 }));
  // ── 실제 크기 웨이퍼를 올린 비스듬한 진열대 ──
  const phi = 0.55;
  const n = new THREE.Vector3(-Math.sin(phi), Math.cos(phi), 0);
  const u = new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0);
  sbox(c, lect, 0.9, 0.85, 0.62, OX + 0.15, 0.425, OZ);
  sbox(c, c.M.glowNow, 0.92, 0.03, 0.64, OX + 0.15, 0.03, OZ);
  const plate = addStatic(c, new THREE.BoxGeometry(0.62, 0.05, 0.9), lect, OX, 1.0, OZ);
  plate.quaternion.copy(basis(u.clone(), n.clone(), new THREE.Vector3(0, 0, 1)));
  // 웨이퍼 밑에 까는 어두운 접시
  addStatic(c, new THREE.CircleGeometry(0.17, 40), c.M.siliconDark, OX + n.x * 0.027, 1.0 + n.y * 0.027, OZ).quaternion.copy(basis(new THREE.Vector3(0, 0, 1), u.clone(), n.clone()));
  c.kit.collider.addBox(OX + 0.1, OZ, 0.55, 0.4);
  // ── 실제의 10배로 키운 모형: 세운 둥근 판 ──
  const BX = OX + 3.6;
  const BZ = OZ - 0.7;
  const BR = 1.5;
  const BY = 1.95;
  sbox(c, lect, 0.6, 0.12, 2.6, BX + 0.1, 0.06, BZ);
  sbox(c, c.M.glowNow, 0.62, 0.02, 2.62, BX + 0.1, 0.13, BZ);
  for (const dz of [-1.1, 1.1]) sbox(c, c.M.steel, 0.1, 1.1, 0.12, BX + 0.12, 0.65, BZ + dz);
  addStatic(c, new THREE.TorusGeometry(BR + 0.02, 0.035, 8, 64), c.M.steel, BX + 0.05, BY, BZ, 0, Math.PI / 2, 0);
  addStatic(c, new THREE.CircleGeometry(BR, 56), c.M.siliconDark, BX + 0.04, BY, BZ, 0, Math.PI / 2, 0);
  c.kit.collider.addBox(BX + 0.1, BZ, 0.45, 1.5);
  // 지름을 재는 선(실제의 10배 = 3 m)
  sbox(c, c.M.glowNow, 0.02, 0.03, BR * 2, BX - 0.1, 0.5, BZ);
  for (const dz of [-BR, BR]) sbox(c, c.M.glowNow, 0.02, 0.18, 0.03, BX - 0.1, 0.5, BZ + dz);
  light(c, [OX - 2.0, 7.1, OZ + 0.5], [OX + 0.1, 1.0, OZ], { color: 0xdcefff, intensity: 240, angle: 0.5, lens: 'cool' });
  light(c, [BX - 2.4, 7.1, BZ + 1.0], [BX, 1.9, BZ], { color: 0xdcefff, intensity: 340, angle: 0.6, lens: 'cool' });

  // ── 움직이는 것: 칩 격자 판 둘(같은 그림), 범례 판 ──
  const face = new WaferFace(bright);
  const g = new THREE.Group();
  const wm = face.material();
  const small = new THREE.Mesh(new THREE.CircleGeometry(0.15, 48), wm);
  small.position.set(n.x * 0.03, 1.0 + n.y * 0.03, 0);
  small.quaternion.copy(basis(new THREE.Vector3(0, 0, 1), u.clone(), n.clone()));
  g.add(small);
  const big = new THREE.Mesh(new THREE.CircleGeometry(BR, 72), wm);
  big.position.set(BX - OX - 0.005, BY, BZ - OZ);
  big.rotation.y = -Math.PI / 2;
  g.add(big);

  const legend = new Board(640, 200, 0.82, 0.256, (cg, w, h) => {
    cg.fillStyle = bright ? '#0f2438' : '#0b1626';
    cg.fillRect(0, 0, w, h);
    const items: [string, string][] = [
      ['#34a577', T.legend[0]!],
      ['#e0503f', T.legend[1]!],
      ['rgba(120,130,150,1)', T.legend[2]!]
    ];
    items.forEach(([col, label], i) => {
      cg.fillStyle = col;
      cg.fillRect(26, 28 + i * 56, 34, 34);
      txt(cg, label, 76, 56 + i * 56, 34, '#ffffff', 'left', 800);
    });
  });
  legend.mesh.position.set(-0.305, 0.45, 0);
  legend.mesh.rotation.y = -Math.PI / 2;
  g.add(legend.mesh);

  const state = { side: 20 };
  const res = face.set(state.side);
  void res;
  const bag = new TagBag(0.15);
  bag.add(T.tags[0]!, [OX - 0.9 - OX, 1.78, 0], { yaw: -Math.PI / 2 });
  bag.add(T.tags[1]!, [BX - 0.9 - OX, 4.12, BZ - OZ], { yaw: -Math.PI / 2 });
  bag.add(T.scale, [BX - 0.9 - OX, 3.78, BZ - OZ], { yaw: -Math.PI / 2 });
  bag.add(T.ruler, [BX - 0.45 - OX, 0.8, BZ - OZ], { yaw: -Math.PI / 2 });
  bag.flush(g);

  const exp = new DiesExp(face, state, DIES_POS);
  return {
    object: g,
    experience: exp,
    update() {},
    dispose() {
      face.tex.dispose();
      legend.tex.dispose();
      wm.dispose();
    }
  };
}

class DiesExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private mEdge: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mGood: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private slider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private demo = false;
  private demoT = 0;
  private demoBtn: HTMLButtonElement | null = null;

  constructor(
    private face: WaferFace,
    private st: { side: number },
    private pos: [number, number]
  ) {}

  private apply(side: number): void {
    this.st.side = side;
    const r = this.face.set(side);
    this.card?.set(`${r.count}`, T.cardTitle, T.cardNote(r.good, r.hit));
    this.mEdge?.set(Math.min(1, r.edge / 0.3), `${Math.round(r.edge * 100)}%`);
    this.mGood?.set(r.count ? r.good / r.count : 0, `${Math.round((r.count ? r.good / r.count : 0) * 100)}%`);
  }

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, TEXT.now.kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 5,
      max: 40,
      step: 1,
      value: this.st.side,
      ends: T.sliderEnds as [string, string],
      format: (v) => `${T.mm(v)} · ${TEXT.now.model}`,
      onInput: (v) => {
        this.stopDemo();
        this.apply(v);
      }
    });
    this.card = x.panel.card();
    this.mEdge = x.panel.meter(T.meterEdge);
    this.mGood = x.panel.meter(T.meterGood);
    this.demoBtn = x.panel.button(TEXT.now.demo, () => (this.demo ? this.stopDemo() : this.startDemo()), true);
    x.panel.text(T.intro[1]!);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(T.scale, 'mk-exp-note');
    this.apply(this.st.side);
    const [px, pz] = this.pos;
    focusFit(x, { pos: [px - 3.6, 2.5, pz - 5.6], target: [px + 1.6, 1.5, pz - 0.2] });
    x.setOrbitLimits(2, 11);
  }

  private startDemo(): void {
    this.demo = true;
    this.demoT = 0;
    if (this.demoBtn) this.demoBtn.textContent = TEXT.now.demoStop;
  }
  private stopDemo(): void {
    this.demo = false;
    if (this.demoBtn) this.demoBtn.textContent = TEXT.now.demo;
  }

  update(dt: number): void {
    if (!this.demo) return;
    this.demoT += dt;
    const k = (this.demoT % 10) / 10;
    const tri = k < 0.5 ? k * 2 : 2 - k * 2;
    const v = Math.round(5 + tri * 35);
    if (v !== this.st.side) {
      this.apply(v);
      this.slider?.set(v);
    }
    if (this.demoT > 20) this.stopDemo();
  }

  exit(): void {
    this.stopDemo();
    this.face.set(20);
    this.st.side = 20;
  }
}
