// 힘을 옮기는 기계요소의 관 방 꾸밈 — 옛 기계 공방: 아래는 나무 널, 위는 밝은 회벽, 벽 앞 나무 기둥과 천장 들보(묶음 'elem:ceiling' — 위에서 내려다볼 때 숨긴다),
// 들보에 매단 긴 축과 풀리(움직이지 않는 꾸밈), 첫째·둘째 구역 경계의 나무 문틀, 매단 구역 표지, 널마루 바닥(구역 색·가운데 길·화살표·작업대 마당),
// 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 셋(기계요소의 갈래 · 힘과 길이 · 톱니바퀴의 여섯 물음), 나가는 길 패널, 구역마다 넓은 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, ELEM_COLOR, ELEM_2 } from './common';
import { TEXT as T, fill } from './data';
import { gearG, meshAngle, type V2 } from './mech';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, BEAM_Y, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, PORTAL_X, PORTAL_IN, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isRobotHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥·큰 들보 x */
const PIL_X = [-22.5, -15.8, -9, -2.6, 3, 13, 19.4, 23.6];
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    const b = T.bands[z.key];
    c.kit.root.add(yearBand({ x: z.x0, length: z.x0 === PORTAL_X ? PORTAL_IN * 2 - 0.4 : D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  portal(c);
  gates(c);
  entrance(c);
  wallGears(c);
  wallPanels(c);
  exitPanel(c);
  // 구역마다 넓은 전시 조명 둘(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-15, -6.8],
    [-14.6, 6.6],
    [-3, -6.8],
    [-2.6, 6.6],
    [12.4, 6.6],
    [18.2, -6.8]
  ] as const)
    light(c, [x, 5.9, z * 0.35], [x, 0.9, z], { intensity: 150, angle: 0.72 });
  return { stations: 0, update() {}, dispose() {} };
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;

// ───────── 천장: 널 천장 + 들보 + 매단 긴 축 ─────────

function plankTex(bright: boolean, seed: number, base: [number, number, number]): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    const r = rng(seed);
    const k = bright ? 1 : 0.6;
    for (let i = 0; i < 6; i++) {
      const v = (r() - 0.5) * 24;
      g.fillStyle = `rgb(${(base[0] + v) * k},${(base[1] + v) * k},${(base[2] + v * 0.8) * k})`;
      const x = (i * 512) / 6;
      g.fillRect(x, 0, 512 / 6, 512);
      g.strokeStyle = 'rgba(60,36,16,.16)';
      g.lineWidth = 1.5;
      for (let j = 0; j < 6; j++) {
        const a = x + 6 + j * 13;
        g.beginPath();
        g.moveTo(a, 0);
        g.bezierCurveTo(a + r() * 8, 170, a - r() * 8, 340, a, 512);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,24,10,.55)';
      g.fillRect(x, 0, 2, 512);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'elem:ceiling';
  c.kit.root.add(ceil);
  const cm = c.P.get('elem:ceil', () => new THREE.MeshStandardMaterial({ map: plankTex(c.bright, 17, [186, 150, 106]), roughness: 0.9, side: THREE.DoubleSide }));
  const slab = new THREE.Mesh(wallPlane(W - 0.1, D - 0.1, 2.4, 2.4), cm);
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  ceil.add(slab);
  const beams: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) beams.push(new THREE.BoxGeometry(0.32, 0.46, D - 0.2).translate(x, BEAM_Y + 0.23, 0));
  for (const z of [-8.4, -4.2, 0, 4.2, 8.4]) beams.push(new THREE.BoxGeometry(W - 0.2, 0.26, 0.2).translate(0, BEAM_Y + 0.6, z));
  ceil.add(new THREE.Mesh(merged(beams), c.M.woodDark));
  // 들보에 매단 긴 축과 풀리 — 들보마다 쇠 걸이가 축을 받친다(꾸밈, 멈춰 있음)
  const sy = 5.72;
  for (const z of [-3.4, 3.4]) {
    const iron: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.045, 0.045, PIL_X[7]! - PIL_X[0]! + 0.8, 14).rotateZ(Math.PI / 2).translate((PIL_X[7]! + PIL_X[0]!) / 2, sy, z)];
    const wheels: THREE.BufferGeometry[] = [];
    PIL_X.forEach((x, i) => {
      for (const s of [-1, 1]) iron.push(new THREE.BoxGeometry(0.1, BEAM_Y - sy + 0.08, 0.03).translate(x, (BEAM_Y + sy) / 2 - 0.02, z + s * 0.075));
      iron.push(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 14).rotateZ(Math.PI / 2).translate(x, sy, z));
      if (i === 7) return;
      const r = [0.3, 0.42, 0.24][i % 3]!;
      const px = x + 1.6;
      wheels.push(new THREE.CylinderGeometry(r, r, 0.2, 28, 1, true).rotateZ(Math.PI / 2).translate(px, sy, z), new THREE.CylinderGeometry(r - 0.03, r - 0.03, 0.2, 28, 1, true).rotateZ(Math.PI / 2).translate(px, sy, z));
      for (let k = 0; k < 3; k++) wheels.push(new THREE.BoxGeometry(0.05, r * 1.94, 0.05).rotateX((k * Math.PI) / 3).translate(px, sy, z));
    });
    ceil.add(new THREE.Mesh(merged(iron), c.M.steelDark));
    const wm = c.P.get('elem:drum', () => {
      const m = c.M.wood.clone();
      m.side = THREE.DoubleSide;
      return m;
    });
    ceil.add(new THREE.Mesh(merged(wheels), wm));
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -20; x <= 20; x += 8) for (const z of [-6.3, 6.3]) lampG.push(new THREE.BoxGeometry(2.2, 0.06, 0.18).translate(x, BEAM_Y - 0.02, z));
  const lamps = new THREE.Mesh(merged(lampG), c.M.lamp);
  lamps.name = 'elem:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-22, -13, -4, 5, 14, 22]) {
      const p = new THREE.PointLight(0xffe9cc, 105, 0, 1.4);
      p.position.set(x, 5.0, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(들보에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#2a2116';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f1e2';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.75;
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
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 3.66), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    // 매단 줄: 가운데 긴 들보(z = 0)에서 두 가닥
    for (const dz of [-1.5, 1.5]) {
      const a = new THREE.Vector3(sx, sy + 0.48, dz);
      const b = new THREE.Vector3(sx, BEAM_Y + 0.48, dz * 0.05);
      const d = b.clone().sub(a);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, d.length(), 5), c.M.steelDark);
      w.position.copy(a).add(b).multiplyScalar(0.5);
      w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      frame.add(w);
    }
  });
  c.statics.add(frame);
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'elem:zoneSigns';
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
    // 널마루: 폭 50 cm 널 줄과 이음
    for (let z = 0; z < D * 2; z++) {
      g.globalAlpha = b ? 0.5 : 0.22;
      const v = r() * 22;
      g.fillStyle = `rgb(${196 + v},${160 + v},${114 + v * 0.8})`;
      g.fillRect(0, z * 20, W * PX, 20);
      g.globalAlpha = b ? 0.35 : 0.3;
      g.fillStyle = '#6a4a28';
      g.fillRect(0, z * 20, W * PX, 1.5);
      for (let x = (z % 3) * 50; x < W * PX; x += 150) g.fillRect(x, z * 20, 1.5, 20);
    }
    g.fillStyle = css(ELEM_2);
    g.globalAlpha = b ? 0.35 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.14 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길 + 가장자리 줄
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.55 : 0.3;
    g.fillStyle = b ? '#f2e8d2' : '#6e6250';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(ELEM_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    g.globalAlpha = b ? 0.95 : 0.8;
    for (let x = X_A + 2.6; x < X_END - 2.6; x += 3.4) {
      if ([X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.5 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#5a4326' : '#f3e6c4';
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
    }
    // 작업대 마당
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yw = YARD_W * PX;
    const yh = toZ(YARD_FRONT) - toZ(YARD_BACK);
    g.globalAlpha = b ? 0.3 : 0.18;
    g.fillStyle = css(C_COLOR);
    g.fillRect(yx0, toZ(YARD_BACK), yw, yh);
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(ELEM_COLOR);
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
  m.renderOrder = -1;
  m.name = 'elem:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 아래 널 + 위 회벽 + 나무 기둥 ─────────

function walls(c: Ctx): void {
  const lower = c.P.get('elem:wallPlank', () => new THREE.MeshStandardMaterial({ map: plankTex(c.bright, 11, [168, 122, 76]), roughness: 0.85 }));
  const upper = c.P.get('elem:wallPlaster', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf0e8d8 : 0x3f3a32, roughness: 0.95 }));
  const LOW = 1.25;
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, 2.4, 2.4).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, top, rot, 0, s * (HALF - 0.045));
  }
  const trim: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      put(lo, len, 0, LOW, rot, xw, s * (2.2 + len / 2));
      put(up, len, LOW, top, rot, xw, s * (2.2 + len / 2));
      trim.push(new THREE.BoxGeometry(0.08, 0.1, len).translate(sx * (W / 2 - 0.07), LOW, s * (2.2 + len / 2)));
    }
    put(up, 4.4, 4.0, top, rot, xw, 0);
  }
  const lm = new THREE.Mesh(merged(lo), lower);
  const um = new THREE.Mesh(merged(up), upper);
  c.statics.add(lm, um);
  for (const s of [-1, 1]) trim.push(new THREE.BoxGeometry(W - 0.1, 0.1, 0.08).translate(0, LOW, s * (HALF - 0.07)), new THREE.BoxGeometry(W - 0.1, 0.22, 0.06).translate(0, 0.11, s * (HALF - 0.06)));
  for (const s of [-1, 1])
    for (const x of PIL_X) {
      const z = s * (HALF - 0.22);
      trim.push(new THREE.BoxGeometry(0.3, BEAM_Y, 0.3).translate(x, BEAM_Y / 2, z), new THREE.BoxGeometry(0.42, 0.3, 0.42).translate(x, 0.15, z));
      c.kit.collider.addBox(x, z, 0.22, 0.22);
    }
  c.statics.add(new THREE.Mesh(merged(trim), c.M.woodDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.4, -5.6], yaw: Math.PI / 2, color: ELEM_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 6.6], yaw: Math.PI / 2, color: ELEM_COLOR }
    ],
    0.15
  );
  t.name = 'elem:entryTags';
  c.kit.root.add(t);
}

function portal(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const top = 5.3;
  for (const s of [-1, 1]) {
    const z = s * (PORTAL_IN + 0.3);
    g.push(new THREE.BoxGeometry(0.4, top, 0.4).translate(PORTAL_X, top / 2, z), new THREE.BoxGeometry(0.56, 0.24, 0.56).translate(PORTAL_X, 0.12, z));
    // 비스듬한 버팀대
    g.push(new THREE.BoxGeometry(0.2, 1.7, 0.2).rotateX(s * (Math.PI / 4)).translate(PORTAL_X, top - 0.62, z - s * 0.62));
    c.kit.collider.addBox(PORTAL_X, z, 0.3, 0.3);
  }
  g.push(new THREE.BoxGeometry(0.42, 0.42, PORTAL_IN * 2 + 1.4).translate(PORTAL_X, top + 0.21, 0));
  c.statics.add(new THREE.Mesh(merged(g), c.M.wood));
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 0.08), c.M.woodDark);
    post.position.set(x, 1.325, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.16), c.M.woodDark);
    foot.position.set(x, 0.04, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 9.3;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.6 });
  }
}

function entrance(c: Ctx): void {
  const x = -22.2;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: ELEM_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: ELEM_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.5,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      ZONES.forEach((zz, i) => {
        const bw = gw / 4;
        const bx = gx + i * bw;
        g.fillStyle = css(zz.color);
        roundRect(g, bx + 4, gy + 10, bw - 8, gh - 20, 14);
        g.fill();
        g.fillStyle = '#1a140a';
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
        lines.forEach((l, j) => g.fillText(l, bx + bw / 2, gy + gh / 2 - 20 + (j - 0.5) * (fs + 6)));
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, bx + bw / 2, gy + gh / 2 + 44);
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
      g.fillStyle = '#f6f0e4';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 윗벽 꾸밈: 벽에 건 나무 톱니바퀴 줄(움직이지 않음 — 이가 골에 들어간 채로 맞물려 있다) */
function wallGears(c: Ctx): void {
  const mod = 0.07;
  const put = (x: number, y: number, s: number, teeth: number[], rise: number[]): void => {
    const z = s * (HALF - 0.16);
    let at: V2 = [0, 0];
    let th = 0;
    let prev = 0;
    teeth.forEach((n, i) => {
      if (i) {
        const d = ((prev + n) * mod) / 2;
        const next: V2 = [at[0] + d * Math.cos(rise[i - 1]!), at[1] + d * Math.sin(rise[i - 1]!)];
        th = meshAngle(at, prev, th, next, n);
        at = next;
      }
      prev = n;
      const g = gearG(n, mod, 0.07, { hub: 0.09 });
      const m = new THREE.Mesh(g, [c.M.wood, c.M.woodLight, c.M.woodDark][i % 3]!);
      m.rotation.set(0, s > 0 ? Math.PI : 0, th, 'YXZ');
      m.position.set(x - s * at[0], y + at[1], z);
      c.statics.add(m);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 14).rotateX(Math.PI / 2), c.M.steelDark);
      pin.position.set(x - s * at[0], y + at[1], z);
      c.statics.add(pin);
    });
  };
  put(-14.6, 3.7, -1, [24, 14, 18], [-0.35, 0.5]);
  put(6.6, 3.7, -1, [16, 28, 12], [0.25, -0.3]);
  put(14.9, 3.7, -1, [18, 26, 14], [0.4, -0.4]);
  put(-12.6, 3.6, 1, [18, 26, 14], [0.4, -0.4]);
  put(1.6, 3.6, 1, [24, 14, 18], [-0.35, 0.5]);
  put(17.2, 3.6, 1, [16, 28, 12], [0.25, -0.3]);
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
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, z: number, rotY: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY, width: 3.0, y: 2.5, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.kinds, A_COLOR, -19.2, nz, 0, 0.24, 0.8);
  put(T.trade, B_COLOR, -5.8, nz, 0, 0.28, 0.7);
  put(T.pillar, C_COLOR, 8.0, -nz, Math.PI, 0.38, 0.7);
}

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isRobotHallOpen('auto');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: 0x1f9a8a, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.8 });
}
