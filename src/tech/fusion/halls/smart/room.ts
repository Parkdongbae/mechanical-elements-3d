// 똑똑해진 공장·건물·농장의 관 방 꾸밈: 유리 온실 지붕을 얹은 일터 — 하늘이 비치는 유리 천장과 흰 철골, 천장에 매달려 도는 상자 나르는 줄(묶음 'smart:ceiling' — 위에서 내려다볼 때 숨긴다),
// 벽 위를 지나는 다섯 색 관(pipes.ts), 아래쪽 골판 벽과 흰 기둥, 구역마다 다른 소품(상자 더미 · 설비 함 · 화분),
// 바닥(칸 줄눈·노란 길선·구역 구획·「그래서 → 다음」 화살표·★ 온실 마당), 천장에 매단 구역 표지, 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, BAND, arrow2d, canvasTex, tagSheet, light, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SMART_COLOR, SMART_2 } from './common';
import { TEXT, fill } from './data';
import { boxG, inst, mergeGeos, pBox, pCyl, pRod, rodG, setAt } from './kit';
import { BAND_ORDER, wallPipes } from './pipes';
import { leafyG } from './models';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isFusionHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥 x(북·남 벽 앞) — 구역 경계와 문 곁 */
const PIL_X = [-25.4, X_B, X_C, X_D, 25.4];
const NEXT_COLOR = 0x7a9a2e;
/** 아래쪽 골판 벽 높이 */
const BASE = 1.05;
const STEEL = 0xf2f6f7;
const STEEL2 = 0x9fb0b7;

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  const tick = ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  wallPipes(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { update: tick, dispose() {} };
}

// ───────── 천장: 유리와 철골 + 상자 나르는 줄 ─────────

function ceiling(c: Ctx): (dt: number) => void {
  const ceil = new THREE.Group();
  ceil.name = 'smart:ceiling';
  c.kit.root.add(ceil);
  // 하늘이 비치는 유리판
  const r = rng(7);
  const t = canvasTex(1024, 512, (g) => {
    const b = c.bright;
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, b ? '#cfe9f5' : '#12222e');
    gr.addColorStop(1, b ? '#e6f5f8' : '#1a3140');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 26; i++) {
      const x = r() * 1024;
      const y = r() * 512;
      g.fillStyle = b ? 'rgba(255,255,255,.55)' : 'rgba(150,190,210,.05)';
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.ellipse(x + (k - 2.5) * 24, y + Math.sin(k * 2.1) * 8, 28, 12, 0, 0, 7);
        g.fill();
      }
    }
  });
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  // 철골: 가로 보(위아래 현재와 비스듬한 살) + 유리 칸 살
  const g: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24; x += 6) {
    g.push(pBox(STEEL, 0.14, 0.12, D - 0.1, x, H - 0.1, 0), pBox(STEEL, 0.12, 0.1, D - 0.1, x, H - 0.72, 0));
    for (let k = 0; k < 16; k++) {
      const z0 = -HALF + 0.1 + (k * (D - 0.2)) / 16;
      const z1 = z0 + (D - 0.2) / 16;
      g.push(pRod(STEEL, [x, k % 2 ? H - 0.1 : H - 0.72, z0], [x, k % 2 ? H - 0.72 : H - 0.1, z1], 0.028, 6));
    }
  }
  for (let z = -10; z <= 10; z += 2.5) g.push(pBox(STEEL, W - 0.2, 0.05, 0.06, 0, H - 0.05, z));
  // 상자 나르는 줄: 둥근 끝을 가진 긴 고리(레일)
  const RX = 20;
  const RZ = 3.6;
  const RY = 6.28;
  const rail: THREE.Vector3[] = [];
  const per = RX * 4 + Math.PI * 2 * RZ;
  const at = (s: number): [number, number, number] => {
    // 길이 s → 자리와 방향
    let u = ((s % per) + per) % per;
    if (u < RX * 2) return [-RX + u, -RZ, 0];
    u -= RX * 2;
    if (u < Math.PI * RZ) return [RX + Math.sin(u / RZ) * RZ, -Math.cos(u / RZ) * RZ, -u / RZ];
    u -= Math.PI * RZ;
    if (u < RX * 2) return [RX - u, RZ, 0];
    u -= RX * 2;
    return [-RX - Math.sin(u / RZ) * RZ, Math.cos(u / RZ) * RZ, -u / RZ];
  };
  for (let i = 0; i < 160; i++) {
    const [x, z] = at((i / 160) * per);
    rail.push(new THREE.Vector3(x, RY, z));
  }
  const curve = new THREE.CatmullRomCurve3(rail, true);
  const tube = new THREE.TubeGeometry(curve, 240, 0.05, 6, true);
  ceil.add(new THREE.Mesh(mergeGeos([tube, ...Array.from({ length: 24 }, (_, i) => {
    const [x, z] = at((i / 24) * per);
    return rodG([x, RY, z], [x, H - 0.05, z], 0.014, 5);
  })]), c.M.can));
  ceil.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  const N = 22;
  const crate = inst([pBox(0xe8a83a, 0.46, 0.3, 0.34, 0, -0.56, 0), pBox(0xc98a24, 0.48, 0.03, 0.36, 0, -0.42, 0), pRod(0x59666c, [-0.2, -0.4, 0], [0, -0.06, 0], 0.012), pRod(0x59666c, [0.2, -0.4, 0], [0, -0.06, 0], 0.012), pCyl(0x59666c, 0.05, 0.1, 'x', 0, -0.03, 0, 12)], c.M.paint, N, ceil);
  let off = 0;
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 6) for (const z of [-7.4, 0, 7.4]) lampG.push(boxG(2.2, 0.05, 0.16, x, H - 0.84, z), rodG([x - 0.9, H - 0.82, z], [x - 0.9, H - 0.05, z], 0.01, 4), rodG([x + 0.9, H - 0.82, z], [x + 0.9, H - 0.05, z], 0.01, 4));
  ceil.add(new THREE.Mesh(mergeGeos(lampG), c.M.lamp));
  if (!c.bright) {
    for (const x of [-20, -14, -7.5, -1, 6, 13, 19.5]) {
      const p = new THREE.PointLight(0xe8f6ff, 100, 0, 1.4);
      p.position.set(x, 5.7, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.78);
  }
  // ★ 온실 마당을 비추는 등 하나(전시대마다 따로 달지 않는다)
  light(c, [YARD_X, 5.5, YARD_FRONT + 2.4], [YARD_X, 1.0, -9.6], { intensity: 85, angle: 0.55 });
  c.statics.add(new THREE.Mesh(rodG([YARD_X, 5.7, YARD_FRONT + 2.4], [YARD_X, H - 0.05, YARD_FRONT + 2.4], 0.02, 6), c.M.can));
  const place = (): void => {
    for (let i = 0; i < N; i++) {
      const [x, z, ry] = at((i / N) * per + off);
      setAt(crate, i, x, RY, z, 1, ry);
    }
  };
  place();
  return (dt) => {
    if (!ceil.visible) return;
    off += Math.min(dt, 0.1) * 0.55;
    place();
  };
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#12303a';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#9fdbe2';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f2fbfc';
      g.font = `900 84px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'smart:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.0;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    back.push(pBox(STEEL2, 0.04, 1.06, 4.06, sx, sy, 0));
    for (const dz of [-1.9, 1.9]) back.push(pRod(STEEL2, [sx, sy + 0.5, dz], [sx, H - 0.05, dz], 0.012, 4));
  });
  c.statics.add(new THREE.Mesh(mergeGeos(back), c.M.paint));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 매끈한 바닥 칸
    g.globalAlpha = b ? 0.55 : 0.35;
    g.fillStyle = b ? '#dfe8ea' : '#222c31';
    g.fillRect(0, 0, W * PX, D * PX);
    for (let i = 0; i < W / 2; i++)
      for (let j = 0; j < D / 2; j++) {
        g.globalAlpha = (b ? 0.08 : 0.06) + r() * 0.1;
        g.fillStyle = r() > 0.5 ? (b ? '#ffffff' : '#33424a') : b ? '#c3d2d6' : '#182126';
        g.fillRect(i * 80 + 2, j * 80 + 2, 76, 76);
      }
    g.globalAlpha = b ? 0.5 : 0.3;
    g.strokeStyle = b ? '#b3c4c9' : '#43535b';
    g.lineWidth = 2;
    for (let i = 0; i <= W / 2; i++) {
      g.beginPath();
      g.moveTo(i * 80, 0);
      g.lineTo(i * 80, D * PX);
      g.stroke();
    }
    for (let j = 0; j <= D / 2; j++) {
      g.beginPath();
      g.moveTo(0, j * 80);
      g.lineTo(W * PX, j * 80);
      g.stroke();
    }
    g.fillStyle = css(SMART_2);
    g.globalAlpha = b ? 0.5 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 10);
      g.fill();
      g.globalAlpha = b ? 0.6 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 8);
      g.stroke();
    }
    // 가운데 길 + 노란 길선(공장 바닥의 걷는 길)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.8 : 0.42;
    g.fillStyle = b ? '#f4fafb' : '#2f3f47';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.95 : 0.8;
    g.fillStyle = '#f0b81e';
    for (const s of [-1, 1]) g.fillRect(ax0, toZ(s * (AISLE - 0.08)) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#1a6f7a' : '#dff4f6';
      g.beginPath();
      g.moveTo(cx - Lw / 2, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + Lw / 2, cz);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - Lw / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 3.5)) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - Lw / 2, cz + w * 0.75);
      }
    }
    // ★ 온실 마당 바닥(밭 흙빛 + 초록 테)
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.3 : 0.2;
    g.fillStyle = css(C_COLOR);
    g.fillRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = -1;
  m.name = 'smart:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 골판 + 흰 기둥 ─────────

function walls(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const P1 = 0xd3dee1;
  const P2 = 0xbccbd0;
  for (const s of [-1, 1]) {
    g.push(pBox(P1, W - 0.1, BASE, 0.05, 0, BASE / 2, s * (HALF - 0.025)), pBox(0x2a9aa8, W - 0.1, 0.05, 0.1, 0, BASE + 0.02, s * (HALF - 0.05)), pBox(0x8fa1a8, W - 0.1, 0.12, 0.09, 0, 0.06, s * (HALF - 0.045)));
    for (let x = -W / 2 + 0.3; x < W / 2; x += 0.3) g.push(pBox(P2, 0.13, BASE - 0.12, 0.03, x, BASE / 2 + 0.06, s * (HALF - 0.06)));
    for (const x of PIL_X) {
      const z = s * (HALF - 0.3);
      g.push(pBox(STEEL, 0.26, H - 0.8, 0.05, x, (H - 0.8) / 2, z - 0.11), pBox(STEEL, 0.26, H - 0.8, 0.05, x, (H - 0.8) / 2, z + 0.11), pBox(STEEL2, 0.05, H - 0.8, 0.2, x, (H - 0.8) / 2, z), pBox(0xf0b81e, 0.34, 0.5, 0.34, x, 0.25, z), pBox(0x3a464b, 0.345, 0.1, 0.345, x, 0.25, z));
      c.kit.collider.addBox(x, z, 0.22, 0.24);
    }
  }
  const len = HALF - 2.2;
  for (const sx of [-1, 1])
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      g.push(pBox(P1, 0.05, BASE, len, sx * (W / 2 - 0.025), BASE / 2, zc), pBox(0x2a9aa8, 0.1, 0.05, len, sx * (W / 2 - 0.05), BASE + 0.02, zc), pBox(0x8fa1a8, 0.09, 0.12, len, sx * (W / 2 - 0.045), 0.06, zc));
      for (let z = 2.4; z < HALF - 0.1; z += 0.3) g.push(pBox(P2, 0.03, BASE - 0.12, 0.13, sx * (W / 2 - 0.06), BASE / 2 + 0.06, s * z));
    }
  c.statics.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.4], yaw: Math.PI / 2, color: SMART_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.9], yaw: Math.PI / 2, color: SMART_COLOR },
      { text: T.pipes, pos: [-10.6, 3.95, HALF - 0.06], yaw: Math.PI, color: SMART_COLOR },
      { text: T.pipesSub, pos: [-3.9, 3.95, -HALF + 0.06], color: SMART_COLOR }
    ],
    0.15
  );
  t.name = 'smart:entryTags';
  c.kit.root.add(t);
}

// ───────── 구역 소품 ─────────

function props(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const crate = (x: number, y: number, z: number, hex: number): void => {
    g.push(pBox(hex, 0.6, 0.42, 0.44, x, y + 0.21, z), pBox(0x3a464b, 0.2, 0.05, 0.445, x, y + 0.32, z));
    for (const k of [0.02, 0.4]) g.push(pBox(0xc98a24, 0.62, 0.04, 0.46, x, y + k, z));
  };
  // A: 상자 더미(받침대 위)
  for (const [x, z] of [
    [-24.2, -10.9],
    [-9.4, 10.9],
    [-22.2, -10.95]
  ] as const) {
    for (const k of [-0.5, 0, 0.5]) g.push(pBox(0xb98a5a, 1.4, 0.05, 0.16, x, 0.145, z + k * 0.7));
    for (const k of [-0.6, 0, 0.6]) g.push(pBox(0x9a7046, 0.1, 0.12, 0.8, x + k, 0.06, z));
    crate(x - 0.33, 0.17, z, 0xe8a83a);
    crate(x + 0.33, 0.17, z, 0xf0b94e);
    crate(x, 0.61, z, 0xe8a83a);
    c.kit.collider.addBox(x, z, 0.78, 0.5);
  }
  // B: 벽에 붙은 설비 함
  for (const [x, s] of [
    [-6.2, -1],
    [0.6, -1]
  ] as const) {
    const z = s * (HALF - 0.32);
    g.push(pBox(0xe6eef0, 0.8, 1.9, 0.4, x, 0.95, z), pBox(0x4a78b8, 0.8, 0.06, 0.42, x, 1.86, z), pBox(0xc3d2d6, 0.02, 1.7, 0.01, x, 0.92, z - s * 0.205));
    for (let k = 0; k < 5; k++) g.push(pBox(0x9fb0b7, 0.28, 0.02, 0.012, x - 0.2, 0.5 + k * 0.06, z - s * 0.205), pBox(0x9fb0b7, 0.28, 0.02, 0.012, x + 0.2, 0.5 + k * 0.06, z - s * 0.205));
    g.push(pBox(0x35d07a, 0.05, 0.05, 0.02, x - 0.28, 1.6, z - s * 0.205), pBox(0xf0b81e, 0.05, 0.05, 0.02, x - 0.18, 1.6, z - s * 0.205));
    c.kit.collider.addBox(x, z, 0.5, 0.35);
  }
  // C·D: 긴 화분
  for (const [x, s, w] of [
    [3.9, -1, 1.5],
    [17.4, -1, 1.2],
    [11.4, 1, 1.8],
    [17.4, 1, 1.2],
    [24.6, -1, 1.1],
    [19.9, 1, 1.1]
  ] as const) {
    const z = s * (HALF - 0.55);
    g.push(pBox(0xf4f8f8, w, 0.46, 0.46, x, 0.25, z), pBox(0x4f9a5a, w + 0.04, 0.05, 0.5, x, 0.47, z), pBox(0x6b4a34, w - 0.06, 0.02, 0.4, x, 0.5, z));
    const n = Math.round(w / 0.34);
    for (let i = 0; i < n; i++) g.push(...leafyG(x - w / 2 + (w / n) * (i + 0.5), 0.5, z, 0.52 + ((i * 7) % 3) * 0.08, i));
    c.kit.collider.addBox(x, z, w / 2 + 0.08, 0.34);
  }
  c.statics.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    g.push(pCyl(STEEL2, 0.045, 2.7, 'y', x, 1.35, pz, 14), pBox(0x3a464b, 0.6, 0.06, 0.18, x, 0.03, pz));
  }
  c.statics.add(new THREE.Mesh(mergeGeos(g), c.M.paint));
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 10.1;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.8);
    // 앞면(서쪽을 봄)과 뒷면(동쪽에서 돌아오는 사람)
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: `${T.zones[z.key].k} — ${T.zones[z.key].t}`, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.7, y: 1.75, ratio: 0.62 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -20.9;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SMART_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: SMART_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.75,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        g.globalAlpha = 0.95;
        const wd = toX(xs[i + 1]!) - toX(xs[i]!) - 6;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, wd, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        let fs = 28;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && g.measureText(T.zones[zz.key].t).width > wd - 12) g.font = `800 ${--fs}px ${FONT}`;
        g.fillText(T.zones[zz.key].t, cx, gy + gh / 2 - 14);
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[zz.key].k, cx, gy + gh / 2 + 24);
      });
    }
  });
}

// ───────── 벽 판 ─────────

function rowsDraw(rows: [string, string][], colors: number[], split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(70, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(colors[i % colors.length]!);
      g.fillRect(gx, y + 3, 10, rh - 6);
      g.fillStyle = '#ffffff';
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 36) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 24, y + rh / 2);
      g.fillStyle = '#eef7f8';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 등불이 비쳐 글을 하얗게 가리던 것). mergeKitPanels 뒤에 부른다 */
export function matteFaces(root: THREE.Object3D, name: string): void {
  root.getObjectByName(name)?.traverse((o) => {
    const face = o as THREE.Mesh;
    const m = face.material;
    if (!face.isMesh || !(m instanceof THREE.MeshStandardMaterial) || !m.map || m.emissiveMap !== m.map) return;
    face.material = new THREE.MeshBasicMaterial({ map: m.map });
    m.dispose();
  });
}

/** 되풀이 고리 그림: 네 칸이 시계 방향 화살표로 한 바퀴 */
function loopDraw(g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void {
  const cx = gx + gw / 2;
  const cy = gy + gh / 2;
  const bw = gw * 0.36;
  const bh = Math.min(96, gh * 0.34);
  const dx = gw / 2 - bw / 2;
  const dy = gh / 2 - bh / 2;
  // 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래 → 다시
  const at = [[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]].map(([x, y]) => [cx + x!, cy + y!] as const);
  const col = '#ffb02e';
  arrow2d(g, at[0]![0] + bw / 2 + 8, at[0]![1], at[1]![0] - bw / 2 - 8, at[1]![1], col, 9, 26);
  arrow2d(g, at[1]![0], at[1]![1] + bh / 2 + 6, at[2]![0], at[2]![1] - bh / 2 - 6, col, 9, 26);
  arrow2d(g, at[2]![0] - bw / 2 - 8, at[2]![1], at[3]![0] + bw / 2 + 8, at[3]![1], col, 9, 26);
  arrow2d(g, at[3]![0], at[3]![1] - bh / 2 - 6, at[0]![0], at[0]![1] + bh / 2 + 6, col, 9, 26);
  const cols = ['#2a9aa8', '#4a78b8', '#4f9a5a', '#2a9aa8'];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  at.forEach(([x, y], i) => {
    g.fillStyle = cols[i]!;
    roundRect(g, x - bw / 2, y - bh / 2, bw, bh, 16);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 32px ${FONT}`;
    g.fillText(T.loop.steps[i]!, x, y - 15);
    g.font = `700 21px ${FONT}`;
    g.fillText(T.loop.subs[i]!, x, y + 21);
  });
  g.fillStyle = '#dff4f6';
  g.font = `800 25px ${FONT}`;
  g.fillText(T.loop.mid, cx, cy);
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF + 0.05;
  const sz = D / 2 - OFF - 0.05;
  const put = (p: { title: string; kicker: string }, color: number, x: number, z: number, w: number, draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void): void => {
    k.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: w, y: 2.4, ratio: 0.76, drawAt: 'bottom', draw });
  };
  put(T.bandPanel, A_COLOR, -21.9, nz, 2.9, rowsDraw(BAND_ORDER.map((b) => [BAND[b].name, T.bandRows[b]] as [string, string]), BAND_ORDER.map((b) => BAND[b].color), 0.36));
  put(T.loop, A_COLOR, -11.0, sz, 3.2, loopDraw);
  // 구역 입구 패널과 관 기둥 사이(4.4 에 두면 서쪽에서 올 때 입구 패널에 가린다)
  put(T.mix, C_COLOR, 10.9, sz, 3.0, rowsDraw(T.mix.rows, [C_COLOR], 0.34));
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isFusionHallOpen('sustain');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : SMART_COLOR, pos: [W / 2 - OFF - 0.05, 4.3], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
