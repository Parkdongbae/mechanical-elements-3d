// 이어 가는 지속가능한 기술의 관 방 꾸밈 — 되쓴 재료로 지은 집: 나무 서까래를 얹은 맞배지붕과 채광창(묶음 'sustain:ceiling' — 위에서 내려다볼 때 숨긴다),
// 색이 저마다 다른 되쓴 널빤지 징두리벽과 크림색 회벽, 나무 기둥, 유리병을 되쓴 매단 등, 매단 구역 표지,
// 바닥(구역 색 · 가운데 길의 되돌아오는 고리 화살표 · 고리 마당), 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SUS_COLOR, SUS_2 } from './common';
import { TEXT as T } from './data';
import { box as bx, merged, rodG } from './geo';
import { ROOM_W as W, ROOM_D as D, EAVE, RIDGE, roofY, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W, type ZoneKey } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
/** 나무 기둥 x(벽 패널·고리 마당을 피한 자리) */
const COL_X = [-22.5, -18.5, -9.5, -3.6, 3.3, 12.3, 18.9, 23.6];
/** 북쪽 벽 패널 x */
const PANEL_X = [-12.6, -7.0, 14.6];
const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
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
    c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-15.8, -6.8],
    [-15.8, 6.6],
    [-4.0, -6.8],
    [-4.0, 6.6],
    [7.8, 6.6],
    [18.8, -6.8],
    [18.8, 6.6]
  ] as const)
    light(c, [x, 4.9, z * 0.32], [x, 0.9, z], { intensity: 145, angle: x === -4.0 && z < 0 ? 0.86 : 0.7, color: 0xfff1da, hang: roofY(z * 0.32) });
  return {};
}

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 맞배지붕 + 서까래 + 유리병 등 ─────────

function roof(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'sustain:ceiling';
  c.kit.root.add(ceil);
  const slope = Math.hypot(HALF, RIDGE - EAVE);
  const tilt = Math.atan2(RIDGE - EAVE, HALF);
  const deck: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [];
  /** 지붕면의 판: 처마에서 u0~u1(0~1), 가운데 x, 폭 */
  const face = (list: THREE.BufferGeometry[], s: number, x: number, w: number, u0: number, u1: number): void => {
    const g = new THREE.PlaneGeometry(w, slope * (u1 - u0));
    // 아래를 보는 면. 앞뒤를 가리지 않게 재질은 양면
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, s * slope * (1 - (u0 + u1) / 2));
    g.rotateX(s * tilt);
    list.push(g.translate(x, RIDGE, 0));
  };
  const BAY = 5;
  for (let x = -W / 2 + BAY / 2; x < W / 2; x += BAY)
    for (const s of [-1, 1]) {
      face(deck, s, x, BAY, 0, 0.42);
      face(deck, s, x, BAY, 0.78, 1);
      // 채광창은 칸 가운데
      face(glass, s, x, 2.6, 0.42, 0.78);
      for (const q of [-1, 1]) face(deck, s, x + q * 1.9, 1.2, 0.42, 0.78);
    }
  for (let x = -W / 2; x <= W / 2 + 0.01; x += BAY / 2) {
    const big = Math.round((x + W / 2) / (BAY / 2)) % 2 === 0;
    const px = Math.max(-W / 2 + 0.1, Math.min(W / 2 - 0.1, x));
    const w = big ? 0.2 : 0.1;
    for (const s of [-1, 1]) wood.push(new THREE.BoxGeometry(w, big ? 0.26 : 0.14, slope).rotateX(s * tilt).translate(px, (RIDGE + EAVE) / 2 - (big ? 0.16 : 0.1), (s * HALF) / 2));
    if (big) {
      // 들보와 대공, 빗대는 나무
      wood.push(bx(0.18, 0.22, D - 0.1, px, EAVE - 0.06, 0), bx(0.16, RIDGE - EAVE - 0.1, 0.16, px, (RIDGE + EAVE) / 2, 0));
      for (const s of [-1, 1]) wood.push(rodG([px, EAVE, s * 0.6], [px, (RIDGE + EAVE) / 2 + 0.4, s * 3.0], 0.06, 8));
    }
  }
  wood.push(bx(W - 0.1, 0.24, 0.18, 0, RIDGE - 0.14, 0));
  for (const s of [-1, 1]) for (const k of [0.35, 0.7]) wood.push(bx(W - 0.1, 0.1, 0.1, 0, RIDGE - (RIDGE - EAVE) * k - 0.08, s * HALF * k));
  const dm = c.P.get('sustain:roof', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xead9b8 : 0x4a3d2c, roughness: 0.9, side: THREE.DoubleSide }));
  // 채광창: 밝은 전시장은 낮 하늘, 어두운 전시장은 저녁 하늘빛
  const gm = c.P.get('sustain:sky', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xe2f2ff : 0x24405f, side: THREE.DoubleSide }));
  ceil.add(new THREE.Mesh(merged(deck), dm), new THREE.Mesh(merged(glass), gm), new THREE.Mesh(merged(wood), c.M.wood));
  // 유리병을 되쓴 등: 병 여섯을 둥근 나무 테에 매단다
  const rods: THREE.BufferGeometry[] = [];
  const hoops: THREE.BufferGeometry[] = [];
  const bottles: THREE.BufferGeometry[] = [];
  const bulbs: THREE.BufferGeometry[] = [];
  const ly = 3.9;
  for (let x = -20; x <= 20; x += 8)
    for (const z of [-3.6, 3.6]) {
      const top = roofY(z);
      rods.push(new THREE.CylinderGeometry(0.014, 0.014, top - ly - 0.1, 6).translate(x, (top + ly + 0.1) / 2, z));
      hoops.push(new THREE.TorusGeometry(0.32, 0.03, 8, 36).rotateX(Math.PI / 2).translate(x, ly + 0.1, z), bx(0.64, 0.04, 0.05, x, ly + 0.1, z));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = x + 0.32 * Math.cos(a);
        const pz = z + 0.32 * Math.sin(a);
        bottles.push(new THREE.LatheGeometry([[0.02, 0.06], [0.024, -0.03], [0.06, -0.1], [0.062, -0.27]].map(([p, q]) => new THREE.Vector2(p, q)), 14).translate(px, ly, pz));
        bulbs.push(new THREE.SphereGeometry(0.032, 12, 8).translate(px, ly - 0.16, pz));
      }
    }
  ceil.add(new THREE.Mesh(merged(rods), c.M.steelDark), new THREE.Mesh(merged(hoops), c.M.woodDark));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lamps = new THREE.Mesh(merged(bulbs), c.M.lamp);
  lamps.name = 'sustain:lamps';
  const shades = new THREE.Mesh(merged(bottles), c.P.get('sustain:bottleLamp', () => new THREE.MeshStandardMaterial({ color: 0x6cc09c, transparent: true, opacity: 0.5, roughness: 0.15, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false })));
  ceil.add(lamps, shades);
  if (!c.bright) {
    for (const x of [-21, -13, -4, 5, 14, 22]) {
      const p = new THREE.PointLight(0xffdfb4, 100, 0, 1.4);
      p.position.set(x, 4.6, 0);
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
      g.fillStyle = '#26301a';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffe08a';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f5f8ea';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  const sy = 4.1;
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
    for (const dz of [-1.5, 1.5]) {
      const top = roofY(dz);
      frame.push(new THREE.CylinderGeometry(0.012, 0.012, top - sy - 0.48, 6).translate(sx, (top + sy + 0.48) / 2, dz));
    }
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.woodDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'sustain:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 되쓴 마루: 길이와 색이 저마다 다른 널
    const tone = ['#d8bd8f', '#cfb081', '#e0c89d', '#c9a877', '#d5b98c'];
    for (let z = 0; z < D * 2; z++) {
      let x = -r() * 2;
      while (x < W) {
        const len = 1.4 + r() * 2;
        g.globalAlpha = b ? 0.55 : 0.28;
        g.fillStyle = tone[Math.floor(r() * tone.length)]!;
        g.fillRect(x * PX, (z * PX) / 2, len * PX, PX / 2);
        g.globalAlpha = b ? 0.4 : 0.35;
        g.fillStyle = '#8a6a42';
        g.fillRect(x * PX, (z * PX) / 2, 1.5, PX / 2);
        x += len;
      }
      g.fillRect(0, (z * PX) / 2, W * PX, 1.2);
    }
    g.fillStyle = css(SUS_2);
    g.globalAlpha = b ? 0.45 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.13 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.75 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 밝은 바닥 위에 갔다가 되돌아오는 긴 고리(북쪽 줄은 동쪽으로, 남쪽 줄은 서쪽으로)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.86 : 0.4;
    g.fillStyle = b ? '#f8f5ea' : '#5c5a4c';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    const lane = 1.35;
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(SUS_COLOR);
    g.lineWidth = 0.2 * PX;
    roundRect(g, ax0 + 0.6 * PX, toZ(-lane), ax1 - ax0 - 1.2 * PX, toZ(lane) - toZ(-lane), lane * PX);
    g.stroke();
    g.fillStyle = css(SUS_COLOR);
    for (let x = X_A + 4; x < X_END - 4; x += 3.4) {
      if ([X_B, X_C, X_D].some((k) => Math.abs(x - k) < 1.3)) continue;
      for (const s of [-1, 1]) {
        // s −1 = 북쪽 줄(동쪽으로), +1 = 남쪽 줄(서쪽으로)
        const cx = toX(x);
        const cz = toZ(s * lane);
        const w = 0.34 * PX;
        g.beginPath();
        g.moveTo(cx + s * w, cz - w);
        g.lineTo(cx - s * w * 1.1, cz);
        g.lineTo(cx + s * w, cz + w);
        g.closePath();
        g.fill();
      }
    }
    // 고리 마당
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 8;
    g.setLineDash([24, 16]);
    g.strokeRect(toX(YARD_X - YARD_W / 2), toZ(YARD_BACK), YARD_W * PX, toZ(YARD_FRONT) - toZ(YARD_BACK));
    g.setLineDash([]);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 연도 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'sustain:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 되쓴 널빤지 징두리벽 + 회벽 + 나무 기둥 ─────────

const LOW = 1.25;

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.55;
  const col = (h: string): string => {
    const q = new THREE.Color(h);
    return `rgb(${Math.round(q.clone().convertLinearToSRGB().r * 255 * k)},${Math.round(q.clone().convertLinearToSRGB().g * 255 * k)},${Math.round(q.clone().convertLinearToSRGB().b * 255 * k)})`;
  };
  // 세로 널 열여섯: 색과 헌 칠 자국이 저마다 다르다
  const plank = canvasTex(1024, 256, (g) => {
    const r = rng(77);
    const tone = ['#b98650', '#d9b483', '#7f9a78', '#a87a4a', '#c9a06a', '#86a3ad', '#c98d5c', '#e0c79a'];
    for (let i = 0; i < 16; i++) {
      g.fillStyle = col(tone[(i * 5 + (i >> 2)) % tone.length]!);
      g.fillRect(i * 64, 0, 64, 256);
      g.globalAlpha = 0.16;
      for (let q = 0; q < 9; q++) {
        g.fillStyle = q % 2 ? '#3a2a18' : '#fff4dc';
        g.fillRect(i * 64 + r() * 58, r() * 200, 2 + r() * 3, 30 + r() * 120);
      }
      g.globalAlpha = 1;
      g.fillStyle = col('#4d361f');
      g.fillRect(i * 64, 0, 2.5, 256);
      for (const y of [18, 236]) {
        g.beginPath();
        g.arc(i * 64 + 33, y, 3.4, 0, 7);
        g.fill();
      }
    }
  });
  const plaster = canvasTex(256, 256, (g) => {
    const r = rng(5);
    g.fillStyle = col('#f3ecda');
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.09;
    for (let i = 0; i < 90; i++) {
      g.fillStyle = i % 2 ? '#c9b78e' : '#ffffff';
      g.fillRect(r() * 256, r() * 256, 20 + r() * 50, 2 + r() * 4);
    }
    g.globalAlpha = 1;
  });
  for (const t of [plank, plaster]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('sustain:wainscot', () => new THREE.MeshStandardMaterial({ map: plank, roughness: 0.85 }));
  const upper = c.P.get('sustain:plaster', () => new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, list === lo ? 3.4 : 2.4, list === lo ? LOW : 2.4).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, EAVE + 0.05, rot, 0, s * (HALF - 0.045));
    rail.push(bx(W - 0.1, 0.08, 0.09, 0, LOW, s * (HALF - 0.07)), bx(W - 0.1, 0.16, 0.06, 0, 0.08, s * (HALF - 0.06)));
  }
  // 동·서쪽 벽: 문 앞은 비우고, 위는 지붕 모양대로 세모
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const zc = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, zc);
      put(up, len, LOW, EAVE, rot, xw, zc);
      rail.push(bx(0.09, 0.08, len, sx * (W / 2 - 0.07), LOW, zc));
    }
    put(up, 4.4, 4.0, EAVE, rot, xw, 0);
    const tri = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-HALF, EAVE), new THREE.Vector2(HALF, EAVE), new THREE.Vector2(0, RIDGE)]));
    const uv = tri.attributes.uv as THREE.BufferAttribute;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) / 2.4, uv.getY(q) / 2.4);
    up.push(tri.rotateY(rot).translate(xw, 0, 0));
  }
  const cols: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (const x of COL_X) {
      const z = s * (HALF - 0.2);
      cols.push(bx(0.24, EAVE, 0.24, x, EAVE / 2, z), bx(0.34, 0.14, 0.34, x, 0.07, z), rodG([x, EAVE - 0.9, z - s * 0.1], [x, EAVE - 0.12, z - s * 0.9], 0.05, 8));
      c.kit.collider.addBox(x, z, 0.18, 0.2);
    }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.woodDark), new THREE.Mesh(merged(cols), c.M.wood));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -6.2], yaw: Math.PI / 2, color: SUS_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.2], yaw: Math.PI / 2, color: SUS_COLOR }
    ],
    0.12
  );
  t.name = 'sustain:entryTags';
  c.kit.root.add(t);
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 0.08), c.M.wood);
    post.position.set(x, 1.325, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.16), c.M.woodDark);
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
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, 9.3], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.6 });
  }
}

function entrance(c: Ctx): void {
  const x = -21.4;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SUS_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: SUS_COLOR,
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
        g.fillStyle = '#10160a';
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
      g.fillStyle = '#f2f6e8';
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
  [T.three, T.words, T.leak].forEach((p, i) =>
    c.kit.panel({ title: p.title, kicker: p.kicker, color: [A_COLOR, B_COLOR, C_COLOR][i]!, pos: [PANEL_X[i]!, nz], rotY: 0, width: 3.0, y: 2.6, ratio: i === 1 ? 0.84 : 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, [0x7fc4ee, 0xf2b85a, 0x86d69a][i]!, 0.3) })
  );
}

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: SUS_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.4 });
}
