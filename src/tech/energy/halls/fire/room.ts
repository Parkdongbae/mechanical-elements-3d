// 불에서 전기까지의 관 방 꾸밈: 붉은 벽돌 기관실 — 벽돌 벽, 쇠 기둥, 천장 쇠 보(묶음 'fire:ceiling' — 위에서 내려다볼 때 숨긴다), 천장에 매단 구역 표지,
// 돌 바닥(구역 색 구획·가운데 길·「그래서 → 다음」 화살표·발전기 마당), 구역 띠 넷(연도 + 띠 글), 구역 입구 패널 넷, 들어가는 글·관람 순서 지도,
// 벽 판 셋(1차·2차 에너지 / 장치마다 꼴 바뀜 / 전기를 만드는 세 갈래), 나가는 길 패널, 이름 없는 소품,
// 그리고 북쪽 벽 위 「에너지가 바뀌는 길」: 흐르는 물 → 물레방아 → 축 → 발전기 → 전선 → 전구(로비의 띠와 같은 이야기가 관 안에서 끝까지 이어진다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, TagBag, canvasTex, tagSheet, ibeamGeo, light, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, FIRE_COLOR, FIRE_2 } from './common';
import { TEXT, fill } from './data';
import { FlowDots, LampSet, type Pt, boxG, cylG, mergeGeos, rodG, spokeWheelG, tubeG } from './kit';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, BEAM_Y, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isEnergyHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥 x(북·남 벽 앞) */
const PIL_X = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
const NEXT_COLOR = 0x3f9a4c;

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  const road = energyRoad(c);
  return { stations: 0, update: road, dispose() {} };
}

// ───────── 벽돌 무늬 ─────────

/** 벽돌 그림(가로 8장 × 세로 16줄 = 2 m × 1.28 m) */
function brickTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(1024, 1024, (g) => {
    g.fillStyle = bright ? '#d9cbb8' : '#4a4038';
    g.fillRect(0, 0, 1024, 1024);
    const r = rng(29);
    const base = bright ? [186, 108, 78] : [104, 56, 40];
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        const v = (r() - 0.5) * (bright ? 34 : 22);
        const x = i * 128 + (j % 2 ? 64 : 0);
        g.fillStyle = `rgb(${base[0]! + v},${base[1]! + v * 0.8},${base[2]! + v * 0.7})`;
        for (const dx of i === -1 ? [x, x + 1024] : [x]) g.fillRect(dx + 3, j * 64 + 3, 122, 58);
      }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,230,200,.07)' : 'rgba(30,10,0,.09)';
      g.fillRect(r() * 1024, r() * 1024, 2 + r() * 6, 1 + r() * 4);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function wallPlane(len: number, h: number, ux: number, uy: number, v0 = 0): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), v0 + uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'fire:ceiling';
  c.kit.root.add(ceil);
  const cm = c.P.get('ef:ceilSlab', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9e2d6 : 0x3a3632, roughness: 0.95, side: THREE.DoubleSide }));
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), cm);
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  ceil.add(slab);
  const geos: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) {
    const g = ibeamGeo(D - 0.2, 0.5, 0.26);
    g.rotateY(Math.PI / 2);
    g.translate(x, BEAM_Y + 0.25, 0);
    geos.push(g);
  }
  for (const z of [-7, 0, 7]) {
    const g = ibeamGeo(W - 0.2, 0.3, 0.16);
    g.translate(0, BEAM_Y + 0.65, z);
    geos.push(g);
  }
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.iron));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 6) for (const z of [-4.6, 4.6]) lampG.push(boxG(2.0, 0.06, 0.2, x, BEAM_Y + 0.02, z));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'fire:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const [x, k] of [
      [-23, 200],
      [-15, 280],
      [-7, 280],
      [1, 280],
      [9, 290],
      [17, 280],
      [23, 230]
    ] as const) {
      const p = new THREE.PointLight(0xffe2bc, k * 0.42, 0, 1.4);
      p.position.set(x, 5.9, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
  // 발전기 마당을 비추는 등 하나(전시대마다 따로 달지 않는다)
  light(c, [YARD_X, 5.6, YARD_FRONT + 2.4], [YARD_X, 1.0, -9.6], { intensity: 95, angle: 0.55 });
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#231c18';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fbf4ec';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'fire:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.3;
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
    back.push(boxG(0.04, 1.06, 4.06, sx, sy, 0));
    for (const dz of [-1.7, 1.7]) back.push(rodG([sx, sy + 0.5, dz], [sx, BEAM_Y + 0.55, dz], 0.012, 4));
  });
  grp.add(new THREE.Mesh(mergeGeos(back), c.M.iron));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 네모난 돌판(2 m)
    for (let i = 0; i < W / 2; i++)
      for (let j = 0; j < D / 2; j++) {
        g.globalAlpha = b ? 0.1 + r() * 0.12 : 0.05 + r() * 0.08;
        g.fillStyle = r() > 0.5 ? '#a2978a' : '#d2c7b8';
        g.fillRect(i * 2 * PX + 1, j * 2 * PX + 1, 2 * PX - 2, 2 * PX - 2);
      }
    g.globalAlpha = b ? 0.3 : 0.22;
    g.strokeStyle = b ? '#7a6f62' : '#c9bfb0';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 2) {
      g.beginPath();
      g.moveTo(x * PX, 0);
      g.lineTo(x * PX, D * PX);
      g.stroke();
    }
    for (let z = 0; z <= D; z += 2) {
      g.beginPath();
      g.moveTo(0, z * PX);
      g.lineTo(W * PX, z * PX);
      g.stroke();
    }
    g.fillStyle = css(FIRE_2);
    g.globalAlpha = b ? 0.3 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.5 : 0.3;
    g.fillStyle = b ? '#efe7da' : '#6a625a';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(FIRE_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#4a3b30' : '#f4ede4';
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
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 3.5)) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 발전기 마당 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.25 : 0.16;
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
  m.name = 'fire:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 벽돌 + 쇠 기둥 ─────────

function walls(c: Ctx): void {
  const bm = c.P.get('ef:wallBrick', () => new THREE.MeshStandardMaterial({ map: brickTexture(c.bright), roughness: 0.92, metalness: 0 }));
  const gs: THREE.BufferGeometry[] = [];
  const base = 0.4;
  const put = (len: number, h: number, rot: number, x: number, y0: number, z: number): void => {
    const geo = wallPlane(len, h, 2.6, 1.7, y0 / 1.7);
    geo.rotateY(rot);
    geo.translate(x, y0 + h / 2, z);
    gs.push(geo);
  };
  const top = H - 0.02;
  const skirt: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    put(W - 0.1, top - base, s > 0 ? Math.PI : 0, 0, base, s * (HALF - 0.045));
    skirt.push(boxG(W - 0.1, base, 0.1, 0, base / 2, s * (HALF - 0.05)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      put(len, top - base, rot, xw, base, s * (2.2 + len / 2));
      skirt.push(boxG(0.1, base, len, sx * (W / 2 - 0.05), base / 2, s * (2.2 + len / 2)));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0);
  }
  const wm = new THREE.Mesh(mergeGeos(gs), bm);
  c.statics.add(wm, new THREE.Mesh(mergeGeos(skirt), c.M.stoneDark));
  // 둥근 쇠 기둥(받침 + 몸통 + 머리)
  const col: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (const x of PIL_X) {
      const z = s * (HALF - 0.32);
      col.push(cylG(0.13, BEAM_Y - 0.5, 'y', x, BEAM_Y / 2, z, 16), cylG(0.24, 0.3, 'y', x, 0.15, z, 16), cylG(0.2, 0.1, 'y', x, 0.36, z, 16), cylG(0.26, 0.24, 'y', x, BEAM_Y - 0.12, z, 16, 0.14));
      c.kit.collider.addBox(x, z, 0.26, 0.26);
    }
  c.statics.add(new THREE.Mesh(mergeGeos(col), c.M.iron));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.6], yaw: Math.PI / 2, color: FIRE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: FIRE_COLOR }
    ],
    0.16
  );
  t.name = 'fire:entryTags';
  c.kit.root.add(t);
}

// ───────── 북쪽 벽 위 「에너지가 바뀌는 길」 ─────────

function energyRoad(c: Ctx): (dt: number, t: number) => void {
  const M = c.M;
  const Y = 4.75;
  const Z = -HALF + 1.15;
  const WX = -13.8;
  const R = 0.85;
  const GX = 2.4;
  const root = c.kit.root;
  // 벽에서 나온 물길(바퀴 위로 물을 붓는다)과 아래 물받이
  const iron: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [
    boxG(0.7, 0.05, 1.05, WX, Y + R + 0.1, -HALF + 0.6),
    boxG(0.05, 0.2, 1.05, WX - 0.33, Y + R + 0.2, -HALF + 0.6),
    boxG(0.05, 0.2, 1.05, WX + 0.33, Y + R + 0.2, -HALF + 0.6),
    boxG(0.9, 0.05, 2.0, WX, Y - R - 0.32, -HALF + 1.05),
    boxG(0.05, 0.22, 2.0, WX - 0.43, Y - R - 0.22, -HALF + 1.05),
    boxG(0.05, 0.22, 2.0, WX + 0.43, Y - R - 0.22, -HALF + 1.05),
    boxG(0.9, 0.22, 0.05, WX, Y - R - 0.22, -HALF + 2.05)
  ];
  // 축 받침(벽에서 나온 팔)
  for (const x of [WX - 0.62, WX + 0.62, -9, -5.0, -1.0]) {
    iron.push(rodG([x, Y, Z], [x, Y, -HALF + 0.05], 0.035, 8), rodG([x, Y - 0.45, -HALF + 0.05], [x, Y - 0.03, Z + 0.02], 0.025, 8), cylG(0.09, 0.09, 'x', x, Y, Z, 16));
  }
  // 발전기: 둥근 몸 + 받침 선반
  iron.push(cylG(0.42, 0.75, 'x', GX, Y, Z, 32), cylG(0.2, 0.95, 'x', GX, Y, Z, 20), boxG(1.1, 0.08, 1.2, GX, Y - 0.5, -HALF + 0.65), boxG(0.7, 0.16, 0.5, GX, Y - 0.4, Z), rodG([GX - 0.4, Y - 1.1, -HALF + 0.05], [GX - 0.4, Y - 0.52, Z + 0.2], 0.03), rodG([GX + 0.4, Y - 1.1, -HALF + 0.05], [GX + 0.4, Y - 0.52, Z + 0.2], 0.03));
  const copper: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    copper.push(boxG(0.8, 0.05, 0.16, GX, Y, Z).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(0, Y, Z).multiply(new THREE.Matrix4().makeRotationX(a)).multiply(new THREE.Matrix4().makeTranslation(0, -Y + 0.42, -Z))));
  }
  // 전선: 벽 앞 애자에 걸쳐 넷째 구역까지, 전구 다섯
  const wireY = Y + 0.15;
  const ins = [4.6, 7.6, 10.6, 13.6];
  const bulbsX = [15.6, 17.2, 18.8, 20.4, 22.0];
  const wirePts: Pt[] = [[GX, Y + 0.44, Z], [3.4, wireY + 0.25, Z]];
  for (let i = 0; i < ins.length; i++) {
    const x = ins[i]!;
    wirePts.push([x, wireY, Z]);
    if (i < ins.length - 1) wirePts.push([x + 1.5, wireY - 0.16, Z]);
  }
  wirePts.push([14.6, wireY - 0.08, Z]);
  for (const x of bulbsX) wirePts.push([x, wireY, Z]);
  // 전선은 두 가닥(발전기에서 나가 전구를 거쳐 되돌아오는 닫힌 길) — 전구마다 두 가닥에서 한 줄씩 내려온다
  const GAP = 0.09;
  const line = (k: number): Pt[] => wirePts.map(([x, y, z]) => [x, y, z + k * GAP]);
  const wire = [tubeG(line(-1), 0.02, 160, 0.4), tubeG(line(1), 0.02, 160, 0.4)];
  for (const x of bulbsX) wire.push(...[-1, 1].map((k) => rodG([x, wireY, Z + k * GAP], [x, wireY - 0.3, Z + k * 0.025], 0.014)), cylG(0.05, 0.1, 'y', x, wireY - 0.34, Z, 14));
  copper.push(...wire);
  const white: THREE.BufferGeometry[] = [];
  for (const x of [...ins, ...bulbsX]) {
    // 받침 팔은 전구 줄과 겹치지 않게 왼쪽으로 조금 비켜 둔다
    const ax = bulbsX.includes(x) ? x - 0.12 : x;
    iron.push(rodG([ax, wireY - 0.12, -HALF + 0.05], [ax, wireY - 0.12, Z + GAP + 0.05], 0.02));
    for (const k of [-1, 1]) white.push(cylG(0.045, 0.09, 'y', ax, wireY - 0.06, Z + k * GAP, 14), cylG(0.06, 0.025, 'y', ax, wireY - 0.08, Z + k * GAP, 14));
  }
  c.statics.add(new THREE.Mesh(mergeGeos(iron), M.iron), new THREE.Mesh(mergeGeos(wood), M.wood), new THREE.Mesh(mergeGeos(copper), M.copper), new THREE.Mesh(mergeGeos(white), M.paper));

  // 도는 것: 물레방아 + 축(발전기까지) — 한 덩어리로 같은 빠르기
  const rot: THREE.BufferGeometry[] = [cylG(0.05, GX - WX + 0.5, 'x', (GX - WX) / 2 - 0.25, 0, 0, 14)];
  for (const dx of [-0.24, 0.24]) {
    const w = spokeWheelG(R - 0.08, 0.03, 8, 0.02, 0.1, 0.08);
    w.rotateY(Math.PI / 2);
    w.translate(dx, 0, 0);
    rot.push(w);
  }
  for (let i = 0; i < 14; i++) {
    const p = boxG(0.52, 0.2, 0.025, 0, R - 0.1, 0);
    p.rotateX((i / 14) * Math.PI * 2 + 0.3);
    rot.push(p);
  }
  // 축 이음(돌고 있는 것이 보이게 네모난 이음쇠와 볼트)
  for (const x of [-11.4, -7, -3, 0.8]) for (let k = 0; k < 4; k++) rot.push(boxG(0.16, 0.05, 0.05, x - WX, 0.075, 0).applyMatrix4(new THREE.Matrix4().makeRotationX((k * Math.PI) / 2)));
  const spin = new THREE.Mesh(mergeGeos(rot), M.woodDark);
  spin.position.set(WX, Y, Z);
  const water = new FlowDots(
    [
      [WX, Y + R + 0.18, -HALF + 0.12],
      [WX, Y + R + 0.18, Z],
      [WX, Y + R * 0.75, Z + R * 0.72],
      [WX, Y, Z + R + 0.05],
      [WX, Y - R * 0.8, Z + R * 0.72],
      [WX, Y - R - 0.24, Z + 0.4],
      [WX, Y - R - 0.24, -HALF + 0.12]
    ],
    26,
    0.065,
    M.water
  );
  const stream = new THREE.Mesh(mergeGeos([boxG(0.6, 0.09, 1.0, WX, Y + R + 0.17, -HALF + 0.6), boxG(0.8, 0.08, 1.95, WX, Y - R - 0.26, -HALF + 1.03)]), M.water);
  const dots = new FlowDots(line(1), 30, 0.045, M.elec);
  const bulbs = new LampSet(
    bulbsX.map((x) => [x, wireY - 0.5, Z] as Pt),
    new THREE.SphereGeometry(0.13, 18, 14),
    0x55524c,
    0xffe7a0
  );
  root.add(spin, water.mesh, stream, dots.mesh, bulbs.mesh);
  const bag = new TagBag(0.15);
  const R0 = T.road;
  const tz = Z + 0.5;
  bag.add(R0.title, [-9.0, Y + 0.85, Z], { color: FIRE_COLOR });
  bag.add(R0.water, [WX - 1.35, Y + R + 0.25, tz], { color: 0x4aa0d8 });
  bag.add(R0.wheel, [WX + 1.35, Y - 0.55, tz + 0.2], { color: 0x5cb85a });
  bag.add(R0.shaft, [-5.0, Y + 0.32, Z + 0.1], { color: 0x5cb85a });
  bag.add(R0.gen, [GX, Y + 0.85, Z + 0.1], { color: C_COLOR });
  bag.add(R0.wire, [9.1, Y + 0.45, Z + 0.1], { color: C_COLOR });
  bag.add(R0.bulb, [18.8, Y + 0.55, Z + 0.1], { color: C_COLOR });
  bag.flush(root, 'fire:roadTags');
  for (let i = 0; i < 5; i++) bulbs.set(i, 1);
  return (dt) => {
    const d = Math.min(dt, 0.1);
    spin.rotation.x += 1.1 * d;
    water.update(d, 1.0);
    dots.update(d, 1.6);
  };
}

// ───────── 소품(이름표 없음) ─────────

function props(c: Ctx): void {
  const M = c.M;
  const r = rng(37);
  // 장작 더미(첫째 구역 남쪽 벽)
  const logs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 9 - k; i++) logs.push(cylG(0.11, 1.0, 'z', -20.9 + (i - (8 - k) / 2) * 0.23, 0.11 + k * 0.2, 11.2, 10));
  c.statics.add(new THREE.Mesh(mergeGeos(logs), M.wood));
  c.kit.collider.addBox(-20.9, 11.2, 1.15, 0.6);
  // 석탄 수레(둘째 구역 북쪽 벽)
  const cart: THREE.BufferGeometry[] = [boxG(1.3, 0.05, 0.8, -4.6, 0.36, -11.0), boxG(1.3, 0.45, 0.05, -4.6, 0.58, -10.6), boxG(1.3, 0.45, 0.05, -4.6, 0.58, -11.4), boxG(0.05, 0.45, 0.8, -5.25, 0.58, -11.0), boxG(0.05, 0.45, 0.8, -3.95, 0.58, -11.0)];
  for (const x of [-5.0, -4.2]) for (const z of [-10.56, -11.44]) cart.push(cylG(0.18, 0.06, 'z', x, 0.18, z, 18));
  c.statics.add(new THREE.Mesh(mergeGeos(cart), M.iron));
  const coal: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) {
    const g = new THREE.IcosahedronGeometry(0.1 + r() * 0.05, 0);
    g.rotateX(r() * 3);
    g.rotateY(r() * 3);
    const a = r() * Math.PI * 2;
    const q = Math.sqrt(r());
    g.translate(-4.6 + Math.cos(a) * q * 0.55, 0.8 + (1 - q) * 0.16, -11.0 + Math.sin(a) * q * 0.32);
    coal.push(g);
  }
  c.statics.add(new THREE.Mesh(mergeGeos(coal), M.coal));
  c.kit.collider.addBox(-4.6, -11.0, 0.8, 0.6);
  // 전선 얼레(셋째 구역 남쪽 벽)
  c.statics.add(new THREE.Mesh(mergeGeos([cylG(0.55, 0.06, 'z', 4.6, 0.55, 11.5, 28), cylG(0.55, 0.06, 'z', 4.6, 0.55, 10.9, 28)]), M.wood));
  c.statics.add(new THREE.Mesh(cylG(0.4, 0.56, 'z', 4.6, 0.55, 11.2, 28), M.copper));
  c.kit.collider.addBox(4.6, 11.2, 0.6, 0.45);
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    c.statics.add(new THREE.Mesh(boxG(0.08, 2.7, 0.08, x, 1.35, pz), c.M.iron), new THREE.Mesh(boxG(0.6, 0.08, 0.16, x, 0.04, pz), c.M.stoneDark));
  }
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
  const x = -20.7;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: FIRE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: FIRE_COLOR,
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
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#14100c';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 18;
        const words = T.zones[zz.key].t.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
        let fs = 26;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && Math.max(...lines.map((l) => g.measureText(l).width)) > colW) g.font = `800 ${--fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (lines.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[zz.key].k, cx, gy + gh / 2 + 38);
      });
    }
  });
}

// ───────── 벽 판 ─────────

function rowsDraw(rows: [string, string][], color: number, split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(70, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f6f2ec';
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

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF + 0.05;
  const sz = D / 2 - OFF - 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, z: number, split: number): void => {
    k.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: 3.0, y: 2.15, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.kinds, A_COLOR, -15.8, nz, 0.42);
  put(T.change, B_COLOR, -8.9, nz, 0.3);
  put(T.ways, C_COLOR, 14.0, sz, 0.48);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isEnergyHallOpen('renew');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : FIRE_COLOR, pos: [W / 2 - OFF - 0.05, 5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
