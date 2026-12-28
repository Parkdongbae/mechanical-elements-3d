// 철과 콘크리트의 관 방 꾸밈(주인): 거푸집 자국(판 줄눈·고정 구멍)이 남은 노출 콘크리트 벽, 벽 앞 강철 H자 기둥, 천장의 I자 보 격자(묶음 'steel:ceiling' — 위에서 내려다볼 때 숨긴다),
// 첫째·둘째 구역 경계를 가로지르는 강철 문틀(H자 기둥 둘 + I자 보, 걸어서 지나감), 천장에 매단 구역 표지,
// 매끈한 콘크리트 바닥(구역 색 구획·가운데 길·「그래서 → 다음」 화살표·보 마당 바닥), 구역 띠 넷(연도 + 띠 글),
// 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 넷(기둥 발명품 여섯 물음 자리 둘·힘의 색 약속·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(시멘트 포대·철근 묶음·거푸집 판·안전 고깔).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, ibeamGeo, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, STEEL_COLOR, STEEL_2, PUSH, pushPair2d, pullPair2d, SAFETY } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, BEAM_Y, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, PORTAL_X, PORTAL_IN, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isBuildHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥 x(북·남 벽 앞) */
const PIL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];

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
  bands(c);
  walls(c);
  portal(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 노출 콘크리트 무늬(거푸집 판 줄눈 + 고정 구멍) ─────────

function concreteTexture(bright: boolean, seed: number): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    const base: [number, number, number] = bright ? [204, 203, 198] : [104, 104, 102];
    g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    g.fillRect(0, 0, 512, 512);
    const r = rng(seed);
    // 판마다 조금 다른 빛깔(판 2 × 1 칸)
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 4; j++) {
        const v = (r() - 0.5) * 12;
        g.fillStyle = `rgba(${base[0] + v},${base[1] + v},${base[2] + v},0.6)`;
        g.fillRect(i * 256, j * 128, 256, 128);
      }
    }
    for (let i = 0; i < 1400; i++) {
      const v = (r() - 0.5) * 26;
      g.fillStyle = `rgba(${base[0] + v},${base[1] + v},${base[2] + v},0.35)`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
    }
    // 판 줄눈
    g.strokeStyle = bright ? 'rgba(120,118,112,.55)' : 'rgba(40,40,40,.6)';
    g.lineWidth = 2;
    for (let y = 0; y <= 512; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    for (let x = 0; x <= 512; x += 256) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    // 고정 구멍(판마다 여섯)
    g.fillStyle = bright ? 'rgba(90,88,84,.75)' : 'rgba(25,25,25,.8)';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.3, 0.7]) {
      g.beginPath();
      g.arc(i * 256 + fx * 256, j * 128 + fy * 128, 5, 0, Math.PI * 2);
      g.fill();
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

// ───────── 천장: 콘크리트 판 + I자 보 격자 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'steel:ceiling';
  c.kit.root.add(ceil);
  const cm = c.P.get('steel:ceilSlab', () => new THREE.MeshStandardMaterial({ map: concreteTexture(c.bright, 17), roughness: 0.92, side: THREE.DoubleSide }));
  const slab = new THREE.Mesh(wallPlane(W - 0.1, D - 0.1, 4, 4), cm);
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  ceil.add(slab);
  // 큰 보(남북으로, 벽 기둥 위) + 작은 보(동서로)
  const geos: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) {
    const g = ibeamGeo(D - 0.2, 0.6, 0.3);
    g.rotateY(Math.PI / 2);
    g.translate(x, BEAM_Y + 0.3, 0);
    geos.push(g);
  }
  for (const z of [-7.5, -2.5, 2.5, 7.5]) {
    const g = ibeamGeo(W - 0.2, 0.36, 0.18);
    g.translate(0, BEAM_Y + 0.7, z);
    geos.push(g);
  }
  ceil.add(new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false)!, c.M.steel));
  mergeStatic(ceil);
  collapseStatics(ceil);
  // 천장 등(빛 띠) — 어두운 방은 점 조명도
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24; x += 8) for (const z of [-5, 5]) {
    const g = new THREE.BoxGeometry(2.4, 0.06, 0.18);
    g.translate(x, BEAM_Y + 0.02, z);
    lampG.push(g);
  }
  const lamps = new THREE.Mesh(mergeGeometries(lampG, false)!, c.M.lamp);
  lamps.name = 'steel:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const [x, k] of [
      [-27, 200],
      [-19, 280],
      [-8, 300],
      [1, 300],
      [10, 300],
      [19, 300],
      [26, 260]
    ] as const) {
      const p = new THREE.PointLight(0xe8eef6, k * 0.42, 0, 1.4);
      p.position.set(x, 6.0, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장 보에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1b1e22';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f4f6f8';
      let fs = 72;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'steel:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'A' ? -1.4 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.steelDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, BEAM_Y + 0.5 - (sy + 0.53), 4), c.M.steelDark);
      w.position.set(sx, (BEAM_Y + 0.5 + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 매끈한 콘크리트 + 구역 색 구획 · 가운데 길 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 콘크리트 바닥 얼룩과 줄눈(6 m 마다 자른 줄)
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = b ? 0.05 + r() * 0.05 : 0.04 + r() * 0.04;
      g.fillStyle = r() > 0.5 ? '#8e8c86' : '#bab8b2';
      g.beginPath();
      g.arc(r() * W * PX, r() * D * PX, 6 + r() * 40, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = b ? 0.25 : 0.2;
    g.strokeStyle = b ? '#6c6a66' : '#c8c6c0';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 6) {
      g.beginPath();
      g.moveTo(x * PX, 0);
      g.lineTo(x * PX, D * PX);
      g.stroke();
    }
    for (let z = 1; z < D; z += 6) {
      g.beginPath();
      g.moveTo(0, z * PX);
      g.lineTo(W * PX, z * PX);
      g.stroke();
    }
    g.fillStyle = css(STEEL_2);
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
    // 가운데 길(조금 밝은 띠) + 가장자리 안전 노랑 줄
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.5 : 0.3;
    g.fillStyle = b ? '#e6e5e0' : '#6a6a68';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(SAFETY);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.95 : 0.8;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#3e444b' : '#eef0f2';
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
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    g.save();
    g.translate(toX(X_A + 1.0), toZ(-1.4));
    g.rotate(Math.PI / 2);
    g.fillStyle = b ? '#3e444b' : '#eef0f2';
    g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.laneTag, 0, 0);
    g.restore();
    // 보 마당 바닥(나무 판 빛 + 안전 노랑 테두리)
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.22 : 0.14;
    g.fillStyle = css(B_COLOR);
    g.fillRect(yx0, toZ(-12.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-12.6));
    g.globalAlpha = b ? 0.85 : 0.7;
    g.strokeStyle = css(SAFETY);
    g.lineWidth = 8;
    g.setLineDash([24, 16]);
    g.strokeRect(yx0, toZ(-12.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-12.6));
    g.setLineDash([]);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'steel:floorTint';
  c.kit.root.add(tmesh);
}

// ───────── 구역 띠 넷(연도 + 띠 글, 공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { year: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) {
    const text = bb.text.replace(/^[^—]*—\s*/, '');
    c.kit.root.add(yearBand({ x, length: x === PORTAL_X ? PORTAL_IN * 2 - 0.4 : D - 1.4, width: 1.0, year: bb.year, text, color, bright: c.bright }));
  }
}

// ───────── 벽: 노출 콘크리트 + 강철 H자 기둥 ─────────

function walls(c: Ctx): void {
  const cm = c.P.get('steel:wallConcrete', () => new THREE.MeshStandardMaterial({ map: concreteTexture(c.bright, 11), roughness: 0.9, metalness: 0 }));
  const gs: THREE.BufferGeometry[] = [];
  const base = 0.3;
  const put = (len: number, h: number, rot: number, x: number, y0: number, z: number): void => {
    const geo = wallPlane(len, h, 2.4, 2.4, y0 / 2.4);
    geo.rotateY(rot);
    geo.translate(x, y0 + h / 2, z);
    gs.push(geo);
  };
  const top = H - 0.02;
  for (const s of [-1, 1]) put(W - 0.1, top - base, s > 0 ? Math.PI : 0, 0, base, s * (HALF - 0.045));
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      put(len, top - base, rot, xw, base, s * (2.2 + len / 2));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0);
  }
  const wm = new THREE.Mesh(mergeGeometries(gs, false)!, cm);
  wm.name = 'steel:walls';
  c.statics.add(wm);
  const g = new THREE.Group();
  // 아래 걸레받이(짙은 콘크리트 띠)
  for (const s of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.concreteDark);
    sk.position.set(0, base / 2, s * (HALF - 0.05));
    g.add(sk);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.concreteDark);
      sk.position.set(sx * (W / 2 - 0.05), base / 2, s * (2.2 + len / 2));
      g.add(sk);
    }
  }
  // 강철 H자 기둥(벽 앞) — 날개 둘 + 몸통, 아래 받침판
  const colH = BEAM_Y + 0.6;
  for (const s of [-1, 1]) {
    const z = s * (HALF - 0.32);
    for (const x of PIL_X) {
      for (const dz of [-0.14, 0.14]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, colH, 0.03), c.M.steel);
        f.position.set(x, colH / 2, z + dz);
        g.add(f);
      }
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.03, colH, 0.28), c.M.steel);
      web.position.set(x, colH / 2, z);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.5), c.M.steelDark);
      plate.position.set(x, 0.02, z);
      g.add(web, plate);
      c.kit.collider.addBox(x, z, 0.25, 0.22);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.6], yaw: Math.PI / 2, color: STEEL_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: STEEL_COLOR }
    ],
    0.16
  );
  t.name = 'steel:entryTags';
  c.kit.root.add(t);
}

// ───────── 강철 문틀(첫째·둘째 구역 경계, 방을 가로지름) ─────────

function portal(c: Ctx): void {
  const x = PORTAL_X;
  const g = new THREE.Group();
  const top = 5.4;
  for (const s of [-1, 1]) {
    const z = s * (PORTAL_IN + 0.4);
    for (const dx of [-0.32, 0.32]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.04, top, 0.7), c.M.steel);
      f.position.set(x + dx, top / 2, z);
      g.add(f);
    }
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.64, top, 0.04), c.M.steel);
    web.position.set(x, top / 2, z);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 1.0), c.M.steelDark);
    plate.position.set(x, 0.025, z);
    g.add(web, plate);
    c.kit.collider.addBox(x, z, 0.45, 0.45);
  }
  const beam = new THREE.Mesh(ibeamGeo(PORTAL_IN * 2 + 1.6, 0.7, 0.5), c.M.steel);
  beam.rotation.y = Math.PI / 2;
  beam.position.set(x, top + 0.35, 0);
  g.add(beam);
  // 이음 볼트판(안전 노랑)
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.06), c.M.safety);
    p.position.set(x, top + 0.35, s * (PORTAL_IN + 0.4));
    p.rotation.y = Math.PI / 2;
    g.add(p);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  const r = rng(37);
  // 시멘트 포대 더미(들어가는 곳 북쪽 벽 앞)
  {
    const [x, z] = [-27.6, -11.4];
    for (let i = 0; i < 7; i++) {
      const layer = i < 4 ? 0 : i < 6 ? 1 : 2;
      const k = i < 4 ? i : i < 6 ? i - 4 : 0;
      const n = layer === 0 ? 4 : layer === 1 ? 2 : 1;
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.42), M.paper);
      add(bag, x + (k - (n - 1) / 2) * 0.66 + (r() - 0.5) * 0.04, 0.08 + layer * 0.16, z, 0, (r() - 0.5) * 0.1, 0);
    }
    col.addBox(x, z, 1.4, 0.35);
  }
  // 철근 묶음(첫째 구역 남쪽 벽 앞) — 받침 나무 둘 위
  {
    const [x, z] = [-13.0, 11.7];
    for (const dx of [-0.9, 0.9]) add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.6), M.woodDark), x + dx, 0.05, z);
    for (let i = 0; i < 12; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.6, 6), M.rebar);
      add(bar, x + (r() - 0.5) * 0.04, 0.12 + Math.floor(i / 6) * 0.03, z - 0.12 + (i % 6) * 0.05, 0, 0, Math.PI / 2);
    }
    col.addBox(x, z, 1.35, 0.35);
  }
  // 세워 둔 거푸집 판(셋째 구역 북쪽 벽 앞)
  {
    const [x, z] = [17.6, -11.9];
    for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.03), M.ply), x + i * 0.05, 1.1, z + i * 0.06, -0.1, 0, 0);
    col.addBox(x, z, 0.7, 0.3);
  }
  // 안전 고깔(넷째 구역 남쪽 벽 앞)
  for (const [x, z] of [
    [27.6, 11.4],
    [28.3, 11.0]
  ] as const) {
    add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 12), M.safety), x, 0.25, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.36), M.steelDark), x, 0.015, z);
  }
  col.addBox(27.95, 11.2, 0.6, 0.35);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.08), c.M.steelDark);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.16, 0.08, axis === 'x' ? 0.16 : 0.6), c.M.concreteDark);
    foot.position.set(px, 0.04, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    // 앞면(서쪽을 봄)과 뒷면(동쪽에서 돌아오는 사람 — 같은 판을 하나 더): 뒷면이 검게 보이지 않게
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.06, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.72 });
    c.kit.panel({ title: g.title, kicker: g.kicker, color: z.color, pos: [x + 0.06, gz], rotY: Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.72, body: g.body });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  // 통로(|z| < 2.4)와 문 정면을 비우고 남쪽 옆에 세운다
  const x = -23.6;
  const z = 3.95;
  stand(c, x, z, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: STEEL_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 1.0 });
  k.panel({
    title: T.walk,
    color: STEEL_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(ZONES[i]!.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#101214';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        const words = T.zones[i]!.t.split(' ');
        let fs = 26;
        const fit = (s: string): void => {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(s).width > colW) g.font = `800 ${--fs}px ${FONT}`;
        };
        const half = Math.ceil(words.length / 2);
        const lines = colW < 230 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (lines.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[i]!.k, cx, gy + gh / 2 + 38);
      }
    }
  });
}

// ───────── 벽 패널 ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.46, colorA?: (i: number) => string) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = colorA?.(i) ?? css(color);
      let fa = 26;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f2f4f6';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로 바꾼다(어두울 때 가까운 등불이 비쳐 글을 하얗게 가리던 것). mergeKitPanels 뒤에 부른다 */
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
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-18.0, nz], rotY: 0, width: 3.0, y: 2.4, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR, 0.36) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: C_COLOR, pos: [9.0 + 2.0, nz], rotY: 0, width: 3.0, y: 2.4, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, C_COLOR, 0.36) });
  const F = T.force;
  k.panel({
    title: F.title,
    kicker: F.kicker,
    color: STEEL_COLOR,
    pos: [-24.0, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.4,
    ratio: 0.78,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const ah = 70;
      pushPair2d(g, gx + gw * 0.25, gy + ah / 2, 12, 70, css(PUSH), 9);
      pullPair2d(g, gx + gw * 0.75, gy + ah / 2, 12, 70, '#5c9cff', 9);
      rowsDraw(F.rows, STEEL_COLOR, 0.34, (i) => (i === 0 ? css(PUSH) : i === 1 ? '#5c9cff' : '#c9d0d8'))(g, gx, gy + ah + 8, gw, gh - ah - 8);
    }
  });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: D_COLOR,
    pos: [0.0, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === 2;
        const next = i === n - 1;
        g.fillStyle = here ? css(STEEL_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = here ? '#14181c' : '#f6f8fa';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 26;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (here || next) {
          g.fillStyle = here ? '#c9d0d8' : '#bfe6e0';
          g.font = `900 24px ${FONT}`;
          g.fillText(here ? P.here : P.next, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#dfe4ea';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isBuildHallOpen('bridge');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x2a9d8f, pos: [W / 2 - OFF - 0.05, -5.2], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.8 });
}
