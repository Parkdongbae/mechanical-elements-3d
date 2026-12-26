// 되먹임과 제어의 관 방 꾸밈 — 강철과 전구의 공장: 파란 강철판 징두리벽과 옅은 골판 벽, I 모양 강철 기둥, 톱날 지붕(비스듬한 판 + 세로 채광창)과 강철 트러스(묶음 'ctrl:ceiling' — 위에서 내려다볼 때 숨긴다),
// 종 모양 갓을 씌운 전구 두 줄, 벽에 건 큰 둥근 계기(숫자 없음)와 표시 전구 줄, 첫째·둘째 구역 경계의 쇠 문틀, 매단 구역 표지,
// 강철판 바닥(구역 색 · 가운데 길에 차가 따라가는 듯한 굵은 검은 선과 화살표 · 길 마당), 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CTRL_COLOR, CTRL_2 } from './common';
import { TEXT as T, LOOP3, fill } from './data';
import { drawLoop } from './kit';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, VALLEY, RIDGE, BAY, SLOPE_W, roofY, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, PORTAL_X, PORTAL_IN, YARD_X, YARD_FRONT, YARD_BACK, YARD_W, DOOR_LOBBY_Z } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isRobotHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
/** 강철 기둥 x(벽 패널·계기·마당을 피한 자리) */
const COL_X = [-20, -16, -8, -4, 2.9, 14.2, 20];
/** 북쪽 벽 패널 x */
const PANEL_X = [-12.7, -2.1, 5.0];
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Part {
  roof(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    const b = T.bands[z.key];
    c.kit.root.add(yearBand({ x: z.x0, length: z.x0 === PORTAL_X ? PORTAL_IN * 2 - 0.4 : D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  gauges(c);
  portal(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-12.7, -6.8],
    [-12.6, 6.6],
    [0.4, -6.8],
    [-0.9, 6.6],
    [18.8, -6.8],
    [8.6, 6.6],
    [18.8, 6.6]
  ] as const)
    light(c, [x, 5.0, z * 0.32], [x, 0.9, z], { intensity: 140, angle: x === -12.7 ? 0.86 : 0.66, color: 0xfff4e4, hang: roofY(x) });
  return {};
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
const bx = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 톱날 지붕 + 트러스 + 전구 ─────────

function roof(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'ctrl:ceiling';
  c.kit.root.add(ceil);
  const slope: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const quad = (a: [number, number], b: [number, number]): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    const p = [a[0], a[1], -HALF, b[0], b[1], -HALF, b[0], b[1], HALF, a[0], a[1], HALF];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 6, 0, 6], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return g;
  };
  for (let x = -W / 2; x < W / 2 - 0.1; x += BAY) {
    slope.push(quad([x, VALLEY], [x + SLOPE_W, RIDGE]));
    glass.push(quad([x + SLOPE_W, RIDGE], [x + BAY, VALLEY]));
    // 채광창 살과 골 홈통
    for (let z = -HALF + 1.5; z < HALF; z += 3) {
      const a = Math.atan2(RIDGE - VALLEY, BAY - SLOPE_W);
      steel.push(new THREE.BoxGeometry(0.05, Math.hypot(RIDGE - VALLEY, BAY - SLOPE_W), 0.05).rotateZ(Math.PI / 2 - a).translate(x + (SLOPE_W + BAY) / 2 - 0.03, (RIDGE + VALLEY) / 2, z));
    }
    if (x > -W / 2 + 0.1) steel.push(bx(0.16, 0.14, D - 0.1, x, VALLEY - 0.08, 0));
    steel.push(bx(0.08, 0.1, D - 0.1, x + SLOPE_W, RIDGE - 0.06, 0));
  }
  // 앞뒤로 가로지르는 트러스 네 줄(기둥 머리 높이)
  for (const z of [-7.6, -2.6, 2.6, 7.6]) {
    const y0 = 5.0;
    const y1 = VALLEY - 0.16;
    steel.push(bx(W - 0.1, 0.09, 0.09, 0, y0, z), bx(W - 0.1, 0.09, 0.09, 0, y1, z));
    for (let x = -W / 2; x < W / 2 - 0.1; x += 2) {
      const L = Math.hypot(1, y1 - y0);
      const a = Math.atan2(y1 - y0, 1);
      steel.push(new THREE.BoxGeometry(L, 0.045, 0.045).rotateZ(a).translate(x + 0.5, (y0 + y1) / 2, z), new THREE.BoxGeometry(L, 0.045, 0.045).rotateZ(-a).translate(x + 1.5, (y0 + y1) / 2, z));
    }
  }
  const rm = c.P.get('ctrl:roof', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd9dfe6 : 0x353c46, roughness: 0.9, side: THREE.DoubleSide }));
  // 채광창: 밝은 전시장은 낮 하늘, 어두운 전시장은 저녁 하늘빛
  const gm = c.P.get('ctrl:sky', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xdff0ff : 0x24405f, side: THREE.DoubleSide }));
  ceil.add(new THREE.Mesh(merged(slope), rm), new THREE.Mesh(merged(glass), gm), new THREE.Mesh(merged(steel), c.M.navy));
  // 종 모양 갓을 씌운 전구: 가운데 길 양옆 두 줄
  const rods: THREE.BufferGeometry[] = [];
  const shades: THREE.BufferGeometry[] = [];
  const bulbs: THREE.BufferGeometry[] = [];
  const ly = 4.25;
  for (let x = -20; x <= 20; x += 8)
    for (const z of [-3.6, 3.6]) {
      const top = roofY(x);
      rods.push(new THREE.CylinderGeometry(0.014, 0.014, top - ly - 0.3, 6).translate(x, (top + ly + 0.3) / 2, z));
      shades.push(new THREE.LatheGeometry([[0.05, 0.34], [0.07, 0.26], [0.16, 0.2], [0.33, 0.02], [0.35, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 24).translate(x, ly, z));
      bulbs.push(new THREE.SphereGeometry(0.1, 16, 12).translate(x, ly + 0.06, z));
    }
  const sm = c.P.get('ctrl:shade', () => {
    const m = c.M.navy.clone();
    m.side = THREE.DoubleSide;
    return m;
  });
  ceil.add(new THREE.Mesh(merged(rods), c.M.steelDark), new THREE.Mesh(merged(shades), sm));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lamps = new THREE.Mesh(merged(bulbs), c.M.lamp);
  lamps.name = 'ctrl:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-21, -13, -4, 5, 14, 22]) {
      const p = new THREE.PointLight(0xffdfb4, 100, 0, 1.4);
      p.position.set(x, 4.7, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#16233f';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffe08a';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f2f6fd';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  const sy = 4.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.6, 0.9);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    frame.push(bx(0.04, 0.98, 3.7, sx, sy, 0));
    const top = roofY(sx);
    for (const dz of [-1.5, 1.5]) frame.push(new THREE.CylinderGeometry(0.012, 0.012, top - sy - 0.48, 6).translate(sx, (top + sy + 0.48) / 2, dz));
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.steelDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'ctrl:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 강철판: 한 장 2 m × 1 m, 네 귀에 나사
    for (let z = 0; z < D; z++)
      for (let x = -1; x < W / 2; x++) {
        const x0 = (x * 2 + (z % 2)) * PX;
        const v = (r() - 0.5) * 14;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${198 + v},${206 + v},${216 + v})`;
        g.fillRect(x0, z * PX, PX * 2, PX);
        g.globalAlpha = b ? 0.45 : 0.4;
        g.strokeStyle = '#7c8794';
        g.lineWidth = 1.5;
        g.strokeRect(x0, z * PX, PX * 2, PX);
        g.fillStyle = '#7c8794';
        for (const [dx, dz] of [[6, 6], [74, 6], [6, 34], [74, 34]] as const) g.fillRect(x0 + dx - 1.5, z * PX + dz - 1.5, 3, 3);
      }
    g.fillStyle = css(CTRL_2);
    g.globalAlpha = b ? 0.4 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.75 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 밝은 바닥 + 가운데 굵은 검은 선(차가 따라가는 선처럼) + 선 위 화살표
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.85 : 0.4;
    g.fillStyle = b ? '#f1f4f8' : '#59636f';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(CTRL_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    g.globalAlpha = b ? 0.92 : 0.85;
    g.fillStyle = b ? '#1b1f26' : '#0a0c10';
    g.fillRect(ax0, toZ(-0.12), ax1 - ax0, toZ(0.12) - toZ(-0.12));
    for (let x = X_A + 2.6; x < X_END - 2.6; x += 3.4) {
      if ([X_B, X_C, X_D].some((k) => Math.abs(x - k) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const w = 0.42 * PX;
      g.fillStyle = b ? '#1b1f26' : '#0a0c10';
      g.beginPath();
      g.moveTo(cx - w * 0.9, cz - w);
      g.lineTo(cx + w * 1.1, cz);
      g.lineTo(cx - w * 0.9, cz + w);
      g.closePath();
      g.fill();
    }
    // 길 마당
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yw = YARD_W * PX;
    const yh = toZ(YARD_FRONT) - toZ(YARD_BACK);
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 8;
    g.setLineDash([24, 16]);
    g.strokeRect(yx0, toZ(YARD_BACK), yw, yh);
    g.setLineDash([]);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 연도 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'ctrl:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 파란 강철판 징두리벽 + 골판 벽 + I 모양 기둥 ─────────

const LOW = 1.2;

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.6;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(62, 98, 158);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = col(44, 72, 122);
    g.lineWidth = 6;
    g.strokeRect(3, 3, 250, 250);
    g.fillStyle = col(74, 112, 176);
    g.fillRect(12, 12, 232, 232);
    g.fillStyle = col(150, 172, 210);
    for (let i = 0; i < 6; i++) for (const y of [26, 230]) {
      g.beginPath();
      g.arc(28 + i * 40, y, 5, 0, 7);
      g.fill();
    }
    // 노랑·검정이 아닌 옅은 띠 하나로 눈높이를 맞춘다
    g.fillStyle = col(219, 229, 251);
    g.fillRect(12, 118, 232, 12);
  });
  const rib = canvasTex(128, 16, (g) => {
    for (let x = 0; x < 128; x++) {
      const v = 0.92 + 0.08 * Math.sin((x / 128) * Math.PI * 8);
      const s = c.bright ? 1 : 0.27;
      g.fillStyle = `rgb(${226 * v * s},${231 * v * s},${238 * v * s * (c.bright ? 1 : 1.12)})`;
      g.fillRect(x, 0, 1, 16);
    }
  });
  for (const t of [plate, rib]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('ctrl:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.15 }));
  const upper = c.P.get('ctrl:wallRib', () => new THREE.MeshStandardMaterial({ map: rib, roughness: 0.85 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, list === lo ? 1.6 : 1.2, LOW).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  const rail: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, top, rot, 0, s * (HALF - 0.045));
    rail.push(bx(W - 0.1, 0.07, 0.08, 0, LOW, s * (HALF - 0.07)));
    foot.push(bx(W - 0.1, 0.16, 0.06, 0, 0.08, s * (HALF - 0.06)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    // 문 앞은 비운다(서쪽은 문이 둘)
    const holes = sx < 0 ? [DOOR_LOBBY_Z, 0] : [0];
    let z0 = -HALF;
    for (const h of [...holes, HALF + 2.2]) {
      const z1 = h - 2.2;
      const len = z1 - z0;
      if (len > 0.05) {
        put(lo, len, 0, LOW, rot, xw, (z0 + z1) / 2);
        put(up, len, LOW, top, rot, xw, (z0 + z1) / 2);
        rail.push(bx(0.08, 0.07, len, sx * (W / 2 - 0.07), LOW, (z0 + z1) / 2));
      }
      if (h < HALF) put(up, 4.4, 4.0, top, rot, xw, h);
      z0 = h + 2.2;
    }
  }
  // I 모양 기둥: 앞뒤 납작 판 둘 + 가운데 판
  const cols: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (const x of COL_X) {
      const z = s * (HALF - 0.24);
      const h = VALLEY - 0.1;
      cols.push(bx(0.34, h, 0.04, x, h / 2, z - 0.15), bx(0.34, h, 0.04, x, h / 2, z + 0.15), bx(0.05, h, 0.28, x, h / 2, z));
      foot.push(bx(0.5, 0.05, 0.42, x, 0.025, z));
      for (let y = 0.4; y < h; y += 1.2) cols.push(bx(0.3, 0.02, 0.28, x, y, z));
      c.kit.collider.addBox(x, z, 0.24, 0.22);
    }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.steel), new THREE.Mesh(merged([...foot]), c.M.steelDark), new THREE.Mesh(merged(cols), c.M.navy));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -3.45], yaw: Math.PI / 2, color: CTRL_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: CTRL_COLOR }
    ],
    0.12
  );
  t.name = 'ctrl:entryTags';
  c.kit.root.add(t);
}

/** 큰 둥근 계기(바늘과 눈금만, 숫자 없음)와 그 아래 표시 전구 줄 — 꾸밈, 멈춰 있음 */
function gauges(c: Ctx): void {
  const R = 0.62;
  const face = canvasTex(512, 256, (g) => {
    for (const k of [0, 1]) {
      const cx = 128 + k * 256;
      g.fillStyle = c.bright ? '#f7f5ec' : '#a7a69d';
      g.fillRect(k * 256, 0, 256, 256);
      const P = (a: number, r: number): [number, number] => [cx + r * Math.cos(a), 128 - r * Math.sin(a)];
      g.lineWidth = 16;
      g.strokeStyle = '#4fb477';
      g.beginPath();
      g.arc(cx, 128, 88, -Math.PI * 0.62, -Math.PI * 0.38);
      g.stroke();
      g.strokeStyle = '#2b3038';
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (1.25 - 0.15 * i);
        g.lineWidth = i % 5 ? 4 : 8;
        g.beginPath();
        g.moveTo(...P(a, i % 5 ? 92 : 82));
        g.lineTo(...P(a, 106));
        g.stroke();
      }
      const a = k ? 1.35 : 2.1;
      g.strokeStyle = '#c8432e';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(...P(a + Math.PI, 26));
      g.lineTo(...P(a, 84));
      g.stroke();
      g.fillStyle = '#2b3038';
      g.beginPath();
      g.arc(cx, 128, 14, 0, 7);
      g.fill();
    }
  });
  const fm = c.P.get('ctrl:gaugeFace', () => new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }));
  const faces: THREE.BufferGeometry[] = [];
  const rims: THREE.BufferGeometry[] = [];
  const pipes: THREE.BufferGeometry[] = [];
  const bulbs: Record<string, THREE.BufferGeometry[]> = { glowA: [], glowB: [], glowC: [] };
  const spots: [number, number][] = [
    [-18, 1], [-12, 1], [-0.6, 1], [8.6, 1], [17.4, 1], [-18, -1], [-6, -1], [17.4, -1], [22, -1]
  ];
  spots.forEach(([x, s], i) => {
    const z = s * (HALF - 0.05);
    const turn = (g: THREE.BufferGeometry): THREE.BufferGeometry => (s > 0 ? g.rotateY(Math.PI) : g);
    const y = 3.05;
    const f = new THREE.CircleGeometry(R, 40);
    const uv = f.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) / 2 + (i % 2) / 2);
    faces.push(turn(f.translate(0, 0, 0.1)).translate(x, y, z));
    rims.push(turn(new THREE.TorusGeometry(R + 0.03, 0.06, 12, 48).translate(0, 0, 0.09)).translate(x, y, z));
    pipes.push(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.08, 40).rotateX(Math.PI / 2).translate(x, y, z - s * 0.045), new THREE.CylinderGeometry(0.045, 0.045, y - R - LOW, 12).translate(x, (y - R + LOW) / 2, z - s * 0.06));
    rims.push(bx(1.3, 0.18, 0.08, x, 1.9, z - s * 0.1));
    ['glowA', 'glowC', 'glowB', 'glowC'].forEach((g, k) => bulbs[g]!.push(new THREE.SphereGeometry(0.05, 14, 10).translate(x - 0.45 + k * 0.3, 1.9, z - s * 0.15)));
  });
  c.statics.add(new THREE.Mesh(merged(faces), fm), new THREE.Mesh(merged(rims), c.M.brass), new THREE.Mesh(merged(pipes), c.M.steelDark));
  for (const [k, list] of Object.entries(bulbs)) c.statics.add(new THREE.Mesh(merged(list), c.M[k as 'glowA']));
}

/** 쇠 문틀: 격자 기둥 둘 + 트러스 보 */
function portal(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  const h = 4.55;
  for (const s of [-1, 1]) {
    const z = s * (PORTAL_IN + 0.3);
    for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) g.push(bx(0.07, h, 0.07, PORTAL_X + dx, h / 2, z + dz));
    for (let y = 0.5; y < h - 0.3; y += 0.8) {
      const L = Math.hypot(0.4, 0.8);
      const a = Math.atan2(0.8, 0.4);
      for (const q of [-0.2, 0.2]) g.push(new THREE.BoxGeometry(L, 0.035, 0.03).rotateZ(a).translate(PORTAL_X, y, z + q), new THREE.BoxGeometry(0.03, 0.035, L).rotateX(-a).translate(PORTAL_X + q, y, z));
    }
    foot.push(bx(0.66, 0.1, 0.66, PORTAL_X, 0.05, z));
    c.kit.collider.addBox(PORTAL_X, z, 0.33, 0.33);
  }
  const span = PORTAL_IN * 2 + 1.0;
  for (const dx of [-0.2, 0.2]) {
    for (const y of [h, h + 0.42]) g.push(bx(0.07, 0.07, span, PORTAL_X + dx, y, 0));
    for (let z = -span / 2; z < span / 2 - 0.1; z += span / 22) {
      const st = span / 22;
      const L = Math.hypot(st, 0.42);
      const a = Math.atan2(0.42, st);
      g.push(new THREE.BoxGeometry(0.03, 0.035, L).rotateX(Math.round((z + span / 2) / st) % 2 ? a : -a).translate(PORTAL_X + dx, h + 0.21, z + st / 2));
    }
  }
  c.statics.add(new THREE.Mesh(merged(g), c.M.navy), new THREE.Mesh(merged(foot), c.M.steelDark));
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.65, 0.07), c.M.steel);
    post.position.set(x, 1.325, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.16), c.M.steelDark);
    foot.position.set(x, 0.04, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    // 쇠 문틀이 있는 경계에서는 문틀 기둥(|z| 8.8~9.4)에 가리지 않게 문틀 안쪽으로 들인다
    const gz = z.x0 === PORTAL_X ? 7.2 : 9.3;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.6 });
  }
}

function entrance(c: Ctx): void {
  const x = -21.4;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CTRL_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: CTRL_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.5,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      ZONES.forEach((zz, i) => {
        const bw = gw / 4;
        const x0 = gx + i * bw;
        g.fillStyle = css(zz.color);
        roundRect(g, x0 + 4, gy + 10, bw - 8, gh - 20, 10);
        g.fill();
        g.fillStyle = '#0d1424';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const words = T.zones[i]!.t.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
        let fs = 28;
        for (const l of lines) {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(l).width > bw - 24) g.font = `800 ${--fs}px ${FONT}`;
        }
        lines.forEach((l, j) => g.fillText(l, x0 + bw / 2, gy + gh / 2 - 20 + (j - 0.5) * (fs + 6)));
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, x0 + bw / 2, gy + gh / 2 + 44);
      });
    }
  });
}

function rowsDraw(rows: [string, string][], color: number, split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(104, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = css(color);
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#eef3fb';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로 바꾼다(가까운 등불이 비쳐 글을 하얗게 가리지 않게). mergeKitPanels 뒤에 부른다 */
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
  const nz = -HALF + OFF + 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, nz], rotY: 0, width: 3.0, y: 2.6, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  c.kit.panel({
    title: T.loop.title,
    kicker: T.loop.kicker,
    body: T.loop.body,
    color: A_COLOR,
    pos: [PANEL_X[0]!, nz],
    rotY: 0,
    width: 3.0,
    y: 2.6,
    ratio: 0.8,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const w = Math.min(gw, gh * 2.4);
      drawLoop(g, gx + (gw - w) / 2, gy, w, gh, LOOP3, -1);
    }
  });
  put(T.parts, B_COLOR, PANEL_X[1]!, 0.26, 0.72);
  put(T.two, C_COLOR, PANEL_X[2]!, 0.28, 0.72);
}

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isRobotHallOpen('bot');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: 0xe0702a, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.5 });
}
