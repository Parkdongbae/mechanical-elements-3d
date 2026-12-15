// 전시대: 현대전자와 반도체 — 지름 2.3 m 웨이퍼(칩 격자) → 칩 하나(밝은 칸) → 크게 나타낸 칩(메모리 칸 격자) + 웨이퍼 보관함.
// 체험: 칩 크기 슬라이더 → 한 판에서 나오는 칩 수(작을수록 많이, 가장자리 모자란 칸은 못 씀).
// 글은 data.ts. 1983 설립·1986 256K D램은 설명 카드에, 칸 수 약 26만(256×1,024)은 「알아두기」에.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { glass } from '../../../musk/kit/mats';
import { sfx } from '../../../musk/kit/audio';
import { type Ctx, PH, TEAL, addTags, hoist, fitView } from './common';
import { TEXT } from './data';

const T = TEXT.chip;
const WR = 1.15; // 웨이퍼 반지름(m)
const CV = 1024;
const RPX = 470; // 칩을 새길 수 있는 반지름(px)
const TILT = -0.16;
const WAFER_C: [number, number, number] = [-1.75, 1.42, 0.05];
const BIG_C: [number, number, number] = [1.45, 1.3, 0.05];
const BIG_S = 1.3;
const STAGE_HW = 3.1;
const STAGE_HD = 1.3;
export const CHIP_DEFAULT = 5;
const edgeOf = (v: number): number => 40 + (v - 1) * 13;

interface Layout {
  n: number;
  cells: { x: number; y: number }[];
  edge: number;
  hi: number;
}

function layout(edge: number): Layout {
  const cells: { x: number; y: number }[] = [];
  const half = Math.ceil(RPX / edge) + 1;
  for (let j = -half; j <= half; j++)
    for (let i = -half; i <= half; i++) {
      const x0 = (i - 0.5) * edge;
      const y0 = (j - 0.5) * edge;
      let ok = true;
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1]
      ] as const) {
        if (Math.hypot(x0 + dx * edge, y0 + dy * edge) > RPX) ok = false;
      }
      if (ok) cells.push({ x: i * edge, y: j * edge });
    }
  // 강조할 칩: 가운데에서 오른쪽 위로 조금 떨어진 칩
  let hi = 0;
  let best = 1e9;
  cells.forEach((cl, k) => {
    const d = Math.hypot(cl.x - RPX * 0.38, cl.y + RPX * 0.08);
    if (d < best) {
      best = d;
      hi = k;
    }
  });
  return { n: cells.length, cells, edge, hi };
}

export interface ChipModel {
  group: THREE.Group;
  setSize(v: number): number;
  size(): number;
  count(): number;
  update(dt: number, t: number): void;
}

export function buildChip(c: Ctx, pos: [number, number]): ChipModel {
  const kit = c.kit;
  const P = c.P;
  const g = new THREE.Group();
  g.name = 'chip-stage';
  g.position.set(pos[0], PH.chip, pos[1]);
  kit.root.add(g);
  const stage = new THREE.Group();
  stage.position.y = -PH.chip;
  g.add(stage);
  const st = new THREE.Group();
  g.add(st);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // 받침
  {
    const h = PH.chip;
    add(new THREE.BoxGeometry(STAGE_HW * 2, h - 0.1, STAGE_HD * 2), c.M.plinth, 0, 0.08 + (h - 0.1) / 2, 0, stage);
    add(new THREE.BoxGeometry(STAGE_HW * 2 - 0.1, 0.08, STAGE_HD * 2 - 0.1), c.M.frame, 0, 0.04, 0, stage);
    add(new THREE.BoxGeometry(STAGE_HW * 2 + 0.02, 0.03, STAGE_HD * 2 + 0.02), c.M.plinthTop, 0, h - 0.015, 0, stage);
    for (const [w, d, ox, oz] of [
      [STAGE_HW * 2 - 0.1, 0.02, 0, STAGE_HD - 0.05],
      [STAGE_HW * 2 - 0.1, 0.02, 0, -STAGE_HD + 0.05],
      [0.02, STAGE_HD * 2 - 0.1, STAGE_HW - 0.05, 0],
      [0.02, STAGE_HD * 2 - 0.1, -STAGE_HW + 0.05, 0]
    ] as const)
      add(new THREE.BoxGeometry(w, 0.02, d), c.M.glow, ox, 0.07, oz, stage);
    kit.collider.addBox(pos[0], pos[1], STAGE_HW + 0.1, STAGE_HD + 0.1);
  }
  const dark = c.M.dark;
  const steel = c.M.steel;

  // ── 웨이퍼 ──
  const waferG = new THREE.Group();
  waferG.position.set(...WAFER_C);
  waferG.rotation.x = TILT;
  g.add(waferG);
  const cv = document.createElement('canvas');
  cv.width = cv.height = CV;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(WR, 64),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: c.bright ? 0.22 : 0.35, metalness: 0.45, roughness: 0.28 })
  );
  face.position.z = 0.02;
  waferG.add(face);
  const rimGeo = new THREE.CylinderGeometry(WR, WR, 0.036, 64);
  rimGeo.rotateX(Math.PI / 2);
  waferG.add(new THREE.Mesh(rimGeo, steel));
  // 받침틀: 바닥판 + 아래 받침 둘 + 뒤 버팀
  add(new THREE.BoxGeometry(1.5, 0.1, 0.55), dark, WAFER_C[0], 0.05, 0.0);
  add(new THREE.BoxGeometry(1.52, 0.02, 0.57), c.M.glow, WAFER_C[0], 0.01, 0.0);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.09, 0.3, 0.13), dark, WAFER_C[0] + sx * 0.55, 0.25, 0.1);
    add(new THREE.BoxGeometry(0.13, 0.05, 0.16), steel, WAFER_C[0] + sx * 0.55, 0.41, 0.1);
  }
  const strut = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8);
  const sMesh = add(strut, dark, WAFER_C[0], 0.75, -0.3);
  sMesh.rotation.x = -0.4;

  // ── 크게 나타낸 칩 ──
  const bigG = new THREE.Group();
  bigG.position.set(...BIG_C);
  bigG.rotation.x = TILT;
  g.add(bigG);
  const bigTex = chipTexture(c.bright);
  const frontM = new THREE.MeshStandardMaterial({ map: bigTex, emissiveMap: bigTex, emissive: 0xffffff, emissiveIntensity: c.bright ? 0.2 : 0.4, metalness: 0.4, roughness: 0.35 });
  const sideM = P.get('cp:side', () => new THREE.MeshStandardMaterial({ color: 0x1f3a3f, metalness: 0.5, roughness: 0.4 }));
  bigG.add(new THREE.Mesh(new THREE.BoxGeometry(BIG_S, BIG_S, 0.12), sideM));
  const bigFront = new THREE.Mesh(new THREE.PlaneGeometry(BIG_S - 0.02, BIG_S - 0.02), frontM);
  bigFront.position.z = 0.066;
  bigG.add(bigFront);
  add(new THREE.BoxGeometry(0.62, 0.18, 0.46), dark, BIG_C[0], 0.09, 0.05);
  add(new THREE.BoxGeometry(0.64, 0.02, 0.48), c.M.glow, BIG_C[0], 0.01, 0.05);
  add(new THREE.BoxGeometry(0.16, 0.42, 0.16), dark, BIG_C[0], 0.4, 0.04);
  add(new THREE.BoxGeometry(0.5, 0.05, 0.2), steel, BIG_C[0], 0.63, 0.03);
  // ── 웨이퍼 보관함(맑은 상자 + 안의 웨이퍼 여덟 장) ──
  const caseX = 2.65;
  add(new THREE.BoxGeometry(0.62, 0.3, 0.5), dark, caseX, 0.15, 0.2);
  const boxGlass = P.get('cp:glass', () => {
    const m = glass(0xbfe6ee, 0.22);
    m.depthWrite = false;
    return m;
  });
  const cs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.4), boxGlass);
  cs.position.set(caseX, 0.3 + 0.234, 0.2); // 받침 윗면과 바닥이 포개지지 않게 4 mm 띄움
  cs.renderOrder = 2;
  g.add(cs);
  for (let i = 0; i < 8; i++) {
    const d = new THREE.CylinderGeometry(0.17, 0.17, 0.012, 24);
    add(d, steel, caseX, 0.3 + 0.07 + i * 0.045, 0.2);
  }
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.025, 0.452, 0.025), steel, caseX + sx * 0.25, 0.534, 0.4);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.025, 0.452, 0.025), steel, caseX + sx * 0.25, 0.534, 0.0);

  // ── 크게 보기 선(웨이퍼의 강조 칩 → 큰 칩) ──
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: c.bright ? 0x0f766e : 0x9ff5e6, transparent: true, opacity: 0.8 }));
  lines.frustumCulled = false;
  g.add(lines);
  // 이름표
  addTags(
    c,
    g,
    [
      { text: T.labels.wafer, pos: [WAFER_C[0], 0.03, 0.62], pitch: 1.1 },
      { text: T.labels.die, pos: [WAFER_C[0] + 1.65, 1.78, 0.25], color: 0xffb347 },
      { text: T.labels.big, pos: [BIG_C[0], 2.1, 0.2] },
      { text: T.labels.cassette, pos: [caseX, 0.03, 0.75], pitch: 1.1 },
      { text: TEXT.simple, pos: [BIG_C[0] - 0.3, 0.03, 0.75], pitch: 1.1, color: 0xb5532f }
    ],
    0.075
  );
  hoist(c, g);

  // ── 그리기 ──
  let cur: Layout = layout(edgeOf(CHIP_DEFAULT));
  let curV = CHIP_DEFAULT;
  const paint = (L: Layout): void => {
    const gg = cv.getContext('2d')!;
    gg.clearRect(0, 0, CV, CV);
    gg.save();
    gg.beginPath();
    gg.arc(CV / 2, CV / 2, CV / 2, 0, Math.PI * 2);
    gg.clip();
    // 바탕(광택 무지개 빛)
    const bg = gg.createLinearGradient(0, 0, CV, CV);
    bg.addColorStop(0, '#5b3b8f');
    bg.addColorStop(0.35, '#1f6f9e');
    bg.addColorStop(0.65, '#1fa89a');
    bg.addColorStop(1, '#a8873a');
    gg.fillStyle = bg;
    gg.fillRect(0, 0, CV, CV);
    gg.translate(CV / 2, CV / 2);
    // 칩 격자
    L.cells.forEach((cl, k) => {
      const e = L.edge;
      const x = cl.x - e / 2 + 1.5;
      const y = cl.y - e / 2 + 1.5;
      const w = e - 3;
      if (k === L.hi) return;
      const gr = gg.createLinearGradient(x, y, x + w, y + w);
      gr.addColorStop(0, 'rgba(10,28,44,0.88)');
      gr.addColorStop(1, 'rgba(14,52,70,0.8)');
      gg.fillStyle = gr;
      gg.fillRect(x, y, w, w);
      gg.strokeStyle = 'rgba(159,245,230,0.5)';
      gg.lineWidth = 1.5;
      gg.strokeRect(x, y, w, w);
      if (w > 28) {
        gg.strokeStyle = 'rgba(255,200,110,0.35)';
        gg.beginPath();
        for (let q = 1; q < 4; q++) {
          gg.moveTo(x + (w * q) / 4, y + 4);
          gg.lineTo(x + (w * q) / 4, y + w - 4);
          gg.moveTo(x + 4, y + (w * q) / 4);
          gg.lineTo(x + w - 4, y + (w * q) / 4);
        }
        gg.stroke();
      }
    });
    // 강조 칩
    const h = L.cells[L.hi];
    if (h) {
      const e = L.edge;
      gg.fillStyle = '#ffb347';
      gg.fillRect(h.x - e / 2, h.y - e / 2, e, e);
      gg.strokeStyle = '#ffffff';
      gg.lineWidth = 5;
      gg.strokeRect(h.x - e / 2, h.y - e / 2, e, e);
    }
    // 가장자리 띠와 평평한 부분 표시
    gg.setTransform(1, 0, 0, 1, 0, 0);
    gg.strokeStyle = 'rgba(255,255,255,0.45)';
    gg.lineWidth = 6;
    gg.beginPath();
    gg.arc(CV / 2, CV / 2, CV / 2 - 3, 0, Math.PI * 2);
    gg.stroke();
    gg.fillStyle = '#10141c';
    gg.beginPath();
    gg.moveTo(CV / 2 - 60, CV);
    gg.lineTo(CV / 2 + 60, CV);
    gg.lineTo(CV / 2 + 50, CV - 22);
    gg.lineTo(CV / 2 - 50, CV - 22);
    gg.closePath();
    gg.fill();
    gg.restore();
    tex.needsUpdate = true;
    // 크게 보기 선: 강조 칩 네 모서리 → 큰 칩 네 모서리(그룹 좌표)
    if (h) {
      const k = (2 * WR) / CV;
      const e = L.edge;
      waferG.updateMatrix();
      bigG.updateMatrix();
      const pts: THREE.Vector3[] = [];
      const wcorner = (sx: number, sy: number): THREE.Vector3 => new THREE.Vector3((h.x + sx * (e / 2)) * k, -(h.y + sy * (e / 2)) * k, 0.03).applyMatrix4(waferG.matrix);
      const bcorner = (sx: number, sy: number): THREE.Vector3 => new THREE.Vector3((sx * BIG_S) / 2, (sy * BIG_S) / 2, 0.07).applyMatrix4(bigG.matrix);
      for (const [sx, sy] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1]
      ] as const) {
        // 웨이퍼 쪽(오른쪽 모서리는 가까운 쪽부터) → 큰 칩 쪽 모서리
        pts.push(wcorner(sx, -sy), bcorner(sx, sy));
      }
      const arr = lineGeo.attributes.position as THREE.BufferAttribute;
      pts.forEach((p, i) => arr.setXYZ(i, p.x, p.y, p.z));
      arr.needsUpdate = true;
    }
  };
  paint(cur);
  return {
    group: g,
    setSize(v: number): number {
      curV = v;
      cur = layout(edgeOf(v));
      paint(cur);
      return cur.n;
    },
    size: () => curV,
    count: () => cur.n,
    update(): void {}
  };
}

/** 칩 앞면 그림: 메모리 칸 격자 네 덩어리 + 가운데 회로 띠 + 가장자리 접점 */
function chipTexture(bright: boolean): THREE.CanvasTexture {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = bright ? '#2b4a52' : '#122a32';
  g.fillRect(0, 0, S, S);
  const gr = g.createLinearGradient(0, 0, S, S);
  gr.addColorStop(0, 'rgba(160,120,220,0.25)');
  gr.addColorStop(0.5, 'rgba(60,200,190,0.12)');
  gr.addColorStop(1, 'rgba(230,180,80,0.25)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // 접점(가장자리)
  g.fillStyle = '#d6a94a';
  for (let i = 0; i < 24; i++) {
    const p = 54 + i * 38;
    g.fillRect(p, 14, 22, 30);
    g.fillRect(p, S - 44, 22, 30);
    g.fillRect(14, p, 30, 22);
    g.fillRect(S - 44, p, 30, 22);
  }
  // 메모리 칸 덩어리 넷
  const blocks = [
    [80, 80],
    [S / 2 + 20, 80],
    [80, S / 2 + 20],
    [S / 2 + 20, S / 2 + 20]
  ];
  for (const [bx, by] of blocks) {
    const bw = S / 2 - 100;
    g.fillStyle = '#0a1c24';
    g.fillRect(bx!, by!, bw, bw);
    g.strokeStyle = '#d6a94a';
    g.lineWidth = 3;
    g.strokeRect(bx!, by!, bw, bw);
    const n = 20;
    const cs = (bw - 24) / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const on = (i * 7 + j * 13 + (bx! + by!) / 40) % 5 < 2;
        g.fillStyle = on ? '#7ff5e0' : '#1c4650';
        g.fillRect(bx! + 12 + i * cs + 1.5, by! + 12 + j * cs + 1.5, cs - 3, cs - 3);
      }
  }
  // 가운데 회로 띠
  g.fillStyle = '#183a44';
  g.fillRect(70, S / 2 - 34, S - 140, 68);
  g.strokeStyle = '#d6a94a';
  g.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(90 + i * 50, S / 2 - 26);
    g.lineTo(90 + i * 50, S / 2 + 26);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 체험: 칩 크기 → 한 판에서 나오는 칩 수 */
export class ChipExperience implements Experience {
  constructor(
    private m: ChipModel,
    private view: { pos: [number, number, number]; target: [number, number, number] }
  ) {}
  enter(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text(T.expIntro);
    const card = p.card();
    const show = (n: number): void => card.set(T.fmt(n), T.cardTitle, T.cardNote);
    show(this.m.count());
    p.slider({
      label: T.slider,
      min: 1,
      max: 10,
      step: 1,
      value: this.m.size(),
      ends: T.ends,
      format: (v) => `${v}단계`,
      onInput: (v) => {
        show(this.m.setSize(v));
        sfx('blip');
      }
    });
    p.text(T.intro);
    p.text([T.know], 'is-note');
    x.focus(fitView(this.view), 1.1);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {
    this.m.setSize(CHIP_DEFAULT);
  }
}
void TEAL;
