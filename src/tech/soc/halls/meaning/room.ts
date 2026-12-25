// 기술이란 관 방 꾸밈(주인): 「사람이 만든 것」의 전시실 — 흙빛 타일 바닥, 벽 아래는 토기빛 띠·위는 밝은 회벽,
// 벽 위쪽을 두르는 인공물 그림 띠(돌 도구·토기·바퀴·등잔·전구·카메라·손전화 — 원래 있던 것을 목적에 맞게 바꿔 만든 것들),
// 남북으로 걸친 나무 천장 보와 매단 등, 천장 구역 표지 셋.
// 바닥: 구역 색 테두리(전시대 두 줄), 가운데 통로 「그래서 → 다음」 화살표, 둘째 구역은 ★ 탁자 쪽으로 「왜 그럴까(파랑) / 어떻게 만들까(주황)」 두 갈래 길.
// 바닥 주제 띠 셋(연도 없음), 구역 입구 패널 셋, 들어가는 글, 나가는 길 패널, 빈자리를 채우는 이름 없는 소품(토기 선반·돌 더미·책 상자).
// 묶음 'mn:ceiling'(보·등·표지)은 위에서 내려다볼 때 숨긴다(ceilingHider).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, MN_COLOR, MN_2, SCI, TECH, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_END, AISLE, SORT_X } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isSocHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 토기빛 벽 띠 높이(그 위는 회벽) */
const TERRA_H = 1.15;
/** 인공물 그림 띠(높이 가운데·폭) */
const FRIEZE_Y = 4.15;
const FRIEZE_H = 0.9;
/** 천장 보 x */
const BEAM_X = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18];

const ZONES: { key: 'A' | 'B' | 'C'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_END, color: C_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 보 + 매단 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'mn:ceiling';
  c.kit.root.add(ceil);
  const yb = H - 0.3;
  for (const x of BEAM_X) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, D - 0.2), c.M.woodDark);
    b.position.set(x, yb, 0);
    ceil.add(b);
  }
  for (const z of [-7, 0, 7]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.16, 0.14), c.M.wood);
    b.position.set(0, yb - 0.25, z);
    ceil.add(b);
  }
  // 매단 등(토기빛 갓 + 전구) — 통로 위 두 줄
  const bulb = c.P.get('mn:bulb', () => new THREE.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xfff2dc, emissiveIntensity: c.bright ? 2.2 : 3.6 }));
  for (let x = -16; x <= 16; x += 4) {
    for (const z of [-2.0, 2.0]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yb - 4.9, 4), c.M.black);
      wire.position.set(x, (yb + 4.9) / 2, z);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 14, 1, true), c.M.terra);
      hat.position.set(x, 4.85, z);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), bulb);
      b.position.set(x, 4.76, z);
      ceil.add(wire, hat, b);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [k, x] of [
      [220, -17],
      [300, -10],
      [320, 1],
      [300, 10],
      [260, 17]
    ] as const) {
      const p = new THREE.PointLight(0xffe2b8, k * 0.45, 0, 1.4);
      p.position.set(x, 4.2, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

/** 천장 구역 표지(통로 위에 매단 판, 양면) — 한 텍스처·한 메시 */
function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * 4, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#2a1d12';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f1e4';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'mn:signs:ceiling';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.35;
  const top = H - 0.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 - 1.2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.6, 0.9);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (4 - 1 - i + uv.getY(k)) / 4);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 3.66), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.5, 1.5]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.48), 4), c.M.black);
      w.position.set(sx, (top + sy + 0.48) / 2, dz);
      frame.add(w);
    }
  });
  void n;
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.92 })));
}

// ───────── 바닥: 흙빛 타일 + 구역 색 테두리 + 통로 화살표 + 두 갈래 길 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 타일(0.5 m 네모, 줄눈)
    const tp = 0.5 * PX;
    for (let ix = 0; ix * tp < W * PX; ix++) {
      for (let iz = 0; iz * tp < D * PX; iz++) {
        const v = 0.9 + r() * 0.14;
        const base = b ? [206, 160, 122] : [96, 68, 50];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(ix * tp, iz * tp, tp, tp);
      }
    }
    g.fillStyle = b ? 'rgba(110,70,40,.35)' : 'rgba(0,0,0,.45)';
    for (let x = 0; x < W * PX; x += tp) g.fillRect(x, 0, 1.5, D * PX);
    for (let z = 0; z < D * PX; z += tp) g.fillRect(0, z, W * PX, 1.5);
    // 들어가는 곳(옅은 판)
    g.fillStyle = css(MN_2);
    g.globalAlpha = b ? 0.25 : 0.07;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'C' ? 8 : 30);
      for (const [za, zb] of [
        [-10.2, -AISLE - 0.25],
        [AISLE + 0.25, 10.2]
      ] as const) {
        g.globalAlpha = b ? 0.12 : 0.08;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 30);
        g.fill();
        g.globalAlpha = b ? 0.7 : 0.5;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0 + 8, toZ(za) + 8, x1 - x0 - 16, toZ(zb) - toZ(za) - 16, 26);
        g.stroke();
      }
    }
    // 가운데 통로(옅은 길 + 가장자리 줄)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 1.8);
    g.globalAlpha = b ? 0.25 : 0.16;
    g.fillStyle = b ? '#f6e6cf' : '#c9a878';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.75 : 0.6;
    g.fillStyle = b ? '#7a5a40' : '#2b2622';
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 둘째 구역: 통로에서 ★ 탁자로 가는 길이 두 갈래로 나뉜다(왼쪽 파랑 과학, 오른쪽 주황 기술)
    {
      const fx = toX(SORT_X);
      const z0 = toZ(-AISLE + 0.1);
      const zf = toZ(-3.2);
      const z1 = toZ(-4.4);
      const w = 0.42 * PX;
      g.globalAlpha = b ? 0.55 : 0.45;
      g.fillStyle = b ? '#8a7a68' : '#5a4e44';
      g.fillRect(fx - w / 2, zf, w, z0 - zf);
      for (const [dx, col] of [
        [-1.4, SCI],
        [1.4, TECH]
      ] as const) {
        g.globalAlpha = b ? 0.75 : 0.6;
        g.strokeStyle = css(col);
        g.lineWidth = w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(fx, zf);
        g.quadraticCurveTo(fx + dx * PX * 0.2, z1 + (zf - z1) * 0.2, fx + dx * PX, z1);
        g.stroke();
      }
      g.globalAlpha = b ? 0.95 : 0.85;
      g.font = `900 ${Math.round(0.24 * PX)}px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillStyle = b ? '#1f4a7a' : '#a8cdf4';
      g.textAlign = 'right';
      g.fillText(T.paths.sci, fx - 0.45 * PX, toZ(-3.0));
      g.fillStyle = b ? '#8a4a10' : '#f4c08a';
      g.textAlign = 'left';
      g.fillText(T.paths.tech, fx + 0.45 * PX, toZ(-3.0));
    }
    // 「그래서 → 다음」 화살표(통로 가운데, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.6; x < X_END - 2.2; x += 3.2) {
      if ([X_A, X_B, X_C].some((bx) => Math.abs(x - bx) < 1.2)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.2)]);
    }
    g.globalAlpha = b ? 0.9 : 0.75;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.5 * PX;
      const w = 0.34 * PX;
      g.fillStyle = b ? '#8a4a1a' : '#e8a870';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (label) {
        g.font = `800 ${Math.round(0.25 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.8 : 0.7, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'mn:floorTiles';
  c.kit.root.add(m);
}

// ───────── 주제 띠 셋(공용 yearBand, 연도 없음) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 0.95, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 토기빛 띠 + 회벽 + 인공물 그림 띠 ─────────

/** 인공물 그림 한 벌(가로 7칸): 돌 도구 · 토기 · 바퀴 · 등잔 · 전구 · 카메라 · 손전화 — 글 없는 실루엣 */
function friezeTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(1792, 256, (g) => {
    g.fillStyle = bright ? '#efe2cc' : '#3a2e24';
    g.fillRect(0, 0, 1792, 256);
    g.fillStyle = css(MN_COLOR);
    g.fillRect(0, 0, 1792, 10);
    g.fillRect(0, 246, 1792, 10);
    const ink = bright ? '#7a4424' : '#e8b88a';
    g.fillStyle = ink;
    g.strokeStyle = ink;
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const cell = 256;
    const cx = (i: number): number => i * cell + cell / 2;
    const cy = 132;
    // 0 돌 도구(떼어 낸 날)
    g.beginPath();
    g.moveTo(cx(0) - 50, cy + 60);
    g.lineTo(cx(0) - 20, cy - 70);
    g.lineTo(cx(0) + 40, cy - 40);
    g.lineTo(cx(0) + 55, cy + 50);
    g.closePath();
    g.fill();
    // 1 토기(배 부른 그릇)
    g.beginPath();
    g.moveTo(cx(1) - 30, cy - 70);
    g.lineTo(cx(1) + 30, cy - 70);
    g.quadraticCurveTo(cx(1) + 80, cy, cx(1) + 10, cy + 70);
    g.lineTo(cx(1) - 10, cy + 70);
    g.quadraticCurveTo(cx(1) - 80, cy, cx(1) - 30, cy - 70);
    g.fill();
    // 2 바퀴
    g.beginPath();
    g.arc(cx(2), cy, 66, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      g.beginPath();
      g.moveTo(cx(2) - Math.cos(a) * 62, cy - Math.sin(a) * 62);
      g.lineTo(cx(2) + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      g.stroke();
    }
    // 3 등잔(접시 + 불꽃)
    g.beginPath();
    g.ellipse(cx(3), cy + 40, 70, 24, 0, 0, Math.PI);
    g.fill();
    g.beginPath();
    g.moveTo(cx(3) + 30, cy + 30);
    g.quadraticCurveTo(cx(3) + 50, cy - 20, cx(3) + 36, cy - 60);
    g.quadraticCurveTo(cx(3) + 14, cy - 20, cx(3) + 30, cy + 30);
    g.fill();
    // 4 전구
    g.beginPath();
    g.arc(cx(4), cy - 20, 52, Math.PI * 0.8, Math.PI * 2.2);
    g.lineTo(cx(4) + 22, cy + 46);
    g.lineTo(cx(4) - 22, cy + 46);
    g.closePath();
    g.stroke();
    g.fillRect(cx(4) - 24, cy + 52, 48, 24);
    // 5 카메라
    roundRect(g, cx(5) - 76, cy - 44, 152, 100, 14);
    g.fill();
    g.fillRect(cx(5) - 40, cy - 64, 50, 22);
    g.fillStyle = bright ? '#efe2cc' : '#3a2e24';
    g.beginPath();
    g.arc(cx(5) + 6, cy + 6, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = ink;
    g.beginPath();
    g.arc(cx(5) + 6, cy + 6, 18, 0, Math.PI * 2);
    g.fill();
    // 6 손전화
    roundRect(g, cx(6) - 40, cy - 78, 80, 156, 16);
    g.fill();
    g.fillStyle = bright ? '#efe2cc' : '#3a2e24';
    roundRect(g, cx(6) - 30, cy - 62, 60, 118, 6);
    g.fill();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const terra = c.M.terra;
  const plaster = c.P.get('mn:plasterWall', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf3ece0 : 0x6f6a62, roughness: 0.95 }));
  const tg: THREE.BufferGeometry[] = [];
  const pg: THREE.BufferGeometry[] = [];
  const fg: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  // 북·남 벽(한 판씩)
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(tg, W - 0.1, TERRA_H, 1, 1, rot, 0, TERRA_H / 2, z);
    put(pg, W - 0.1, H - TERRA_H, 1, 1, rot, 0, TERRA_H + (H - TERRA_H) / 2, s * (D / 2 - 0.04));
    put(fg, W - 0.4, FRIEZE_H, (FRIEZE_H * 1792) / 256, FRIEZE_H, rot, 0, FRIEZE_Y, s * (D / 2 - 0.06));
  }
  // 서·동 벽(문 양옆)
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(tg, len, TERRA_H, 1, 1, rot, sx * (W / 2 - 0.045), TERRA_H / 2, s * (2.2 + len / 2));
      put(pg, len, H - TERRA_H, 1, 1, rot, sx * (W / 2 - 0.04), TERRA_H + (H - TERRA_H) / 2, s * (2.2 + len / 2));
    }
  }
  const tm = new THREE.Mesh(mergeGeometries(tg, false)!, terra);
  tm.name = 'mn:terraWall';
  const pm = new THREE.Mesh(mergeGeometries(pg, false)!, plaster);
  pm.name = 'mn:plaster';
  c.statics.add(tm, pm);
  const friezeMat = c.P.get('mn:frieze', () => new THREE.MeshStandardMaterial({ map: friezeTexture(c.bright), roughness: 0.95, metalness: 0 }));
  const fm = new THREE.Mesh(mergeGeometries(fg, false)!, friezeMat);
  fm.name = 'mn:frieze';
  c.kit.root.add(fm);
  // 걸레받이(나무)와 토기 띠 위 나무 돌림띠
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.14, 0.08), c.M.woodDark);
    sk.position.set(0, 0.07, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.07, 0.1), c.M.wood);
    ledge.position.set(0, TERRA_H + 0.03, z);
    g.add(sk, ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, len), c.M.wood);
      ledge.position.set(sx * (W / 2 - 0.06), TERRA_H + 0.03, s * (2.2 + len / 2));
      g.add(ledge);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 그림 띠 제목(북쪽 벽, 들어가는 곳 가까이) + 서쪽 벽 관 이름 판
  const t = tagSheet(
    [
      { text: T.frieze, pos: [-10, FRIEZE_Y + FRIEZE_H / 2 + 0.2, -D / 2 + 0.08], yaw: 0, color: MN_COLOR },
      { text: T.frieze, pos: [10, FRIEZE_Y + FRIEZE_H / 2 + 0.2, D / 2 - 0.08], yaw: Math.PI, color: MN_COLOR },
      { text: T.name, pos: [-W / 2 + 0.08, 3.1, -5.2], yaw: Math.PI / 2, color: MN_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.1, 6.4], yaw: Math.PI / 2, color: MN_COLOR }
    ],
    0.17
  );
  t.name = 'mn:wallTags';
  c.kit.root.add(t);
}

// ───────── 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const col = c.kit.collider;
  const r = rng(31);
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
  };
  const pot = (x: number, y: number, z: number, s: number): void => {
    const prof = [
      [0, 0],
      [0.32, 0.02],
      [0.5, 0.35],
      [0.46, 0.7],
      [0.3, 0.92],
      [0.34, 1.0]
    ].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
    add(new THREE.Mesh(new THREE.LatheGeometry(prof, 16), M.pot), x, y, z);
  };
  // 토기 선반(첫째 구역 남쪽 벽 앞)
  {
    const [x, z] = [-14.6, 10.3];
    for (const dx of [-0.9, 0.9]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.38), M.woodDark), x + dx, 0.75, z);
    for (const y of [0.35, 0.85, 1.35]) add(new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.04, 0.4), M.wood), x, y, z);
    for (let i = 0; i < 4; i++) pot(x - 0.6 + i * 0.4, 0.37, z, 0.26 + r() * 0.06);
    for (let i = 0; i < 3; i++) pot(x - 0.45 + i * 0.45, 0.87, z, 0.22 + r() * 0.06);
    col.addBox(x, z, 1.0, 0.3);
  }
  // 돌 더미(첫째 구역 북쪽 벽 앞)
  {
    const [x, z] = [-9.8, -10.2];
    for (let i = 0; i < 7; i++) {
      const s = 0.14 + r() * 0.12;
      add(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.stone), x - 0.5 + r() * 1.0, s * 0.7, z + (r() - 0.5) * 0.4, r() * 3, r() * 3, 0);
    }
    col.addBox(x, z, 0.7, 0.35);
  }
  // 책 상자(셋째 구역 남쪽 동쪽 끝)
  {
    const [x, z] = [17.6, 10.1];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.5), M.woodLight), x, 0.3, z);
    const cols = [M.sci, M.tech, M.good, M.bad, M.paper];
    for (let i = 0; i < 9; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.24), cols[i % cols.length]!), x - 0.36 + i * 0.09, 0.75, z, 0, 0, (r() - 0.5) * 0.1);
    col.addBox(x, z, 0.6, 0.35);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 패널 받침(두 다리) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.6, 0.09), c.M.woodDark);
    post.position.set(px, 1.3, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.iron);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function gates(c: Ctx): void {
  const gz = 9.3;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.5);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.4, y: 1.55, ratio: 0.78 });
  }
}

// ───────── 들어가는 글(들어가는 곳 북쪽, 들어서는 자리 쪽으로 비스듬히) ─────────

function entrance(c: Ctx): void {
  const [x, z] = [-17.2, -5.6];
  // 앞면이 들어서는 자리(서쪽 문 앞)와 통로 쪽(남동)을 함께 보게 조금 돌린다
  const rot = -0.35;
  for (const s of [-1, 1]) {
    const px = x + Math.cos(rot) * 1.3 * s;
    const pz = z - Math.sin(rot) * 1.3 * s;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.woodDark);
    post.position.set(px, 1.35, pz);
    c.statics.add(post);
  }
  c.kit.collider.addCircle(x, z, 1.0);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: MN_COLOR, pos: [x + Math.sin(rot) * 0.07, z + Math.cos(rot) * 0.07], rotY: rot, width: 2.5, y: 1.6, ratio: 0.95 });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isSocHallOpen('change');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x2a8a76, pos: [W / 2 - OFF, -5.6], rotY: -Math.PI / 2, width: 2.7, y: 1.95, ratio: 0.74 });
}
