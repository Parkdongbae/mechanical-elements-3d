// 새 제조의 관 방 꾸밈 — 벽 아래는 가는 가로줄이 층층이 난 판(쌓은 물건의 겉처럼), 위는 연보라 회벽, 벽 높은 곳을 따라 물결치며 쌓인 얇은 층 띠,
// 알루미늄 보와 네모 등판 천장(묶음 'mnew:ceiling' — 위에서 내려다볼 때 숨긴다), 첫째·둘째 구역 사이의 층층이 쌓은 뾰족한 문, 매단 구역 표지,
// 바닥(구역 색 · 가운데 길 · 제품 개발 마당), 주제 띠 넷(해 없음), 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, dimIf, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, NEW_COLOR, NEW_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, GATE_X, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.2;
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Part {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    // 밝은 바탕에서는 구역 색 글이 옅어 보여 진하게 낮춘다
    const color = c.bright ? new THREE.Color(z.color).multiplyScalar(0.3).getHex() : z.color;
    c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, text: T.bands[z.key], color, bright: c.bright }));
  }
  walls(c);
  ribbon(c);
  gate(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: NEW_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.6 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-18.1, -6.8],
    [-18.4, 6.6],
    [-8.0, -6.8],
    [-5.0, 6.6],
    [8.0, -6.8],
    [8.6, 6.6],
    [19.6, -6.8],
    [20.4, 6.6]
  ] as const)
    light(c, [x, 4.9, z * 0.3], [x, 0.9, z], { intensity: c.bright ? 80 : 125, angle: 0.74, color: 0xfbf6ff, hang: H });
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

// ───────── 천장: 알루미늄 보 + 네모 등판 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'mnew:ceiling';
  c.kit.root.add(ceil);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), c.P.get('mnew:ceil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xeceaf2 : 0x2c2a33, roughness: 0.95 })));
  const lamps: THREE.BufferGeometry[] = [];
  const beams: THREE.BufferGeometry[] = [];
  for (let x = -25; x <= 25.1; x += 6.25) for (const z of [-7.2, 0, 7.2]) lamps.push(new THREE.PlaneGeometry(3.2, 1.0).rotateX(Math.PI / 2).translate(x, H - 0.05, z));
  // 가로지르는 보와 긴 레일 — 등판을 피해 놓는다
  for (let x = -21.875; x <= 22; x += 6.25) beams.push(bx(0.16, 0.26, D - 0.1, x, H - 0.24, 0));
  for (const z of [-9.8, -3.6, 3.6, 9.8]) beams.push(bx(W - 0.1, 0.1, 0.12, 0, H - 0.08, z));
  ceil.add(top, new THREE.Mesh(merged(beams), c.P.get('mnew:beam', () => new THREE.MeshStandardMaterial({ color: dimIf(0xaeb3bd, c.bright, 0.5), metalness: 0.4, roughness: 0.5 }))));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('mnew:panelLamp', () => emissiveCeil(c.bright)));
  lm.name = 'mnew:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-24, -14.4, -4.8, 4.8, 14.4, 24]) {
      const p = new THREE.PointLight(0xeee6ff, 110, 0, 1.4);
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
      g.fillStyle = '#262431';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#cfc0f2';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f7f4fd';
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
    for (const dz of [-1.5, 1.5]) frame.push(new THREE.CylinderGeometry(0.012, 0.012, H - sy - 0.48, 6).translate(sx, (H + sy + 0.48) / 2, dz));
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.steelDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'mnew:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(43);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.7 : 0.3;
    g.fillStyle = '#e6e3ee';
    g.fillRect(0, 0, W * PX, D * PX);
    // 매끈한 바닥에 옅은 알갱이
    for (let i = 0; i < 3200; i++) {
      g.globalAlpha = b ? 0.35 : 0.22;
      g.fillStyle = r() > 0.5 ? '#c4bfd2' : '#f8f6fc';
      g.beginPath();
      g.arc(r() * W * PX, r() * D * PX, 1 + r() * 1.8, 0, 7);
      g.fill();
    }
    g.fillStyle = css(NEW_2);
    g.globalAlpha = b ? 0.55 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.09;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 노즐이 지나간 자리처럼 나란한 가는 줄
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.85 : 0.4;
    g.fillStyle = b ? '#f3f0fa' : '#45414f';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.5 : 0.4;
    g.strokeStyle = b ? '#cfc6e6' : '#6a6280';
    g.lineWidth = 3;
    for (let z = -AISLE + 0.4; z < AISLE - 0.2; z += 0.4) {
      g.beginPath();
      g.moveTo(ax0 + 14, toZ(z));
      g.lineTo(ax1 - 14, toZ(z));
      g.stroke();
    }
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(NEW_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 제품 개발 마당
    g.globalAlpha = b ? 0.55 : 0.5;
    g.fillStyle = b ? '#c9d7ec' : '#37435a';
    roundRect(g, toX(YARD_X - YARD_W / 2), toZ(YARD_BACK), YARD_W * PX, toZ(YARD_FRONT) - toZ(YARD_BACK), 26);
    g.fill();
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'mnew:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.42;
  const r = rng(78);
  const layered = canvasTex(256, 256, (g) => {
    // 쌓은 물건의 겉: 가는 가로 층 줄(줄마다 밝기가 조금씩 다르다)
    for (let i = 0; i < 32; i++) {
      const v = r() * 10 - 5;
      g.fillStyle = `rgb(${(178 + v) * k},${(168 + v) * k},${(204 + v) * k})`;
      g.fillRect(0, i * 8, 256, 8);
      g.fillStyle = `rgba(70,58,104,${0.3})`;
      g.fillRect(0, i * 8 + 6.5, 256, 1.5);
      g.fillStyle = `rgba(255,255,255,${0.22 * k})`;
      g.fillRect(0, i * 8 + 1, 256, 1.2);
    }
  });
  const plaster = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.26;
    const q = (a: number, b: number, d: number): string => `rgb(${a * s},${b * s},${d * s})`;
    g.fillStyle = q(240, 237, 246);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) {
      const v = r() * 8 - 4;
      g.fillStyle = q(234 + v, 230 + v, 242 + v);
      g.globalAlpha = 0.35;
      g.fillRect(r() * 236, r() * 252, 6 + r() * 16, 1.5);
    }
    g.globalAlpha = 1;
  });
  for (const t of [layered, plaster]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('mnew:layered', () => new THREE.MeshStandardMaterial({ map: layered, roughness: 0.75 }));
  const upper = c.P.get('mnew:plaster', () => new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, 2.2, list === lo ? LOW : 2.2).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, top, rot, 0, s * (HALF - 0.045));
    rail.push(bx(W - 0.1, 0.06, 0.08, 0, LOW, s * (HALF - 0.08)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    // 문 앞은 비운다
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, top, rot, xw, z);
      rail.push(bx(0.08, 0.06, len, sx * (W / 2 - 0.08), LOW, z));
    }
    put(up, 4.4, 4.0, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.steelDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -4.6], yaw: Math.PI / 2, color: NEW_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.2], yaw: Math.PI / 2, color: NEW_COLOR }
    ],
    0.12
  );
  t.name = 'mnew:entryTags';
  c.kit.root.add(t);
}

/** 벽 높은 곳의 물결 띠: 얇은 층 여섯이 조금씩 어긋나며 쌓인 꼴 — 꾸밈 */
function ribbon(c: Ctx): void {
  const cols = [0x7f58c4, 0xa98be0, 0x5f8fd6];
  const lists: THREE.BufferGeometry[][] = cols.map(() => []);
  for (let i = 0; i < 6; i++) {
    const wave = (x: number): number => 4.75 + i * 0.17 + Math.sin(x * 0.34 + i * 0.16) * 0.26 + Math.sin(x * 0.17 + 1.1) * 0.14;
    for (const s of [-1, 1]) {
      const pts: THREE.Vector2[] = [];
      const N = 120;
      for (let k = 0; k <= N; k++) {
        const x = -W / 2 + 0.1 + ((W - 0.2) * k) / N;
        pts.push(new THREE.Vector2(x, wave(x)));
      }
      for (let k = N; k >= 0; k--) {
        const x = -W / 2 + 0.1 + ((W - 0.2) * k) / N;
        pts.push(new THREE.Vector2(x, wave(x) + 0.145));
      }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.05, bevelEnabled: false });
      if (s > 0) g.rotateY(Math.PI).translate(0, 0, HALF - 0.05);
      else g.translate(0, 0, -HALF + 0.05);
      lists[i % 3]!.push(g);
    }
  }
  lists.forEach((l, i) => c.statics.add(new THREE.Mesh(merged(l), c.P.get(`mnew:ribbon${i}`, () => new THREE.MeshStandardMaterial({ color: dimIf(cols[i]!, c.bright, 0.45), roughness: 0.8 })))));
}

/** 층층이 쌓은 뾰족한 문: 위로 갈수록 두 기둥이 조금씩 안쪽으로 나와 만난다(층마다 아래층에 얹혀 있어 받침 없이도 쌓이는 꼴) */
function gate(c: Ctx): void {
  const a: THREE.BufferGeometry[] = [];
  const b: THREE.BufferGeometry[] = [];
  const h = 0.13;
  const IN = 2.75;
  const n = 34;
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * h;
    // 1.6 m 까지 곧게, 그 위는 안쪽으로 기운다
    const u = Math.max(0, (y - 1.6) / (n * h - 1.6));
    const inner = Math.max(0, IN * (1 - Math.pow(u, 1.45)));
    const outer = inner + 0.5 - 0.06 * u;
    const list = i % 2 ? a : b;
    const t = 0.56 + (i % 2 ? 0.02 : 0);
    if (inner < 0.14) list.push(bx(t, h - 0.012, outer * 2, GATE_X, y, 0));
    else for (const s of [-1, 1]) list.push(bx(t, h - 0.012, outer - inner, GATE_X, y, (s * (inner + outer)) / 2));
  }
  for (const s of [-1, 1]) c.kit.collider.addBox(GATE_X, s * (IN + 0.25), 0.33, 0.3);
  const mat = (name: string, col: number): THREE.Material => c.P.get(name, () => new THREE.MeshStandardMaterial({ color: dimIf(col, c.bright, 0.6), roughness: 0.55 }));
  c.statics.add(new THREE.Mesh(merged(a), mat('mnew:gateA', 0x9a72dc)), new THREE.Mesh(merged(b), mat('mnew:gateB', 0x8660c8)));
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.65, 0.07), c.M.steelDark);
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
    const g = T.gates[z.key];
    stand(c, x, 9.3, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, 9.3], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.62 });
  }
}

function entrance(c: Ctx): void {
  const x = -25.4;
  const z = 4.0;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: NEW_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: NEW_COLOR,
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
        g.fillStyle = '#ffffff';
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
      g.fillStyle = '#f6f3fb';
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
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: -1 | 1, split: number, ratio: number): void => {
    const z = side * (HALF - OFF - 0.05);
    // 짙은 판 위에서 구역 색 글이 어두워 보이지 않게 밝게 올린다
    const ink = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHex();
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: side > 0 ? Math.PI : 0, width: 3.0, y: 2.65, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, ink, split) });
  };
  put(T.ways, A_COLOR, -18.1, -1, 0.34, 0.6);
  put(T.steps, B_COLOR, -8.8, 1, 0.3, 0.6);
  put(T.plastics, D_COLOR, 18.8, 1, 0.3, 0.5);
}
