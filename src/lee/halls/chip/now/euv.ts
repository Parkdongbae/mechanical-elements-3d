// chip-euv 극자외선 노광: 큰 장치 모형(광원 → 집광 거울 → 조명 거울 → 거울 모양 마스크 → 투영 거울 → 웨이퍼, 안쪽은 진공)
// + 벽에 걸린 「찍히는 선」 그림판. 파장 손잡이를 길게 하면 선이 번져 붙고, 짧게 하면 또렷해진다(모형).
// 장치 모양·거울 수는 단순하게 나타낸 모형이다(실제 숫자는 쓰지 않는다). 빛 길은 눈에 보이지 않는 빛을 색으로 칠해 보여 준다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { glass } from '../../../../musk/kit/mats';
import { FlowDots, glowSprite } from '../../../../musk/kit/fx';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { Board, tagSheet, focusFit, disposeTree, person, boxPlinth, light, type Ctx } from '../common';
import { TEXT } from '../data';
import { WALL_N, mat, sbox, scyl, rodGeo, mergeList, txt, wavelengthColor } from './util';
import { addStatic } from '../common';

const T = TEXT.now.euv;
export const EUV_POS: [number, number] = [24.0, -11.6];
const MX = EUV_POS[0];
const MZ = EUV_POS[1];
const W_EUV = 13.5;
const W_MAX = 700;
const LOGR = Math.log(W_MAX / W_EUV);

/** 슬라이더 값(0~100) → 파장 nm */
export const wlOf = (v: number): number => W_EUV * Math.exp((LOGR * v) / 100);
export const sliderOf = (nm: number): number => (Math.log(nm / W_EUV) / LOGR) * 100;

/** 빛이 지나는 길(장치 안쪽 좌표 x, y; z = 0) */
const PATH: [number, number][] = [
  [-3.1, 1.0], // 집광 거울
  [-1.6, 1.0], // 중간 초점
  [-0.6, 1.0], // 조명 거울 1
  [0.4, 2.0], // 조명 거울 2
  [1.4, 2.7], // 마스크(거울 모양)
  [1.9, 1.3], // 투영 거울 1
  [2.3, 2.3], // 투영 거울 2
  [2.7, 1.3], // 투영 거울 3
  [3.1, 2.3], // 투영 거울 4
  [3.1, 0.84] // 웨이퍼
];

// ───────── 찍히는 선 모형(번짐 계산) ─────────
const PITCH = 26;
/** 파장에 따른 번짐 정도(px). 선 사이 간격은 그대로 두고 번지는 정도만 파장에 비례하게 그린 모형 */
const sigmaOf = (nm: number): number => 1.2 + (nm / W_EUV) * 1.0;

function printModel(nm: number, n: number): { mask: Float32Array; inten: Float32Array; amp: number } {
  const mask = new Float32Array(n);
  for (let i = 0; i < n; i++) mask[i] = i % PITCH < PITCH / 2 ? 1 : 0;
  const s = sigmaOf(nm);
  const R = Math.ceil(s * 3);
  const k: number[] = [];
  let sum = 0;
  for (let j = -R; j <= R; j++) {
    const w = Math.exp(-(j * j) / (2 * s * s));
    k.push(w);
    sum += w;
  }
  const inten = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0;
    for (let j = -R; j <= R; j++) {
      const ii = Math.min(n - 1, Math.max(0, i + j));
      a += mask[ii]! * k[j + R]!;
    }
    inten[i] = a / sum;
  }
  let lo = 1;
  let hi = 0;
  for (let i = Math.floor(n * 0.3); i < Math.floor(n * 0.7); i++) {
    lo = Math.min(lo, inten[i]!);
    hi = Math.max(hi, inten[i]!);
  }
  return { mask, inten, amp: hi - lo };
}

export function printState(nm: number): 'clear' | 'soft' | 'merged' {
  const { amp } = printModel(nm, 600);
  return amp > 0.7 ? 'clear' : amp > 0.3 ? 'soft' : 'merged';
}

function drawBoard(g: CanvasRenderingContext2D, w: number, h: number, nm: number, bright: boolean): void {
  const B = T.board;
  g.fillStyle = bright ? '#0f2438' : '#0b1626';
  roundRect(g, 0, 0, w, h, 26);
  g.fill();
  g.strokeStyle = '#8fd8ff';
  g.lineWidth = 5;
  roundRect(g, 4, 4, w - 8, h - 8, 24);
  g.stroke();
  txt(g, B.head, 44, 74, 46, '#ffffff', 'left', 900);
  const wl = nm < 14 ? '13.5 nm' : nm >= 400 ? `약 ${Math.round(nm / 10) * 10} nm` : '모형 값';
  txt(g, `${B.wl} ${wl}`, w - 44, 74, 40, `#${wavelengthColor(nm).getHexString()}`, 'right', 900);
  txt(g, B.scale, w - 44, 112, 24, '#9fb6cc', 'right', 600);
  const x0 = 60;
  const cols = w - 120;
  const { mask, inten, amp } = printModel(nm, cols);
  const rowY = [150, 300, 450];
  const rowH = 96;
  B.rows.forEach((r, i) => txt(g, r, x0, rowY[i]! - 12, 26, '#cfe6fb', 'left', 700));
  // ① 마스크 무늬
  g.fillStyle = '#16293f';
  g.fillRect(x0, rowY[0]!, cols, rowH);
  g.fillStyle = '#e8f4ff';
  for (let i = 0; i < cols; i++) if (mask[i]! > 0.5) g.fillRect(x0 + i, rowY[0]!, 1, rowH);
  // ② 빛의 세기(곡선 + 밝기)
  g.fillStyle = '#16293f';
  g.fillRect(x0, rowY[1]!, cols, rowH);
  const col = wavelengthColor(nm);
  for (let i = 0; i < cols; i++) {
    const v = inten[i]!;
    g.fillStyle = `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${0.12 + v * 0.7})`;
    g.fillRect(x0 + i, rowY[1]! + rowH * (1 - v), 1, rowH * v);
  }
  // ③ 찍힌 선
  g.fillStyle = '#16293f';
  g.fillRect(x0, rowY[2]!, cols, rowH);
  for (let i = 0; i < cols; i++) {
    const v = Math.min(1, Math.max(0, (inten[i]! - 0.3) / 0.4));
    g.fillStyle = `rgb(${Math.round(30 + 190 * v)},${Math.round(60 + 190 * v)},${Math.round(90 + 160 * v)})`;
    g.fillRect(x0 + i, rowY[2]!, 1, rowH);
  }
  // 상태
  const st = amp > 0.7 ? T.states.clear : amp > 0.3 ? T.states.soft : T.states.merged;
  const stc = amp > 0.7 ? '#7dffb0' : amp > 0.3 ? '#ffd36b' : '#ff8d7a';
  txt(g, st[0]!, x0, 570, 38, stc, 'left', 900);
  txt(g, st[1]!, x0 + 110, 568, 26, '#cfe6fb', 'left', 600);
  g.textBaseline = 'alphabetic';
  g.font = `600 22px ${FONT}`;
}

export interface EuvDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildEuv(c: Ctx): EuvDisplay {
  const bright = c.bright;
  const L = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(MX + x, y, MZ + z);
  const white = mat(c, 'now:machineWhite', () => new THREE.MeshStandardMaterial({ color: 0xe9eff5, metalness: 0.1, roughness: 0.4 }));
  const gray = mat(c, 'now:machineGray', () => new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.5, roughness: 0.4 }));
  const dark = mat(c, 'now:machineDark', () => new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.6, roughness: 0.4 }));
  const inner = mat(c, 'now:inner', () => new THREE.MeshStandardMaterial({ color: 0x0b1422, metalness: 0.1, roughness: 0.9 }));
  const mirror = mat(c, 'now:mirror', () => new THREE.MeshStandardMaterial({ color: 0xe6eef7, metalness: 1, roughness: 0.07 }));
  const waferMat = c.M.silicon;
  const glassM = mat(c, 'now:glassBox', () => {
    const m = glass(0xcfe6f7, bright ? 0.07 : 0.06);
    m.depthWrite = false;
    return m;
  });
  const glow = c.M.glowNow;

  // ── 틀: 바닥 받침, 지붕, 뒤 벽, 앞 기둥 ──
  const lo = L(0, 0, 0);
  sbox(c, dark, 7.6, 0.5, 3.0, lo.x, 0.25, lo.z);
  sbox(c, glow, 7.6, 0.035, 0.04, lo.x, 0.52, lo.z + 1.5);
  sbox(c, white, 7.6, 0.2, 3.04, lo.x, 3.1, lo.z);
  sbox(c, glow, 7.6, 0.035, 0.04, lo.x, 2.99, lo.z + 1.535); // 지붕 앞면(z +1.52)보다 조금 앞으로 — 같은 평면 겹침 방지
  sbox(c, inner, 7.4, 2.5, 0.06, lo.x, 1.75, lo.z - 1.46);
  for (const px of [-3.7, -1.7, 0.8, 3.7]) sbox(c, white, 0.16, 2.5, 0.16, lo.x + px, 1.75, lo.z + 1.46);
  // 안쪽 바닥(어두운 판) — 빛 길이 또렷하게 보이는 바탕
  sbox(c, inner, 7.4, 0.04, 2.9, lo.x, 0.52, lo.z);
  // 앞 유리 한 장(안쪽은 진공)
  addStatic(c, new THREE.PlaneGeometry(7.4, 2.5), glassM, lo.x, 1.75, lo.z + 1.5);

  const frame = (cx: number, cy: number, cz: number, w: number, h: number, d: number, t: number): void => {
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) sbox(c, gray, w, t, t, cx, cy + (sy * h) / 2, cz + (sz * d) / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) sbox(c, gray, t, h, t, cx + (sx * w) / 2, cy, cz + (sz * d) / 2);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) sbox(c, gray, t, t, d, cx + (sx * w) / 2, cy + (sy * h) / 2, cz);
  };
  // ── 광원 방: 집광 거울(그릇 모양), 레이저 관, 레이저 상자, 방울 내리는 곳 ──
  {
    const bowl = addStatic(c, new THREE.SphereGeometry(0.55, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mirror, lo.x - 3.05, 1.0, lo.z, 0, 0, Math.PI / 2);
    (bowl.material as THREE.Material).side = THREE.DoubleSide;
    sbox(c, gray, 0.26, 0.26, 0.26, lo.x - 3.0, 1.0, lo.z - 1.3);
    addStatic(c, new THREE.CylinderGeometry(0.07, 0.07, 1.7, 14), dark, lo.x - 3.9, 1.0, lo.z, 0, 0, Math.PI / 2);
    sbox(c, white, 1.1, 1.7, 1.5, lo.x - 4.75, 0.85, lo.z);
    sbox(c, glow, 1.0, 0.04, 0.04, lo.x - 4.75, 1.45, lo.z + 0.76);
    scyl(c, gray, 0.1, 0.7, lo.x - 2.7, 2.3, lo.z, 14);
    // 위에서 떨어지는 방울(작은 알갱이)
    for (let i = 0; i < 4; i++) addStatic(c, new THREE.SphereGeometry(0.025, 8, 6), mirror, lo.x - 2.7, 1.9 - i * 0.2, lo.z);
    // 중간 초점 고리
    addStatic(c, new THREE.TorusGeometry(0.1, 0.014, 6, 24), glow, lo.x - 1.6, 1.0, lo.z, 0, Math.PI / 2, 0);
  }
  // ── 조명 거울·마스크·투영 거울: 길의 꺾임에서 거울 방향을 구한다 ──
  const nrm = (i: number): THREE.Vector2 => {
    const a = new THREE.Vector2(PATH[i]![0] - PATH[i - 1]![0], PATH[i]![1] - PATH[i - 1]![1]).normalize();
    const b = new THREE.Vector2(PATH[i + 1]![0] - PATH[i]![0], PATH[i + 1]![1] - PATH[i]![1]).normalize();
    return b.sub(a).normalize();
  };
  const mount = (i: number, r: number, geo: THREE.BufferGeometry, m: THREE.Material): void => {
    const n = nrm(i);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n.x, n.y, 0));
    const mesh = addStatic(c, geo, m, lo.x + PATH[i]![0], PATH[i]![1], lo.z);
    mesh.quaternion.copy(q);
    // 뒤 벽에서 받치는 가는 막대
    sbox(c, gray, 0.03, 0.03, 1.4 - 0.05, lo.x + PATH[i]![0] + n.x * -0.05, PATH[i]![1] + n.y * -0.05, lo.z - 0.72);
    void r;
  };
  for (const i of [2, 3]) mount(i, 0.24, new THREE.CylinderGeometry(0.24, 0.24, 0.05, 28), mirror);
  mount(4, 0.3, new THREE.BoxGeometry(0.56, 0.05, 0.56), mirror); // 마스크(거울 모양 판)
  for (const i of [5, 6, 7, 8]) mount(i, 0.22, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 28), mirror);
  // 마스크 판 뒤 받침(어두운 틀)
  {
    const n = nrm(4);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n.x, n.y, 0));
    const fr = addStatic(c, new THREE.BoxGeometry(0.7, 0.04, 0.7), dark, lo.x + PATH[4]![0] - n.x * 0.05, PATH[4]![1] - n.y * 0.05, lo.z);
    fr.quaternion.copy(q);
  }
  // 조명 거울 통(쇠 틀), 마스크 칸(흰 상자), 투영 통(유리 원통 + 쇠 고리)
  frame(lo.x - 0.5, 1.55, lo.z, 2.4, 1.9, 2.4, 0.04);
  sbox(c, white, 1.2, 0.07, 3.0, lo.x + 1.3, 3.02, lo.z);
  sbox(c, gray, 1.3, 0.06, 2.6, lo.x + 1.3, 2.38, lo.z);
  {
    const bx = lo.x + 2.5;
    addStatic(c, new THREE.CylinderGeometry(0.97, 0.97, 1.95, 36, 1, true), glassM, bx, 1.93, lo.z);
    for (const y of [0.97, 2.9]) addStatic(c, new THREE.TorusGeometry(0.97, 0.035, 8, 40), gray, bx, y, lo.z, Math.PI / 2, 0, 0);
    // 쇠 고리
    addStatic(c, new THREE.TorusGeometry(0.97, 0.025, 8, 40), gray, bx, 1.9, lo.z, Math.PI / 2, 0, 0);
  }
  // 웨이퍼 단: 받침 + 웨이퍼(눕힘)
  sbox(c, gray, 1.0, 0.25, 0.9, lo.x + 3.1, 0.62, lo.z);
  addStatic(c, new THREE.CylinderGeometry(0.4, 0.4, 0.03, 40), waferMat, lo.x + 3.1, 0.765, lo.z);
  // 뒷 설비(상자 줄, 관, 위로 올라가는 배기관)
  for (let i = 0; i < 7; i++) {
    const cx = MX - 3.4 + i * 1.12;
    sbox(c, white, 1.06, 2.3, 1.0, cx, 1.15, -14.7);
    sbox(c, glow, 0.7, 0.03, 0.03, cx, 1.9, -14.19);
    sbox(c, gray, 0.5, 0.35, 0.02, cx, 1.35, -14.19);
  }
  for (const px of [-3.0, -0.6, 2.4]) {
    addStatic(c, new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), gray, MX + px, 0.9, MZ - 2.1, Math.PI / 2, 0, 0);
  }
  for (const px of [-2.6, 2.5]) {
    scyl(c, gray, 0.2, 3.9, MX + px, 5.05, MZ - 0.6, 18);
    scyl(c, dark, 0.26, 0.12, MX + px, 3.25, MZ - 0.6, 18);
    scyl(c, dark, 0.26, 0.12, MX + px, 6.9, MZ - 0.6, 18);
  }
  // 사람 키 비교
  {
    const p = person(c.M.mannequin, 1.7);
    p.position.set(MX - 4.6, 0, MZ + 3.0);
    p.rotation.y = 0.5;
    p.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.updateWorldMatrix(true, false);
      }
    });
    c.statics.add(p);
  }
  // 안내 받침(바닥 윗면 낮은 판)
  boxPlinth(c, MX, MZ + 3.4, 3.7, 0.3, 0.06, false, c.M.glowNow);
  c.kit.collider.addBox(MX, MZ, 3.9, 1.7);
  c.kit.collider.addBox(MX - 4.75, MZ, 0.6, 0.85);
  light(c, [MX - 2.2, 7.1, MZ + 3.5], [MX - 0.5, 1.6, MZ], { color: 0xdcefff, intensity: 330, angle: 0.62, lens: 'cool' });
  light(c, [MX + 2.4, 7.1, MZ + 3.5], [MX + 2.0, 1.6, MZ], { color: 0xdcefff, intensity: 300, angle: 0.55, lens: 'cool' });

  // ───────── 움직이는 것: 빛 길, 빛 점, 그림판 ─────────
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: wavelengthColor(W_EUV), toneMapped: false });
  const pts = PATH.map(([x, y]) => new THREE.Vector3(x, y, 0));
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pts.length - 1; i++) geos.push(rodGeo(pts[i]!, pts[i + 1]!, 0.05));
  geos.push(rodGeo(new THREE.Vector3(-3.0, 1.45, 0), pts[1]!, 0.024), rodGeo(new THREE.Vector3(-3.0, 0.55, 0), pts[1]!, 0.024));
  const beam = new THREE.Mesh(mergeList(geos), beamMat);
  g.add(beam);
  const curve = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i]!, pts[i + 1]!));
  const dots = new FlowDots(curve, { count: 46, color: 0xffffff, size: bright ? 0.1 : 0.12, speed: 1.6 });
  g.add(dots);
  const plasma = glowSprite(0xcfe8ff, 0.9, 0.95);
  plasma.position.set(-2.65, 1.0, 0.0);
  g.add(plasma);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  core.position.copy(plasma.position);
  g.add(core);
  const hit = glowSprite(0xcfe8ff, 0.55, 0.9);
  hit.position.set(3.1, 0.84, 0);
  g.add(hit);

  // 벽 그림판(북쪽 벽, 장치 위): 찍히는 선
  const st = { v: 0, nm: W_EUV };
  const board = new Board(1100, 600, 4.6, 2.5, (cg, w, h) => drawBoard(cg, w, h, st.nm, bright), 0.9);
  board.mesh.position.set(0, 5.35, WALL_N + 0.06 - MZ);
  g.add(board.mesh);

  const apply = (nm: number): void => {
    st.nm = nm;
    const col = wavelengthColor(nm);
    beamMat.color.copy(col);
    (dots.material as THREE.ShaderMaterial).uniforms.uColor!.value.copy(col).lerp(new THREE.Color(0xffffff), bright ? 0.0 : 0.55);
    plasma.material.color.copy(col).lerp(new THREE.Color(0xffffff), 0.35);
    hit.material.color.copy(col);
    board.redraw();
  };
  apply(W_EUV);

  const exp = new EuvExp(g, apply, MX, MZ);
  return {
    object: g,
    experience: exp,
    update(dt, t) {
      dots.update(dt);
      const p = 0.85 + 0.15 * Math.sin(t * 5);
      plasma.scale.setScalar(0.85 * p);
      hit.scale.setScalar(0.5 * (0.9 + 0.1 * Math.sin(t * 4 + 1)));
    },
    dispose() {
      board.tex.dispose();
    }
  };
}

class EuvExp implements Experience {
  private tags = new THREE.Group();
  private slider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private pick: { set(i: number): void } | null = null;
  private demo = false;
  private demoT = 0;
  private demoBtn: HTMLButtonElement | null = null;
  private last = '';
  private v = 0;

  constructor(
    private g: THREE.Group,
    private apply: (nm: number) => void,
    private mx: number,
    private mz: number
  ) {}

  private set(v: number, fromSlider = false): void {
    this.v = v;
    const nm = wlOf(v);
    this.apply(nm);
    if (!fromSlider) this.slider?.set(v);
    const s = printState(nm);
    const lab = this.v < 3 ? T.wlEuv : nm >= 400 ? T.wlVis(Math.round(nm / 10) * 10) : T.wlMid;
    void lab;
    const key = `${s}`;
    if (key !== this.last) {
      this.last = key;
      this.card?.set(T.states[s][0]!, T.stateTitle, T.states[s][1]!);
    }
    this.meter?.set(Math.max(0.03, v / 100), nm < 14 ? T.meterNote[0]! : nm >= 400 ? T.meterNote[1]! : '');
    this.pick?.set(v < 3 ? 0 : v > 88 ? 1 : -1);
  }

  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.now.euv.title, TEXT.now.kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      step: 0.5,
      value: this.v,
      ends: T.sliderEnds as [string, string],
      format: (v) => {
        const nm = wlOf(v);
        return v < 3 ? T.wlEuv : nm >= 400 ? T.wlVis(Math.round(nm / 10) * 10) : T.wlMid;
      },
      onInput: (v) => {
        this.stopDemo();
        this.set(v, true);
      }
    });
    this.pick = x.panel.choices(T.pick as unknown as string[], (i) => {
      this.stopDemo();
      this.set(i === 0 ? 0 : sliderOf(550));
    }, 0);
    this.card = x.panel.card();
    this.meter = x.panel.meter(T.meter);
    this.demoBtn = x.panel.button(TEXT.now.demo, () => (this.demo ? this.stopDemo() : this.startDemo()), true);
    x.panel.text(T.intro[1]!);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(`${T.machine} ${T.simple}`, 'mk-exp-note');
    this.last = '';
    this.set(this.v);
    // 이름표(장치 안쪽 좌표 → 장치 그룹 좌표)
    this.g.add(this.tags);
    const items: { text: string; pos: [number, number, number] }[] = [
      { text: T.tags[0]!, pos: [-3.2, 1.75, 1.4] },
      { text: T.tags[1]!, pos: [-3.0, 0.45, 1.4] },
      { text: T.tags[2]!, pos: [-0.5, 2.9, 1.4] },
      { text: T.tags[3]!, pos: [1.2, 3.55, 1.4] },
      { text: T.tags[4]!, pos: [2.2, 0.4, 1.5] },
      { text: T.tags[5]!, pos: [3.3, 0.08, 1.5] },
      { text: T.tags[6]!, pos: [-0.5, 0.25, 1.5] }
    ];
    const sheet = tagSheet(items, 0.17);
    sheet.renderOrder = 6;
    (sheet.material as THREE.MeshBasicMaterial).depthTest = false;
    this.tags.add(sheet);
    focusFit(x, { pos: [this.mx - 0.2, 3.0, this.mz + 12.5], target: [this.mx + 1.4, 2.3, this.mz - 2.5] });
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

  update(dt: number): void {
    if (!this.demo) return;
    this.demoT += dt;
    const k = (this.demoT % 9) / 9;
    const tri = k < 0.5 ? k * 2 : 2 - k * 2;
    this.set(Math.max(0, Math.min(100, tri * 100)));
    if (this.demoT > 18) this.stopDemo();
  }

  exit(): void {
    this.stopDemo();
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.v = 0;
    this.apply(W_EUV);
  }
}
