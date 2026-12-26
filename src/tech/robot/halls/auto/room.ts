// 스스로 움직이는 장치의 관 방 꾸밈 — 기름등을 켠 시계 극장: 아래는 청록 징두리벽, 위는 옅은 회벽과 아치 감실, 둥근 천장과 황동 살(묶음 'auto:ceiling' — 위에서 내려다볼 때 숨긴다),
// 천장에 매단 둥근 등 두 줄, 감실에 건 큰 캠 꾸밈(멈춰 있음), 첫째·둘째 구역 경계의 둥근 문틀, 매단 구역 표지, 바둑무늬 돌바닥(구역 색·가운데 길·화살표·작업대 마당),
// 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 셋(움직임 바꾸기 · 자격루의 여섯 물음 · 순서를 담는 방법), 나가는 길 패널, 구역마다 넓은 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, AUTO_COLOR, AUTO_2 } from './common';
import { TEXT as T, fill } from './data';
import { discR, heartR, lobeR, snailR } from './cam';
import { TAU } from './mech';
import type { Part } from './common';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, SPRING_Y, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, PORTAL_X, PORTAL_IN, YARD_X, YARD_FRONT, YARD_BACK, YARD_W, DOOR_LOBBY_Z } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isRobotHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥·천장 살 x */
const PIL_X = [-22.6, -17, -12.2, -7.9, -2.2, 4.4, 12.8, 15.2, 22.8];
/** 감실 가운데 x */
const NICHE_X = [-19.8, -14.6, -10.05, -5.05, 1.1, 8.6, 19];
/** 북쪽 벽에서 패널이 걸리는 감실 */
const PANEL_X = [-14.6, 1.1, 8.6];
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
/** 둥근 천장: 활꼴 반지름과 가운데 높이 */
const VR = (HALF * HALF + (H - 0.05 - SPRING_Y) ** 2) / (2 * (H - 0.05 - SPRING_Y));
const VC = H - 0.05 - VR;
export const vaultY =(z: number): number => VC + Math.sqrt(VR * VR - z * z);

export function buildRoom(c: Ctx): Part {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    const b = T.bands[z.key];
    c.kit.root.add(yearBand({ x: z.x0, length: z.x0 === PORTAL_X ? PORTAL_IN * 2 - 0.4 : D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  niches(c);
  portal(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-14.7, -6.8],
    [-14.4, 6.6],
    [-2.4, -6.8],
    [-1.9, 6.6],
    [8.8, -6.8],
    [12.6, 6.6]
  ] as const)
    light(c, [x, 5.9, z * 0.35], [x, 0.9, z], { intensity: 150, angle: 0.74, color: 0xfff0d8, hang: vaultY(z * 0.35) });
  return {};
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 둥근 천장 + 황동 살 + 매단 등 ─────────

/** 앞(z)으로 휜 판: x 폭 w, 활꼴을 따라 두께 없음. dr = 천장에서 안으로 */
function arcStrip(w: number, dr: number, seg = 28): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const z = -HALF + (i / seg) * D;
    const y = vaultY(z) - dr;
    for (const s of [-1, 1]) {
      pos.push((s * w) / 2, y, z);
      uv.push((s * w) / 6, z / 3);
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'auto:ceiling';
  c.kit.root.add(ceil);
  const cm = c.P.get('auto:ceil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9e6d8 : 0x3a4743, roughness: 0.95, side: THREE.DoubleSide }));
  ceil.add(new THREE.Mesh(arcStrip(W - 0.1, 0), cm));
  const rib = c.P.get('auto:rib', () => {
    const m = c.M.brass.clone();
    m.side = THREE.DoubleSide;
    return m;
  });
  const ribs: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) {
    ribs.push(arcStrip(0.26, 0.12).translate(x, 0, 0).toNonIndexed());
    // 살의 옆면
    for (const s of [-1, 1]) {
      const g = arcStrip(1, 0, 28);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, x + s * 0.13, p.getY(i) - (i % 2 ? 0.12 : 0), p.getZ(i));
      g.computeVertexNormals();
      ribs.push(g.toNonIndexed());
    }
  }
  ceil.add(new THREE.Mesh(merged(ribs), rib));
  const beams: THREE.BufferGeometry[] = [];
  for (const z of [-7.4, 0, 7.4]) beams.push(new THREE.BoxGeometry(W - 0.2, 0.1, 0.16).translate(0, vaultY(z) - 0.06, z));
  ceil.add(new THREE.Mesh(merged(beams), c.M.woodDark));
  // 매단 둥근 등: 가운데 길 양옆 두 줄
  const rods: THREE.BufferGeometry[] = [];
  const globes: THREE.BufferGeometry[] = [];
  const ly = 4.35;
  for (let x = -20; x <= 20; x += 8)
    for (const z of [-3.6, 3.6]) {
      const top = vaultY(z);
      rods.push(new THREE.CylinderGeometry(0.015, 0.015, top - ly - 0.2, 6).translate(x, (top + ly + 0.2) / 2, z));
      rods.push(new THREE.CylinderGeometry(0.05, 0.2, 0.14, 18).translate(x, ly + 0.2, z), new THREE.CylinderGeometry(0.1, 0.05, 0.05, 14).translate(x, ly - 0.19, z));
      globes.push(new THREE.SphereGeometry(0.17, 16, 12).translate(x, ly, z));
    }
  ceil.add(new THREE.Mesh(merged(rods), c.M.brass));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lamps = new THREE.Mesh(merged(globes), c.M.lamp);
  lamps.name = 'auto:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-22, -13, -4, 5, 14, 22]) {
      const p = new THREE.PointLight(0xffdca8, 105, 0, 1.4);
      p.position.set(x, 4.9, 0);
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
      g.fillStyle = '#12302d';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffd98a';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f1e2';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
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
    frame.push(new THREE.BoxGeometry(0.04, 0.98, 3.7).translate(sx, sy, 0));
    for (const dz of [-1.5, 1.5]) {
      const top = vaultY(dz);
      frame.push(new THREE.CylinderGeometry(0.012, 0.012, top - sy - 0.48, 6).translate(sx, (top + sy + 0.48) / 2, dz));
    }
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.brass));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'auto:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(77);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바둑무늬 돌: 한 칸 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const dark = (x + z) % 2 === 0;
        const v = (r() - 0.5) * 12;
        g.globalAlpha = b ? 0.75 : 0.4;
        g.fillStyle = dark ? `rgb(${168 + v},${190 + v},${182 + v})` : `rgb(${236 + v},${231 + v},${216 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#6d7a74';
        g.lineWidth = 1;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(AUTO_2);
    g.globalAlpha = b ? 0.4 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.14 : 0.09;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.75 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길 + 가장자리 줄
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.8 : 0.4;
    g.fillStyle = b ? '#f3eedd' : '#5f6a62';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(AUTO_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    g.globalAlpha = b ? 0.95 : 0.8;
    for (let x = X_A + 2.6; x < X_END - 2.6; x += 3.4) {
      if ([X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.5 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#1d5c56' : '#d9efe8';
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
    g.fillStyle = css(D_COLOR);
    g.fillRect(yx0, toZ(YARD_BACK), yw, yh);
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(A_COLOR);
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
  m.name = 'auto:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 청록 징두리벽 + 옅은 회벽 + 납작 기둥 ─────────

const LOW = 1.25;

function walls(c: Ctx): void {
  const panelTex = canvasTex(256, 256, (g) => {
    const k = c.bright ? 1 : 0.62;
    const col = (r: number, gg: number, b: number): string => `rgb(${r * k},${gg * k},${b * k})`;
    g.fillStyle = col(46, 122, 114);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = col(36, 100, 94);
    g.fillRect(24, 34, 208, 184);
    g.fillStyle = col(54, 138, 129);
    g.fillRect(34, 44, 188, 164);
    g.strokeStyle = col(206, 164, 84);
    g.lineWidth = 3;
    g.strokeRect(24, 34, 208, 184);
  });
  panelTex.wrapS = panelTex.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('auto:wainscot', () => new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.7 }));
  const upper = c.P.get('auto:wallPlaster', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xefe9dc : 0x3c4441, roughness: 0.95 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, 1.25, LOW).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, SPRING_Y + 0.1, rot, 0, s * (HALF - 0.045));
  }
  const rail: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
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
        rail.push(new THREE.BoxGeometry(0.08, 0.08, len).translate(sx * (W / 2 - 0.07), LOW, (z0 + z1) / 2));
      }
      if (h < HALF) put(up, 4.4, 4.0, top, rot, xw, h);
      z0 = h + 2.2;
    }
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper));
  const pil: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    rail.push(new THREE.BoxGeometry(W - 0.1, 0.08, 0.08).translate(0, LOW, s * (HALF - 0.07)), new THREE.BoxGeometry(W - 0.1, 0.12, 0.16).translate(0, SPRING_Y - 0.02, s * (HALF - 0.1)));
    foot.push(new THREE.BoxGeometry(W - 0.1, 0.2, 0.06).translate(0, 0.1, s * (HALF - 0.06)));
    for (const x of PIL_X) {
      const z = s * (HALF - 0.16);
      pil.push(new THREE.BoxGeometry(0.42, SPRING_Y - 0.5, 0.18).translate(x, (SPRING_Y - 0.5) / 2, z));
      rail.push(new THREE.BoxGeometry(0.56, 0.16, 0.26).translate(x, SPRING_Y - 0.42, z), new THREE.BoxGeometry(0.5, 0.06, 0.24).translate(x, SPRING_Y - 0.54, z));
      foot.push(new THREE.BoxGeometry(0.56, 0.34, 0.28).translate(x, 0.17, z));
      c.kit.collider.addBox(x, z, 0.28, 0.16);
    }
  }
  c.statics.add(new THREE.Mesh(merged(rail), c.M.brass), new THREE.Mesh(merged(foot), c.M.woodDark), new THREE.Mesh(merged(pil), c.M.stone));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -3.4], yaw: Math.PI / 2, color: AUTO_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.2], yaw: Math.PI / 2, color: AUTO_COLOR }
    ],
    0.13
  );
  t.name = 'auto:entryTags';
  c.kit.root.add(t);
}

/** 아치 감실: 어두운 청록 바탕 + 황동 테. 패널이 없는 감실에는 큰 캠을 하나씩 건다(꾸밈, 멈춰 있음) */
function niches(c: Ctx): void {
  const w = 1.7;
  const y0 = 1.45;
  const y1 = 2.75;
  const shape = (k: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-w - k, y0 - k);
    s.lineTo(w + k, y0 - k);
    s.lineTo(w + k, y1);
    s.absarc(0, y1, w + k, 0, Math.PI, false);
    s.closePath();
    return s;
  };
  const inner = new THREE.ShapeGeometry(shape(0), 24);
  const ring = shape(0.09);
  ring.holes.push(new THREE.Path(shape(0).getPoints(24).reverse()));
  const frame = new THREE.ExtrudeGeometry(ring, { depth: 0.06, bevelEnabled: false, curveSegments: 24 });
  const fills: THREE.BufferGeometry[] = [];
  const frames: THREE.BufferGeometry[] = [];
  const cams: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  const kinds = [lobeR(0.5, 0.42, 0.9, 0.95), snailR(0.42, 0.5), heartR(0.42, 0.45), discR(0.72, 0.28)];
  let n = 0;
  for (const s of [-1, 1])
    for (const x of NICHE_X) {
      const place = (g: THREE.BufferGeometry, y: number, d: number): THREE.BufferGeometry => (s > 0 ? g.rotateY(Math.PI) : g).translate(x, y, s * (HALF - d));
      fills.push(place(inner.clone(), 0, 0.055));
      frames.push(place(frame.clone(), 0, 0.05));
      if ((s < 0 && (PANEL_X.includes(x) || x === 19)) || (s > 0 && x === -5.05)) continue;
      const r = kinds[n % kinds.length]!;
      const pts = Array.from({ length: 96 }, (_, i) => {
        const a = (i / 96) * TAU;
        return new THREE.Vector2(r(a) * Math.cos(a), r(a) * Math.sin(a));
      });
      const sh = new THREE.Shape(pts);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.6;
        const h = new THREE.Path();
        h.absarc(0.24 * Math.cos(a), 0.24 * Math.sin(a), 0.1, 0, TAU, true);
        sh.holes.push(h);
      }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }).rotateZ(n * 1.3);
      cams.push(place(g, 2.75, 0.16));
      pins.push(place(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 20).rotateX(Math.PI / 2).translate(0, 0, 0.05), 2.75, 0.16));
      n++;
    }
  const back = c.P.get('auto:niche', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fc7bf : 0x22403c, roughness: 0.95 }));
  c.statics.add(new THREE.Mesh(merged(fills), back), new THREE.Mesh(merged([...frames, ...cams]), c.M.brass), new THREE.Mesh(merged(pins), c.M.steelDark));
}

/** 둥근 문틀: 돌기둥 둘 + 납작한 타원 아치 */
function portal(c: Ctx): void {
  const a = PORTAL_IN + 0.1;
  const base = 3.5;
  const s = new THREE.Shape();
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI;
    s[i ? 'lineTo' : 'moveTo']((a + 0.4) * Math.cos(t), base + 1.9 * Math.sin(t));
  }
  for (let i = N; i >= 0; i--) {
    const t = (i / N) * Math.PI;
    s.lineTo(a * Math.cos(t), base + 1.5 * Math.sin(t));
  }
  const arch = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }).translate(0, 0, -0.2).rotateY(Math.PI / 2).translate(PORTAL_X, 0, 0);
  const g: THREE.BufferGeometry[] = [arch];
  const br: THREE.BufferGeometry[] = [];
  for (const k of [-1, 1]) {
    const z = k * (a + 0.2);
    g.push(new THREE.CylinderGeometry(0.2, 0.22, base - 0.3, 24).translate(PORTAL_X, (base - 0.3) / 2 + 0.15, z), new THREE.BoxGeometry(0.6, 0.24, 0.6).translate(PORTAL_X, 0.12, z));
    br.push(new THREE.BoxGeometry(0.56, 0.16, 0.56).translate(PORTAL_X, base - 0.08, z), new THREE.CylinderGeometry(0.25, 0.25, 0.07, 24).translate(PORTAL_X, 0.29, z));
    c.kit.collider.addBox(PORTAL_X, z, 0.32, 0.32);
  }
  c.statics.add(new THREE.Mesh(merged(g), c.M.stone), new THREE.Mesh(merged(br), c.M.brass));
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.65, 14), c.M.brass);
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
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: AUTO_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: AUTO_COLOR,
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
        g.fillStyle = '#0d1a18';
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
  put(T.change, A_COLOR, PANEL_X[0]!, 0.34, 0.76);
  put(T.pillar, B_COLOR, PANEL_X[1]!, 0.42, 0.7);
  put(T.memory, C_COLOR, PANEL_X[2]!, 0.4, 0.7);
}

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isRobotHallOpen('ctrl');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: 0x3f6fd0, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.5 });
}
