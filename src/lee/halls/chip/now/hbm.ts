// chip-hbm 쌓는 메모리(HBM): 사람 키만 한 단면 탑(12단·16단, 관통 구멍 전극(TSV) 단면, 맨 아래 칩, 계산 칩과 이어 주는 판)
// + 칩 4장으로 「쌓기 전/후」 신호 길이·바닥 넓이를 견주는 모형(조작: 쌓는 정도 손잡이). 층 두께와 구멍은 실제보다 아주 크게 그린 모형.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Board, tagSheet, focusFit, disposeTree, person, roundPlinth, boxPlinth, light, lerp, smooth, clamp01, ease, CHARGE, NOW_COLOR, type Ctx } from '../common';
import { TEXT } from '../data';
import { mat, sbox, txt } from './util';

const T = TEXT.now.hbm;
export const HBM_POS: [number, number] = [22.4, -0.5];
const OX = HBM_POS[0];
const OZ = HBM_POS[1];

// 탑
const TZ = 0.9; // 탑 가운데 z(장치 그룹 좌표)
const DIE_W = 1.4; // 폭(z)
const DIE_D = 1.0; // 깊이(x)
const DIE_H = 0.085;
const PITCH = 0.11;
const Y_PLINTH = 0.16;
const Y_INTERP = Y_PLINTH + 0.1;
const Y_BASE_TOP = Y_INTERP + 0.12;
const Y0 = Y_BASE_TOP + 0.03 + DIE_H / 2;
const COLS = 7;
const colZ = (j: number): number => TZ + (j - (COLS - 1) / 2) * 0.19;
const FACE_X = -DIE_D / 2;
const MAXN = 16;

// 비교 모형(칩 4장)
const DZ = 4.4; // 비교 모형 가운데 z(장치 그룹 좌표)
const BOARD_Y = 0.94;
const CELL = 0.5;
const CHIP = 0.4;
const FLAT = [-0.85, -0.35, 0.15, 0.65];
const PROC = -1.35;
const LAYER = 0.1;

export interface HbmDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildHbm(c: Ctx): HbmDisplay {
  const bright = c.bright;
  const interp = mat(c, 'now:interposer', () => new THREE.MeshStandardMaterial({ color: 0x2d7f72, metalness: 0.25, roughness: 0.5 }));
  const chipMat = mat(c, 'now:computeChip', () => new THREE.MeshStandardMaterial({ color: 0x3a4658, metalness: 0.6, roughness: 0.3 }));
  const table = mat(c, 'now:table', () => new THREE.MeshStandardMaterial({ color: bright ? 0xdde5ee : 0x39424f, metalness: 0.1, roughness: 0.5 }));
  const pcb = mat(c, 'now:pcb', () => new THREE.MeshStandardMaterial({ color: 0x23705f, metalness: 0.2, roughness: 0.5 }));
  const baseDie = mat(c, 'now:baseDie', () => new THREE.MeshStandardMaterial({ color: 0x35b8aa, metalness: 0.4, roughness: 0.3 }));
  const wx = (x: number): number => OX + x;
  const wz = (z: number): number => OZ + z;

  // ── 받침, 판, 맨 아래 칩, 계산 칩 ──
  roundPlinth(c, OX, OZ - 0.1, 2.1, Y_PLINTH, false, c.M.glowNow);
  sbox(c, interp, 1.5, 0.1, 3.75, wx(0), Y_PLINTH + 0.05, wz(-0.125));
  sbox(c, baseDie, DIE_D + 0.2, 0.12, DIE_W + 0.2, wx(0), Y_INTERP + 0.06, wz(TZ));
  sbox(c, chipMat, 1.2, 0.14, 1.3, wx(0), Y_INTERP + 0.07, wz(-0.95));
  sbox(c, c.M.metal, 1.0, 0.01, 1.1, wx(0), Y_INTERP + 0.145, wz(-0.95));
  // 판 위 가는 길(두 칩 사이를 잇는 선)
  for (const dx of [-0.3, 0, 0.3]) sbox(c, c.M.copper, 0.03, 0.012, 0.7, wx(dx), Y_INTERP + 0.006, wz(-0.05));
  c.kit.collider.addCircle(OX, OZ + TZ, 1.0);
  c.kit.collider.addBox(OX, OZ - 0.9, 0.8, 0.75);
  // 비교 모형 상: 탁자 + 판 + 계산 칩
  boxPlinth(c, OX, wz(DZ), 0.95, 2.1, 0.0, false, c.M.glowNow);
  sbox(c, table, 1.5, 0.86, 4.0, wx(0), 0.43, wz(DZ));
  sbox(c, pcb, 1.3, 0.04, 3.8, wx(0), 0.92, wz(DZ));
  sbox(c, chipMat, 0.7, 0.12, 0.7, wx(0), BOARD_Y + 0.06, wz(DZ + PROC));
  sbox(c, c.M.metal, 0.5, 0.01, 0.5, wx(0), BOARD_Y + 0.125, wz(DZ + PROC));
  c.kit.collider.addBox(OX, wz(DZ), 0.85, 2.05);
  // 사람 키 비교
  {
    const p = person(c.M.mannequin, 1.7);
    p.position.set(wx(-1.15), 0, wz(TZ + 1.25));
    p.rotation.y = -Math.PI / 2 + 0.25;
    c.statics.add(p);
  }
  light(c, [OX - 1.6, 7.1, OZ + 1.8], [OX, 1.2, OZ + TZ], { color: 0xdcefff, intensity: 360, angle: 0.5, lens: 'cool' });
  light(c, [OX - 1.6, 7.1, OZ + DZ + 1.0], [OX, 1.0, OZ + DZ], { color: 0xdcefff, intensity: 260, angle: 0.5, lens: 'cool' });

  // ───────── 움직이는 것 ─────────
  const g = new THREE.Group();
  // 쌓은 디램 칩(InstancedMesh)
  const dieMat = new THREE.MeshStandardMaterial({ color: 0x6d7f9c, metalness: 0.45, roughness: 0.32 });
  const dies = new THREE.InstancedMesh(new THREE.BoxGeometry(DIE_D, DIE_H, DIE_W), dieMat, MAXN);
  dies.frustumCulled = false;
  const tint = [new THREE.Color(0x7385a3), new THREE.Color(0x5f7190)];
  for (let i = 0; i < MAXN; i++) dies.setColorAt(i, tint[i % 2]!);
  g.add(dies);
  // 관통 구멍 전극(구리 기둥): 단면에 반쯤 박혀 보인다
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 0.85, roughness: 0.3, emissive: 0xff9a4a, emissiveIntensity: 0.0 });
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), rodMat, COLS);
  rods.frustumCulled = false;
  g.add(rods);
  // 칩 사이 작은 이음 알갱이(칩 사이마다)
  const bumpMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.9, roughness: 0.25 });
  const bumps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), bumpMat, COLS * MAXN);
  bumps.frustumCulled = false;
  g.add(bumps);

  // 비교 모형 칩 4장
  const cmpMat = new THREE.MeshStandardMaterial({ color: 0x6d7f9c, metalness: 0.45, roughness: 0.32 });
  const cmp = new THREE.InstancedMesh(new THREE.BoxGeometry(CHIP, 0.07, CHIP), cmpMat, 4);
  cmp.frustumCulled = false;
  for (let i = 0; i < 4; i++) cmp.setColorAt(i, tint[i % 2]!);
  g.add(cmp);
  // 차지하는 넓이 표시판 + 신호 길(가는 상자 두 개)
  const areaMat = new THREE.MeshBasicMaterial({ color: NOW_COLOR, transparent: true, opacity: bright ? 0.42 : 0.3, depthWrite: false, toneMapped: false });
  const area = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), areaMat);
  area.rotation.x = -Math.PI / 2;
  g.add(area);
  const pathMat = new THREE.MeshBasicMaterial({ color: bright ? 0xff7a2a : 0xffb35a, toneMapped: false });
  const trace = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pathMat, 2);
  trace.frustumCulled = false;
  g.add(trace);

  // 신호 점(탑 안 위아래, 판 위, 비교 모형)
  const NV = COLS * 10;
  const NH = 3 * 8;
  const NC = 18;
  const dotGeo = new THREE.BufferGeometry();
  const dotPos = new Float32Array((NV + NH + NC) * 3);
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3).setUsage(THREE.DynamicDrawUsage));
  const dotMat = new THREE.PointsMaterial({ color: bright ? 0x0a7cc2 : 0x9be4ff, size: 0.075, sizeAttenuation: true, transparent: true, depthWrite: false, blending: bright ? THREE.NormalBlending : THREE.AdditiveBlending });
  const dotsPts = new THREE.Points(dotGeo, dotMat);
  dotsPts.frustumCulled = false;
  dotsPts.renderOrder = 5;
  g.add(dotsPts);

  // 벽 그림판은 패널(panels.ts)이 맡는다. 여기엔 칸 수 표시판(탁자 앞 낮은 판)
  const S = {
    n: 12,
    holes: false,
    p: 0,
    pT: 0,
    a: new Float32Array(MAXN).fill(0),
    holeK: 0,
    ph: 0
  };
  for (let i = 0; i < 12; i++) S.a[i] = 1;
  const sign = new Board(512, 128, 1.3, 0.32, (cg, w, h) => {
    cg.fillStyle = bright ? '#0f2438' : '#0b1626';
    cg.fillRect(0, 0, w, h);
    cg.fillStyle = '#8fd8ff';
    cg.fillRect(0, 0, 8, h);
    txt(cg, S.p < 0.5 ? T.before : T.after, 28, 82, 56, '#ffffff', 'left', 900);
  });
  sign.mesh.position.set(-0.52, 0.5, DZ);
  sign.mesh.rotation.y = -Math.PI / 2;
  g.add(sign.mesh);

  const M4 = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const SC = new THREE.Vector3(1, 1, 1);
  const stackTop = (): number => {
    let top = Y_BASE_TOP;
    for (let i = 0; i < MAXN; i++) if (S.a[i]! > 0.98) top = Y0 + i * PITCH + DIE_H / 2;
    return top;
  };

  const layout = (t: number): void => {
    // 쌓은 칩
    for (let i = 0; i < MAXN; i++) {
      const a = S.a[i]!;
      const y = Y0 + i * PITCH + (1 - a) * 1.0;
      SC.set(Math.max(0.001, a), Math.max(0.001, a), Math.max(0.001, a));
      M4.compose(V.set(0, y, TZ), Q.identity(), SC);
      dies.setMatrixAt(i, M4);
    }
    dies.instanceMatrix.needsUpdate = true;
    // 기둥
    const top = stackTop();
    const h = top + 0.004 - (Y_INTERP + 0.06); // 맨 위 칩 윗면보다 4 mm 솟게 — 같은 평면 겹침 방지
    for (let j = 0; j < COLS; j++) {
      SC.set(1, Math.max(0.01, h), 1);
      M4.compose(V.set(FACE_X + 0.0, Y_INTERP + 0.06 + h / 2, colZ(j)), Q.identity(), SC);
      rods.setMatrixAt(j, M4);
    }
    rods.instanceMatrix.needsUpdate = true;
    // 이음 알갱이(칩 아래마다)
    let k = 0;
    for (let i = 0; i < MAXN; i++) {
      const a = S.a[i]!;
      const y = Y0 + i * PITCH + (1 - a) * 1.0 - DIE_H / 2 - 0.015;
      for (let j = 0; j < COLS; j++) {
        SC.set(a, a, a);
        M4.compose(V.set(FACE_X + 0.0, y, colZ(j)), Q.identity(), SC);
        bumps.setMatrixAt(k++, M4);
      }
    }
    bumps.instanceMatrix.needsUpdate = true;
    // 비교 모형
    const p = S.p;
    const dzs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 4; i++) {
      const dz = lerp(FLAT[i]!, FLAT[0]!, p);
      const hump = Math.sin(Math.PI * p) * 0.22 * (i / 3);
      const y = BOARD_Y + 0.02 + 0.035 + lerp(0, i * LAYER, p) + hump;
      dzs.push(dz);
      ys.push(y);
      SC.set(1, 1, 1);
      M4.compose(V.set(0, y, DZ + dz), Q.identity(), SC);
      cmp.setMatrixAt(i, M4);
    }
    cmp.instanceMatrix.needsUpdate = true;
    // 넓이 판
    const zmin = FLAT[0]! - CHIP / 2;
    const zmax = lerp(FLAT[3]!, FLAT[0]!, p) + CHIP / 2;
    area.position.set(0, BOARD_Y + 0.0215, DZ + (zmin + zmax) / 2);
    area.scale.set(CHIP * 1.15, zmax - zmin + 0.06, 1);
    // 신호 길: 가장 먼 칩에서 아래로, 판 위를 계산 칩 쪽으로
    const dz4 = dzs[3]!;
    const y4 = ys[3]!;
    const yB = BOARD_Y + 0.03;
    const procEdge = PROC + 0.35;
    const hLen = Math.max(0.001, dz4 - procEdge);
    const vLen = Math.max(0.001, y4 - yB);
    M4.compose(V.set(0, yB, DZ + (dz4 + procEdge) / 2), Q.identity(), SC.set(0.035, 0.012, hLen));
    trace.setMatrixAt(0, M4);
    M4.compose(V.set(0, yB + vLen / 2, DZ + dz4), Q.identity(), SC.set(0.035, vLen, 0.035));
    trace.setMatrixAt(1, M4);
    trace.instanceMatrix.needsUpdate = true;
    // 신호 점
    const pos = dotPos;
    let q = 0;
    // 탑 안: 칸마다 위에서 아래로(탑이 아주 낮으면 숨김)
    const hv = Math.max(0.05, top - Y_BASE_TOP);
    for (let j = 0; j < COLS; j++)
      for (let i = 0; i < 10; i++) {
        const s = (S.ph * 0.5 + i / 10 + j * 0.13) % 1;
        pos[q * 3] = FACE_X - 0.045;
        pos[q * 3 + 1] = top - s * hv;
        pos[q * 3 + 2] = colZ(j);
        q++;
      }
    // 판 위: 맨 아래 칩 → 계산 칩
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 8; i++) {
        const s = (S.ph * 0.6 + i / 8) % 1;
        pos[q * 3] = (l - 1) * 0.3;
        pos[q * 3 + 1] = Y_INTERP + 0.02;
        pos[q * 3 + 2] = TZ - 0.7 - s * 0.9;
        q++;
      }
    // 비교 모형: 가장 먼 칩에서 계산 칩까지
    const tot = vLen + hLen;
    for (let i = 0; i < NC; i++) {
      const s = ((S.ph * 0.5 + i / NC) % 1) * tot;
      if (s < vLen) {
        pos[q * 3] = 0;
        pos[q * 3 + 1] = y4 - s;
        pos[q * 3 + 2] = DZ + dz4;
      } else {
        pos[q * 3] = 0;
        pos[q * 3 + 1] = yB + 0.01;
        pos[q * 3 + 2] = DZ + dz4 - (s - vLen);
      }
      q++;
    }
    (dotGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    void t;
  };
  // 신호 점은 「구멍 보이기」를 켰을 때와 비교 모형에만
  const dotRange = (): void => {
    dotGeo.setDrawRange(S.holeK > 0.5 ? 0 : NV + NH, S.holeK > 0.5 ? NV + NH + NC : NC);
  };
  dotGeo.setDrawRange(NV + NH, NC);

  const metrics = (): { area: number; path: number } => {
    const p = S.p;
    const dz4 = lerp(FLAT[3]!, FLAT[0]!, p);
    const areaCells = (dz4 + CHIP / 2 - (FLAT[0]! - CHIP / 2)) / CELL;
    const y4 = lerp(0, 3 * LAYER, p);
    const path = (dz4 - PROC) / CELL + y4 / CELL;
    return { area: areaCells, path };
  };

  const exp = new HbmExp(g, S, metrics, () => sign.redraw(), dieMat, rodMat);

  layout(0);
  const object = g;
  return {
    object,
    experience: exp,
    update(dt, t) {
      S.ph += dt * 0.55;
      // 칩 쌓이는 움직임
      let moved = false;
      for (let i = 0; i < MAXN; i++) {
        const to = i < S.n ? 1 : 0;
        const v = ease(S.a[i]!, to, dt, 5 + i * 0.15);
        const nv = Math.abs(v - to) < 0.002 ? to : v;
        if (nv !== S.a[i]) {
          S.a[i] = nv;
          moved = true;
        }
      }
      S.p = ease(S.p, S.pT, dt, 4.5);
      if (Math.abs(S.p - S.pT) < 0.001) S.p = S.pT;
      const hk = S.holes ? 1 : 0;
      S.holeK = ease(S.holeK, hk, dt, 6);
      if (Math.abs(S.holeK - hk) < 0.01) S.holeK = hk;
      rodMat.emissiveIntensity = S.holeK * (bright ? 1.4 : 2.4);
      const tr = S.holeK > 0.02;
      if (dieMat.transparent !== tr) {
        dieMat.transparent = tr;
        dieMat.needsUpdate = true;
      }
      dieMat.opacity = 1 - S.holeK * 0.55;
      dieMat.depthWrite = S.holeK < 0.5;
      void moved;
      layout(t);
      dotRange();
      exp.tick(dt);
    },
    dispose() {
      sign.tex.dispose();
    }
  };
}

type St = { n: number; holes: boolean; p: number; pT: number; a: Float32Array; holeK: number; ph: number };

class HbmExp implements Experience {
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private mArea: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mPath: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private slider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private holeBtn: HTMLButtonElement | null = null;
  private demoBtn: HTMLButtonElement | null = null;
  private demo = false;
  private demoT = 0;
  private open = false;
  private lastKey = '';

  constructor(
    private g: THREE.Group,
    private S: St,
    private metrics: () => { area: number; path: number },
    private redrawSign: () => void,
    private dieMat: THREE.MeshStandardMaterial,
    private rodMat: THREE.MeshStandardMaterial
  ) {}

  private setStack(i: number): void {
    this.S.n = i === 0 ? 12 : 16;
    this.card?.set(T.cap[i]![0]!, T.capTitle[i]!, T.cap[i]![1]!);
  }

  enter(x: ExperienceCtx): void {
    this.open = true;
    x.panel.title(T.title, TEXT.now.kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    x.panel.choices(T.stacks as unknown as string[], (i) => this.setStack(i), this.S.n === 12 ? 0 : 1);
    this.card = x.panel.card();
    this.setStack(this.S.n === 12 ? 0 : 1);
    this.holeBtn = x.panel.button(this.S.holes ? T.holesOff : T.holes, () => {
      this.S.holes = !this.S.holes;
      if (this.holeBtn) this.holeBtn.textContent = this.S.holes ? T.holesOff : T.holes;
    });
    x.panel.text(T.intro[1]!);
    this.slider = x.panel.slider({
      label: T.compare,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.S.pT * 100),
      ends: T.compareEnds as [string, string],
      format: (v) => (v < 5 ? T.before : v > 95 ? T.after : `${Math.round(v)}%`),
      onInput: (v) => {
        this.stopDemo();
        this.S.pT = v / 100;
      }
    });
    this.mArea = x.panel.meter(T.meterArea);
    this.mPath = x.panel.meter(T.meterPath);
    this.demoBtn = x.panel.button(TEXT.now.demo, () => (this.demo ? this.stopDemo() : this.startDemo()), true);
    x.panel.text(T.why, 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(`${T.cmpNote} ${T.note}`, 'mk-exp-note');
    this.lastKey = '';
    // 이름표
    this.g.add(this.tags);
    const items: { text: string; pos: [number, number, number]; yaw?: number }[] = [
      { text: T.tags[0]!, pos: [-0.62, 2.35, TZ], yaw: -Math.PI / 2 },
      { text: T.tags[1]!, pos: [-0.62, 1.05, TZ + 1.25], yaw: -Math.PI / 2 },
      { text: T.tags[2]!, pos: [-0.62, 0.42, TZ - 0.0], yaw: -Math.PI / 2 },
      { text: T.tags[3]!, pos: [-0.5, 0.62, -0.95], yaw: -Math.PI / 2 },
      { text: T.tags[4]!, pos: [-0.9, 1.65, DZ - 0.3], yaw: -Math.PI / 2 }
    ];
    const sheet = tagSheet(items, 0.13);
    sheet.renderOrder = 6;
    (sheet.material as THREE.MeshBasicMaterial).depthTest = false;
    this.tags.add(sheet);
    const O = HBM_POS;
    focusFit(x, { pos: [O[0] - 6.3, 2.7, O[1] + 1.2], target: [O[0] + 0.1, 1.0, O[1] + 2.5] });
    x.setOrbitLimits(3, 14);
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

  /** 매 프레임(전시 update 에서 불림) */
  tick(dt: number): void {
    if (this.demo) {
      this.demoT += dt;
      const k = (this.demoT % 8) / 8;
      this.S.pT = k < 0.15 ? 0 : k < 0.5 ? smooth(0.15, 0.5, k) : k < 0.65 ? 1 : 1 - smooth(0.65, 1.0, k);
      this.slider?.set(Math.round(this.S.pT * 100));
      if (this.demoT > 16) this.stopDemo();
    }
    const m = this.metrics();
    const key = `${m.area.toFixed(1)}-${m.path.toFixed(1)}-${this.S.p < 0.5}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      if (this.open) {
        this.mArea?.set(clamp01(m.area / 4), `${m.area.toFixed(1)}${T.unit}`);
        this.mPath?.set(clamp01(m.path / 4), `${m.path.toFixed(1)}${T.unit}`);
      }
      this.redrawSign();
    }
  }

  update(): void {}

  exit(): void {
    this.open = false;
    this.stopDemo();
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.S.holes = false;
    this.S.pT = 0;
    this.S.n = 12;
    void this.dieMat;
    void this.rodMat;
    void CHARGE;
  }
}
